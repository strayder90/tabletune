# TanStack Query Integration

> How TanStack Query is integrated with Firestore in Table Tune.

## Decision

See ADR-006 in `.ai/context/decisions.md` for the full decision record.

**Rationale:** At scale (1000+ venues, 10000+ users), Redux thunks for every Firestore query create excessive boilerplate, no cache deduplication, and complex real-time subscription management. TanStack Query provides automatic caching, deduplication, stale-while-revalidate, and Firestore-native hooks.

## State Separation

```
┌───────────────────────┐     ┌──────────────────────┐
│   Redux (client state)│     │  TanStack Query      │
│   ─────────────────── │     │  (server state)      │
│                       │     │                      │
│   • user/auth         │     │  • venues collection  │
│   • isAuthenticated   │     │  • users collection  │
│   • authInitialized   │     │  • events            │
│   • UI toggles        │     │  • reservations      │
│   • theme             │     │  • analytics data    │
└───────────────────────┘     └──────────────────────┘
```

## Provider Placement

QueryProvider is placed after Redux Provider but before ThemeProvider. This ensures:
- React Query hooks can access Redux auth state (e.g., enable/disable queries based on auth)
- MUI theme is available to devtools
- No dependency on BrowserRouter

## Data Flow

### Query Flow

```
Component/Page
  → Custom Hook (e.g., useVenues)
    → useCollectionQuery / useDocumentQuery (TanStack Query Firebase)
      → Firestore collection/doc reference (created via Firebase SDK)
        → Firebase SDK (getDocs, onSnapshot, doc, query)
```

### Mutation Flow

```
Component/Page
  → Custom Hook (e.g., useCreateVenue)
    → useSetDocumentMutation (TanStack Query Firebase)
      → onSuccess: queryClient.invalidateQueries(['venues'])
        → Refetches all venue queries automatically
```

### Combined Auth + Data Flow

```
Component/Page
  → Custom Hook (e.g., useMyVenues)
    → useAppSelector(selectUser)      ← Redux auth state
    → useQuery({ enabled: !!user })   ← TanStack Query (conditional)
      → Service Layer (Firestore)
```

## Package Versions

| Package                          | Version | Purpose                                                             |
|----------------------------------|---------|---------------------------------------------------------------------|
| `@tanstack/react-query`          | ^5.x    | Core query client, hooks, cache                                     |
| `@tanstack-query-firebase/react` | ^2.x    | Firestore-native hooks (useDocumentQuery, useCollectionQuery, etc.) |
| `@tanstack/react-query-devtools` | ^5.x    | Development debugging (not in production)                           |

## QueryClient Defaults (src/utils/react-query/queryClient.ts)

| Option                 | Value      | Rationale                                    |
|------------------------|------------|----------------------------------------------|
| `staleTime`            | 5 minutes  | Firestore data changes infrequently          |
| `gcTime`               | 30 minutes | Keep cache for navigation without refetching |
| `retry`                | 1          | Retry once on transient failures             |
| `refetchOnWindowFocus` | true       | Keep data fresh when user returns            |

## Query Key Convention

```
['venues']                        → all venues
['venues', venueId]               → single venue
['venues', venueId, 'floorMaps']  → floor maps of a venue
['events']                   → all events
['events', eventId]          → single event
['events', eventId, 'floor'] → floor plan of an event
['tables']                   → all tables
['tables', 'venue', venueId] → tables for a venue
['tables', 'floorMap', id]  → tables on a floor map
['tables', tableId]         → single table detail
['reservations']             → all reservations
['reservations', 'event', eventId] → reservations for an event
['reservations', 'venue', venueId] → reservations for a venue
['reservations', reservationId]    → single reservation detail
```

## Cache Invalidation

Reservation mutations invalidate reservation queries ONLY — they do NOT invalidate table queries. Table status for events is derived from reservation documents in-memory, so table cache remains valid across reservation changes.

Table mutations (create/update/delete) invalidate table queries ONLY. They do NOT affect reservation queries.

Event-specific table status is re-derived via `deriveTableStatusMap()` in `useTableStatusMap()` hook whenever reservations refetch.

## References

- `.ai/skills/tanstack-query/SKILL.md` — Usage patterns and code examples
- `.ai/architecture/state-management.md` — Updated state location rules
- `.ai/rules/state-rules.md` — Rules for state domain boundaries
- `src/utils/react-query/` — QueryClient config and example hooks
