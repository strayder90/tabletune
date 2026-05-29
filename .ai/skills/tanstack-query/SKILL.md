# TanStack Query Skill

> TanStack Query v5 + @tanstack-query-firebase/react patterns for Table Tune.

## Core Rule

**TanStack Query handles all server state (Firestore data). Redux handles client state (auth, UI).**

```
Component → Hook → useQuery/useMutation → Service → Firebase SDK (Firestore)
```

## Architecture

### State Separation

| State Domain | Tool                     | Example Data                           |
|--------------|--------------------------|----------------------------------------|
| Server data  | **TanStack Query**       | clubs, events, staff, reservations     |
| Client state | **Redux**                | user, isAuthenticated, authInitialized |
| UI state     | **Redux or local state** | theme, sidebar open, modal open        |
| Form state   | **React Hook Form**      | form field values                      |

### Provider Placement

```
StrictMode → Provider (Redux) → QueryProvider (TanStack Query) → ThemeProvider → BrowserRouter → AuthStateBootstrap → PersistGate → App
```

## Query Patterns

### Pattern 1: Firestore Document (single doc)

```ts
import {useDocumentQuery} from '@tanstack-query-firebase/react/firestore';
import {doc} from 'firebase/firestore';
import {db} from '@/firebase/firebase';

export function useClub(clubId: string) {
    const clubRef = doc(db, 'clubs', clubId);

    return useDocumentQuery(clubRef, {
        queryKey: ['clubs', clubId],
        staleTime: 5 * 60 * 1000,
    });
}
```

### Pattern 2: Firestore Collection (list with filters)

```ts
import {useCollectionQuery} from '@tanstack-query-firebase/react/firestore';
import {collection, query, where} from 'firebase/firestore';
import {db} from '@/firebase/firebase';

export function useActiveClubs(activeOnly: boolean = true) {
    const clubsRef = collection(db, 'clubs');

    const clubsQuery = activeOnly
        ? query(clubsRef, where('active', '==', true))
        : clubsRef;

    return useCollectionQuery(clubsQuery, {
        queryKey: ['clubs', 'active', activeOnly],
    });
}
```

### Pattern 3: Raw useQuery (for custom Firestore logic)

```ts
import {useQuery} from '@tanstack/react-query';
import {collection, getDocs} from 'firebase/firestore';
import {db} from '@/firebase/firebase';

export function useClubStats() {
    return useQuery({
        queryKey: ['clubs', 'stats'],
        queryFn: async () => {
            const snapshot = await getDocs(collection(db, 'clubs'));
            return snapshot.docs.length;
        },
    });
}
```

### Pattern 4: Combination with Auth (React Query + Redux)

```ts
import {useQuery} from '@tanstack/react-query';
import {collection, query, where, getDocs} from 'firebase/firestore';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {db} from '@/firebase/firebase';

export function useMyClubs() {
    const user = useAppSelector(selectUser);

    return useQuery({
        queryKey: ['clubs', 'my', user?.uid],
        queryFn: async () => {
            const q = query(collection(db, 'clubs'), where('ownerId', '==', user?.uid));
            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({id: doc.id, ...doc.data()}));
        },
        enabled: !!user, // Only fetch when user is authenticated
    });
}
```

## Mutation Patterns

### Pattern: Firestore Create/Update with Invalidation

```ts
import {useSetDocumentMutation} from '@tanstack-query-firebase/react/firestore';
import {doc} from 'firebase/firestore';
import {useQueryClient} from '@tanstack/react-query';
import {db} from '@/firebase/firebase';

export function useUpdateClub(clubId: string) {
    const queryClient = useQueryClient();
    const clubRef = doc(db, 'clubs', clubId);

    return useSetDocumentMutation(clubRef, {
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: ['clubs']});
        },
    });
}
```

### Pattern: Optimistic Update

```ts
export function useUpdateClubOptimistic(clubId: string) {
    const queryClient = useQueryClient();
    const clubRef = doc(db, 'clubs', clubId);

    return useSetDocumentMutation(clubRef, {
        onMutate: async (newData) => {
            await queryClient.cancelQueries({queryKey: ['clubs', clubId]});
            const previous = queryClient.getQueryData(['clubs', clubId]);
            queryClient.setQueryData(['clubs', clubId], newData);
            return {previous};
        },
        onError: (_err, _new, context) => {
            if (context?.previous) {
                queryClient.setQueryData(['clubs', clubId], context.previous);
            }
        },
        onSettled: () => {
            queryClient.invalidateQueries({queryKey: ['clubs']});
        },
    });
}
```

## Query Key Convention

Use hierarchical query keys to enable precise cache invalidation:

```
['clubs']                    → all clubs
['clubs', clubId]            → single club
['clubs', clubId, 'staff']   → staff of a club
['events']                   → all events
['events', eventId]          → single event
['events', eventId, 'floor'] → floor plan of an event
```

## Error Handling

- React Query provides `isError`, `error`, `isPending` states automatically
- The service layer should still map Firebase errors to human-readable messages
- Use `onError` in mutations for side effects (toast notifications, logging)
- Use `throwOnError` for queries only when necessary

## Testing

Mock React Query hooks in tests:

```ts
vi.mock('@tanstack/react-query', async () => {
    const actual = await vi.importActual('@tanstack/react-query');
    return {
        ...actual,
        useQuery: vi.fn().mockReturnValue({
            data: [],
            isPending: false,
            isError: false,
            error: null,
        }),
    };
});
```

For integration tests, wrap with a test QueryClientProvider:

```ts
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

function createTestQueryClient() {
    return new QueryClient({
        defaultOptions: {
            queries: {retry: false},
        },
    });
}

function renderWithProviders(ui: ReactElement) {
    const testQueryClient = createTestQueryClient();
    return render(
        <QueryClientProvider client={testQueryClient}>
            {ui}
        </QueryClientProvider>
    );
}
```

## Non-Negotiable Rules

1. **Never** import Firebase SDK directly in components — always use a custom hook that wraps useQuery/useMutation
2. **Never** put Firestore data in Redux — server state belongs in TanStack Query cache
3. **Always** use query keys that enable hierarchical invalidation
4. **Always** call `queryClient.invalidateQueries` in `onSuccess`/`onSettled` of mutations
5. **Never** use `any` types — always type document data with interfaces
