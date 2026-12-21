# Reservations

## Purpose

This page describes reservation CRUD, table assignment, and the reservation lifecycle. It is written for developers working on booking flows and for reviewers checking status and duplicate-table rules.

## Overview

The `/operations/reservations/schedule` workspace uses the shared page shell, header and responsive `lg` container.
The header opens the shared navigation drawer on desktop and mobile. The calendar sits below the header in a bordered panel with its own scrolling area. On the current service day,
the grid initially scrolls to the current time. The workspace supports service-day bookings without an event.
It uses the active venue's floor map, timezone and service hours. Day view positions bookings by table and
arrival time and optional duration, while week and month views summarize dates. Staff can create, edit, move and resize bookings with
reservation permissions. The selected date's occupancy counts distinct tables with checked-in bookings.
Bookings outside opening hours remain visible and can be created. Overnight service periods retain their
opening date. Missing hours default to 08:00–23:00 daily. An unset timezone uses the device zone
until configured in the venue form.

Event reservations remain in the same `reservations` collection. The schedule displays their stored local arrival
date and time using a short visual marker. No end time is written. Unassigned active bookings appear in the Assign reservations picker. Assigned entries without a usable time or visible table remain in a separate notice. The event workflow remains available for editing those bookings.
When an event is active, the schedule shows only that event's reservations and original floor. Without an active
event it shows only restaurant service reservations and the active restaurant floor. Switching contexts leaves both
sets of records unchanged. Event blocks open details and can be dragged to change the stored local date, time and table.
The table transaction rejects another reservation assigned to that event's table, regardless of time. The floor action opens
the corresponding event or restaurant floor.
Add Reservation opens the existing event form in place when an event is active, with the selected work date and event.

The dashboard opens `/operations/reservations/floor/:floorId` for the active venue's restaurant floor. This uses the
shared read-only floor canvas and displays bookings for the selected service date. Selecting a free table
opens the restaurant editor with that table selected. Selecting a booked table shows its active bookings,
with edit and check-in actions when permitted. The editor uses the same service reservation writes and
table conflict transactions as the schedule. The reservations list also supports Restaurant service,
including date and table columns, and uses the venue setting and active event to select the booking context.
The reservations route opens the active event when one exists. Without an active event, the venue setting
`dayToDayBusiness` enables restaurant service. Missing or false settings remain event-based. An explicit `eventId`
selects a valid event explicitly, even without an active event. Legacy `mode=restaurant` links cannot override the venue setting. A new floor booking saves as pending, appears in the list's Pending card and uses the same
service document for the scheduler and floor status. Existing confirmed bookings also appear in Pending.
The restaurant list filters by `serviceDate` before calculating status counts and search results. Work date defaults
to the venue's current local date and can be changed with the date picker or day arrows. Event queries remain unfiltered by work date.
The page hides the event selector in restaurant mode and retains it in explicit event mode.
The selector offers event IDs only. The schedule guard allows an active event or an enabled day-to-day venue.
The compact editor pairs Work date with Guests at equal widths directly above Starts and Ends. Floor and schedule
edits pair Status with Reserved by. Floor status offers Free, Reserved and Occupied, saving completed, confirmed and checked-in respectively.
The new schedule reservation form instead displays an optional Tag using the shared reservation tag options. New
unassigned schedule and restaurant list bookings save as waiting, which the list counts and filters under Waiting.
Their detail table action opens the active floor for assignment. Assigning a table confirms the booking. Floor adds
retain their assigned-table status. Schedule and floor edits retain their Status control and existing tag. Tags participate in draft restoration and writes.
Restaurant list details open the assigned floor with a table highlight. Selecting that table or Check opens the shared
check-in confirmation. The restaurant editor offers confirmed deletion when the operator has delete access.
Restaurant list add/edit forms display one Tag alongside Reserved by in place of Status. List edits preserve
the existing status. Floor add/edit forms display Tag full width above Status and Reserved by.
New schedule and list forms use the Add to Wait List title with a no-table-assigned detail.
Edits preselect the saved tag and include tag changes in dirty tracking and update writes.
Free clears the service booking's `tableId` and completes it. The transaction removes only that booking's lock entry,
and the schedule excludes completed service bookings from blocks, assignment lists and totals. The floor clears the
highlight after release and ignores stale highlights on free tables. New bookings cannot be created as Free.
An unchanged displayed choice
preserves its original legacy status. Occupied requires an assigned table. The floor's scheduled-booking switch appears above the contact fields and hides first and last
name while requiring a booking selection. Phone and email remain visible. Changing Starts sets Ends one hour later
in the venue timezone when an existing end is present, including overnight rollover. New bookings may leave Ends
blank. Create and Save require valid names or a scheduled selection, a work date, a positive guest count and a valid
arrival time. Notes follow these fields. The schedule
opens the existing restaurant floor from the Table action in edit mode. New reservations hide that action. Selecting a table returns to the draft, and Back
leaves the draft unchanged. The floor displays daily statuses and checks date conflicts and table capacity.
The “Assign reservations” button opens a searchable picker of unassigned or other-floor service entries for the selected day,
with inline guest name, time and guest count separated by hyphens.
The picker pages results in groups of three, with Load more and Previous controls. Search filters the full list and resets the page.
independent of status filters and guest search. Selecting an entry opens
`ReservationDetailModal`. Its assignment action opens the same floor
for the existing booking. `AssignTableConfirmation` is shared with the event assignment page. Confirming writes the
table and confirmed status atomically, checking the original table and venue scope before the write. A successful
assignment stays on the floor with a success banner and no pulse; cancellation and errors leave the operator on the floor.
The confirmation follows the floor check-in dialog styling, including its divider, body spacing, outlined actions
and pending progress indicator.
Scheduled bookings open the details modal. Its view action opens the active floor with `?highlight=` for the assigned
table. `FloorCanvas` uses the shared `TableShape` operational pulse and the usual reserved blue border. Normal table
clicks do not move the highlight.
Guest-name search expands and fades in from the right beside the date, with an animated collapse and reduced-motion
support. Vertical padding inside the animated wrapper keeps the focused floating label visible. The closed field is inert
and hidden from assistive technology. Search supports clearing, Escape and click-away without moving focus. Search highlights
matching blocks and period cards without hiding other bookings. The day grid scrolls
to the first visible match. Conflict messages use the shared error banner treatment with a red left border.
The exact table-conflict message dismisses after five seconds. Repeated conflicts restart the timer and other errors
remain visible. Normal floor date arrows shift the working date and query; assignment mode hides date controls.
`ScheduleGrid` sorts columns with a numeric-aware label collator and preserves input order for equal labels.
The schedule toolbar and shared editor display dates as `DD/MM/YYYY` and pass `YYYY-MM-DD` to state and persistence.
Mouse pointer capture pans empty grid surfaces on both axes. Booking controls, touch gestures and native scrolling remain available.
The scroll region hides browser scrollbars and is focusable with a visible keyboard focus indicator.
During assignment, the floor displays the normal service-date statuses and checks date conflicts separately.
Existing-reservation assignment accepts only tables displayed as Free. Reserved or Occupied clicks show
`FloorPlanNotice` with “Table has a different reservation assigned.” regardless of interval overlap. Draft assignment
continues checking the work date and excludes the current reservation. Event assignment distinguishes its
own table from another booking.
Assignment mode shows a dismissible `PageInfoBanner` beneath the floor header until assignment completes. It has no
timeout. Restaurant Starts and Ends use `FormTimePicker` with controlled closing. Desktop closes after selecting
either list option, preserving the other time section. The mobile clock keeps hour selection open until minutes
are selected. Exact minutes can also be entered in the field.
ScheduleSummary opens `RestaurantFloorPage` for the selected date and active floor. Assignment hides Today and
Working date. A restored assignment on another date shows `PageInfoBanner` with an action to return to the original
reservation or draft date before assigning.
`ScheduleToolbar` filters by Free, Reserved or Occupied. Free shows tables without active bookings on the selected
day; Reserved and Occupied filter booking status. `ScheduleGrid` keeps the current-time line below sticky headers.
`SchedulePeriodOverview` colors reservation, guest and seated counts purple, green and orange. Successful changes
use `SuccessBanner` and dismiss after five seconds. Table conflicts show the shared service error message directly.
Schedule details offer Check for assigned reserved bookings with update access. Unassigned bookings hide Check.
Schedule blocks use the shared floor
status colors, blue for reserved and orange for occupied. Floor reservation details omit Add reservation.
Create or Save writes the booking and table together using the existing conflict transaction. The floor fixes the selected table and offers
a searchable Guest name selector for assigning unassigned scheduled bookings. Options display guest name, time and
guest count separated by hyphens. Assignment updates
the existing booking atomically and rejects bookings already assigned elsewhere. Legacy unassigned
service bookings remain eligible. Create and Save submit new and existing bookings respectively.
The selected booking must remain eligible for the venue and work date. Save requires a change from
the initial values and is disabled again when changes are reverted, including times and contact details.
Existing overnight bookings remain valid, and end times earlier than the start roll into the next day. A future
following-day start control may be useful for overnight service. Successful writes invalidate schedule queries.

Table actions use `/tables/:tableId/add` and `/tables/:tableId/details` beneath the floor route.
`RestaurantBookingDialog` shows an inline loading indicator while required data and authentication resolve,
then opens the editor. A failure displays an actionable error dialog.
Editing uses `/tables/:tableId/reservations/:reservationId/edit`. The service date is retained in the URL.
The floor route without an ID remains available for the active floor. The floor and schedule share the
service editor. An unset or invalid venue timezone uses the device timezone with a warning until saved.

`ReservationsPage` lists bookings with tabs, search, and stat cards. A reservation links an event, guest profile, and optional table. `ACTIVE_RESERVATION_STATUSES` determines which bookings block double assignment.

### Diagram D7 Reservation Lifecycle

Diagram D7 is an illustrative map of the stored status values and verified write paths, not an enforced state machine: the source contains no transition validator.

```mermaid
stateDiagram-v2
    state "Waiting" as waiting
    state "Confirmed" as confirmed
    state "Checked In" as checked_in
    state "Pending / Arrived" as other_active
    state "Completed / Cancelled / No Show" as terminal
    state "Status write (no validator)" as write

    [*] --> write: create or edit via ReservationFormDialog
    write --> confirmed: "table reserved (form default)"
    write --> checked_in: "table occupied"
    write --> terminal: "table free (terminal edit)"
    write --> other_active: "direct status write"
    write --> waiting: "wait-list add or live edit to free table -> detach"
    waiting --> write: "generic updateReservation(status)"
    confirmed --> write: "generic updateReservation(status)"
    checked_in --> write: "generic updateReservation(status)"
    other_active --> write: "generic updateReservation(status)"
    terminal --> write: "generic updateReservation(status)"
```

## Architecture

`useReservationsPage` coordinates page state; reservation service helpers keep `tableId` in sync with assignment. `ReservationFormDialog` uses table-status UX values (`free|reserved|occupied`) mapped to lifecycle statuses on write (`free → completed`, `reserved → confirmed`, `occupied → checked_in`; a live reservation edited to a free table is detached to `waiting`). Wait-list add writes `waiting` with the Event selected in the dialog. There is no transition validator: status changes are direct document writes. Guest identities are deduplicated by nullable `phoneNumber` within an organization; blank numbers are never deduplicated. `AssignTablePage` and `ReservationFloorPlanPage` keep shared `FloorCanvas` wheel/touch gestures, but no longer render Reserved/Occupied legends or zoom toolbars; each ready/loading header exposes a single `recenter floor map` IconButton (`CenterFocusStrong` → `fitToScreen`). Highlighted tables use the shared red `TableShape` selection highlight. `StatCards` keep the existing layout and white icons; only the selected card receives a matching status border and orange/purple/green/blue status glow according to Pending/Waiting/CHECKED/Total. Unselected cards retain their existing neutral border and no colored glow.

## Implementation Details

1. **Entry point:** `operations/reservations` renders `ReservationsPage`; the details modal URL
   (`…/:reservationId/details`) is the **same page instance** because one shared, non-blocking
   `ReservationVisibilityGuard` wraps both routes inside the `reservations` READ gate — filter/tab/search/page state
   survives list↔details. `/add` and `/edit` sit behind their own `PermissionGuard` layers and mount their own instance;
   `AssignTablePage` and `ReservationFloorPlanPage` are separate pages. See [Pages: Reservations](../../pages/reservations.md#route-guards-shared-visibility-gate-and-list-state).
2. **Components:** `ReservationCard`, `ReservationTable`, `ReservationTabs`, `StatCards`, `EventSelector`, `ReservationSearch`, `ReservationDetailModal`, `ReservationFormDialog`.
3. **Hooks / state:** `useReservationsPage`, `useReservationsByEventWithStatus`, `useReservationsByVenue`, `useTableStatusMap`; query keys `reservationKeys`, `guestKeys`.
4. **Services called:** `src/services/reservations.ts` (`createReservation`, `updateReservation`, `deleteReservation`, `createReservationWithTableAssignment`, `updateReservationWithTableSync`, `moveReservationToWaitingList`), `src/services/guests.ts` (`findOrCreateGuest`).
5. **Collections accessed:** `reservations`, `guestProfiles`, `events`, `tables`.
6. **Authorization checks:** `PermissionGuard` gates reservations READ/CREATE/UPDATE; rules enforce `can('reservations', action)` plus org/venue checks.
7. **Post-success behaviour:** Mutations invalidate `reservationKeys`; table assignment mirrors `tableId`; `moveReservationToWaitingList` sets `status:'waiting'` and `tableId:null`.
8. **Error handling:** Inline form validation, `STATUS_STYLE`/`TAG_COLORS` presentation, and normalized query errors through app error components.
9. **Responsive filters:** at `sm+` the legacy Search + `EventSelector` + Add Reservation tools row is unchanged. Below
   `sm` a 44px-tall, left-aligned Filters trigger showing only the "Filters" title opens a bottom `SwipeableDrawer`
   holding one `ReservationSearch` field in `sheetMode` and, when `showEventFilter` is true, one row with a native
   OS/touch `EventSelector` (`native` prop, real `<option>` children), labelled by the visible "Reservation Filters"
   heading; the sheet column uses a 12px gap between them and reserves bottom-nav clearance as bottom **padding** (not
   margin, to avoid a gray `backgroundApp` gap) with the standard sx-array fallback pair (`MOBILE_NAV_LIFT_FALLBACK` =
   `80px`, then `MOBILE_NAV_LIFT` = `max(80px, calc(64px + env(safe-area-inset-bottom)))`). The paper `maxHeight` is
   unchanged. Only one filter surface exists per viewport: the desktop tree is not mounted on
   mobile, and the sheet is not mounted at `sm+`. Filters apply on change without Apply/Reset; the drawer's open state is page-local and resets
   whenever the success tree unmounts (viewport crossing, loading, error, venue error, add/edit route) without clearing
   search/selection. Details is no longer one of those triggers — the shared guard keeps the page mounted. Add Reservation shows icon + label on both viewports, stays in the header, and is never mounted
   in the sheet. Interaction details are owned by [Pages: Reservations](../../pages/reservations.md).

## Source Code References

- `src/modules/reservations/pages/ReservationsPage.tsx` (`ReservationsPage`)
- `src/modules/reservations/hooks/useReservationsPage.ts` (`useReservationsPage`)
- `src/services/reservations.ts` (`ACTIVE_RESERVATION_STATUSES`, `moveReservationToWaitingList`)
- `src/modules/floorEditor/components/ReservationFormDialog.tsx` (`ReservationFormDialog`)
- `src/modules/floorEditor/utils/eventSelection.ts` (`selectDefaultEventId`, `formatEventStartDate`, `formatEventOptionLabel`)

## Dependencies and Relationships

Reservations drive derived [Tables](../07-features/tables.md) status and the [Floor Editor](../07-features/floor-editor.md) view. The event list is documented in [Events](../07-features/events.md). External reference is [Pages: Reservations](../../pages/reservations.md).

## Important Considerations

- The list stores its event selection in the `eventId` query parameter. Add preserves it across navigation,
  and the form uses it as the initial event when present in the venue's event list.

- The wait-list create form lists only returned venue events in its Event menu. It has no empty
  option and retains the required-field validation and automatic default selection.

- Eight `ReservationStatus` values exist; active ones are `pending, confirmed, arrived, checked_in, waiting`.
- No transition validator exists: `updateReservationWithTableSync` writes any `ReservationStatus` directly, and `moveReservationToWaitingList` detaches from any current status (hardcoding `status:'waiting'` and `tableId:null`). Creation writes are `confirmed` (form default), `checked_in` (occupied), `completed` (terminal free edit), or `waiting` (wait-list add or live edit → detach); `pending` is a stored active value, not a creation status. Wait-list add takes `eventId` from the dialog's required Event select; the page filter remains data-scoping only.
- Duplicate-table validation uses active statuses, so a waiting guest still blocks a double-booked table.
- `guestKeys.all` uses `['guest_profiles']` while the collection is `guestProfiles`; this is a cache-key trap only.
- Assigned-table mutations use `writeReservationAtomically` and per-table `reservationTableLocks` documents.
  Transactions serialize concurrent app writes, check one active reservation per table per service date or event and
  capacity, and release locks
  when bookings move, end or are deleted. Existing records seed a lock on first use. Deploy the matching rules,
  indexes and client together. Restaurant bookings and each event have independent availability. Restaurant table
  conflicts apply only to the same work date, including checked-in bookings. Direct privileged
  or modified-client writes are outside the client-side date check; a trusted server would be needed to enforce the
  same policy against modified clients. Existing duplicate assignments require manual reconciliation.
  Deploy the updated Firestore rules before the client to support nullable Ends.

## Related Documentation

- [Pages: Reservations](../../pages/reservations.md)
- [Tables](../07-features/tables.md)
- [Data Lifecycle](../05-data-model/data-lifecycle.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Event and service-day reservation CRUD, assignment, statuses, schedule and duplicate guards.
> **Verified against:** `src/services/reservations.ts` (`ACTIVE_RESERVATION_STATUSES`), `src/modules/reservations/hooks/useReservationsPage.ts` (`useReservationsPage`), `src/modules/reservations/pages/ReservationsPage.tsx` (`ReservationsPage`), `src/modules/floorEditor/components/ReservationFormDialog.tsx` (`ReservationFormDialog`), `src/modules/floorEditor/utils/eventSelection.ts` (`selectDefaultEventId`, `formatEventStartDate`, `formatEventOptionLabel`), `src/modules/reservations/components/EventSelector.tsx` (`EventSelector`), `src/modules/reservations/components/ReservationSearch.tsx` (`ReservationSearch`), `src/modules/reservations/types.ts` (`EventSelectorProps`, `ReservationSearchProps`)
> **Not covered / gaps:** Existing duplicate assignments are not automatically reconciled. Event bookings retain their stored arrival time.

The schedule assignment picker includes unassigned active-event bookings as well as unplaced service bookings. Event selections navigate to the existing event assignment page. Assigned event records that cannot be placed remain in the notice.
