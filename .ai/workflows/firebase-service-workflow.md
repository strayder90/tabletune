# Add a Firebase Service

> **Firestore vs Auth**: This workflow covers **both** patterns.
>
> - **Auth services** → Redux thunk pattern (sections 1–3). Auth state lives in Redux because it's client-side session state.
> - **Firestore services** → TanStack Query pattern (section 4). All server state (venues, events, users, reservations) uses TanStack Query. See [TanStack Query Skill](../skills/tanstack-query/SKILL.md) for full reference.

## Auth Service — Redux Thunk Pattern (sections 1–3)

### 1. Create Service File

```ts
// modules/<feature>/services/<name>Service.ts
import {collection, getDocs} from 'firebase/firestore';
import type {FirestoreError} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import type {AppType} from '@redux/types';

export class ServiceError extends Error {
    public readonly code: string;
    constructor(code: string, message: string) {
        super(message);
        this.name = 'ServiceError';
        this.code = code;
    }
}

export async function fetchItems(): Promise<AppType[]> {
    try {
        const snapshot = await getDocs(collection(db, 'items'));
        return snapshot.docs.map(doc => ({id: doc.id, ...doc.data()} as AppType));
    } catch (error: unknown) {
        throw mapServiceError(error);
    }
}

function mapServiceError(error: unknown): ServiceError {
    if (typeof error === 'object' && error !== null && 'code' in error) {
        return new ServiceError((error as {code: string}).code, 'Operation failed');
    }
    return new ServiceError('unknown', 'An unexpected error occurred');
}
```

**Place in**: `modules/<feature>/services/`

## 2. Create Thunk (if Redux action needed)

```ts
// @redux/<feature>/<feature>Actions.ts
import {createAsyncThunk} from '@reduxjs/toolkit';
import {fetchItems} from '@modules/<feature>/services/<name>Service';

export const fetchItemsThunk = createAsyncThunk(
    '<feature>/fetchItems',
    async () => {
        return await fetchItems();
    }
);
```

## 3. Add Redux Slice (if new state needed)

- Add slice in `@redux/<feature>/<FeatureName>Slice.ts`.
- Add selectors in `@redux/<feature>/<featureName>Selectors.ts`.
- Wire reducer in `src/redux/rootReducer.ts`.

### Rules (Auth Services)

- NEVER import Firebase SDK in components — always go through services.
- Map Firebase types to app types before returning.
- Throw typed errors with human-readable messages.
- Import `auth`/`db` from `@/firebase/firebase`, not from `firebase/` directly.

---

## Firestore Service — TanStack Query Pattern (section 4)

> **All Firestore reads/writes use TanStack Query. Never store server data in Redux.**

### 4a. Create Service File (optional — for complex business logic)

For simple CRUD, you can call Firebase SDK directly inside the custom hook. For complex logic (transformations, multi-step operations, external API calls), extract a service:

```ts
// modules/<feature>/services/<name>Service.ts
import {collection, getDocs, doc, setDoc, deleteDoc} from 'firebase/firestore';
import type {FirestoreError} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import type {AppType} from '@redux/types';

export class ServiceError extends Error {
    public readonly code: string;
    constructor(code: string, message: string) {
        super(message);
        this.name = 'ServiceError';
        this.code = code;
    }
}

function mapServiceError(error: unknown): ServiceError {
    if (typeof error === 'object' && error !== null && 'code' in error) {
        return new ServiceError((error as {code: string}).code, 'Operation failed');
    }
    return new ServiceError('unknown', 'An unexpected error occurred');
}
```

### 4b. Create Query Hook (reads)

**Document query (single record):**

```ts
// modules/<feature>/hooks/use<Name>.ts
import {useDocumentQuery} from '@tanstack-query-firebase/react/firestore';
import {doc} from 'firebase/firestore';
import {db} from '@/firebase/firebase';

export function useItem(itemId: string) {
    const itemRef = doc(db, 'items', itemId);

    return useDocumentQuery(itemRef, {
        queryKey: ['items', itemId],
        staleTime: 5 * 60 * 1000,
    });
}
```

**Collection query (list with optional filters):**

```ts
// modules/<feature>/hooks/use<Name>s.ts
import {useCollectionQuery} from '@tanstack-query-firebase/react/firestore';
import {collection, query, where} from 'firebase/firestore';
import {db} from '@/firebase/firebase';

export function useActiveItems(activeOnly: boolean = true) {
    const itemsRef = collection(db, 'items');

    const itemsQuery = activeOnly
        ? query(itemsRef, where('active', '==', true))
        : itemsRef;

    return useCollectionQuery(itemsQuery, {
        queryKey: ['items', 'active', activeOnly],
    });
}
```

**Raw useQuery (for computed/aggregate data):**

```ts
// modules/<feature>/hooks/use<Name>Stats.ts
import {useQuery} from '@tanstack/react-query';
import {collection, getDocs} from 'firebase/firestore';
import {db} from '@/firebase/firebase';

export function useItemStats() {
    return useQuery({
        queryKey: ['items', 'stats'],
        queryFn: async () => {
            const snapshot = await getDocs(collection(db, 'items'));
            return snapshot.docs.length;
        },
    });
}
```

**Auth-dependent query (requires authenticated user):**

```ts
// modules/<feature>/hooks/useMy<Name>s.ts
import {useQuery} from '@tanstack/react-query';
import {collection, query, where, getDocs} from 'firebase/firestore';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {db} from '@/firebase/firebase';

export function useMyItems() {
    const user = useAppSelector(selectUser);

    return useQuery({
        queryKey: ['items', 'my', user?.uid],
        queryFn: async () => {
            const q = query(collection(db, 'items'), where('ownerId', '==', user?.uid));
            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({id: doc.id, ...doc.data()}));
        },
        enabled: !!user,
    });
}
```

### 4c. Create Mutation Hook (writes)

**Create / Update a document:**

```ts
// modules/<feature>/hooks/use<Name>Mutations.ts
import {useSetDocumentMutation} from '@tanstack-query-firebase/react/firestore';
import {doc} from 'firebase/firestore';
import {useQueryClient} from '@tanstack/react-query';
import {db} from '@/firebase/firebase';

export function useUpdateItem(itemId: string) {
    const queryClient = useQueryClient();
    const itemRef = doc(db, 'items', itemId);

    return useSetDocumentMutation(itemRef, {
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: ['items']});
        },
    });
}
```

**Delete a document:**

```ts
import {useDeleteDocumentMutation} from '@tanstack-query-firebase/react/firestore';

export function useDeleteItem(itemId: string) {
    const queryClient = useQueryClient();
    const itemRef = doc(db, 'items', itemId);

    return useDeleteDocumentMutation(itemRef, {
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: ['items']});
        },
    });
}
```

**Optimistic update (immediate UI feedback):**

```ts
export function useUpdateItemOptimistic(itemId: string) {
    const queryClient = useQueryClient();
    const itemRef = doc(db, 'items', itemId);

    return useSetDocumentMutation(itemRef, {
        onMutate: async (newData) => {
            await queryClient.cancelQueries({queryKey: ['items', itemId]});
            const previous = queryClient.getQueryData(['items', itemId]);
            queryClient.setQueryData(['items', itemId], newData);
            return {previous};
        },
        onError: (_err, _new, context) => {
            if (context?.previous) {
                queryClient.setQueryData(['items', itemId], context.previous);
            }
        },
        onSettled: () => {
            queryClient.invalidateQueries({queryKey: ['items']});
        },
    });
}
```

### 4d. Cache Invalidation

Always invalidate related queries after a mutation to keep the UI in sync:

| Mutation Action           | Invalidation Key                   |
|---------------------------|------------------------------------|
| Create / Update an item   | `{queryKey: ['items']}`            |
| Delete an item            | `{queryKey: ['items']}`            |
| Update item name (detail) | `{queryKey: ['items', id]}`        |
| Update nested collection  | `{queryKey: ['items', id, 'sub']}` |

### Rules (Firestore Services)

- NEVER import Firebase SDK in components — always use a custom hook that wraps `useQuery`/`useMutation`.
- Use `useDocumentQuery` and `useCollectionQuery` from `@tanstack-query-firebase/react/firestore` for standard reads.
- Use `useSetDocumentMutation` and `useDeleteDocumentMutation` for standard writes.
- Always use hierarchical query keys for precise cache invalidation (e.g., `['items']`, `['items', id]`, `['items', id, 'sub']`).
- Always call `queryClient.invalidateQueries` in `onSuccess`/`onSettled` of mutations.
- Never store Firestore data in Redux — server state belongs in TanStack Query cache.
- Use stale times appropriate to data freshness requirements (default: 5 min for stable data, 30 sec for frequently changing data).
- Never use `any` types — always type document data with interfaces.
