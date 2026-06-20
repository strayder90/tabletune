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
| Server data  | **TanStack Query**       | venues, events, users, reservations    |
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

export function useVenue(venueId: string) {
    const venueRef = doc(db, 'venues', venueId);

    return useDocumentQuery(venueRef, {
        queryKey: ['venues', venueId],
        staleTime: 5 * 60 * 1000,
    });
}
```

### Pattern 2: Firestore Collection (list with filters)

```ts
import {useCollectionQuery} from '@tanstack-query-firebase/react/firestore';
import {collection, query, where} from 'firebase/firestore';
import {db} from '@/firebase/firebase';

export function useActiveVenues(activeOnly: boolean = true) {
    const venuesRef = collection(db, 'venues');

    const venuesQuery = activeOnly
        ? query(venuesRef, where('active', '==', true))
        : venuesRef;

    return useCollectionQuery(venuesQuery, {
        queryKey: ['venues', 'active', activeOnly],
    });
}
```

### Pattern 3: Raw useQuery (for custom Firestore logic)

```ts
import {useQuery} from '@tanstack/react-query';
import {collection, getDocs} from 'firebase/firestore';
import {db} from '@/firebase/firebase';

export function useVenueStats() {
    return useQuery({
        queryKey: ['venues', 'stats'],
        queryFn: async () => {
            const snapshot = await getDocs(collection(db, 'venues'));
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

export function useMyVenues() {
    const user = useAppSelector(selectUser);

    return useQuery({
        queryKey: ['venues', 'my', user?.uid],
        queryFn: async () => {
            const q = query(collection(db, 'venues'), where('ownerId', '==', user?.uid));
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

export function useUpdateVenue(venueId: string) {
    const queryClient = useQueryClient();
    const venueRef = doc(db, 'venues', venueId);

    return useSetDocumentMutation(venueRef, {
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: ['venues']});
        },
    });
}
```

### Pattern: Optimistic Update

```ts
export function useUpdateVenueOptimistic(venueId: string) {
    const queryClient = useQueryClient();
    const venueRef = doc(db, 'venues', venueId);

    return useSetDocumentMutation(venueRef, {
        onMutate: async (newData) => {
            await queryClient.cancelQueries({queryKey: ['venues', venueId]});
            const previous = queryClient.getQueryData(['venues', venueId]);
            queryClient.setQueryData(['venues', venueId], newData);
            return {previous};
        },
        onError: (_err, _new, context) => {
            if (context?.previous) {
                queryClient.setQueryData(['venues', venueId], context.previous);
            }
        },
        onSettled: () => {
            queryClient.invalidateQueries({queryKey: ['venues']});
        },
    });
}
```

## Query Key Convention

Use hierarchical query keys to enable precise cache invalidation:

```
['venues']                    → all venues
['venues', venueId]            → single venue
['venues', venueId, 'users']   → users of a venue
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
