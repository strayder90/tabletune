# Page: Tables

> Last verified: 2026-12-12 (Upcoming excludes
> active events. Earlier full docs↔code audit: 2026-11-21.)
> 2026-11-29 additive: the EventAllTablesPage stat cards render `Reserved` → `Available` → `Occupied` →
> `Total`, with `Reserved` selected on first load; the `All Tables (N)` / sort row and the on-screen zoom pill are
> removed, and Re-center lives in the page header.
> 2026-11-29 additive check: the two responsive Tables fields and the EventAllTablesPage guest field now share the
> `Clear search` end adornment; no field/control count changed.
> 2026-11-29 additive check: the Table List tab paginates `TableCard`s at 10 per page in both grid and list modes with a
> centered `Event tables pagination` control; the Floor Plan tab, counts and search stay unchanged.
> 2026-11-29 additive check: clicking an active status card returns to the all-tables view (`Total` stays active
> when re-clicked); the default `Reserved` filter therefore starts an event with tables but no reserved tables on the
> "No tables match the filter" state. Wheel/touch canvas gestures remain unchanged.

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
| `Active`          | The running event, otherwise the next one (`selectCurrentEvent`)              |
| `Upcoming`        | The other events that have not ended yet (`getEventPhase`); an unreadable date counts as ended |

Search is case-insensitive on event name. Results are sorted by `startDate` ascending. The two search fields are
responsive: full-width on `xs`, 300px from `sm` up.

Both responsive fields in `src/modules/tables/pages/TablesPage.tsx` (`data-testid='search-mobile'`, shown on `xs`,
and `data-testid='search-desktop'`, shown from `sm`) now use `renderClearSearchAdornment` from
`src/utils/mui/clearSearchAdornment.tsx` in their existing `slotProps.input.endAdornment`. Each shows one native
`IconButton` named `Clear search` only when its shared `searchQuery !== ''`; whitespace-only text is non-empty, clears
the shared value to exactly `''`, and makes both buttons disappear. The clear target is 44×44px below `sm` and about
24×24px from `sm`; clearing either viewport's field clears the other because both fields share one state. The start
search icon, filter predicate, and sorting are unchanged.

**No control-count or contract change:** there are still exactly two mounted responsive fields (one visible per
breakpoint). Their `data-testid`s, placeholders, labels, and `display` rules (`xs: flex`/`sm: none` and
`xs: none`/`sm: flex`) are unchanged; no new field, button test id, layout rule, normalization, or debounce was added.

### Layout and states

- `PageShell` + `PageHeader` ("Tables", helper "Pick an event to manage it's tables.") + `PageScrollArea`.
- Mobile: one card per event with date, time, venue, status chip, and floor-map badge.
- Desktop: `EventsTable` on the shared `DataTable` (Venue shows from 900px), with the number of events below it.
- Selecting an event navigates to `/operations/tables/events/:eventId/manage`.
- Dedicated states: venue error with retry, event query error with retry, loading header + spinner, no-active-events
  info banner, and centered empty state. A background refresh keeps the loaded events in view; when there is nothing to
  show yet, the spinner stays until the refresh is done.

## Page: EventAllTablesPage

For two-floor layouts the level selector switches the list and the canvas together. The table IDs and
geometry come from the [event snapshot](event-floor.md) when available.

### Data

| Input              | Source                                                       | Purpose                                                    |
|--------------------|--------------------------------------------------------------|------------------------------------------------------------|
| Event              | `useEvent(eventId)`                                          | Venue/org, floor-map snapshot, display name                |
| Floor map snapshot | `useEventFloorMap(event.floorMapSnapshotId)`                 | Resolves `floorMapId` (`originalFloorMapId` preferred)     |
| Tables             | `readEventZoneSnapshot` or `useTablesByFloorMap(venueId, floorMapId)` | Table cards and canvas shapes on the selected level |
| Reservations       | `useReservationsByEvent(eventId, organizationId)`, `useDayToDayHolds` | Derived table status + reservation/guest lookups. The page waits for both; a failure shows Retry, never free tables |
| Guests / users     | `useBookingGuests`, `useUsersByOrganization`                 | Detail-modal guest profiles and creator names              |
| Table status       | `useTableStatusMap(reservations)`                            | Per-event status derived from active reservations          |

Stats count only canvas-visible tables (`getOnFloorMapTables`); the list below still includes off-canvas tables as an
assignment inventory.

### Tabs and controls

| Tab          | Behavior                                                                                          |
|--------------|---------------------------------------------------------------------------------------------------|
| `Table List` | Guest search, grid/list switch, four clickable stat filters, label-sorted `TableCard` grid/stack  |
| `Floor Plan` | Shared `FloorCanvas` with `previewMode`, `tableClickable`, no grid, and header Re-center control  |

The four stat cards render left-to-right as `Reserved`, `Available`, `Occupied`, `Total`. `Reserved` is active on
first load, so with no guest search the list and its pages contain only reserved tables; counts stay full canvas-visible
totals and pagination starts at page 1. Clicking an active `Reserved`, `Available` or `Occupied` card toggles back to all
tables (`Total` becomes active); re-clicking `Total` keeps that all-tables view. There is no separate
count/sort row and no sort menu — the list stays sorted by table label with numeric collation. Wheel/touch zoom and
`fitToScreen` remain on the canvas, but the zoom percentage pill and its +/− buttons are gone; the single accessible
`recenter floor map` IconButton sits between the title and the desktop burger in both the ready and loading headers (not
in the error state).
Desktop stat cards center the icon above the number, with the number centered directly beneath it. Labels, subtitles,
selection/glow behavior, and mobile stat-card layout remain unchanged.

The `Table List` guest search in `src/modules/tables/pages/EventAllTablesPage.tsx` (`Search guests...`) uses the same
`renderClearSearchAdornment` end adornment: a native `Clear search` `IconButton` appears only for a strictly non-empty
query (whitespace counts as non-empty), clears the existing `searchQuery` to `''`, and disappears when empty. Its
44px mobile / ~24px `sm+` target sits inside the existing field; no new field/control count changed, and all existing
test ids, placeholders, labels, predicates, and responsive display rules remain unchanged (no new button test id).
The field uses the established left-aligned filter width: full width on `xs`, 300px from `sm` upward.
`TableCard` uses the shared card parts (`CardFrame`, `CardMeta`, `DetailRow`, `StatusPill` in `src/modules/app/components/`),
like the event and reservation cards, in the same layout on desktop and mobile:

- **Top:** table icon in the status colour, table label, and the reservation's date (`DD-MM-YYYY`) and time. Shorthand labels
  such as `T3` read as `Table 3`; the stored label is unchanged. A free table says "No data to show." instead
- **Middle:** guest name (reserved and occupied tables only)
- **Bottom:** guest count and the status

On desktop, the grid/list `ToggleButtonGroup` is right-aligned in the same toolbar with `ml: 'auto'`; both controls and
their existing behavior remain unchanged, and the pair stays hidden on mobile.

2026-11-29 additive responsive check: the adjacent grid/list `ToggleButtonGroup` is hidden below `sm` with root
`sx={{display: {xs: 'none', sm: 'flex'}}}`. The search field stays `fullWidth`, so mobile shows one full-width search
field; view-mode state, pagination, stat filters and the Floor Plan tab are unchanged.

### Pagination (Table List tab)

- `EventAllTablesPage` owns one page-local `useState(1)` and a module-level `PAGE_SIZE = 10`; no shared component, hook, Redux state, or URL state is used.
- `totalPages = Math.max(1, Math.ceil(filteredTables.length / PAGE_SIZE))` and `safePage = Math.min(page, totalPages)` are calculated during render. The render-time clamp avoids an empty-slice flash when a filter/search change shrinks the collection across a page boundary.
- Both grid and list modes map only the display slice `(safePage - 1) * 10` → `safePage * 10` of `filteredTables` to `TableCard`s. The control sits inside the existing Table List scroll `Container`, after the grid/list branch; it appears only when `totalPages > 1`.
- The control is the shared `ListPagination`: "Showing 1–10 of 15 tables" from 600px, and the page buttons (`aria-label='Event tables pagination'`, 44px on phones, 36px above) only when there is more than one page.
- Guest search typing and the `Clear search` adornment, stat-card clicks (including toggling a filter off), and the grid/list view toggle reset page 1. Tab changes do not reset it.
- Pagination uses `filteredTables.length` (not the paged length); on first load the active `Reserved` filter therefore scopes the pages to reserved tables. The Floor Plan tab is untouched and renders no pagination.

Clicking a table card switches to the Floor Plan tab and highlights that table with the shared blinking red
highlight (`#F87171`, `TableShape`). Clicking a table on the canvas opens
the appropriate reservation surface. The card-origin highlight target is tracked separately from map interaction
selection: clicking or tapping another table keeps its existing reservation behavior but does not move the red border.
Clicking a table directly on the floor plan also leaves it unmarked when no card highlight is active.
Clicking or tapping empty floor space clears the card-origin highlight. Selecting a different table card sets the new
highlight target on both desktop and mobile.

### Reservation surfaces

| Table state                  | Surface                                                                                                 |
|------------------------------|---------------------------------------------------------------------------------------------------------|
| Reserved or occupied         | `ReservationDetailModal` for every role; Edit / Check In only when `reservations` UPDATE is held        |
| Free                         | `ReservationFormDialog`; always empty, with Add scheduled reservation while guests wait for a table; needs CREATE |

- Tables that day-to-day guests keep show as reserved or occupied too. Their details say "Booked for: Day to day" and
  Edit opens the restaurant form; see [Which mode applies](restaurant-schedule.md#which-mode-applies).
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
- No tables / no filter matches: dedicated empty states. Because `Reserved` is the first-load filter, an event with tables
  but no reserved tables starts on "No tables match the filter" with "Try adjusting the search or tab filter.", not on the
  all-tables list.
- **Paginated list (11+ matching tables):** 10 cards per page in either view mode with a centered `Event tables pagination` control; at 10 or fewer matches no pagination renders, and the Floor Plan tab never shows it.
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
