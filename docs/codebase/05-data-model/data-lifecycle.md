# Data Lifecycle

## Purpose

This page describes status transitions, single-active invariants, and immutable documents. It is written for developers implementing write flows and for reviewers checking state consistency.

## Overview

Lifecycle state lives on documents, not in UI state: events and reservations carry status enums, tables derive status from reservations, and two collections are immutable or append-only. "Live" views listen to Firestore snapshots.

| Document | Lifecycle mechanism |
|---|---|
| `events` | `status` enum with activation/deactivation batch writes |
| `reservations` | Status enum plus table-assignment sync helpers |
| `tables` | Status derived from active reservations |
| `eventFloorMaps` | Immutable snapshot |
| `activity_logs` | Append-only audit entry |
| `registrationRequests` | Created as `pending` by the public website, then handled by a super admin |
| `supportMessages` | Created as `new`, marked `done` and deleted by a super admin, also together with the organization. Deleting a user leaves them |
| `payments` | Entries are added and removed by a super admin. They stay when the customer is deleted, with the name and email of the owner |
| `organizations` | Deleted by a super admin with everything in them, see [Delete a customer](../../pages/administration.md#delete-a-customer) |

## Architecture

Services own transitions: `useEventsCrud` and `setActiveEvent` manage events; reservation service helpers manage booking state; `deriveTableStatusMap` computes table status from reservations. Changes reach open views through the listeners in `src/services/liveReads.ts`.

## Implementation Details

- `EventStatus` is `draft|confirmed|completed|cancelled`. `setActiveEvent` batch-activates the target as `confirmed`, stores `previousStatus`, and deactivates other venue events by restoring `previousStatus || 'draft'`.
- `ReservationStatus` has eight values; `ACTIVE_RESERVATION_STATUSES` in `src/services/reservations.ts:34` is `pending, confirmed, arrived, checked_in, waiting`.
- `moveReservationToWaitingList()` hardcodes `status: 'waiting'` and `tableId: null`.
- `deriveTableStatusMap` maps `waiting|pending|confirmed` to `reserved`, `arrived|checked_in` to `occupied`, and leaves `cancelled|no_show|completed` free, with precedence `free < reserved < occupied`.
- `eventFloorMaps` snapshots are immutable (`update: false` in rules); `originalFloorMapVersion` uses `Date.now()`.
- `activity_logs` are append-only (`update: false`); only super admins may delete.
- `setActiveFloorMap` ensures one active map per venue: a transaction reads all floors of the venue, sets the chosen one and switches the others off.

## Source Code References

- `src/services/events.ts` (`setActiveEvent`)
- `src/services/reservations.ts` (`ACTIVE_RESERVATION_STATUSES`, `moveReservationToWaitingList`)
- `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`)
- `src/services/liveReads.ts` (live reads)
- `src/modules/events/hooks/useEventsCrud.ts` (`useEventsCrud`)

## Dependencies and Relationships

Lifecycle reads are cached and invalidated by the query keys in [Indexes and Queries](../05-data-model/indexes-and-queries.md). Table status derivation is consumed by [Tables](../../pages/tables.md) and [Floor Editor](../../pages/floor-canvas.md). External background is in [ADR decisions](../../../.ai/context/decisions.md).

## Important Considerations

- Only events, floor maps, tables and reservations are live (see [Live reads](../../pages/tanstack-query-hooks.md#live-reads-uselivequery)).
- `EventFloorMap.originalFloorMapVersion` uses `Date.now()` rather than a version counter, so version semantics are weak.
- No transaction or optimistic-locking mechanism was found beyond batch writes in snapshot and activation flows; runtime behaviour under concurrent assignment is UNKNOWN.
- The `ReservationFormDialog` uses table-status UX values (`free|reserved|occupied`) mapped to lifecycle statuses on write.

## Related Documentation

- [ADR Decisions](../../../.ai/context/decisions.md)
- [Events](../../pages/events.md)
- [Indexes and Queries](../05-data-model/indexes-and-queries.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Event, reservation, table, snapshot, and audit-log lifecycle behaviour.
> **Verified against:** `src/services/events.ts` (`setActiveEvent`), `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`)
> **Not covered / gaps:** Concurrency behaviour under simultaneous assignment is UNKNOWN.
