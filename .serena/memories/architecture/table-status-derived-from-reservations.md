# Cross-Event Table Status Contamination — Fixed

## Problem
Reservation state (`status`, `currentReservationId`) was stored directly on reusable `tables` collection documents. Tables are shared across all events using the same floor map. A reservation on Event A would mark the table as `reserved` on its Firestore doc, causing Event B to see the table as reserved despite having no reservation for it.

## Solution
**Table status is now derived from reservation documents per event**, not read from the table doc.

### Data Model
- `Table.status` field on the document: **no longer written by reservation operations**. Only used for manual "out of service" marking (non-standard status values).
- `Table.currentReservationId` field: **no longer written by reservation operations**.
- Table visual state in event context: computed in-memory via `deriveTableStatusMap()` from `reservations where eventId == currentEventId`.

### Changed Files

| File | Change |
|---|---|
| `src/services/reservations.ts` | `createReservationWithTableAssignment` no longer batch-writes table doc. Delegates to `createReservation`. `updateReservationWithTableSync` no longer batch-writes table doc. Delegates to `updateReservation`. Removed dead helpers `reservationStatusToTableStatus`, `shouldClearTableReservation`. Removed `writeBatch` import. |
| `src/hooks/reservations.hooks.ts` | `useCreateReservationWithTableAssignment` simplified: input is now `CreateReservationInput` (not `{data, tableId, tableStatus}`). Removed `tableKeys` cache invalidation. `useUpdateReservationWithTableSync` simplified: input is now `{reservationId, status}` (no `tableId`). Removed `tableKeys` import. |
| `src/modules/floorEditor/ReservationFormDialog.tsx` | Removed `updateTable` mutation on edit (was writing `status` + `currentReservationId` to table doc). Simplified create path call. Removed `useTable`, `useUpdateTable` hooks. Edit form `tableStatus` now derived from reservation status (not table doc). |
| `src/modules/floorEditor/utils/tableUtils.ts` | Added `deriveTableStatusMap(reservations)` utility. Maps `pending/confirmed → reserved`, `arrived/checked_in → occupied`. |
| `src/modules/floorEditor/types.ts` | Added optional `tableStatusOverride` to `FloorCanvasProps`, `TableLayerProps`. Added `statusOverride` to `TableShapeProps`. |
| `src/modules/floorEditor/FloorCanvas.tsx` | Passes `tableStatusOverride` through to `TableLayer`. |
| `src/modules/floorEditor/TableLayer.tsx` | Passes `tableStatusOverride` per-table as `statusOverride` to `TableShape`. |
| `src/modules/floorEditor/TableShape.tsx` | Uses `statusOverride` (derived) when present, falls back to `table.status`. |
| `src/modules/floorEditor/EventFloorPage.tsx` | Computes `tableStatusOverride` from `useReservationsByEvent`, passes to `FloorCanvas`. |
| `src/modules/tables/EventAllTablesPage.tsx` | Stats/filters now use `tableStatusOverride` derived from reservations. Imports `deriveTableStatusMap`. |
| `src/modules/tables/TableCard.tsx` | Accepts `statusOverride` prop. Uses `effectiveStatus` (override ?? `table.status`) for display. |

### Verification
- **1662 tests all pass** (122 test files)
- **TypeScript**: 0 errors (`tsc --noEmit`)
- **Lint**: 0 errors, 9 stylistic warnings
