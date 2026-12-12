# Tables

## Purpose

This page describes table listings and per-event table management. It is written for developers working with table geometry and status derivation, and for reviewers checking that status is not stored on table documents.

## Overview

`TablesPage` lists structural tables for the selected venue; `EventAllTablesPage` shows tables for a specific event. `Table` documents are pure structural objects with no status field; status is derived from active reservations.

| Route | Page |
|---|---|
| `operations/tables` | `TablesPage` (`tables:READ`) |
| `operations/tables/events/:eventId/manage` | `EventAllTablesPage` (`tables:READ`) |

## Architecture

`deriveTableStatusMap` maps reservations to `free`, `reserved`, or `occupied` with precedence `free < reserved < occupied`. `useTableStatusMap` memoizes the result and is shared by the floor preview, `EventAllTablesPage`, and `EventFloorPage`. `EventAllTablesPage` defaults its Table List stat-card filter to `Reserved` and renders cards in `Reserved`, `Available`, `Occupied`, `Total` order; clicking an active non-Total card returns to `Total`/all tables. A card-opened table remains the visual highlight target while map clicks/taps continue opening the clicked table's reservation surface; an empty-floor click/tap clears the card-origin highlight. The page has no `All Tables (N)`/sort row and no floor zoom pill; Re-center lives in the ready/loading headers as `aria-label='recenter floor map'` (`CenterFocusStrong` → `fitToScreen`). The grid/list toggle is hidden below `sm`; the guest search stays full width. Selected canvas tables use the shared red `TableShape` highlight.

`TableCard`'s responsive reservation-detail layout, presentation-only table labels, and date formatting are documented in [Pages: Tables](../../pages/tables.md).

## Implementation Details

1. **Entry point:** `operations/tables` renders `TablesPage`; `operations/tables/events/:eventId/manage` renders `EventAllTablesPage`.
2. **Components:** `EventsTable`, `TableCard`.
3. **Hooks / state:** `useTablesByVenue`, `useTableStatusMap`, Redux `selectSelectedVenueId`; query keys `tableKeys`, `reservationKeys`.
4. **Services called:** `src/services/tables.ts` (`getTable`, `getTablesByVenue`, `getTablesByFloorMap`, `createTable`, `updateTable`, `deleteTable`), `src/services/reservations.ts` for status source.
5. **Collections accessed:** `tables`, `reservations`, and `events` for event-scoped views.
6. **Authorization checks:** `PermissionGuard` gates tables READ; rules require `can('tables', action)` plus venue-in-org checks for writes.
7. **Post-success behaviour:** Mutations invalidate `tableKeys`; status updates follow reservation writes rather than table writes.
8. **Error handling:** `FirestoreServiceError` from services is surfaced through app error components; `STATUS_STYLE` drives status presentation.

## Source Code References

- `src/modules/tables/pages/TablesPage.tsx` (`TablesPage`)
- `src/modules/tables/pages/EventAllTablesPage.tsx` (`EventAllTablesPage`)
- `src/modules/floorEditor/components/FloorCanvas.tsx` (`FloorCanvas`) and `src/modules/floorEditor/components/TableLayer.tsx` (`TableLayer`)
- `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`)
- `src/hooks/useTableStatusMap.ts` (`useTableStatusMap`)
- `src/services/tables.ts` (`getTablesByVenue`)

## Dependencies and Relationships

Tables are placed by the [Floor Editor](../07-features/floor-editor.md) and assigned by [Reservations](../07-features/reservations.md). Status rules are recorded in [Data Lifecycle](../05-data-model/data-lifecycle.md). External reference is [Pages: Tables](../../pages/tables.md).

## Important Considerations

- There is no `status`, `currentReservationId`, or event-specific field on `Table` documents.
- `reserved` covers `waiting|pending|confirmed`; `occupied` covers `arrived|checked_in`; terminal states leave the table free.
- Status can only upgrade from free to reserved to occupied within a derivation pass.
- The `tables(venueId,status)` index references a field absent from the current model (index drift).

## Related Documentation

- [Pages: Tables](../../pages/tables.md)
- [Reservations](../07-features/reservations.md)
- [Data Lifecycle](../05-data-model/data-lifecycle.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Table listing, event views, and derived status semantics.
> **Verified against:** `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`), `src/services/tables.ts` (`getTablesByVenue`)
> **Not covered / gaps:** Concurrency under simultaneous assignment is UNKNOWN.
