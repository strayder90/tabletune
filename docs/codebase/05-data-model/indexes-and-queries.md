# Indexes and Queries

## Purpose

This page records composite-index coverage and the query-key conventions used for Firestore reads. It is written for developers adding queries and for reviewers checking index/model consistency.

## Overview

`.config/firebase/firestore.indexes.json` declares 35 composite indexes, and exempts large fields that nothing queries from indexing, such as `reservationTableLocks.entries` and the two maps of `payments/~summary`. Reads are cached by TanStack Query under hierarchical keys from `src/hooks/queryKeys.ts`, so mutations invalidate a precise subtree.

| Collection group | Index count |
|---|---|
| `reservations` | 12 |
| `events`, `floorMaps` | 5 each |
| `eventFloorMaps` | 4 |
| `tables`, `activity_logs`, `operations_feed` | 2 each |
| `roles`, `guestProfiles`, `users` | 1 each |

## Architecture

Query key factories root at the collection name and expose `byVenue`, `byEvent`, `byOrganization`, and `detail` variants. `queryClient` uses `staleTime` of five minutes, `gcTime` of thirty minutes, one retry, and refetch on window focus. Mutations call `invalidateQueries` with the relevant key subtree after a successful write.

## Implementation Details

Representative indexes:

- `reservations(organizationId, venueId, serviceDate)` and `reservations(organizationId, venueId, date)` support date-range schedule reads for service and legacy event bookings.
- `reservations(organizationId, venueId, createdAt, eventId)` lets Reports read only the event bookings of the chosen period.
- `reservations(organizationId, venueId, createdAt)` does the same with restaurant bookings among them. Reports use it until the index above is built.
- If Firestore reports a failed precondition for a schedule, service or Reports range query, the client falls back to a tenant-scoped read and filters the venue and dates locally. This also supports the floor's scheduled-booking selector. Deploy the indexes to keep reads bounded by date.

- `events(venueId ASC, dateIso DESC)` and `events(venueId, status, dateIso DESC)`
- `tables(venueId, status)`
- `floorMaps(venueId, activeMap)`
- `reservations(organizationId, eventId, status)`
- `guestProfiles(organizationId, phoneNumber)`
- `activity_logs(venueId, createdAt DESC)`
- `roles(type, organizationId)`
- `users(organizationId, isActive)`
- `operations_feed(venueId, status, createdAt DESC)` (Planned collection)

Index/model drift is recorded: `events.dateIso` and `roles.type` are absent from the current TypeScript model, and `operations_feed` has no code. Which of the indexes are actively used, and which are redundant, is NOT VERIFIED.

## Source Code References

- `.config/firebase/firestore.indexes.json`
- `src/hooks/queryKeys.ts` (`eventKeys`, `reservationKeys`, `guestKeys`, `roleKeys`)
- `src/utils/react-query/queryClient.ts` (`queryClient`)
- `src/utils/react-query/QueryProvider.tsx` (`QueryProvider`)

## Dependencies and Relationships

Index coverage relates to [Database Schema](../05-data-model/database-schema.md) and query consumers in [Backend Overview](../04-backend/backend-overview.md). Client caching is described in [TanStack Query State](../../stack/tanstack-query.md). The external reference is [Firestore Indexes Visual](../../architecture/firestore-indexes-visual.md).

## Important Considerations

- `guestKeys.all` uses `['guest_profiles']` while the collection is `guestProfiles`; this is a cache-key naming trap, not a data-path bug. `guestKeys.byOrganizationWithPhone` uses a `'phoneNumber'` segment and the dedup query filters `phoneNumber`, never the legacy `phone` field.
- Older docs claiming 18 indexes are stale; the JSON file is the source.
- Three index groups reference fields or a collection not present in current code; treat as drift rather than live query requirements.
- No query-to-index coverage audit was performed; redundant indexes are NOT VERIFIED.

## Related Documentation

- [Firestore Indexes Visual](../../architecture/firestore-indexes-visual.md)
- [TanStack Query State](../../stack/tanstack-query.md)
- [Database Schema](../05-data-model/database-schema.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Declared composite indexes, query keys, and client cache settings.
> **Verified against:** `.config/firebase/firestore.indexes.json`, `src/hooks/queryKeys.ts` (`guestKeys`)
> **Not covered / gaps:** Index usage and redundancy are NOT VERIFIED; `operations_feed` is Planned.
