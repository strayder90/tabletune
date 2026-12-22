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

### 4b. Create a query hook

Use `useQuery` from `@tanstack/react-query` with a hierarchical key and a `queryFn` calling the typed service. Disable dependent queries until their required IDs are available. See `src/hooks/venues.hooks.ts` and `src/services/venues.ts` for the working pattern.

### 4c. Create a mutation hook

Use `useMutation` with a service function as `mutationFn`. Obtain the query client with `useQueryClient` and invalidate the affected keys on success. Use an optimistic update only when its rollback and refresh behavior are covered by tests. See `src/hooks/venues.hooks.ts` for the existing mutation pattern.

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
- Use `useQuery` with typed service functions for standard reads.
- Use `useMutation` with typed service functions for standard writes.
- Always use hierarchical query keys for precise cache invalidation (e.g., `['items']`, `['items', id]`, `['items', id, 'sub']`).
- Always call `queryClient.invalidateQueries` in `onSuccess`/`onSettled` of mutations.
- Never store Firestore data in Redux — server state belongs in TanStack Query cache.
- Use stale times appropriate to data freshness requirements (default: 5 min for stable data, 30 sec for frequently changing data).
- Never use `any` types — always type document data with interfaces.
