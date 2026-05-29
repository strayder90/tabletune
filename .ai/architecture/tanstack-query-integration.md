# TanStack Query Integration

> How TanStack Query is integrated with Firestore in Table Tune.

## Decision

See ADR-006 in `.ai/context/decisions.md` for the full decision record.

**Rationale:** At scale (1000+ clubs, 10000+ staff), Redux thunks for every Firestore query create excessive boilerplate, no cache deduplication, and complex real-time subscription management. TanStack Query provides automatic caching, deduplication, stale-while-revalidate, and Firestore-native hooks.

## State Separation

```
┌───────────────────────┐     ┌──────────────────────┐
│   Redux (client state)│     │  TanStack Query      │
│   ─────────────────── │     │  (server state)      │
│                       │     │                      │
│   • user/auth         │     │  • clubs collection  │
│   • isAuthenticated   │     │  • staff collection  │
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
  → Custom Hook (e.g., useClubs)
    → useCollectionQuery / useDocumentQuery (TanStack Query Firebase)
      → Firestore collection/doc reference (created via Firebase SDK)
        → Firebase SDK (getDocs, onSnapshot, doc, query)
```

### Mutation Flow

```
Component/Page
  → Custom Hook (e.g., useCreateClub)
    → useSetDocumentMutation (TanStack Query Firebase)
      → onSuccess: queryClient.invalidateQueries(['clubs'])
        → Refetches all club queries automatically
```

### Combined Auth + Data Flow

```
Component/Page
  → Custom Hook (e.g., useMyClubs)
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
['clubs']                    → all clubs
['clubs', clubId]            → single club
['clubs', clubId, 'staff']   → staff of a club
['events']                   → all events
['events', eventId]          → single event
['events', eventId, 'floor'] → floor plan of an event
```

## References

- `.ai/skills/tanstack-query/SKILL.md` — Usage patterns and code examples
- `.ai/architecture/state-management.md` — Updated state location rules
- `.ai/rules/state-rules.md` — Rules for state domain boundaries
- `src/utils/react-query/` — QueryClient config and example hooks
