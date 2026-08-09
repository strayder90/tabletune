# TanStack Query Skill

> TanStack Query v5 patterns for Table Tune.
>
> **PRODUCTION PATTERN:** all Firestore reads/writes use raw `useQuery`/`useMutation` from `@tanstack/react-query`, with `queryFn`/`mutationFn` calling the service layer (`src/services/*` — named exports like `getEventsByVenue`, `updateReservation`). Hooks live in `src/hooks/*.hooks.ts` (shared) or `@modules/<feature>/hooks/`.
>
> **LEGACY:** `@tanstack-query-firebase/react` is installed and its `useFirestore*` wrappers exist in `src/utils/react-query/` (`useFirestoreCollection`, `useFirestoreDocument`, `useFirestoreMutation`) but they are **imported by nothing** — do not use them in new code.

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
import {useQuery} from '@tanstack/react-query';
import {getVenue} from '@/services/venues';

export function useVenue(venueId: string) {
    return useQuery({
        queryKey: ['venues', venueId],
        queryFn: () => getVenue(venueId),
        staleTime: 5 * 60 * 1000,
        enabled: !!venueId,
    });
}
```

### Pattern 2: Firestore Collection (list with filters)

```ts
import {useQuery} from '@tanstack/react-query';
import {getVenuesByOwner} from '@/services/venues';

export function useVenuesByOwner(ownerId: string | undefined) {
    return useQuery({
        queryKey: ['venues', 'owner', ownerId],
        queryFn: () => getVenuesByOwner(ownerId!),
        staleTime: 5 * 60 * 1000,
        enabled: !!ownerId,
    });
}
```

### Pattern 3: Polling (live views — dashboard live feed)

```ts
import {useQuery} from '@tanstack/react-query';
import {getEventsByVenue} from '@/services/events';

export function useEventsByVenue(venueId: string | undefined, options?: {refetchInterval?: number}) {
    return useQuery({
        queryKey: ['events', 'venue', venueId],
        queryFn: () => getEventsByVenue(venueId!),
        staleTime: 5 * 60 * 1000,
        enabled: !!venueId,
        refetchInterval: options?.refetchInterval,
    });
}
```

The dashboard polls events, floor map (snapshot + direct dual-path), reservations, tables, and guests every `DASHBOARD_POLL_INTERVAL_MS = 30_000`. Full contract: `.ai/context/dashboard-data-contract.md`.

### Pattern 4: Combination with Auth (React Query + Redux)

```ts
import {useQuery} from '@tanstack/react-query';
import {getVenuesByOwner} from '@/services/venues';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';

export function useMyVenues() {
    const user = useAppSelector(selectUser);

    return useQuery({
        queryKey: ['venues', 'my', user?.uid],
        queryFn: () => getVenuesByOwner(user!.uid),
        enabled: !!user, // Only fetch when user is authenticated
    });
}
```

## Mutation Patterns

### Pattern: Firestore Create/Update with Invalidation

```ts
import {useMutation, useQueryClient} from '@tanstack/react-query';
import {updateVenue} from '@/services/venues';

export function useUpdateVenue(venueId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (data) => updateVenue(venueId, data),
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

    return useMutation({
        mutationFn: (newData) => venuesService.update(venueId, newData),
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

```tsx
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
