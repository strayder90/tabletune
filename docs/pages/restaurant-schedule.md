# Restaurant schedule and floor

Day-to-day restaurant bookings without an event: the schedule, the restaurant floor and their shared editor. Event
bookings and the reservation list are in [Reservations](reservations.md). Code: `src/modules/reservations/schedule/`,
rules in `src/services/reservations.ts` and `src/utils/venue-time.ts`.

## Schedule workspace

On two-floor maps, **Floor 1** and **Floor 2** switch the day view's table columns. A booking assigned
on the other floor stays assigned. The assignment list checks all tables on the map. The restaurant floor
and schedule use the optional `level=1` or `level=2` query parameter to retain the selected floor alongside
the working date. A table link without a level can resolve the floor from its target table.

The **Scheduler** (`/operations/schedule`, same name in the sidebar) uses the shared page shell, header and responsive `lg` container.
The old `/operations/reservations/schedule` address redirects here.
On phones the shared bottom bar (no tab highlighted) opens the navigation drawer and is hidden while a reservation
form is open (`useHiddenBottomBar`); from `sm` up the header menu button does. The calendar sits below the header in a bordered panel with its own scrolling area. On the current service day,
the grid initially scrolls to the current time. The workspace supports service-day bookings without an event.
It uses the active venue's floor map, timezone and service hours. Day view positions bookings by table and
arrival time and optional duration, while week and month views summarize dates. What someone can do here depends on the
[Scheduler permissions](#permissions). The selected date's occupancy counts distinct tables with checked-in bookings.
Bookings outside opening hours remain visible. No booking can start at or end after closing time (see
[Closing time](#closing-time)). Overnight service periods retain their
opening date. Missing hours default to 08:00–23:00 daily. An unset timezone uses the device zone
until configured in the venue form.

Without an active floor map, the day view and the restaurant floor show an info banner with a **Floors** button
(`BannerLinkButton`, `floors` READ) that opens `/floor-maps`.

## On a phone

Below `sm` the grid would show two tables at a time, so `SchedulePhoneDay` replaces it, along with the week and month views, the
status filter and the summary cards. From top to bottom:

- **Filters** and Add Reservation (`SchedulePhoneFilters`). Filters opens the same sheet as on the Reservations page
  (`FilterSheet`) with the guest search and Work date. It stays open while another date loads.
- **Needs a table**, folded to one line with the number: the reservations that the Assign reservations picker offers, in a
  list that scrolls by itself. A tap opens the details with the table action, or without Can update the floor right away.
- **The day** by arrival time. Today it starts with late guests whose table still waits, then a "Now" line and everyone to come.
  Guests who are seated, and those who never came, are behind "Show 3 seated or earlier". The search shows everything it finds in this list,
  also those without a table, and hides Needs a table; **Clear search** then stands beside the date, and **Today** when another day is shown.

A day can have hundreds of reservations. The first 15 are drawn at once and the rest right after, in portions (`useGrowingList`), so the
day shows sooner and a tap is answered meanwhile. After a live change only the rows that changed are drawn again.
Phones skip the desktop grid calculations. The list groups bookings before drawing the batches, so adding a batch
does not require another pass over the day. The browser can skip painting rows far outside the viewport.

The permissions below apply here as well.

## Permissions

The Scheduler has its own permission, `schedule`, next to `reservations` for the Reservations page. Each action builds on
the ones before it:

| Permission | What it allows |
|---|---|
| Can view | The sidebar entry and the page. Add Reservation and Assign reservations are visible but disabled; reservations cannot be opened or moved, and the Total Guests and Reservations cards cannot be clicked. |
| + Can create | Add reservations, move them to another table, date or time, give a waiting one its table, and open the two cards. |
| + Can update | Click a reservation (in the grid, the picker or the Reservations card) for its details, with the table action and Check. |
| + Can delete | Nothing on the Scheduler itself; Delete in the edit form of the restaurant floor, after a confirmation. |

The details on the Scheduler have no Edit. A reservation with a table is edited, freed or deleted on the restaurant or event floor, one
without a table on the Reservations page.

With Can create but not Can update, picking a reservation under Assign reservations goes straight to the table choice.
The rules allow such a user to change only the table, date and time, and to confirm a pending or waiting reservation by
giving it a table (`movesReservationOnly`). A guest who already arrived can only be reassigned with Can update.

The restaurant floor and the event assign-table page are reached from both pages, so they accept either permission
(`useReservationAccess`). Opened from the Scheduler, the assign-table page returns there.

## Event bookings on the schedule

Event reservations remain in the same `reservations` collection. The schedule displays their stored local arrival
date and time using a short visual marker. No end time is written. Unassigned active bookings appear in the Assign reservations picker. Assigned entries without a usable time or visible table remain in a separate notice.
The Event tab works on that event's reservations and floor, the Day to day tab on restaurant reservations and the active
restaurant floor. Each also shows the bookings of the other side that keep a table, with the name of the event or "Day to day".
On the Event tab, day-to-day guests who keep their table can be adjusted like the others: a click opens the details, dragging
gives them another table. Their time stays the same. Event blocks on the Day to day tab are dashed and only to look at. Both count for the Free filter and for occupancy. The Day to day grid runs on for the first hour of an event that starts after
closing time, also when that is after midnight. Each tab opens on its own date, and switching leaves both sets of records unchanged. Guests of an event who are booked for the date before or after it show on the date of the event (`reservationDate`), so an event that starts after midnight also has those who come before. Event blocks open details and can be dragged to change the stored local date, time and table.
The table transaction rejects another reservation assigned to that event's table, regardless of time. The floor action opens
the corresponding event or restaurant floor.
On a large screen the Event tab waits for the day-to-day guests too, and shows the error with Retry when they cannot be read. Without them their
tables would look free. The list of a phone shows bookings and no free tables, so it does not wait.
On the Event tab, Add Reservation opens the event form in place, with the selected work date and event.

## Restaurant floor

The dashboard opens `/operations/reservations/floor/:floorId` for the active venue's restaurant floor. This uses the
shared read-only floor canvas and displays bookings for the selected service date. Selecting a free table
opens the restaurant editor with that table selected. Selecting a booked table opens the list of its reservations
(`TableReservationsDialog`): one card each (`TableReservationCard`), in the order the guests come, with time, party size, phone, tag, notes and status.
Tonight's event reservations of the table are in the list too, with "Booked for" and the name of the event. With update access
every card has **Edit**, **Free** and, until the guests are there, **Check**. **Add reservation** books the table once more; the
form suggests the next free time and ends the stay when the next guests need the table (`takenTimes`). The editor uses the same service reservation writes and
table conflict transactions as the schedule. The reservations list also supports Restaurant service,
including a date column. The table of a booking is in its details.

### Closing time

Day-to-day reservations stay within the closing time of their work date (`getClosingTime` in `utils/bookingTimes.ts`), also when that is
after midnight:

- A suggested stay of two hours is cut to closing time. It gets its full length back when the start moves to an earlier time.
- The time pickers of Starts and Ends do not offer times past closing. A typed one shows "The venue closes at 23:00." and cannot be saved.
  Choosing the closing hour in Ends sets closing time itself.
- Moving the booking to a day that closes earlier cuts its end. Late guests who are given a table stay until closing time at the latest.
- A saved booking that ends later, because the hours were changed since, can be edited as long as its times stay the same.
- A day without opening hours has no closing time, so it sets no limit. Guests of an event follow the times of the event.

## Which mode applies

One venue can be a restaurant by day and host an event at night, on the same floor map. Nobody switches anything by hand:
the clock does, in the **venue's timezone**. Rules: `src/utils/operations.ts`, `useReservationMode()`, `useOperationsTab()`.

**When an event runs.** A `confirmed` event runs from its start to its end. Drafts, completed and cancelled events never run.
The current event is the running one, otherwise the next one. The old `events.isActive` flag is no longer read or written. An
event without a usable end (older events were all saved with 23:59) ends when the venue opens next, or at 06:00.

**Tabs.** The dashboard, the Scheduler and the Reservations page show **Day to day** and **Event** (`OperationsTabs`) when the
venue has `dayToDayBusiness` on and an event of the current working day (`isEventOnWorkDay`): it runs now, or starts that day or in
the night after it. On all other days there are no tabs and Day to day stays, also after closing time. A venue without day to day
always shows its running or next event.
The Reservations page also offers **Event** for a later event (`plansAhead`), because its waiting list is only there: guests without a
table are added, seen and given one long before the day itself. It still starts on Day to day, also after closing time, until someone
chooses Event. The dashboard and the Scheduler leave a later event out.

| Moment | Selected tab |
|---|---|
| The venue opens, also while last night's event still runs | Day to day |
| The event starts, also during working hours | Event |
| The venue closes, until it opens again | Event; on the dashboard Day to day is then disabled |
| The event ends during working hours | Day to day |
| Tonight's event is cancelled | Day to day, also after closing time |

- Closing after midnight counts the same: with hours until 00:30, Event is selected from 00:30 until the next opening. A break
  between two periods of a day is not closing.
- A tab picked by hand is shared by the three pages and lasts until the next change in this table.
- A page with an open booking form or dialog waits until it is closed before it switches.
- The Scheduler and Reservations keep Day to day open after closing time, so other days can still be booked. Under the tab
  the working hours show in a small pill, green while the venue is open ("Open until 16:00") and in red while it is not.
- The two tabs are one pill whose highlight slides to the selected half. Event shows only its label, no event name or time.
- The Event tab is disabled when tonight's event is cancelled and no other confirmed event of that day replaces it. On the
  Reservations page it then opens the next event, if there is one.
- A tab picked by hand on a day without an event ends with that working day.
- `useNow()` ticks on the whole minute and half minute, and when a sleeping device wakes, so a switch is on time.
- `VenueTimeNotice` shows both clocks when the device's time differs from the venue's, on the dashboard, the Events page and
  the event form. A wrong venue timezone is the usual reason why an event "does not start".

**One set of tables.** A table that is reserved or occupied is so on both sides, whichever side booked it. `getTableRelease` in
`operations.ts` says when a booking gives its table back:

| Booking | Keeps its table |
|---|---|
| Guests checked in, restaurant | Until somebody frees the table. At the latest until the venue opens the next day (06:00 without opening hours), so the day starts with clean tables |
| Not checked in, restaurant | Until 1 hour after Starts (`NO_SHOW_MS`), or after the booking was made when that is later. Never past Ends |
| Event, checked in or not | From the arrival time of the guests until somebody frees the table, at the latest until the venue closes, or the event ends when that is later (`getEventTableEnd`) |

No job runs for this. Whoever reads a released restaurant booking sees it with status Waiting and without a table
(`withoutUnclaimedTable`, applied by the reservation hooks), so it is under Waiting on the Reservations page. The next change to it,
of any kind, also writes that down. Checking the guests in gives them their old table back while it is still free.

- The booking transaction refuses a table that is taken at an overlapping time (`isTableTaken` in
  `services/reservation-availability.ts`), whichever side has it. From 12:00 to 14:00 and again from 14:00 is fine, 13:00 is not.
- A table that is booked for the event stays in use until its guests arrive. With an event at 20:00 and event guests at 20:30,
  others can have the table at 19:00 until 20:30.
- After the guests of an event have arrived, the table is taken until closing, so a second event on the same evening cannot use it.
- Guests who stay longer than planned block their table only for right now. Staff tell them when the next ones come.
- Checking guests in is never refused while their booking keeps its table. When it was released and somebody else has the
  table, the check-in is refused with the reason.
- The event floor and its tables page show day-to-day guests (`useDayToDayHolds`), the restaurant floor shows the event's
  bookings as reserved from 2 hours before it starts until the venue closes (`useEventHolds`, `selectTableEvent`). A click opens
  the list of the table, see [Releasing a table](#releasing-a-table).
- Before those 2 hours, the restaurant form says "Table X is booked for … from 20:30." and still allows an earlier booking.
- Changing the time or status of an event later does not re-check bookings that already exist. Two bookings that overlap for
  that reason can still be checked in or completed; a new time or table is checked again.

**Links.** An explicit `eventId` opens that event's bookings and `mode=restaurant` opens restaurant bookings, whatever the
clock says; choosing a tab removes them. `ReservationScheduleGuard` allows the restaurant floor whenever Day to day operations
is on, also during an event, and does not wait for the events of such a venue. The floor waits for them itself, and for the bookings
of the event: until both are known it shows the loader, and if they cannot be read the error with Retry. So no table of an event ever looks free.
Both pages ask only for events from the last three days on (`useKnownEvents`, see [Events](events.md)), and one by one for older events that a link or a booking names.

A new floor booking saves as pending, appears in the list's Pending card and uses the same service document for the scheduler
and floor status. Existing confirmed bookings also appear in Pending. The restaurant list filters by `serviceDate` before
calculating status counts and search results. Work date defaults to the venue's current local date and can be changed with the
date picker or day arrows. Event queries remain unfiltered by work date.

## Booking editor

The editor and the event `ReservationFormDialog` share their parts: `FormDialog`, `GuestContactFields`,
`ReservationTagField`, `ReservationDialogDetail` (table or wait list under the title) and `EntityFormActions`. Both can be left while a
save waits for the connection; see [Reservations](reservations.md#leaving-a-form-that-waits-for-the-connection).

The compact editor pairs Work date with Guests at equal widths directly above Starts and Ends. Floor and schedule
edits pair Status with Reserved by. Floor status offers Free, Reserved and Occupied, saving completed (Waiting for guests who never sat down), confirmed and checked-in respectively.
The new schedule reservation form instead displays an optional Tag using the shared reservation tag options. New
unassigned schedule and restaurant list bookings save as waiting, which the list counts and filters under Waiting.
Their detail table action opens the active floor for assignment. Assigning a table confirms the booking. Floor adds
retain their assigned-table status. Schedule and floor edits retain their Status control and existing tag. Tags participate in draft restoration and writes.
Restaurant list details open the assigned floor with a table highlight. Selecting that table or Check opens the shared
check-in confirmation. The restaurant editor offers confirmed deletion when the operator has delete access.
Restaurant list add/edit forms display one Tag alongside Reserved by in place of Status. List edits preserve
the existing status. Floor add/edit forms display Tag full width above Status and Reserved by.
Reserved by shares its row at every width, also on phones.
New schedule and list forms use the Add to Wait List title with a no-table-assigned detail.
Edits preselect the saved tag and include tag changes in dirty tracking and update writes.

## Releasing a table

**Free** on the card of a reservation releases the table, on the restaurant floor and, for a table with day-to-day guests, on the
event floor (`freeTable`, `useFreeTable`). In the edit form Status Free does the same. Edit opens the form the reservation was made
with (`RestaurantBookingDialog` or `ReservationFormDialog`). A freed table without other reservations opens an empty form.

- Guests who were checked in have left: the reservation is completed.
- All others still need a table: the reservation goes back to Waiting, also when it was made for an event.

Free clears the service booking's `tableId`. The transaction removes only that booking's lock entry,
and the schedule excludes completed service bookings from blocks, assignment lists and totals. The floor clears the
highlight after release and ignores stale highlights on free tables. New bookings cannot be created as Free.
An unchanged displayed choice
preserves its original legacy status. Occupied requires an assigned table. The floor's scheduled-booking switch appears above the contact fields and hides first and last
name while requiring a booking selection. Phone and email remain visible. A new booking starts now
(at opening time on another day) and ends 2 hours later. Changing Starts moves Ends along, so the length stays the same,
in the venue timezone and including overnight rollover. Ends may be left blank. Create and Save require valid names or a scheduled selection, a work date, a positive guest count and a valid
arrival time. Notes follow these fields. The schedule
can open the existing restaurant floor from the Table panel (Assign or Change) in edit mode, which nothing reaches since the Scheduler has no Edit. New reservations hide that action. Selecting a table returns to the draft, and Back
leaves the draft unchanged. The floor displays daily statuses and checks date conflicts and table capacity.

## Assigning a table

The “Assign reservations” button sits between the date and the guest search (on its own row below them on tablets) and
shows in the day view only while something is left to assign. It opens a searchable picker of unassigned or other-floor service entries for the selected day,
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
table. `FloorCanvas` uses the shared `TableShape` blinking red highlight and keeps the usual reserved blue border. Normal table
clicks do not move the highlight.

## Search, dates and grid

Guest-name search is always visible beside the date (below it on phones) and has a clear button. It highlights
matching blocks and period cards without hiding other bookings. The day grid scrolls
to the first visible match. On two-floor maps a notice counts matches on the other floor and offers to show it.
Switching floors, dates or views keeps the search. Conflict messages use the shared error banner treatment with a red left border.
The exact table-conflict message dismisses after five seconds. Repeated conflicts restart the timer and other errors
remain visible. The date arrows in the filters of the floor shift the working date and query; assignment mode hides date controls.
`ScheduleGrid` fills its panel to the bottom: the hours of a short event or working day are stretched, a long day keeps 1.5 px per
minute and scrolls. It sorts columns with a numeric-aware label collator and preserves input order for equal labels.
The toolbar displays dates as `Dec 24, 2026` and the shared editor as `DD/MM/YYYY`; both pass `YYYY-MM-DD` to state and persistence.
Mouse pointer capture pans empty grid surfaces on both axes. Booking controls, touch gestures and native scrolling remain available.
The scroll region hides browser scrollbars and is focusable with a visible keyboard focus indicator.

## Filters of the restaurant floor

`RestaurantFloorPage` keeps its controls behind the **Filters** button (`FloorFilters`): the search, Today, Working date with its day
arrows (`FloorDateControls`), and Floor 1 / Floor 2 on a map with two floors. The way to the scheduler stays in the header
(`OpenScheduleLink`). Phones get a sheet, wider screens a popup under the button. The fields are drawn when it opens for the first
time, because a date field is slow to draw. On any other day than today the line under the title names the shown day (“Showing Thu,
Jan 15”), because the date itself is only visible while the filters are open.

The search works as on the [event floor](event-floor.md), among the guests who have a table on the shown day, including those of the
event that evening. While it is filled in, it replaces the highlight of a link. During assignment the filters have no date.

## Assignment rules on the floor

During assignment, the floor displays the normal service-date statuses and checks date conflicts separately.
Existing-reservation assignment accepts every table that is free when the guests need it, also one that is reserved for another time:
the question then names the time at which the next guests of that day come, and Ends moves there when the stay would last longer.
Guests who are late today get the table from now on (`fitStayAtTable`). A table that is taken at that time:

- **Only booked** (the event of tonight included): opens `TableReservationsDialog` with its bookings and a warning with the time. A
  booking can be freed, edited or checked in there. Closing it in any way returns to the assignment, whether it came from the
  reservations list or the scheduler; it goes back in the browser history, so that Back never leads to an assignment that is done.
- **Occupied**, or taken by a booking of another day: `FloorPlanNotice` shows “Table has a different reservation assigned.” On
  phones it stands above the bottom nav (`SNACKBAR_ABOVE_NAV_SX`).

The event floor has its own page and shows the notice for reserved tables too. Draft assignment
continues checking the work date and excludes the current reservation. Event assignment distinguishes its
own table from another booking.
Assignment mode shows a dismissible `PageInfoBanner` beneath the floor header until assignment completes. It has no
timeout. Restaurant Starts and Ends use `FormTimePicker` with controlled closing. Desktop closes after selecting
either list option, preserving the other time section. The mobile clock keeps hour selection open until minutes
are selected. Exact minutes can also be entered in the field.
ScheduleSummary opens `RestaurantFloorPage` for the selected date and active floor. Its first two cards open dialogs
about the selected day, which ignore the grid's status filter:

- **Total Guests** (`ScheduleGuestsDialog`, figures from `utils/guestOverview.ts`): total, checked in and still to come,
  arrivals by hour, the next arrival, busiest hour, largest and average party, guests without a table, an event's wait
  list, and reservation tags.
- **Reservations** (`ScheduleReservationsDialog`): every reservation by arrival time, filtered by status or by guest name
  through a search icon that slides open into a field (`ExpandingSearch`) and comes back, with the search cleared, on a click elsewhere or Escape. The dialog keeps
  its size while filtering. A row opens the reservation details over the list.

Assignment hides Today and
Working date. A restored assignment on another date shows `PageInfoBanner` with an action to return to the original
reservation or draft date before assigning.
`ScheduleToolbar` filters by Free, Reserved or Occupied. Free shows tables without active bookings on the selected
day; Reserved and Occupied filter booking status. `ScheduleGrid` keeps the current-time line below sticky headers
and hides the slot label that the current time would cover.
`SchedulePeriodOverview` colors reservation, guest and seated counts purple, green and orange. Successful changes
use `SuccessBanner` and dismiss after five seconds. Table conflicts show the shared service error message directly.
Schedule details offer Check for assigned reserved bookings with update access. Unassigned bookings hide Check.
The details have no Delete; it is in the edit form of restaurant and event bookings and needs delete access.
Schedule blocks use the shared floor
status colors, blue for reserved and orange for occupied. To book an occupied table for a later time, use the Scheduler.
Create or Save writes the booking and table together using the existing conflict transaction. The floor fixes the selected table. Its add form
shows Add scheduled reservation only when a booking of that work date still has no table, wherever it was made. That includes
guests of the event of that evening when it uses this floor (`seatableEvent`; an event that starts after midnight belongs to the
evening before, `getEventNight`). Day-to-day guests are left out from one hour after their start (`NO_SHOW_MS`), unless they are
the ones being seated in this form right now; guests of an event stay. The switch opens a searchable Guest name selector with
these bookings, earliest first and under the headings Day to day and Event when there are both (`useSeatableReservations`). Their profiles are read once the switch is on, and nobody can be chosen before that: the form compares
with the profile it was filled from, or it would erase a phone number it never showed. Options display the guest
name with the time and guest count below it; the search looks in all three. On phones a **Choose guest** button, which
shows the chosen guest afterwards, opens the list as a sheet over the form (`ScheduledGuestSheet`): it opens without the keyboard, which would cover a dropdown, and keeps its height, so that the results stay
right below the search while somebody types. Scrolling the list puts the keyboard away. An event guest stays a guest of the event, so the form shows Time without Ends
and saves the event booking; the restaurant floor shows that table from two hours before the event. The selector needs UPDATE. Assignment updates
the existing booking atomically and rejects bookings already assigned elsewhere. Create and Save submit new and existing bookings respectively.
The selected booking must remain eligible for the venue and work date. Save requires a change from
the initial values and is disabled again when changes are reverted, including times and contact details.
Existing overnight bookings remain valid, and end times earlier than the start roll into the next day. A future
following-day start control may be useful for overnight service. Successful writes invalidate schedule queries.

## Routes and dialogs

Table actions use `/tables/:tableId/add` and `/tables/:tableId/details` beneath the floor route.
`RestaurantBookingDialog` shows an inline loading indicator while required data and authentication resolve,
then opens the editor. A failure displays an actionable error dialog.
Editing uses `/tables/:tableId/reservations/:reservationId/edit`. The service date is retained in the URL.
A link to a table or reservation that is gone, or that the user may not change, returns to the floor with a warning. The form's
own save can also take the reservation off the table (Free, another day, Delete), and live data shows that before the save is
done. The page therefore keeps the reservation from `onSavingChange` until the form closes; a failed save gives it up again.

The schedule assignment picker includes unassigned active-event bookings as well as unplaced service bookings. Event selections navigate to the existing event assignment page. Assigned event records that cannot be placed remain in the notice.

Two people can have one booking open: [what each of them changed is kept](reservations.md#two-people-change-one-booking).

## Double booking

- Assigned-table mutations use `writeReservationAtomically` and per-table `reservationTableLocks` documents.
- When two people book one table in the same moment, the second one reads the lock again: they get the table if it is free at their
  time, or "This table is already reserved during that time." After five tries, or when nothing changed at the table, a refusal stays a refusal.
  Transactions serialize concurrent app writes, check one active reservation per table per service date or event and
  capacity, and release locks
  when bookings move, end or are deleted. Existing records seed a lock on first use. Deploy the matching rules,
  indexes and client together. Restaurant bookings and each event have independent availability. Restaurant table
  conflicts apply only to the same work date, including checked-in bookings. Direct privileged
  or modified-client writes are outside the client-side date check; a trusted server would be needed to enforce the
  same policy against modified clients. Existing duplicate assignments require manual reconciliation.
  Deploy the updated Firestore rules before the client to support nullable Ends.
