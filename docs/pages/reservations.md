# Page: Reservations

> Last verified: 2026-12-13 (the list and `…/:reservationId/details` share ONE non-blocking pathless
> `ReservationVisibilityGuard`, so opening/closing the detail modal no longer remounts `ReservationsPage` or resets its
> event/status-card/search/page state; the guard redirects only after a settled hidden decision. Earlier verification:
> 2026-11-29 (`/operations/reservations` uses the four `StatCards` as the only status filter, in the order
> `Pending` → `Waiting` → `CHECKED` → `Total` with `Pending` selected by default (`'upcoming'`); exactly one card selected
> at a time, search still spans every status, and `ReservationTabs` is gone. The selected card has a status-colored glow
> (Pending orange, Waiting purple, CHECKED green, Total blue); unselected cards keep the existing neutral borders and no
> colored glow, and icons remain unchanged. Earlier verification:
> 2026-11-28 wait-list **Add to Wait List** create on `/operations/reservations/add` has a required Event select
> sourced from all venue/org events; the closed field shows the event name only and menu options show `Name — DD-MM-YYYY`
> from the validated `YYYY-MM-DD` prefix, with name-only options for invalid/missing dates; the form choice — not the page filter —
> is written to `CreateReservationInput.eventId`; all other shared-dialog callers and modes unchanged; earlier verification:
> 2026-11-27 mobile filter bottom sheet with native Event picker; shared dialog's nullable `Phone Number` field and optional guest
> Email; display/search derive from `guest.phoneNumber`; reservation documents unchanged; earlier verification: role-aware org
> resolution, read-only dialog mode, reserved-by attribution for reporting)
> 2026-11-29 additive check: `/operations/reservations` paginates both mobile reservation cards and desktop table rows at
> 10 per page with a centered `Reservation pagination` control; search, status-card and event changes reset to page 1,
> and detail lookups, counts and filters still use the full result set.
> 2026-11-29 additive stat-card reorder: top cards are `Pending`, `Waiting`, `CHECKED`, `Total` (Total last/rightmost),
> with `Pending` active on first load; labels, icons, gradients, counts, search, pagination and detail lookup are unchanged.
> 2026-11-29 additive check: `ReservationFloorPlanPage` has no Reserved/Occupied legend and no zoom toolbar; the
> accessible `recenter floor map` IconButton sits in the header, while wheel/touch zoom and canvas transforms are unchanged.
> 2026-11-29 additive check: the header Re-center control (`CenterFocusStrong`, `aria-label='recenter floor map'`,
> `fitToScreen`) matches `EventFloorPage`; no canvas gesture or transform prop changed on either floor view.

## Purpose

The selected event is retained in the `eventId` URL parameter when opening or closing Add Reservation.
The create form initially selects that event when it is available and still allows a different choice.

The Event dropdown in the wait-list create form lists the available venue events without an empty
“Select event” option. The form still requires an event and selects its default when events load.

Reservation management linking events, guests, and tables. Status-driven lifecycle with per-event table status
derivation from reservations (ADR-009), plus a full management page (`ReservationsPage`) and read-only detail/floor
views. Reservation documents are also the source for [Analytics & Reports](analytics-reports.md), which counts them by
`createdAt` and attributes them to `reservedBy` — the user the reservation belongs to, not the user who created it.

## Route

- `/operations/reservations/floor` → interactive restaurant floor for the active venue, gated by reservations READ.
  Select a service date and table to view bookings or create a reservation. The canvas cannot move tables.
- `/operations/reservations/floor/:floorId` supports table add, details and service reservation edit routes.
  In normal floor view, Previous day and Next day step the working date and reload its reservations. These controls
  are hidden during assignment. The table-conflict banner dismisses after five seconds, while other errors remain visible.
  Details appear after booking data loads and close immediately when opening Add or Edit.
  Add and Edit show a loading indicator while editor data and account initialization resolve. The editor opens
  when ready, and a separate error dialog appears only if the required data cannot be loaded.
  Table details use the shared dialog surface, dividers and outlined actions.
  The shared restaurant editor offers Free, Reserved and Occupied. These save as completed, confirmed and checked-in
  reservations respectively. Free clears the booking's table assignment and completes it, or moves guests who never sat down back to
  Waiting. The historical record of a completed one
  remains stored, but is absent from the schedule, assignment section and schedule totals. A new booking cannot
  be created as Free. The floor clears its table highlight after release. Existing legacy statuses are preserved
  when the displayed choice is unchanged.
- The schedule editor's Table action is available when editing an existing reservation and opens the restaurant floor
  for the draft's working date. The new reservation form hides this action.
  Select a table to return to the draft, or use Back to return unchanged. The floor displays the day's table statuses
  and checks the draft's work date and capacity. Selecting a table that is taken at that time follows the
  [assignment rules on the floor](restaurant-schedule.md#assignment-rules-on-the-floor). Create or Save commits the booking and table together,
  with conflict checks. The reservation's own table is not treated as a conflict.
- The **Assign reservations** button opens a searchable list of unassigned and other-floor restaurant reservations for the selected day.
  Each option shows the guest name, time and guest count separated by hyphens.
  The picker shows up to three options at a time. Load more opens the next three, and Previous returns to earlier options.
  Searching checks all options and returns to the first result page.
  The list includes entries regardless of the status filter or guest search. Select an entry to open its details. Operators with update access
  can use the table action to open the restaurant floor, choose a table and confirm with Assign. After success the
  floor stays open with a success banner and the reserved border. Cancel keeps the floor open, and errors leave the booking unchanged.
  A table that is reserved at the time of the reservation opens with its bookings, where one can be freed. An occupied one shows
  the notice “Table has a different reservation assigned.” When a free table is booked again later that day, the confirmation
  names that time, and the reservation ends there if it would last longer.
  The assignment floor displays “Please assign the selected reservation to a free table” until assignment succeeds
  or the instruction is dismissed. Starts and Ends close after selecting an hour or minute on desktop. Reopen to
  change the other part. On mobile, select the hour and then the minutes on the clock.
  Today and Working date are hidden during assignment. If a restored assignment opens on another date, the
  information banner returns to the reservation date before assigning a table.
- Select a scheduled booking to open its details. The table action for an assigned table on the active floor opens
  that floor in view mode, with the table filled in blinking red. Reserved tables retain their blue border.
  Details show Reserved for pending or confirmed bookings and Waiting for those on the waiting list. A day-to-day booking whose guests
  did not come within an hour is Waiting again, see [One set of tables](restaurant-schedule.md#which-mode-applies). Operators with update access can check in an assigned
  reservation with Check. Unassigned bookings have no Check action. Schedule blocks use blue for reserved and orange for occupied. The floor shows the day's
  table statuses during assignment and checks the selected booking's time for conflicts. To free a table, see
  [Releasing a table](restaurant-schedule.md#releasing-a-table).
- `/operations/reservations?mode=restaurant` → restaurant bookings in the list. Add and edit use the shared
  service editor without an event. Details open the assigned table on its floor with a red highlight.
  Clicking that table or choosing Check opens a confirmation with the guest and table. Edit offers Delete
  with confirmation when permitted. New list bookings without a table save as Waiting. Their table action opens
  the floor to select a free table and confirm assignment. Select an event to return to the event list.

- `/operations/schedule` → restaurant schedule with shared navigation, gated by reservations READ.
  The search icon beside the date smoothly expands the inline guest-name field to the left. Clear the query or close
  the field with Escape or by clicking outside it. The animation respects reduced-motion preferences.
  Drag empty grid space with the mouse to pan horizontally and vertically. Table columns use natural label order,
  such as T1, T2, T10. Booking cards retain their normal click, move and resize actions.
  Grid scrollbars are hidden. The grid still supports wheel, touch and keyboard scrolling when focused.
  Matching blocks have a red border, and the day view scrolls
  to the first visible match. Search highlights matches without hiding other bookings and also identifies matches in the assignment list.
  View Floor Plan opens the restaurant floor for the selected working date, including its table statuses and bookings.
  Filters offer Free, Reserved and Occupied, with Free showing tables without active bookings on the selected day.
  Reserved includes pending, confirmed, arrived and waiting bookings; Occupied includes checked-in bookings.
  Clear Filters resets the selection. Add Reservation opens the new booking form and uses title case.
  The schedule date picker and the editor's Work date display day/month/year.
  The new schedule reservation form offers an optional Tag from the shared reservation tags and saves unassigned
  bookings as Waiting. They appear in the Waiting card on the reservations list. Assigning a table changes them to Reserved.
  Restaurant list add/edit forms show one Tag field alongside Reserved by. New list bookings save as Waiting,
  and edits preserve the existing status. Floor add/edit forms offer Tag above Status and Reserved by.
  A new booking on a table saves as Pending and appears in the Pending card on the reservations list.
  The list has the tabs Day to day and Event and opens the one that fits the time of day, see [Which mode applies](restaurant-schedule.md#which-mode-applies).
  Work date defaults to the working day in the venue timezone: a venue open until 01:00 stays on the evening's date until
  01:00, then moves to the next day. Use the date picker or day arrows beside Search to filter
  restaurant rows and status counts. Search stays within the selected work date. Event views retain their event dates.
  Restaurant mode hides the event selector. Event views show it when events are available and hide Work date.
  New schedule and restaurant list forms use the Add to Wait List title and show that no table is assigned.
  Edits preselect the saved tag and allow clearing it. Existing overnight bookings remain editable.
  Schedule and floor edits retain the Status control and existing tag.
  Successful updates use the shared banner and dismiss after five seconds. Week and month summaries show
  reservations in purple, guests in green and seated tables in orange.
  Configure venue timezone and service hours in the venue form. Day, week and month views use service dates.
  Assigned service bookings can be moved or resized when the operator has UPDATE permission. Arrival-only bookings,
  including events, use a short visual marker without storing an end. Event entries without a usable time or visible
  table appear in a separate notice. Unassigned bookings of the event appear in Assign reservations. The Event tab works on that event and its floor,
  the Day to day tab on restaurant service; each shows the other's bookings to look at. Switching does not move or change reservations.
  On the Event tab, Add Reservation opens the event form in place. Event bookings can be dragged to a free table
  and time. A table already assigned in that event is unavailable regardless of arrival time.
  Restaurant floor and schedule statuses use the selected work date only. Checked-in bookings remain on their
  original date when navigating between days.
  The back arrow returns to the reservations page.

- `/operations/reservations` → ReservationsPage
- `/operations/reservations/add` → ReservationsPage (create dialog)
- `/operations/reservations/:reservationId/details` → ReservationsPage (read-only detail modal)
- `/operations/reservations/:reservationId/edit` → ReservationsPage (edit dialog)
- `/operations/reservations/assign/:reservationId` → AssignTablePage
- `/operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit` → ReservationFloorPlanPage
- Auth required (AuthorizationGuard)
- Inside DashboardLayout
- List, details, add and edit share one place in the route tree, so the page stays when one of its windows opens or closes;
  `/assign` has its own guard inside the UPDATE gate — see [Route guards](#route-guards-shared-visibility-gate-and-list-state)

### `ReservationFloorPlanPage` floor view

`/operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit` keeps the divider, back arrow, title/subtitle
(event name, with a `Tables Management` fallback while data loads), desktop burger and shared `FloorCanvas`, but no
longer renders the Reserved/Occupied status boxes or the zoom toolbar
under the divider. A single `recenter floor map` IconButton (`CenterFocusStrong` → `fitToScreen`) sits in the header
between the title and the burger for both ready and loading states, matching `EventFloorPage`; the error state keeps only
its Back action. The zoom percentage and +/− buttons are gone, while mouse-wheel/touch canvas gestures, `fitToScreen` and
all canvas transform props remain.

### `AssignTablePage` floor view

`/operations/reservations/assign/:reservationId` keeps the header row, subtitle, `Divider` and shared `FloorCanvas`, but
no longer renders the Reserved/Occupied legend or zoom toolbar beneath the divider. A single `recenter floor map`
IconButton (`CenterFocusStrong` → `fitToScreen`) sits between the title and the desktop burger in both ready
and loading headers; the error state keeps only Back. Wheel/touch canvas gestures, all transform props, the snackbar and
the assignment confirmation dialog are unchanged.

In `ReservationFloorPlanPage`, the route's table stays highlighted while another table is selected on the canvas.
Clicking empty floor space restores the route table as the selection. Without a route table, clicking a table toggles its selection.

### Floor-view deep-link denial (`EventFloorPage`)

`/operations/operations/events/:eventId/floors/:floorIds/:floorId/tables/:tableId/{add|edit}` is reachable by deep link, bypassing the table
click that normally picks a permitted suffix. When the operator lacks the bit the suffix requires, `EventFloorPage`
**redirects (`replace`) to the plain floor path** — `/operations/operations/events/:eventId/floors/:floorIds/:floorId`, preserving
`?highlight=` so the selected table stays selected — instead of rendering a URL that shows nothing. The denied URL is
replaced, not pushed, so browser Back does not return to it.

- `add` requires `reservations` CREATE; `edit` requires `reservations` UPDATE **and** an existing active reservation.
- `details` is the **READ** view and is never denied; its actions are gated in the page that renders it — see below.
- Table clicks degrade the same way: a `free` table with no CREATE opens `details` when an active reservation exists,
  `add` when only CREATE is available, and clears the selection (no navigation) when neither write is permitted.

### Table click (`EventFloorPage`, canvas)

A **reserved** and an **occupied** table both open the shared `ReservationDetailModal` (`details`) for **every** role —
a click never pushes a host into a form, so editing is reached from the Edit button *inside* the modal, which navigates
to `/edit`. Only a **free** table opens the create form.

| Clicked table                | `reservations` bits | Result                                                                                     |
|------------------------------|---------------------|--------------------------------------------------------------------------------------------|
| reserved, active reservation | READ only           | `ReservationDetailModal` — no Edit, no Check In                                            |
| reserved, active reservation | UPDATE              | The same modal **with Edit and Check In**                                                  |
| occupied, active reservation | READ only           | `ReservationDetailModal` — no Edit, no Check In                                            |
| occupied, active reservation | UPDATE              | The same modal **with Edit, no Check In**                                                  |
| reserved / occupied by day-to-day guests | any       | The list of the table's guests, see [Event floor](event-floor.md); UPDATE adds Check, Free and Edit |
| free                         | any write bit       | `ReservationFormDialog` in create mode (`readOnly` when the form's bit is absent)          |

**Check In is withheld on an occupied table.** Check In *is* the `reserved → occupied` write, so on a table that is
already occupied it is an action with no meaning left. `EventFloorPage` passes `onCheckIn` only when the operator holds
UPDATE **and** the clicked table's derived status (`tableStatusOverride[tableId]`) is not `occupied`; the
callback-presence pattern removes the button rather than rendering it dead. `onEdit` stays behind UPDATE alone.
`ReservationDetailModal`'s own `!isCheckedIn` / `!isWaitList` guard cannot decide this — `arrived` derives `occupied`
at the table level while that guard is still false.

> This is the one deliberate divergence from `EventAllTablesPage`'s Floor Plan tab, which passes Check In on UPDATE for
> both busy statuses: the floor view gates the affordance on the **table's** derived status, the tables page does not.

### Permissions (Phase 2 RBAC)

| Route                                                                          | Requires                |
|--------------------------------------------------------------------------------|-------------------------|
| `/operations/reservations`, `/…/:reservationId/details`                        | `reservations` READ     |
| `/operations/reservations/add`                                                 | `reservations` CREATE   |
| `/operations/reservations/:reservationId/edit`, `/…/assign/:reservationId`, `/…/edit` (floor plan) | `reservations` UPDATE   |

- **In-page controls:** the "Add Reservation" button renders only with `reservations` CREATE. `onEdit` / `onDelete` are
  passed to `ReservationCard` / `ReservationTable` as `undefined` without UPDATE / DELETE, which removes the menu
  entries outright rather than disabling them. **Check-in** in `ReservationDetailModal` is an UPDATE (a status change),
  so it is hidden for a read-only role.
- **Server side:** `reservations` create / update / delete are mask-gated (`can('reservations', 2|4|8)`) on top of the
  unchanged org scope and `getVenueOrg` cross-check. The shipped default masks give Hostess and Staff
  `READ|CREATE|UPDATE` (7) — they work reservations but cannot delete one.
- Full enforcement story: [Phase 2 RBAC summary](../phase-2-rbac-summary.md).

### Route guards: shared visibility gate and list state

Two layers gate the reservations routes, in this order:

1. **`PermissionGuard`** — `reservations` READ around all of them. Inside it, `ReservationActionGuard` asks for CREATE on `/add` and
   for UPDATE on `…/:reservationId/edit`. `…/assign/:reservationId` and the floor-plan edit route have an UPDATE gate of their own.
2. **`ReservationVisibilityGuard`** — a **pathless** element inside those, around the list and its three windows
   together, plus a second one inside the UPDATE gate for `/assign/:reservationId`.

**The guards are shared on purpose.** The list, details, add and edit resolve to the same element position in the route
tree, so React keeps the **same `ReservationsPage` instance** when a window opens and closes. Giving `/add` or `/edit` a guard of
its own again would draw the whole page anew, which a phone feels. The page's local
`searchQuery`, `page` and filter-sheet state survive all of it, also saving. The selected event is stored in the URL query
as `eventId`. The status card lives in the Redux reservations slice and survives list, edit and details navigation.
It defaults to Pending on a fresh store. Legacy `tab` query parameters are removed without changing the card. The modal stays URL-derived
(`useParams` + `location.pathname.endsWith('/details')`), so a deep link to
`…/details` still opens the modal directly.

**The guard never blocks.** While the reservation document, the operator role, or the linked event is still resolving it
renders its `<Outlet/>` — no full-page `LoadingSpinner`. Only a **settled-and-hidden** decision bounces (`replace`) to
`/operations/reservations`:

| Guard state | Result |
|---|---|
| No `reservationId` (the plain list route) | Outlet |
| Role/profile unresolved | Outlet — a disabled event query is not read as "hidden" |
| Reservation or linked event not settled | Outlet — no spinner, no premature redirect |
| Reservation settled with data, linked event visible | Outlet |
| Reservation settled with no projected data while its linked event resolves | Outlet — the projection window for people who don't see drafts |
| Reservation has no linked `eventId` | Outlet (unchanged prior behaviour) |
| Settled hidden: missing reservation, draft/deleted event, or event read error | `Navigate` to the list (`replace`) — fail closed |

Deep links: people who don't see drafts (see [Events](events.md)) are redirected away from a reservation whose event is a draft
on `details`, `edit` and `assign`. For the window in which `useReservation` projects `data` to `null`, the guard recovers
the raw `eventId` from the already-cached detail document (read-only — no extra fetch and no second cache entry).

Scope notes:

- `/assign/:reservationId` is a separate page with its own `ReservationVisibilityGuard` inside the UPDATE `PermissionGuard`.
- The page asks `matchPath` which window is open, as the router and the guard do. Comparing the end of the address by hand opened the edit form for
  `…/details/`, which needs only READ. The rules refused the save, but the form showed the contact details.
- An unknown id on `/edit` goes back to the list (`replace`); the page decides that, not the guard.

### Organization resolution is role-aware

The page scopes every query to the **active venue's organization**, read from `useActiveVenue()` (owner → owned
venues, org-assigned team member → their `venueIds`). The organization id is the **venue owner's uid** in both cases,
never the signed-in operator's own uid.

The page previously looked the active venue up in the **owner-scoped** venue list. For an org-assigned team member that
list is empty, so the org id resolved to `undefined`: the reservations, events, and guest queries never activated and
the list rendered as "no reservations" — an empty result that looked like real data, not a failed lookup. The dialog
similarly received an empty `organizationId`. Both the page and `useReservationsPage` now take the org straight from
`useActiveVenue()`.

### Read-only dialog mode (`ReservationFormDialog.readOnly`)

`ReservationFormDialog` accepts an optional `readOnly` prop (default `false`, so every existing caller is unchanged). In
read-only mode every field — including the optional **Email** in the contact row — is disabled, the **Delete** action and the
**submit button are hidden** (hidden, not disabled), and `handleSubmit` returns immediately — Enter-key submit is a
no-op too, so a disabled form cannot push a write the rules would refuse.

It exists because the dialog is opened from **table clicks** (a single READ affordance), not from a permission-gated
route. On `/operations/tables/events/:eventId/manage` the route is gated on `tables` READ, but the dialog is a
**reservation** write: a viewer without the matching `reservations` bit gets the read-only view — an existing
reservation needs UPDATE, a new one CREATE. The create and edit forms need *different* bits, so the derivation is still
live on both. It is also the mid-dialog revocation guard — the dialog's own
delete-confirm defence-in-depth relies on the page flipping `readOnly` while the dialog is open.

### Table click (`EventAllTablesPage`, Floor Plan tab)

Reservation and table floor views share `useFloorMapViewport` for zoom, pan, and container sizing.
`ReservationMapPanel` supplies the common loading, empty, preview, and mobile notice states for reservation maps.

A click on a **reserved/occupied** table opens the shared `ReservationDetailModal` for **every** permission level —
exactly what `EventFloorPage` does with its `details` suffix. Editing is reached from *inside* the modal, not from the
canvas. A **free** table has nothing to show in a read view, so it opens the create form instead:

| Clicked table     | `reservations` bits | Result                                                                                     |
|-------------------|---------------------|--------------------------------------------------------------------------------------------|
| reserved/occupied | READ only           | `ReservationDetailModal` — no Edit, no Check In, no floor-plan/assign action                |
| reserved/occupied | UPDATE              | The same modal **with Edit and Check In**; Edit opens the form on this page                |
| free              | READ only           | **Nothing.** No dialog, no navigation, and the table is **not** left selected               |
| free              | any write bit       | `ReservationFormDialog` in create mode, `readOnly` when CREATE is absent                    |

"reserved/occupied" means the table has an **active** reservation (`ACTIVE_RESERVATION_STATUSES`) — the same rule the
page's own status derivation (`useTableStatusMap`) uses, so a table carrying only a stale completed/cancelled document
is still *free* and opens an empty create form. A table kept by day-to-day guests opens their details;
Edit there opens the restaurant form.

The details modal is fed by `buildReservationDisplayData(reservation, guestLookup, userLookup, tableLookup)` exactly as
`EventFloorPage` feeds it: a guest **profile** map (the page's card/search map holds display names, not profiles), a
creator-name map from `useUsersByIds` (only the people who took the shown bookings, not the whole team), and a table-label map. `onEdit` / `onCheckIn` are supplied **only** when
`canUpdateReservation` — withholding the callbacks removes the buttons rather than rendering them dead, so a read-only
viewer gets a genuinely view-only modal. `hideFloorPlanAction` is passed because the assign / view-on-floor action
navigates to UPDATE-gated routes.

The page holds the open modal's reservation as an **ID** and resolves it from the live query on every render (the same
URL-derived lookup `EventFloorPage` gets for free). A Check In performed from inside the modal is therefore reflected in
the still-open details view; closing happens only in the mutation's `onSuccess`. A failed check-in keeps the details open and
shows the reason, for example that somebody else has the table by now.

**detail → edit → back.** `EventFloorPage` sequences this through the URL (`…/tables/:id/details` →
`…/tables/:id/edit` → plain floor path, with `?highlight=` preserving the highlight). This page is not URL-driven for
the table, so the same sequence is local state: Edit closes the read view and opens `ReservationFormDialog` on the same
reservation with the table label from the page's table map, leaving `selectedTableId` untouched so the table stays
highlighted. Closing the form returns to the bare floor plan — the modal is **not** reopened.

Re-clicking the **same** reserved table does **not** toggle the highlight off — it re-sets the identical reservation id.
This matches `EventFloorPage`'s deliberate non-toggle invariant: a click that opens the shared detail modal must never
leave the table un-highlighted while the modal stays open. The **free-table** branch keeps its original selection
**toggle**, because that path still lands on the create form. Closing the modal closes the modal only — the selection on
this page is local state, so there is nothing to navigate back to.

## Page: ReservationsPage

### Purpose

Full reservations management page with restaurant and explicit event selection, status-card filtering, search, stat cards, and read-only detail
modal.

### Layout

Uses the shared shell described in [Shared Page Shell](../features/shared-page-shell.md); there is no per-page inline
shell. Page-specific header values:

- **Title:** "Reservations"; **helper:** "Manage reservations for the selected event."
- **Header controls:** back arrow (`navigate(-1)`) and desktop-only burger (`toggleDrawer`).
- **Tools row:** at **sm+ (≥600px)** Search + `EventSelector` + Add Reservation, horizontal and unchanged by the mobile
  work. At **xs (<600px)** a left-aligned **Filters** trigger (`data-testid="reservations-filters-open"`,
  `aria-haspopup="dialog"`, `aria-expanded` bound to sheet state, 44px tall to match the Add button, 16px radius,
  tune + chevron icons) shows only the "Filters" title — no helper caption or active dot — beside the permission-gated
  Add Reservation button. Add Reservation shows its `+` icon **and** label at every width — compact 12px text / 18px
  icon below md, 22px icon and `px: 2.5` at md+ — and is a header-only action on both viewports; it is never rendered
  inside the filter sheet.
- **Scroll area:** `PageScrollArea` with the standard mobile-nav bottom reserve; dialogs render as siblings.

### Mobile filter sheet (<600px)

Tapping **Filters** opens the shared `FilterSheet`, whose fields are built the first time it opens, a `SwipeableDrawer` anchored to the bottom (`role="dialog"`, labelled by the visible
"Reservation Filters" heading, `data-testid="reservations-filters-sheet"`) above the page content. Chrome consists of a
drag handle, title, and a "Close filters" icon button; the backdrop, Escape, and close button all dismiss it. Only the open state is
page-local: closing the sheet keeps the current `searchQuery` and `selectedEventId`. The open flag resets whenever the
success tree unmounts — crossing `sm`, loading, the reservations error, the venue-read error, or an add/edit dialog
route — so a recovered page never reopens the sheet or re-engages its focus trap; none of these resets clear the filter
values.

Sheet content is a flex column with `gap: 1.5` (12px), matching StaffFilters: one full-width "Search reservations..."
field (`ReservationSearch` in `sheetMode`, `data-testid="reservations-sheet-search"`) on its own line, 12px above the
event row. The sheet field carries the same `Clear search` end-adornment affordance as the legacy fields, with a
44×44px touch target, on that single full-width line above the event row. The content Box uses the standard bottom-nav
reserve as **padding**, not margin, so the reserved area keeps the sheet's `backgroundSurface` instead of exposing
`backgroundApp`: the same base object twice, first with
`pb: MOBILE_NAV_LIFT_FALLBACK` (`92px` for legacy Safari) and then with `pb: MOBILE_NAV_LIFT`
(`max(92px, calc(76px + env(safe-area-inset-bottom)))`) as the last valid declaration. The paper `maxHeight` is
unchanged; the content keeps `overflowY: 'auto'`, `minHeight: 0`, and `flex: 1` so it still clips and scrolls without
altering any other spacing or adding a gray strip below the event field. When `showEventFilter` is true, a single row
(`data-testid="reservations-filter-row"`) holds a native OS/touch `EventSelector`
(`data-testid="reservations-event-filter"`: `<select>` with real `<option>` children, labelled `Event`, disabled empty
option "Select event", options as `${name} — ${relative label}`). Both controls use the compact 44px / 14px-radius
theme tokens. When the event filter is hidden the row is omitted entirely. Filter changes apply immediately — the
browser renders the option list, and there are no Apply/Reset buttons, active dot, in-sheet captions, MUI popup menu,
or glass/backdrop-filter surface in the sheet. Stat cards stay outside the drawer and remain the status filter control;
they are not duplicated inside the sheet.

The sm+ tools tree is frozen: the legacy `ReservationSearch` fields (one CSS-hidden per breakpoint) and the MUI
`EventSelector` render only at sm+, while the sheet is the sole filter surface below sm. Only one filter instance is
mounted per viewport — no desktop duplicate on mobile — and an open sheet holds the only visible search/event controls.
The clear affordance is a localized adornment inside each existing search field — desktop, legacy mobile, and sheet —
and is **not** a structural change to the sm+ tools tree: no control is added or removed and the number of filter
instances per viewport is unchanged.

### Components

| Component                | File                                                             | Purpose                                                                           |
|--------------------------|------------------------------------------------------------------|-----------------------------------------------------------------------------------|
| `ReservationsPage`       | `src/modules/reservations/pages/ReservationsPage.tsx`            | Route-level page — orchestrates all sub-components, loading/error/empty states    |
| `EventSelector`          | `src/modules/reservations/components/EventSelector.tsx`          | Dropdown to pick event (MUI menu by default; `native` renders a real `<select>` in the mobile sheet); shows relative day labels (Today/Tomorrow/This Week/date) |
| `ReservationSearch`      | `src/modules/reservations/components/ReservationSearch.tsx`      | Search field — legacy mobile/desktop fields; every field shows one small end `ClearRounded` `IconButton` only when the value is non-empty and calls `onChange('')`; the desktop variant is compact, while `search-mobile` and `reservations-sheet-search` use a 44×44px touch target; `sheetMode` renders one full-width field in the mobile sheet |
| `StatCards`              | `src/modules/reservations/components/StatCards.tsx`              | 4 compact gradient cards and the status filter control, in DOM order: `Pending`, `Waiting`, `CHECKED`, `Total` |
| `ReservationCard`        | `src/modules/reservations/components/ReservationCard.tsx`        | Mobile card: time block, guest name and date (and table for a restaurant booking), Tag ("None" when empty) and Reserved by rows, guests and status at the bottom |
| `ReservationTable`       | `src/modules/reservations/components/ReservationTable.tsx`       | Desktop table on the shared `DataTable`: Name, Date (the day of the reservation), Time, People, Tag, Notes, Creator (credited `reservedBy`), Created At, Status, Actions (only with a write bit); restaurant lists add Table after Date. Table, Notes and a restaurant list's Tag show from 900px, Creator and Created At from 1200px. The status colours the row's left edge |
| `ReservationDetailModal` | `src/modules/reservations/components/ReservationDetailModal.tsx` | Read-only dialog (Guest, Reservation and Notes panels) + Check In; supports `hideFloorPlanAction` |

#### Filter component props (mobile sheet)

| Component           | Prop        | Type      | Default | Purpose                                                                 |
|---------------------|-------------|-----------|---------|-------------------------------------------------------------------------|
| `EventSelector`     | `native`    | `boolean` | `false` | `true` renders the OS/touch `<select>` used in the mobile sheet          |
| `ReservationSearch` | `sheetMode` | `boolean` | `false` | `true` renders one full-width field; otherwise the legacy responsive pair |
| `ReservationSearch` | `fullWidth` | `boolean` | `false` | Stretches the `sheetMode` field; the page passes `true`                  |

#### ReservationFormDialog props

| Prop                   | Type      | Default | Purpose                                                                                                                                                                              |
|------------------------|-----------|---------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `readOnly`             | `boolean` | `false` | Renders every field disabled, hides Delete + submit, and makes submit a no-op. Used on the tables-manage floor view where the route is `tables` READ but the dialog is a `reservations` write |
| `enableEventSelection` | `boolean` | `false` | Opt-in required Event select on wait-list create. Only `ReservationsPage` passes it, as `enableEventSelection={isAddMode}`; floor/table/edit/read-only callers omit it and are unchanged |

#### Leaving a form that waits for the connection

Firestore keeps a write until the connection is back. While a booking form saves, Cancel, X and Escape do nothing. After 5 seconds
(`useLeavableSave`) a notice explains the wait and they work again, in this dialog and in the restaurant `ScheduleReservationEditor`.
Leaving stops the save before its next step: a new booking whose guest is still being saved is never written, though the guest
profile may be. A reservation write that has already been sent can still go through and then shows up in the list. A late answer
never closes or changes the form of another booking. Deleting is not affected.

#### Reservation form fields

The shared `ReservationFormDialog` collects **Phone Number** and an optional **Email** in one
`<Grid container spacing={1.5}>` row with cells `size={{xs: 12, sm: 6}}` — the same pattern as Event + Reserved by.
Below `sm` (<600px) they stack as separate full-width rows, Phone Number first then Email, with the 12px gutter from
`spacing={1.5}`; from `sm` (600px) up they sit side-by-side as equal halves on tablet and desktop. The phone input is
`fullWidth`, `size='small'`, keeps
the exact label `Phone Number`, has no placeholder, shows its icon and label above the input (`FormField`), and is disabled while
submitting or in read-only mode. Blank/whitespace-only phone input is valid and creates a guest with `phoneNumber: null`;
a non-blank value is trimmed for dedup lookup. Email follows the same geometry: blank/whitespace-only input is valid and
normalized to `''`; a non-empty value is validated with Zod's `z.email()` and shown inline as `Enter a valid email address`;
an invalid non-empty address blocks Create/Save and fires no mutation. Create and wait-list submit `email: ''` when blank.
Edit prefills the stored guest address (`''` when absent) and writes `email: ''` when the operator clears it; a
`phoneNumber` match preserves a stored address on blank input, and a blank phone number on edit clears the stored number
to `null`. Both contact fields live on `guestProfiles` only — no `email` or `phoneNumber` key is written to a
`reservations` document. In read-only mode both inputs are disabled with the rest of the form.

With a table, the form pairs Status with Guests and Tag with Reserved by, side by side at every width.

**Tag** is optional in every booking form and starts at `No tag`. Choosing `No tag` while editing takes a saved tag away (`tag: null`).

Create is available as soon as every required field is filled. `ReservationFormActions` checks the values themselves and not
`formState.isValid`, which could stay at "no" when somebody typed while Event or Reserved by was filled in automatically.
Every new booking starts empty; only an edit keeps what was typed when the booking changes meanwhile (`keepDirtyValues`).

#### Event field on "Add to Wait List" (`/operations/reservations/add`)

- **Opt-in only.** The shared dialog computes `isEventSelectionEnabled = enableEventSelection && effectiveIsWaitListMode` and uses that one gate for the query, validation, default, render, and submit override. `ReservationsPage` passes the prop only on `/add`; `EventFloorPage`, `EventAllTablesPage`, table create, edit, wait-list edit, and read-only mode keep their current fields and payloads.
- **All events.** The select lists every event for the active venue/org through `useEventsByVenue` — including draft, completed, cancelled, and inactive events — with no status filter or event creation UI. The list is live.
- **Display.** The closed field shows only the selected event name. Opening the menu reveals `Name — DD-MM-YYYY`, where the date is the validated `YYYY-MM-DD` prefix of `startDate`; an invalid or missing date renders only the name with no trailing separator. The date is display-only and never affects the stored `eventId`.
- **Required.** An empty value fails validation, disables Create, and fires no guest or reservation mutation; once the query is ready, the inline message is `Required field`. `Select event` is a non-disabled option so the operator can deliberately clear the choice. A clear marks the field touched, so a refetch or a new default never silently repopulates it; reopening the create dialog resets the form and re-applies the then-current default.
- **Default rule.** The event with the earliest validated `startDate` date-only key on/after operator-local today (no venue timezone); if none is upcoming, the earliest valid event overall including past events; ties keep query order. Impossible/malformed dates are skipped; when every date is invalid the field stays empty and validation blocks submit.
- **Layout.** Event is left of Reserved by in one `Grid container spacing={1.5}` row at `sm+`; below `sm` they stack full-width in that order. Query states show, in precedence order, `Could not load events. Try again.` / `Event selection unavailable.` / `Loading events…` / `No events available.` and disable the select. During a refetch the selected value is retained and Create stays enabled when that value is valid, even though the select is disabled while fetching. Mutation errors keep using the dialog's existing `submitError` Alert.
- **No data-layer change.** The gate extends only the dialog's local Zod form schema; `Event.startDate`, `Reservation.eventId`, services, rules, indexes, routes, and Redux state are unchanged. Wait-list create still writes `status: 'waiting'`.

**Filter vs submit source.** On `ReservationsPage`, `selectedEventId` still scopes the reservations/events queries and drives the filter; the dialog also receives `eventId={selectedEventId ?? ''}` for gated-off modes. On `/add`, that page value is *not* the submit source: with the gate enabled, `CreateReservationInput.eventId` is the form-selected value only — no prop or filter fallback — even when the choice intentionally diverges from the filter, and submit never auto-switches the filter. With the gate off (edit and other callers), the existing prop-derived `eventId` behavior is unchanged.

#### ReservationDetailModal Props

| Prop                  | Type                             | Default | Purpose                                                                                                                        |
|-----------------------|----------------------------------|---------|--------------------------------------------------------------------------------------------------------------------------------|
| `open`                | `boolean`                        | —       | Dialog visibility                                                                                                              |
| `reservation`         | `ReservationDisplayData \| null` | —       | Display data (guest/reservation/table info)                                                                                    |
| `onClose`             | `() => void`                     | —       | Close handler                                                                                                                  |
| `onCheckIn`           | `(id: string) => void`           | —       | Check In action — consumer runs `useUpdateReservation` → `{status: 'checked_in'}`                                              |
| `isCheckInPending`    | `boolean`                        | `false` | Disables Check In button while the mutation runs ("Checking In...")                                                            |
| `hideFloorPlanAction` | `boolean`                        | `false` | Suppresses the left "view floor plan / assign" icon button. Used by `EventFloorPage` (`/operations/events/:eventId/floors/:floorId`) where the user is already on the floor; ReservationsPage usage unaffected |

- Built from the shared `DetailsDialog`, `DetailSection` and `DetailRow` (`src/modules/app/components/`), with
  `ReservationStatusPill` for the status. Footer: floor-plan/assign icon and Edit on the left; Close and Check on the right. Deleting is offered in the
  edit form only
- The X button is named "Dismiss details" for screen readers, so it differs from the footer's Close
- Check In button hidden for `checked_in` and `waiting` reservations
- `waiting` reservations show "Not assigned" as the table value; the left action becomes the assign flow
- `reservation` can be `null` (modal renders nothing until display data is ready)
- **Check In is `variant='outlined'`** (`color='success'` with a light green fill), matching the **Close** button beside it
  in the same `DialogActions` row. It was `contained`, which made one filled green pill read as a heavier,
  higher-emphasis action than it is — Check In is the same UPDATE-gated status change as Edit, and it is disabled while
  pending. Every other control in that row (floor-plan/assign, Edit, Close) is outlined. A highlighted table uses the
shared blinking red highlight (`#F87171`) from `TableShape`, under its status border, without
changing navigation or selection semantics.

#### Loading & Disable Behavior

- **LinearProgress bar** renders at the top of the dialog while `isCheckInPending` is true
- While the check-in mutation is pending, **all interactive elements are disabled**: Check In button, Close button, floor-plan/assign icon button, and CloseIcon (X) — user cannot dismiss or trigger parallel actions during the check-in request

#### Inline Check-In Confirm Dialog (ReservationFloorPlanPage)

The floor-plan page has its own inline check-in confirmation dialog. It follows the same pattern:

- **LinearProgress bar** at the top while `checkInMutation.isPending`
- X/CloseIcon is disabled during pending (Cancel and Check In buttons already were)

### Hook

| Hook                  | File                                                    | Purpose                                                                                            |
|-----------------------|---------------------------------------------------------|----------------------------------------------------------------------------------------------------|
| `useReservationsPage` | `src/modules/reservations/hooks/useReservationsPage.ts` | Orchestrates data fetching, event selection, status-card/search/modal state and stats |

### Restaurant and event selection

The bare route follows the tab (Day to day or Event) that fits the time of day, see [Which mode applies](restaurant-schedule.md#which-mode-applies).
An explicit `eventId` selects event-scoped bookings, and `mode=restaurant` opens day-to-day bookings; choosing a tab removes
both. The event selector lists events only.

### Status-Card Filtering

The four `StatCards` are the only status filter control, rendered left-to-right as `Pending`, `Waiting`, `CHECKED`,
`Total` (Total last/rightmost). Each button maps a card to the existing hook tab value and calls `setActiveTab` with
that value. Exactly one card is selected at all times (`aria-pressed`), `Pending` is the default via
`useState<TabType>('upcoming')`, and clicking an already-selected card keeps it selected — there is no toggle-off state.
The active card receives the existing 2px primary outline plus a status-colored 24px glow: Pending orange,
Waiting purple, CHECKED green, Total blue. Unselected cards have no colored glow and no border change; their existing
icons and layout remain unchanged. The selected card's surface border also uses the matching status color.
On first load the list is filtered to the pending-family statuses (`pending`, `confirmed`, `arrived`, missing status;
`waiting` excluded) until another card is selected or a search query is entered. All four counts come from the full
result set and do not change with the selected card.

| Stats key           | Card label | `TabType` value | Icon                     | Cards shown                                                                |
|---------------------|------------|-----------------|--------------------------|----------------------------------------------------------------------------|
| `pending`           | `Pending`  | `upcoming`      | `BoltOutlined`           | `pending`, `confirmed`, `arrived`, missing status; excludes `waiting`        |
| `waitList`          | `Waiting`  | `waiting`       | `HourglassEmptyOutlined` | `waiting` only                                                             |
| `checkedIn`         | `CHECKED`  | `checked_in`    | `CheckCircleOutlined`    | `checked_in` only                                                          |
| `todayReservations` | `Total`    | `history`       | `GridViewOutlined`       | Every status (no status filter — internal value `history`)                  |

### Search Fields

Search matches across **all reservations of the selected event regardless of the selected status card**. While a query
is present, every status is considered (`pending`, `confirmed`, `arrived`, `checked_in`, `waiting`, `cancelled`,
`no_show`, `completed`) and the card filter is ignored — typing a guest name finds the reservation even if it would sit
behind a different card. The status-card filter applies only when the search box is empty.

Fields matched:
- Guest name
- Guest `phoneNumber` (derived from `guestLookup`; `null` displays/searches as `—`)
- Reservation ID
- Table label

Display data and search both read the canonical `guest.phoneNumber` through `buildReservationDisplayData`; reservation
documents still store only `guestId`, never a copied phone number.

The mobile sheet's single search field writes the same `searchQuery` immediately; it does not introduce a separate
search value or a deferred Apply step. Clearing the query re-applies the currently selected card — `Pending` by default —
and the page returns to the status-filtered list.

### Pagination (10 per page)

- `ReservationsPage` owns one page-local `useState(1)` and a module-level `PAGE_SIZE = 10`; there is no shared pagination
  hook, Redux state, or URL state.
- `totalPages = Math.max(1, Math.ceil(searchedData.length / PAGE_SIZE))` and `safePage = Math.min(page, totalPages)` are
  computed during render. The render-time clamp shows the last valid page immediately when a filter shrinks the result
  across a page boundary, with no empty-slice flash and no effect-based page reset.
- Both viewports paginate at 10 items: the mobile `ReservationCard` stack and the desktop `ReservationTable` render only
  the slice `(safePage - 1) * 10` → `safePage * 10`. Status `StatCards` remain filters and are not paginated.
- Order: the guests who arrive first come first, and among those of the same time whoever booked first (`sortByArrival` in
  `utils/operations.ts`). Guests of an event who come after midnight stand behind those of the evening. This holds for every status card and for the search.
- The shared `ListPagination` sits inside the existing `PageScrollArea`, after the mobile/desktop branch: "Showing 1–10 of 23
  reservations" from 600px, and the page buttons (`aria-label='Reservation pagination'`, 44px on phones, 36px above) only when
  there is more than one page.
- Page 1 is restored by page-local wrappers on search typing/clear (desktop and mobile sheet), status-card selection,
  and event selection (desktop menu and mobile native picker). Opening or closing a dialog or the filter sheet does not
  reset the page, and neither does a hook-driven event change.
- Detail lookup, the empty gate and status/search filtering still use the unpaged `searchedData`; stat cards keep using
  the hook's full `allDisplayData` counts. Only the displayed lists use the page slice. Search/status-card semantics,
  control counts, and existing test ids are unchanged.

### States

- **Loading**: Header chrome visible + centered CircularProgress
- **Error**: Centered message + Retry button
- **Empty restaurant service**: The selected status card shows its empty state when no matching service bookings exist.
- **Empty (no matching reservations)**: SearchOffOutlined icon + "No reservations found"
  - Search active: "Try adjusting your search query." — the search already spans every status, so changing status cards
    cannot surface new results; only a different query can.
  - Search empty: "Try adjusting the status filter." — the selected card's statuses have no reservations; with the
    `Pending` default this is the first-load empty state when no pending-family bookings exist.
- **Data**: Cards on mobile (<600px), Table on desktop (≥600px)
- **General Mode**: Internal fallback when `selectedEventId` is `null` (queries venue reservations). The page only
  renders the empty/No-Active-Event state in this mode — the reservations list/table always requires a selected event.

### Design Notes

- Uses the [app theme](../stack/theme.md) shared by operations pages
- Status badges: free=#9E9E9E, reserved=#3b82f6, occupied=#FF9800
- `ReservationCard`, `EventCard` and `TableCard` share `CardFrame`, `CardMeta` and `CardMenu` (`src/modules/app/components/`)
- Tags derived from GuestProfile.tags + keyword detection in notes (Birthday, Walk-in, Special Request)
- Guest data resolved via guestLookup map built from organization-wide guest query

## Data Flow

### Inputs

- **Firestore collection:** `reservations/`
- **Add-route form input:** on `/operations/reservations/add`, the shared dialog fetches all venue/org events through `useEventsByVenue` and takes `eventId` from the required Event select; the page's `selectedEventId` remains filter/data-scoping only
- **Services:** `src/services/reservations.ts`
- **Hooks:** `src/hooks/reservations.hooks.ts`
- **Query keys:** `reservationKeys` in `src/hooks/queryKeys.ts`

### Outputs

- Wait-list create from `/operations/reservations/add` writes the form-selected `eventId` into `CreateReservationInput` with `status: 'waiting'`; every other create key and every gated-off mode stay unchanged
- Reservation created with optional table assignment (no table doc write); guest creation carries the form's trimmed email (`''` when blank) and `phoneNumber` (`null` when blank), while a `phoneNumber` match writes only a non-empty address
- Status transitions update reservation document only — table status for events is derived from reservations per event; email changes stay on `guestProfiles`

## Types

```typescript
export type ReservationStatus =
    'pending'
    | 'confirmed'
    | 'arrived'
    | 'checked_in'
    | 'cancelled'
    | 'no_show'
    | 'completed'
    | 'waiting';

export interface Reservation {
    id: string;
    organizationId: string;
    venueId: string;
    eventId: string;
    guestId: string;
    tableId: string | null;
    status: ReservationStatus;
    guestsCount: number;
    deposit: number;
    depositCurrency: string;
    notes: string;
    date: string;
    time: string;
    tag: ReservationTag | null;
    reservedBy: string;
    createdAt: string;
    updatedAt: string;
    createdBy: string;
}
```

## Business Rules

1. **Scope comes from the active venue, resolved role-aware.** Every query and every write is scoped by the active
   venue's `organizationId` + `venueId`, taken from `useActiveVenue()`. The org id is the venue owner's uid for both an
   owner and an org-assigned team member; the signed-in operator's own uid is never used as the org. An owner-scoped
   venue lookup silently yields "no data" for a team member, so it must not be used for scoping.
2. **A hidden write is preferred to a disabled one.** Missing `reservations` CREATE / UPDATE / DELETE removes the
   affordance (add button, row menu entries, Check In, dialog Delete/submit) instead of greying it out; the dialog
   itself falls back to `readOnly` when the route's bit does not cover the write it hosts.
3. **A denied floor deep link redirects, it does not dead-end.** `…/tables/:tableId/{add|edit}` without the matching
   bit bounces (`replace`) to the plain floor path with `?highlight=` intact; `details` stays reachable as a READ view.

4. **Creator attribution uses `reservedBy`.** `createdBy` records the account that entered the booking and remains
   unchanged. The *Creator* column and details show the user selected in the form's "Reserved by" dropdown, falling
   back to `createdBy` for older bookings without `reservedBy`. New bookings default to the signed-in user. The
   dropdown includes active venue team members and the venue owner, even when the owner has no venue assignment. The
   [Analytics & Reports](analytics-reports.md) Users chart, *Top Creator* card, and team rows credit that user even when
   somebody else created the booking. Reporting also buckets by `createdAt`, not the reservation's own `date` field.

### Status Lifecycle (ADR-009)

```
pending ──→ confirmed ──→ checked_in
  │              │
  ├──→ cancelled └──→ cancelled
  │
  └──→ no_show
```

- Terminal states: `cancelled`, `no_show`, `completed` — write-only, no transition out
- `completed` reservations remain in History. Edited to `free`, `arrived` and `checked_in` become `completed`, because the
  guests have left; `pending` and `confirmed` move to `waiting` (table detached)
- Status transitions are enforced at the service level (throws on invalid transition)

### Table Status Derivation

Table status is DERIVED from reservation documents per event — NOT stored on table docs:

| Reservation Status | Derived Table Status | Notes                     |
|--------------------|----------------------|---------------------------|
| `pending`          | `reserved`           | Table shows blue border   |
| `confirmed`        | `reserved`           | Table shows blue border   |
| `arrived`          | `occupied`           | Table shows orange border |
| `checked_in`       | `occupied`           | Table shows orange border |
| `waiting`          | `reserved`           | Only when a tableId is still attached (bug-state) — detach to waiting lists `tableId: null`, so waiting normally leaves the table `free` |
| `cancelled`        | `free`               | No active reservation     |
| `completed`        | `free`               | No active reservation     |
| `no_show`          | `free`               | No active reservation     |

Derivation is handled by `deriveTableStatusMap()` in `tableUtils.ts`. Shared `useTableStatusMap()` hook provides
consistent cross-page usage.

```typescript
// Creates a Reservation document with auto-ID. No table doc mutation.
// See src/services/reservations.ts for implementation.
function createReservationWithTableAssignment(data: CreateReservationInput): Promise<string>;
```

Creates Reservation document with auto-ID. No table doc mutation.

**`reservationStatusToTableStatus()` mapping (used by `updateReservationWithTableSync`):**

- `pending` / `confirmed` / `waiting` → `'reserved'`
- `arrived` / `checked_in` → `'occupied'`
- `cancelled` / `no_show` / `completed` → `'free'`

#### Reservation Form — Status Behavior

- **Create mode:** Creating with `free` is blocked; the `reserved`/`occupied` selection otherwise does **not** change
  the saved status — new reservations are always written with lifecycle status `confirmed` (dropdown value ignored on
  create)
- **Edit mode:** Status prefill maps existing `ReservationStatus` to form values (`pending/confirmed→reserved`,
  `arrived/checked_in→occupied`, `cancelled/no_show/completed/waiting→free`)
- **Setting to `free` on edit (table mode):** Guests who were at the table (`arrived/checked_in`) have left: the reservation
  becomes `completed` and keeps its table for the record. For `pending/confirmed` and the legacy waiting bug-state, detaches the reservation — writes lifecycle status `waiting` and sets `tableId: null` via
  `moveReservationToWaitingList(id, extraUpdates)`, preserving same-submit field edits (guests, notes, date, time,
  tag, reservedBy) in the same write. The reservation appears under the **Waiting** status card and the table becomes available.
  Terminal reservations (`completed/cancelled/no_show`) are NOT resurrected — they keep `completed` (History).
- **Mapping:** Form uses `free|reserved|occupied` (table-status UX). On create, `reserved`/`occupied` are mapped to
  lifecycle status (`reserved→confirmed`, `occupied→checked_in`). On edit, `reserved`/`occupied` update normally
  (`reserved→confirmed`, `occupied→checked_in`); selecting `free` follows the rule above.

## Service Functions

| Function                                            | Returns               | Notes                                     |
|-----------------------------------------------------|-----------------------|-------------------------------------------|
| `getReservation(id)`                                | `Reservation \| null` | Doc ID lookup                             |
| `getReservationsByEvent(eventId)`                   | `Reservation[]`       | All for event                             |
| `getReservationsByEventWithStatus(eventId, status)` | `Reservation[]`       | Filtered                                  |
| `getReservationsByVenue(venueId, organizationId)`   | `Reservation[]`       | All for venue (org-scoped read)           |
| `getReservationsByGuest(guestId)`                   | `Reservation[]`       | Guest history                             |
| `createReservation(data)`                           | `string` (new ID)     | Auto-ID                                   |
| `createReservationWithTableAssignment(data)`        | `string` (new ID)     | Creates reservation only (no table write) |
| `updateReservation(id, data, assignScheduled?, seen?)` | `void`             | Partial update (no table sync). `seen`: see [Two people change one booking](#two-people-change-one-booking) |
| `moveReservationToWaitingList(id, extraUpdates?, seen?)` | `void`                | Sets `waiting` + `tableId: null` (detach); `extraUpdates` preserves non-lifecycle edit fields in the same write |
| `updateReservationWithTableSync(id, status)`        | `void`                | Updates reservation only (no table write) |
| `deleteReservation(id)`                             | `void`                |                                           |

## Hooks

| Hook                                      | Type     | Input                     | Returns               | Invalidates                                                |
|-------------------------------------------|----------|---------------------------|-----------------------|------------------------------------------------------------|
| `useReservation`                          | Query    | `reservationId`           | `Reservation \| null` | —                                                          |
| `useReservationsByEvent`                  | Query    | `eventId`                 | `Reservation[]`       | —                                                          |
| `useReservationsByEventWithStatus`        | Query    | `eventId, status`         | `Reservation[]`       | —                                                          |
| `useReservationsByVenue`                  | Query    | `venueId, organizationId, created` | `Reservation[]` | —  (Reports only; `created` is the period)                  |
| `useReservationsByEvents`                 | Query    | `eventIds, organizationId` | `Reservation[]`      | —                                                          |
| `useReservationsByGuest`                  | Query    | `guestId`                 | `Reservation[]`       | —                                                          |
| `useCreateReservation`                    | Mutation | `CreateReservationInput`  | `string`              | `reservationKeys.all`                                      |
| `useCreateReservationWithTableAssignment` | Mutation | `CreateReservationInput`  | `string`              | `reservationKeys.all` + `reservationKeys.byEvent(eventId)` |
| `useUpdateReservation`                    | Mutation | `{reservationId, data}`   | `void`                | `reservationKeys.detail` + `all`                           |
| `useMoveReservationToWaitingList`         | Mutation | `{reservationId, extraUpdates?}`    | `void`                | `reservationKeys.detail` + `all`                           |
| `useUpdateReservationWithTableSync`       | Mutation | `{reservationId, status}` | `void`                | `reservationKeys.detail` + `all`                           |
| `useDeleteReservation`                    | Mutation | `reservationId`           | `void`                | `reservationKeys.all`                                      |

> **Note:** Table cache is NOT invalidated on reservation mutations — table status is derived from reservations

## Two People Change One Booking

Who does what is agreed in the team. The app only makes sure that nothing is lost by accident.

- **Different fields:** both changes are kept. A form sends the booking as it was last shown (`seen`), and the save leaves out every
  field that is still the same there.
- **The same field:** nothing is saved. The form says what the colleague entered, such as "A colleague changed the number of guests to
  4. Save again to use your version instead.", and keeps what was typed. Saving again is the decision.
- **Both entered the same:** there is nothing to ask.
- Date, start and end count as one field, and so do first and last name.
- It works the same in the restaurant form, in the form on the floor plan, and for the contact details of the guest.

The comparison is in `services/ownChanges.ts` and runs inside the transaction of the save, so it costs no extra read for a booking. The
sentence comes from `reservations/utils/colleagueChanges.ts`, and `hooks/useSeenRecord.ts` remembers what people saw in a form on live data.

## Edge Cases

- **No table assigned:** `tableId` is `null` until `createReservationWithTableAssignment` or manual assignment
- **Concurrent assignment:** two people who give the same table to different guests at the same moment. Only one gets it: the
  lock of the table refuses the other, who reads that the table is already reserved
- **Two people edit one booking:** see [below](#two-people-change-one-booking)
- **Invalid transition:** Service throws if status change violates the lifecycle rules
- **Empty results:** All `get*` functions return `[]` when no reservations exist
- **Org id unavailable (active venue not loaded / read failed):** the scoped queries stay inactive; guest names fall
  back to "Unknown" and the list shows the empty state. This is distinct from "the org has no reservations"
- **`tables` READ but no `reservations` write on the manage floor view** (`EventAllTablesPage`, Floor Plan tab): a
  reserved/occupied table opens the `ReservationDetailModal` with no Edit, no Check In and no floor-plan/assign action;
  a free table opens nothing at all and stays unselected. Re-clicking the same reserved table does not toggle the
  highlight off.
- **`reservations` UPDATE on the manage floor view** (`EventAllTablesPage`, Floor Plan tab): a reserved/occupied table
  also opens the details modal — now carrying Edit and Check In — instead of the edit form; Edit inside the modal opens
  the form on the same reservation. Check In closes the modal only on success. A free table still opens the create form
  (`readOnly` when CREATE is absent).
- **Occupied table on the event floor view** (`EventFloorPage`): opens that same read view **without** Check In even with
  UPDATE — Check In is the `reserved → occupied` write, so it is withheld by status on that page. See
  "Table click (`EventFloorPage`, canvas)"
- **Deep link to a denied `…/tables/:tableId/add` or `/edit`:** redirected (`replace`) to the plain floor path; nothing
  renders at the denied URL
- **Direct `/operations/reservations/:reservationId/details` URL for a non-pending booking:** accepted limitation of the
  `Pending` default — detail lookup reads the tab-filtered `searchedData`, so the modal does not open on first load.
  Selecting the matching status card (or entering a search that matches the reservation) surfaces it; detail lookup
  itself is unchanged.

### Event Filter ("Select event") Visibility

The dropdown is hidden in restaurant mode. In event mode its visibility follows the venue's event state:

- **Hidden** when there is neither a running nor an upcoming event. In that case the sm+ tools row shows only Search + Add Reservation; the mobile sheet omits the
  event row and keeps only the search field (with Add Reservation in the header).
- **Shown** when an event is running or upcoming.
- **Event that started yesterday and still runs:** it is appended to the option list when absent from the future/today
  options, so it can still be selected.
- Downstream data gating relies on `selectedEventId` alone (not on the filtered event list) so its
  reservations render even though the filtered `events` list is empty.

The hook exposes `hasActiveEvent` and `showEventFilter` to drive this without duplicating the event-filtering logic in the page.

## Dependencies

| Type       | File                                                  | Purpose                                                                                             |
|------------|-------------------------------------------------------|-----------------------------------------------------------------------------------------------------|
| Service    | `src/services/reservations.ts`                        | Firestore CRUD + table sync batch writes                                                            |
| Hooks      | `src/hooks/reservations.hooks.ts`                     | TanStack Query hooks                                                                                |
| Hooks      | `src/hooks/events.hooks.ts`                           | Existing `useEventsByVenue` supplies the add-route Event options for the active venue/org           |
| Hooks      | `src/hooks/useActiveVenue.ts`                         | Role-aware active venue + org resolution (`venueId`, `organizationId`, `isLoading`)                 |
| Utils      | `src/modules/floorEditor/utils/eventSelection.ts`     | Pure default-event selection and `Name — DD-MM-YYYY` menu-label formatting                          |
| Types      | `src/types/firestore.ts`                              | `Reservation`, `ReservationStatus`, input types                                                     |
| Query keys | `src/hooks/queryKeys.ts`                              | `reservationKeys` factory                                                                           |
| Table sync | `src/services/tables.ts`                              | Referenced for table updates in batch writes                                                        |

The schedule route is available with a running or upcoming event or with Day to day operations enabled, the restaurant floor with Day to day operations enabled. No bookings are moved between the two.

The Assign reservations picker includes unassigned bookings of the event on the Event tab. Selecting one opens its details and the event table assignment flow. Event bookings with an assigned table outside the visible floor or an unusable arrival time remain in the notice.

## Status lifecycle

This is an illustrative map of the stored status values and verified write paths, not an enforced state machine: the source contains no transition validator.

```mermaid
stateDiagram-v2
    state "Waiting" as waiting
    state "Confirmed" as confirmed
    state "Checked" as checked_in
    state "Pending / Arrived" as other_active
    state "Completed / Cancelled / No Show" as terminal
    state "Status write (no validator)" as write

    [*] --> write: create or edit via ReservationFormDialog
    write --> confirmed: "table reserved (form default)"
    write --> checked_in: "table occupied"
    write --> terminal: "edit to free after the guests came, or terminal edit"
    write --> other_active: "direct status write"
    write --> waiting: "wait-list add, or edit to free before the guests came -> detach"
    waiting --> write: "generic updateReservation(status)"
    confirmed --> write: "generic updateReservation(status)"
    checked_in --> write: "generic updateReservation(status)"
    other_active --> write: "generic updateReservation(status)"
    terminal --> write: "generic updateReservation(status)"
```

Restaurant bookings without an event: [Restaurant schedule and floor](restaurant-schedule.md).
