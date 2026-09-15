# Page: Reservations

> Last verified: 2026-09-15

## Purpose

Reservation management linking events, guests, and tables. Status-driven lifecycle with per-event table status
derivation from reservations (ADR-009). Data layer only — no dedicated UI page yet.

## Route

- `/operations/reservations` → ReservationsPage
- `/operations/reservations/add` → ReservationsPage (create dialog)
- `/operations/reservations/:reservationId/details` → ReservationsPage (read-only detail modal)
- `/operations/reservations/:reservationId/edit` → ReservationsPage (edit dialog)
- `/operations/reservations/assign/:reservationId` → AssignTablePage
- `/operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit` → ReservationFloorPlanPage
- Auth required (AuthorizationGuard)
- Inside DashboardLayout

## Page: ReservationsPage

### Purpose

Full reservations management page with auto-selected event, tabbed filtering, search, stat cards, and read-only detail
modal.

### Layout

Shared page shell components from `@modules/app/components` (no per-page inline shell):

```
PageShell (flex column, height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}, overflow hidden)
├── PageHeader (flexShrink:0, Container maxWidth='lg' pt fallback pair)
│   └── title row (back arrow + "Reservations" + burger xs-hidden/md-inline) → helper → Divider → tools
├── PageScrollArea (flex:1, overflowY:auto) — pb {xs: MOBILE_NAV_LIFT, md: 0}, fallback 80px
├── MobileBottomNav (sibling, bottom reserve via MOBILE_NAV_LIFT)
└── Dialogs
```

- **Title:** "Reservations" (`h4`, `fontWeight=700`, `fontSize: {xs: '1.35rem', md: '1.75rem'}`)
- **Back arrow:** left of title, `navigate(-1)` (`onBack` prop)
- **Helper text:** "Manage reservations for the selected event." — `body1`, `rgba(255, 255, 255, 0.25)` (`helper`
  prop)
- **Header rhythm (from PageHeader):** title mb 5px → helper mb 5px → divider mb 10px (canonical list-page pattern)
- **Burger icon** (`MenuOutlined`): visible on desktop only (`display: {xs: 'none', md: 'inline-flex'}`),
  `onToggleDrawer` prop triggers the drawer toggle
- **Header container:** `Container maxWidth='lg'` with pt fallback pair
  `[{pt: {xs: 2, md: 3}}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]`; no bottom padding
- **Tools row (`tools` prop):** rendered below the divider, inside the same Container — Search + EventSelector +
  Add Reservation row (stacked on mobile, horizontal on desktop)
- **Scroll area:** `PageScrollArea` (`flex: 1`, `overflowY: 'auto'`) with bottom reserve
  `pb: {xs: MOBILE_NAV_LIFT, md: 0}` (plain `80px` fallback declaration emitted first) so content clears the fixed
  `MobileBottomNav` sibling
- **Bottom nav reserve:** `MOBILE_NAV_LIFT` from `@utils/layout/constants` =
  `max(80px, calc(64px + env(safe-area-inset-bottom)))`, fallback `80px`

### Components

| Component                | File                                                             | Purpose                                                                           |
|--------------------------|------------------------------------------------------------------|-----------------------------------------------------------------------------------|
| `ReservationsPage`       | `src/modules/reservations/pages/ReservationsPage.tsx`            | Route-level page — orchestrates all sub-components, loading/error/empty states    |
| `EventSelector`          | `src/modules/reservations/components/EventSelector.tsx`          | Dropdown to pick event; shows relative day labels (Today/Tomorrow/This Week/date) |
| `ReservationTabs`        | `src/modules/reservations/components/ReservationTabs.tsx`        | Upcoming / Checked In / Waiting / All tabs                                          |
| `ReservationSearch`      | `src/modules/reservations/components/ReservationSearch.tsx`      | Search field — mobile fullWidth, desktop 300px                                    |
| `StatCards`              | `src/modules/reservations/components/StatCards.tsx`              | 4 compact gradient cards (Upcoming, Today's, Checked In, Pending)                 |
| `ReservationCard`        | `src/modules/reservations/components/ReservationCard.tsx`        | Mobile card: time left, guest/table/party/tags center, status right               |
| `ReservationTable`       | `src/modules/reservations/components/ReservationTable.tsx`       | Desktop table: Time, Guest, Table, Party, Status, Tags                            |
| `ReservationDetailModal` | `src/modules/reservations/components/ReservationDetailModal.tsx` | Read-only dialog (Guest/Reservation/Notes/Special Requests) + Check In; supports `hideFloorPlanAction` |

#### ReservationDetailModal Props

| Prop                  | Type                             | Default | Purpose                                                                                                                        |
|-----------------------|----------------------------------|---------|--------------------------------------------------------------------------------------------------------------------------------|
| `open`                | `boolean`                        | —       | Dialog visibility                                                                                                              |
| `reservation`         | `ReservationDisplayData \| null` | —       | Display data (guest/reservation/table info)                                                                                    |
| `onClose`             | `() => void`                     | —       | Close handler                                                                                                                  |
| `onCheckIn`           | `(id: string) => void`           | —       | Check In action — consumer runs `useUpdateReservation` → `{status: 'checked_in'}`                                              |
| `isCheckInPending`    | `boolean`                        | `false` | Disables Check In button while the mutation runs ("Checking In...")                                                            |
| `hideFloorPlanAction` | `boolean`                        | `false` | Suppresses the left "view floor plan / assign" icon button. Used by `EventFloorPage` (`/events/:eventId/floor`) where the user is already on the floor; ReservationsPage usage unaffected |

- Check In button hidden for `checked_in` and `waiting` reservations
- `waiting` reservations show "Not assigned" as the table value; the left action becomes the assign flow
- `reservation` can be `null` (modal renders nothing until display data is ready)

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
| `useReservationsPage` | `src/modules/reservations/hooks/useReservationsPage.ts` | Orchestrates all data fetching, auto-selects event, manages tab/search/modal state, computes stats |

### Auto-Select

On load, the page auto-selects the venue's **active event** — any event with `isActive === true`, computed over
ALL events so a past-but-active event still pre-fills the filter and shows its event-scoped reservations. No other
event is auto-selected:

- **Active event exists** → pre-selected on load (`selectedEventId` set to it).
- **No active, but upcoming event(s) exist** → nothing auto-selected; the "Select event" dropdown stays visible and
  the user picks.
- **No active and no upcoming** → dropdown hidden (see "Select event" visibility rules below); page shows the
  "No Active Event" empty state. `selectedEventId` stays `null` (hook's general mode queries venue reservations)
  but the page does not render that data here.

### Tab Filtering

| Tab        | Statuses Included                                                                                                                                              |
|------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Upcoming   | `pending`, `confirmed`, `arrived` (plus reservations with no status) — excludes `waiting`                                                                      |
| Checked In | `checked_in`                                                                                                                                                   |
| Waiting    | `waiting`                                                                                                                                                      |
| All        | All reservations (no status filter — internal tab value `history`, label **All**)                                                                              |

### Search Fields

Search matches across **all reservations of the selected event regardless of the active tab**. While a query is
present, every status is considered (`pending`, `confirmed`, `arrived`, `checked_in`, `waiting`, `cancelled`,
`no_show`, `completed`) and the tab filter is ignored — typing a guest name finds the reservation even if it sits on
a different tab than the one selected. The tab filter applies only when the search box is empty.

Fields matched:
- Guest name
- Phone number
- Reservation ID
- Table label

### States

- **Loading**: Header chrome visible + centered CircularProgress
- **Error**: Centered message + Retry button
- **Empty (no active event)**: EventOutlined icon + 'No reservations found' + 'Event must be active first to view reservations here.' — shown when no event is active (zero events, or events exist but none `isActive`), or nothing is selected. Once an active event is auto-selected (or the user picks one), the reservations list/empty-reservations state replaces it.
- **Empty (no matching reservations)**: SearchOffOutlined icon + "No reservations found"
  - Search active: "Try adjusting your search query." — the search already spans every tab/status, so changing tabs
    cannot surface new results; only a different query can.
  - Search empty: "Try adjusting the tab filter." — the current tab's statuses have no reservations.
- **Data**: Cards on mobile (<600px), Table on desktop (≥600px)
- **General Mode**: Internal fallback when `selectedEventId` is `null` (queries venue reservations). The page only
  renders the empty/No-Active-Event state in this mode — the reservations list/table always requires a selected event.

### Design Notes

- Dark theme with radial-gradient background matching other operations pages
- Status badges: free=#9E9E9E, reserved=#3b82f6, occupied=#FF9800
- Cards use same border/shadow/hover pattern as EventCard
- Tags derived from GuestProfile.tags + keyword detection in notes (Birthday, Walk-in, Special Request)
- Guest data resolved via guestLookup map built from organization-wide guest query

## Data Flow

### Inputs

- **Firestore collection:** `reservations/`
- **Services:** `src/services/reservations.ts`
- **Hooks:** `src/hooks/reservations.hooks.ts`
- **Query keys:** `reservationKeys` in `src/hooks/queryKeys.ts`

### Outputs

- Reservation created with optional table assignment (no table doc write)
- Status transitions update reservation document only — table status for events is derived from reservations per event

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
    createdAt: string;
    updatedAt: string;
    createdBy: string;
}
```

## Business Rules

### Status Lifecycle (ADR-009)

```
pending ──→ confirmed ──→ checked_in
  │              │
  ├──→ cancelled └──→ cancelled
  │
  └──→ no_show
```

- Terminal states: `cancelled`, `no_show`, `completed` — write-only, no transition out
- `completed` reservations remain in History; only LIVE reservations (pending/confirmed/arrived/checked_in) edited to
  `free` are moved to `waiting` (table detached)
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
- **Setting to `free` on edit (table mode):** For LIVE reservations (`pending/confirmed/arrived/checked_in`) and the
  legacy waiting bug-state, detaches the reservation — writes lifecycle status `waiting` and sets `tableId: null` via
  `moveReservationToWaitingList(id, extraUpdates)`, preserving same-submit field edits (guests, notes, date, time,
  tag, reservedBy) in the same write. The reservation moves to the Waiting List tab and the table becomes available.
  Terminal reservations (`completed/cancelled/no_show`) are NOT resurrected — they keep `completed` (History).
- **Mapping:** Form uses `free|reserved|occupied` (table-status UX). On create, `reserved`/`occupied` are mapped to
  lifecycle status (`reserved→confirmed`, `occupied→checked_in`). On edit, `reserved`/`occupied` update normally
  (`reserved→confirmed`, `occupied→checked_in`); selecting `free` on a live reservation triggers the
  detach-to-waiting-list path instead.

## Service Functions

| Function                                            | Returns               | Notes                                     |
|-----------------------------------------------------|-----------------------|-------------------------------------------|
| `getReservation(id)`                                | `Reservation \| null` | Doc ID lookup                             |
| `getReservationsByEvent(eventId)`                   | `Reservation[]`       | All for event                             |
| `getReservationsByEventWithStatus(eventId, status)` | `Reservation[]`       | Filtered                                  |
| `getReservationsByVenue(venueId)`                   | `Reservation[]`       | All for venue                             |
| `getReservationsByGuest(guestId)`                   | `Reservation[]`       | Guest history                             |
| `createReservation(data)`                           | `string` (new ID)     | Auto-ID                                   |
| `createReservationWithTableAssignment(data)`        | `string` (new ID)     | Creates reservation only (no table write) |
| `updateReservation(id, data)`                       | `void`                | Partial update (no table sync)            |
| `moveReservationToWaitingList(id, extraUpdates?)` | `void`                | Sets `waiting` + `tableId: null` (detach); `extraUpdates` preserves non-lifecycle edit fields in the same write |
| `updateReservationWithTableSync(id, status)`        | `void`                | Updates reservation only (no table write) |
| `deleteReservation(id)`                             | `void`                |                                           |

## Hooks

| Hook                                      | Type     | Input                     | Returns               | Invalidates                                                |
|-------------------------------------------|----------|---------------------------|-----------------------|------------------------------------------------------------|
| `useReservation`                          | Query    | `reservationId`           | `Reservation \| null` | —                                                          |
| `useReservationsByEvent`                  | Query    | `eventId`                 | `Reservation[]`       | —                                                          |
| `useReservationsByEventWithStatus`        | Query    | `eventId, status`         | `Reservation[]`       | —                                                          |
| `useReservationsByVenue`                  | Query    | `venueId`                 | `Reservation[]`       | —                                                          |
| `useReservationsByGuest`                  | Query    | `guestId`                 | `Reservation[]`       | —                                                          |
| `useCreateReservation`                    | Mutation | `CreateReservationInput`  | `string`              | `reservationKeys.all`                                      |
| `useCreateReservationWithTableAssignment` | Mutation | `CreateReservationInput`  | `string`              | `reservationKeys.all` + `reservationKeys.byEvent(eventId)` |
| `useUpdateReservation`                    | Mutation | `{reservationId, data}`   | `void`                | `reservationKeys.detail` + `all`                           |
| `useMoveReservationToWaitingList`         | Mutation | `{reservationId, extraUpdates?}`    | `void`                | `reservationKeys.detail` + `all`                           |
| `useUpdateReservationWithTableSync`       | Mutation | `{reservationId, status}` | `void`                | `reservationKeys.detail` + `all`                           |
| `useDeleteReservation`                    | Mutation | `reservationId`           | `void`                | `reservationKeys.all`                                      |

> **Note:** Table cache is NOT invalidated on reservation mutations — table status is derived from reservations

## Edge Cases

- **No table assigned:** `tableId` is `null` until `createReservationWithTableAssignment` or manual assignment
- **Concurrent assignment:** Two staff assigning different reservations to the same table — last write wins (Firestore
  behavior)
- **Invalid transition:** Service throws if status change violates the lifecycle rules
- **Empty results:** All `get*` functions return `[]` when no reservations exist

### Event Filter ("Select event") Visibility

The dropdown is shown/hidden and pre-filled based on the venue's event state:

- **Hidden** when there is neither an active event nor any upcoming event (i.e. empty events, or only past
  inactive events). In that case the tools row shows only Search + Add Reservation.
- **Shown** when an active event exists OR any upcoming event exists.
- **Past-but-active event auto-prefills the filter:** when an active event's `startDate` is in the past, it is still
  pre-selected and its event-scoped reservations are shown. The dropdown options remain future/today-only, so the
  past-active event is appended to the option list (when absent) purely so the prefilled value can render.
- Downstream data gating relies on `selectedEventId` alone (not on the filtered event list) so past-active
  reservations render even though the filtered `events` list is empty.
- **Past-but-active auto-selected event shows an info banner:** when the selected/current event has already passed,
  an info banner reads "The current event has already passed. Please adjust the event date or choose a different
  one." above the reservations. It disappears when the user selects a different (upcoming) event.

The hook exposes `hasActiveEvent`, `showEventFilter`, `isActiveEventPast`, and `showPassedEventBanner` to drive this
without duplicating the event-filtering logic in the page.

## Dependencies

| Type       | File                              | Purpose                                         |
|------------|-----------------------------------|-------------------------------------------------|
| Service    | `src/services/reservations.ts`    | Firestore CRUD + table sync batch writes        |
| Hooks      | `src/hooks/reservations.hooks.ts` | TanStack Query hooks                            |
| Types      | `src/types/firestore.ts`          | `Reservation`, `ReservationStatus`, input types |
| Query keys | `src/hooks/queryKeys.ts`          | `reservationKeys` factory                       |
| Table sync | `src/services/tables.ts`          | Referenced for table updates in batch writes    |
