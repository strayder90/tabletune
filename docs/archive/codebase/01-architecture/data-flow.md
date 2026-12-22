# Data Flow

## Purpose
Answers how data moves from the UI through hooks and services to Firestore and back into the cache. Audience: engineers tracing reads, writes, and refresh behavior.

## Overview
Reads flow from a page through a TanStack Query hook and a service function to Firestore; results are cached under hierarchical keys. Writes call a service, then invalidate the relevant key root. Dashboard and floor preview refresh by 30-second polling rather than subscriptions.

| Flow | Path |
|---|---|
| Read | Page → query hook → service → Firestore → cache → render |
| Write | Component → mutation hook → service → Firestore → `invalidateQueries` |
| Refresh | Polling timer → query hook refetch → cache update |
| Authorization | Guard/gate → permission check → Firestore rules on access |

## Architecture
`src/hooks/queryKeys.ts` defines factory roots such as `['events']`, `['reservations']`, and `['roles']`. `src/utils/react-query/queryClient.ts` (`queryClient`) configures caching defaults. Services in `src/services/` are the only Firestore callers; `src/services/errors.ts` (`FirestoreServiceError`) normalizes failures.

### Diagram D10 Important App Data Flows

```mermaid
flowchart LR
    P["Page Component"] --> H["Query Hook"]
    H --> C["Query Cache"]
    H --> S["Service Function"]
    S --> F["Firestore Collection"]
    F --> G["Security Rules"]
    F --> R["Query Result"]
    R --> C
    M["Mutation Hook"] --> S
    M --> I["Invalidate Queries"]
    I --> C
    T["Polling Timer"] --> H
```

## Implementation Details
- Query defaults: `staleTime` 5 minutes, `gcTime` 30 minutes, `retry: 1`, `refetchOnWindowFocus: true` in `src/utils/react-query/queryClient.ts` (`queryClient`).
- Event queries accept a `refetchInterval` option for dashboard polling; cadence is `src/modules/dashboard/utils/dashboardOverview.ts` (`DASHBOARD_POLL_INTERVAL_MS` = 30,000 ms).
- Mutations call `useQueryClient().invalidateQueries` with hierarchical keys (for example `activityLogKeys`, `eventKeys`).
- Derived data such as table status is computed in memory by `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`) over cached reservations.
- Snapshot writes batch an event and an immutable `eventFloorMaps` document via `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`).

## Source Code References
- `src/hooks/queryKeys.ts` (`eventKeys`) — hierarchical key factories.
- `src/utils/react-query/queryClient.ts` (`queryClient`) — cache defaults.
- `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`) — batched snapshot write.
- `src/modules/dashboard/utils/dashboardOverview.ts` (`DASHBOARD_POLL_INTERVAL_MS`) — polling cadence.

## Dependencies and Relationships
Data flow depends on the patterns in [architectural patterns](architectural-patterns.md) and the layering in [application architecture](application-architecture.md). Read/write security is detailed in [authentication flow](authentication-flow.md) and the parent [system architecture](system-architecture.md).

## Important Considerations
- No `onSnapshot` listeners exist; "live" views are 30-second polling. Documenting them as real-time is inaccurate.
- `guestKeys.all` is `['guest_profiles']` while the collection is `guestProfiles` — a cache-key naming trap only.
- Concurrency behavior under simultaneous table assignment is not verified; no locking beyond batched writes was found.

## Related Documentation
- [Request lifecycle](request-lifecycle.md)
- [Existing TanStack Query guide](../../../stack/tanstack-query.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Current read, write, cache-invalidation, and polling flows.
> **Verified against:** `src/hooks/queryKeys.ts` (`eventKeys`), `src/utils/react-query/queryClient.ts` (`queryClient`)
> **Not covered / gaps:** Concurrency/locking behavior under simultaneous assignment is UNKNOWN.
