# Page: Tables

> Last verified: 2026-11-21 (full docs↔code audit)

## Purpose

The Tables surface is the operator's inventory of events and their table layouts. It has two routed pages:

- **Tables** — pick an event, then open its table-management view.
- **EventAllTablesPage** — inspect and manage one event's tables in a list or on the event's floor plan.

Both routes are protected by `AuthorizationGuard → DashboardGuard → DashboardLayout → PermissionGuard(tables READ)`.

## Routes

| Route                                                | Page                 | Gate                       |
|------------------------------------------------------|----------------------|----------------------------|
| `/operations/tables`                                 | `TablesPage`         | `tables` READ              |
| `/operations/tables/events/:eventId/manage`          | `EventAllTablesPage` | `tables` READ              |

The canonical route/guard table lives in [Documentation Index](../index.md#routes).

## Page: TablesPage

### Data

| Input             | Hook                              | Purpose                                                                 |
|-------------------|-----------------------------------|-------------------------------------------------------------------------|
| Active venue/org  | `useActiveVenue`                  | Resolves `venueId`, `organizationId`, venue names, and retryable errors |
| Events            | `useEventsByVenue`                | Event cards for the active venue                                        |
| Floor maps        | `useFloorMapsByVenue`             | "Floor map: Yes/No" badge on each event card                            |

The org-scoped event query waits until `activeOrgId` resolves. `venuesResolved` distinguishes a legitimate "no venues"
answer from a still-pending org lookup; a failed venue read gets a retryable `ErrorState` instead of the empty state.

### Filtering

| Tab label         | Actual filter                                                                 |
|-------------------|-------------------------------------------------------------------------------|
| `Upcoming`        | `event.isActive === true` (the active-event list)                             |
| `Upcoming Events` | `startDate >= today`, handling both ISO and legacy `DD/MM/YYYY` date prefixes |

Search is case-insensitive on event name. Results are sorted by `startDate` ascending. The two search fields are
responsive: full-width on `xs`, 300px from `sm` up.

### Layout and states

- `PageShell` + `PageHeader` ("Tables", helper "Pick an event to manage it's tables.") + `PageScrollArea`.
- Mobile: one card per event with date, time, venue, status chip, and floor-map badge.
- Desktop: `EventsTable`.
- Selecting an event navigates to `/operations/tables/events/:eventId/manage`.
- Dedicated states: venue error with retry, event query error with retry, loading header + spinner, no-active-events
  info banner, and centered empty state.

## Page: EventAllTablesPage

### Data

| Input              | Source                                                       | Purpose                                                    |
|--------------------|--------------------------------------------------------------|------------------------------------------------------------|
| Event              | `useEvent(eventId)`                                          | Venue/org, floor-map snapshot, display name                |
| Floor map snapshot | `useEventFloorMap(event.floorMapSnapshotId)`                 | Resolves `floorMapId` (`originalFloorMapId` preferred)     |
| Tables             | `useTablesByFloorMap(venueId, floorMapId)`                   | Table cards and canvas shapes                              |
| Reservations       | `useReservationsByEvent(eventId, organizationId)`            | Derived table status + reservation/guest lookups           |
| Guests / users     | `useGuestsByOrganization`, `useUsersByOrganization`          | Detail-modal guest profiles and creator names              |
| Table status       | `useTableStatusMap(reservations)`                            | Per-event status derived from active reservations          |

Stats count only canvas-visible tables (`getOnFloorMapTables`); the list below still includes off-canvas tables as an
assignment inventory.

### Tabs and controls

| Tab          | Behavior                                                                                          |
|--------------|---------------------------------------------------------------------------------------------------|
| `Table List` | Guest search, grid/list switch, four clickable stat filters, label-sorted `TableCard` grid/stack  |
| `Floor Plan` | Shared `FloorCanvas` with `previewMode`, `tableClickable`, no grid, and zoom/recenter controls    |

The sort menu offers "Table Number / Status / Capacity" but currently only closes; the list is always sorted by table
label with numeric collation.

Clicking a table card switches to the Floor Plan tab and highlights that table. Clicking a table on the canvas opens
the appropriate reservation surface.

### Reservation surfaces

| Table state                  | Surface                                                                                                 |
|------------------------------|---------------------------------------------------------------------------------------------------------|
| Reserved or occupied         | `ReservationDetailModal` for every role; Edit / Check In only when `reservations` UPDATE is held        |
| Free                         | `ReservationFormDialog`; `readOnly` when the operator lacks CREATE (or UPDATE for a stale existing doc) |

- The detail modal holds the reservation **id**, not a snapshot, so Check In is reflected in the still-open modal.
- Detail → edit → back is local state on this page (there is no `:tableId` route segment). Closing the form returns to
  the bare floor plan without reopening the detail modal.
- At most one dialog is open at a time. A reserved-table click is deliberately not a toggle so the highlight cannot
  disappear behind an open detail modal.
- `hideFloorPlanAction` is set because the user is already on the floor view.

`reservations` bits gate **writes only**. Reservation reads and guest names stay org-scoped and ungated by design; adding
a mask gate to `get`/`list` is a product/security decision, not a bug fix.

### States

- Event error: "Event not found" with Back to Events.
- Loading: fixed page header + spinner.
- No floor map: "No Floor Map Assigned" in both tabs.
- No tables / no filter matches: dedicated empty states.
- Floor-map data loading: spinner inside the Floor Plan tab.

## Source Map

| File                                                            | Purpose                                      |
|-----------------------------------------------------------------|----------------------------------------------|
| `src/modules/tables/pages/TablesPage.tsx`                       | Event picker page                            |
| `src/modules/tables/pages/EventAllTablesPage.tsx`               | Per-event list + floor-plan management page  |
| `src/modules/tables/components/EventsTable.tsx`                 | Desktop event table                          |
| `src/modules/tables/components/TableCard.tsx`                   | Shared table summary card                    |
| `src/modules/floorEditor/components/FloorCanvas.tsx`            | Preview canvas used by the Floor Plan tab    |
| `src/modules/reservations/components/ReservationDetailModal.tsx`| Shared read-only reservation dialog          |
| `src/modules/floorEditor/components/ReservationFormDialog.tsx`  | Shared create/edit reservation dialog        |

## Related Docs

- [Floor Canvas](floor-canvas.md) — canvas behavior and current implementation scope.
- [Event Floor](event-floor.md) — the other routed floor view (`/operations/events/…`).
- [Reservations](reservations.md) — reservation detail/form semantics.
- [Roles & Permissions](permissions.md) — resource/capability gates.
- [Stack: Routing](../stack/routing.md) — route tree and guard hierarchy.
