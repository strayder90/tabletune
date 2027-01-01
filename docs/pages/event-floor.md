# Page: Event Floor View

> Last verified: 2026-11-27 (full docs↔code audit; shared create/edit dialog now offers a nullable Phone Number and optional Email on floor deep links)
>
> This page documents the **routed `EventFloorPage`**. Canvas internals live in [Floor Canvas](floor-canvas.md); the
> target-state checklist lives in [UI & Functional Specification](../architecture/floor-editor-spec.md).
> 2026-11-29 additive check: the header row uses `mb: '5px'`, the title no longer sets an explicit color, and a muted
> body1 subtitle "View, manage and organize all your tables." renders under it in every page state. The source title
> fallback is `''`, not the previously documented "Floor Plan" — recorded discrepancy; source wins.
> 2026-11-29 additive check: the outer floor-view container also applies the subtle blue radial page background used by
> the other operations floor surfaces; header, subtitle, canvas and interaction behavior are unchanged.

> **Last updated:** 2026-11-29

## Purpose

Route-level page for viewing a specific event's floor map. Renders an interactive react-konva canvas with full-viewport
zoom/pan and clickable tables when a floor map exists, or a fallback page when no floor is assigned. Supports both
desktop (mouse wheel zoom + right-click drag pan) and mobile (touch gestures + bottom navigation bar) interaction.

Two-floor event snapshots include both layouts and the original table IDs, even when neither level has zones.
The event floor and reservation assignment views show a level selector for two-floor layouts. The selected
level determines the visible tables, geometry and zones. Older snapshots without source table IDs continue
through the existing venue map lookup. See [Floor Canvas](floor-canvas.md) for the editor controls.

`resolveEventFloor` (`floorEditor/utils/eventZoneSnapshot.ts`) picks the floor from the URL, then the event. A URL with
the id of a snapshot resolves to the floor map it was made from, because tables are stored under that map.
`useEventZoneLayout` then supplies the tables, furniture, stacking order, size and background together, so a page never
draws the furniture of one floor under the tables of another. The event floor, event tables, assign table and
reservation floor pages all use it. Furniture never takes clicks on these pages: a click on a table that is under a
plant or a zone still opens the table.

## Route

- **URL:** `/operations/events/:eventId/floors/:floorId`
- **Page component:** `EventFloorPage` (`src/modules/floorEditor/pages/EventFloorPage.tsx`)
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated
- **Nested table routes** (all render `EventFloorPage`, modal driven by URL suffix):

| Route suffix                   | Table status | Modal opened                                        |
|--------------------------------|--------------|-----------------------------------------------------|
| `/tables/:tableId/add`         | free         | New Reservation (create)                           |
| `/tables/:tableId/details`     | reserved     | Detail modal (read-only) — **with** Check In       |
| `/tables/:tableId/details`     | occupied     | Detail modal (read-only) — **without** Check In    |
| `/tables/:tableId/edit`        | _(deep link only)_ | Edit Reservation                               |
| _(no suffix — plain floor)_    | —            | No modal                                           |

`/edit` is no longer a **click** outcome — no table status resolves to it (see "URL-Driven Modal Routing"). It survives
as a deep-link suffix and as the target of the modal's own Edit button, so a direct visit and the read view's Edit
action still open the form.

- **Navigation entry points:**
    - "Open Floor Map" button in the Floor Preview card on `/dashboard` → `handleOpenEventFloor(eventId)` →
      `navigate('/operations/events/:eventId/floors/:floorId')`
    - Clicking an event with `hasFloorMap` in Events Management → `/operations/events/:eventId/floors/:floorId`
      (`handleEventClick` in `EventsPage`)
    - Clicking a table card with an `eventId` on the tables page → `/operations/events/:eventId/floors/:floorId?highlight={tableId}`
      (default navigation in `TableCard` when no `onCardClick` is provided)

## User

Venue staff who need to view and manage the floor layout, table assignments, and reservations for a specific event.

## State Machine

| State                  | Condition                                | UI                                                                                                                                                                                                                                              |
|------------------------|------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Loading**            | `queryResult.isLoading`                  | Centered `FloorLoader`                                                                                                                                                                                                                         |
| **Creating floor map** | `isCreating`                             | Spinner + "Creating floor plan..." text                                                                                                                                                                                                         |
| **No floor map**       | `!floorMapId` after resolution complete  | Fallback page: `MapOutlinedIcon` (72px, 60% opacity), "No dedicated floors found" heading, "Please create and assign a floor to this event." body text, "Go Back" button (gradient `#5B8CFF → #7C5CFC`, `ArrowBackRoundedIcon`, `navigate(-1)`) |
| **Error**              | `queryResult.isError`, `isCreateError`, or the floor map failed to load and the event has no snapshot | Centered "Unable to load the floor" error text                                                                                                                                                                                                 |
| **Floor map exists**   | `floorMapId` present                     | Full-viewport FloorCanvas with zoom/pan                                                                                                                                                                                                         |

### Mobile Layout

On mobile (<600px, MUI `xs`), the page ends exactly where `MobileBottomNav` starts. The bar floats in a
76px strip (`MOBILE_NAV_HEIGHT` in `@utils/layout/constants`): 56px of bar and 20px below it, clear of the rounded corners
and the home indicator of a phone. It does not grow with the safe-area inset.
The inner container uses the `NAV_CONTENT_HEIGHT_XS` pair: `calc(100vh - 76px)` for browsers without `dvh`, then
`calc(100dvh - 76px)`. Scrolling pages use the larger `MOBILE_NAV_LIFT` instead, whose extra breathing room would show
as an empty strip under a floor map. The sticky header is visible (arrow + title, no
burger), then the canvas gets the remaining viewport height.

Tablet and desktop (≥600px, MUI `sm`+) use `NAV_CONTENT_HEIGHT_SM` (`height: 100vh`) for the inner container. The
bottom nav is hidden via `display: {xs: 'block', sm: 'none'}`. The standard header (arrow + title + burger + divider,
~56px) is shown, and the canvas wrapper uses `flex: 1` to fill the remaining viewport height.

**Page layout structure — canvas-ready state (floor map exists):**

```
Box (flex column, height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}, overflow: hidden)
  ├── Inner container (flex column, height: {xs: NAV_CONTENT_HEIGHT_XS, sm: NAV_CONTENT_HEIGHT_SM}, overflow: hidden)
  │     ├── flexShrink:0
  │     │     └── Container
  │     │           ├── Header (arrow + title + recenter btn + burger (desktop))
  │     │           ├── Subtitle ("View, manage and organize all your tables.")
  │     │           └── Divider (mb: 2)
  │     └── flex:1 → Canvas wrapper (overflow: hidden)
  │           └── FloorCanvas or content
```

**Page layout structure — fallback / loading / error state:**

```
Box (flex column, height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}, overflow: hidden)
  ├── Inner container (flex column, height: {xs: NAV_CONTENT_HEIGHT_XS, sm: NAV_CONTENT_HEIGHT_SM}, overflow: hidden)
  │     ├── flexShrink:0
  │     │     └── Container → Header (always visible)
  │     └── flex:1 → Content (centered)
```

### Fallback Page Details

The fallback (no floor map) state replaces the previous behavior of showing an infinite loading spinner. Auto-creation
of floor maps is disabled — floor maps must be created manually through Venue Settings. The "Go Back" button uses
`navigate(-1)` to return to the previous page.

## Data Flow

### Inputs

- **URL param:** `eventId` via `useParams()` — passed to `FloorCanvas` as prop
- **Floor map resolution:** `useResolveFloorMapId` queries Firestore for active floor map by venue
- **Auto-create:** `useAutoCreateFloorMap` is disabled (returns `floorMapId: undefined` when no map exists)

### Outputs

- **No Redux actions:** This page does not dispatch any Redux actions
- **Canvas rendering:** The canvas keeps its own state, and is drawn once the tables and all bookings are there
- **Bookings first:** the page shows the floor once the event's bookings and the day-to-day guests are there. When one of them
  fails, it shows "Unable to load the bookings of this event." with Retry instead of tables that look free
- **The venue of the event decides:** its hours and its day-to-day guests count, also when somebody has another venue chosen and
  comes here by Back or a link. While that venue is unknown, no floor is shown
- **Modal display data:** `useBookingGuests` (only the guests of the shown reservations) + `useUsersByOrganization` populate guest/user lookups for
  `buildReservationDisplayData` (memoized per selected reservation). Both queries are excluded from the page loading
  gate, so display degrades to "Unknown"/"—" until they settle
- **Check-in write:** `useUpdateReservation` mutation with `{status: 'checked_in'}` — invalidates reservation queries,
  which re-derives table status and flips the canvas stroke from blue (reserved) to orange (occupied) automatically.
  Mutation errors are silent (no error UI), matching the ReservationsPage check-in precedent

### Dependencies

- `FloorCanvas` component — react-konva Stage with zoom/pan and grid
- `useCanvasZoom`, `useContainerSize` hooks — canvas interaction + sizing
- `useResolveFloorMapId`, `useAutoCreateFloorMap` — floor map resolution hooks
- `konva@^10.3.0`, `react-konva@^19.2.4` — canvas engine

## UI Sections

See [Floor Canvas](./floor-canvas.md) for full component details.

### Header

Standard sticky header using the app-wide pattern. Always visible in all states (loading, fallback, canvas-ready).

**Desktop (≥600px):**

- **Left:** `ArrowBackRoundedIcon` IconButton → `navigate(-1)`
- **Center:** Event title — `h4`, `fontWeight=700`, `fontSize: {xs: '1.35rem', md: '1.75rem'}`. Source renders
  `eventForFloor?.name || ''` (empty when no name is available; the older "Floor Plan" fallback note was stale).
- **Subtitle:** body1 "View, manage and organize all your tables." with `mb: '5px'` and
  `color: 'rgba(255, 255, 255, 0.25)'`, under the title row in every page state. The title row itself uses `mb: '5px'`
  and no explicit title color.
- **Right:**
    - `CenterFocusStrong` IconButton → `fitToScreen()` — recenters floor map in viewport (always visible)
    - `MenuOutlined` IconButton → `toggleDrawer` — burger menu (desktop only, `xs: 'none', md: 'inline-flex'`)
- **Divider:** `mb: 2`, `borderColor: 'rgba(255, 255, 255, 0.08)'` — constrained inside Container

**Mobile (<600px):**

- Same as desktop minus burger icon (hidden)
- Recenter button remains accessible

**Filters:** the search and, on a map with two floors, Floor 1 / Floor 2 are behind the **Filters** button (`FloorFilters`, shared with
the [restaurant floor](restaurant-schedule.md#filters-of-the-restaurant-floor)). Phones get the `FilterSheet` of the other pages. From `sm` up a
popup opens under the button and leaves the map in view.

**Search:** by guest or table name (`useTableSearch`, `findTablesBySearch`). The tables it finds get the
blinking highlight and the map zooms out to show them. When the match is only on the other floor, the page switches to it.
A full table name finds just that table; the start of one counts only when no guest matches. It stays filled in when the filters close or a table is opened. Without a match
the filters say “No table found”.

**Data-testid:** removed (old `event-floor-header` Paper header replaced)

### Canvas State (when floor map exists)

- Full-viewport react-konva Stage with dot grid
- Responsive sizing via ResizeObserver
- Desktop: mouse wheel zoom (pointer-anchored) + right-click drag to pan + Konva built-in drag-to-pan
- Mobile: one-finger touch pan, two-finger simultaneous pinch-zoom-and-pan (midpoint tracking), double-tap zoom toggle
  (in/out vs auto-fit baseline); no inertia, no momentum, stops dead on finger lift
- `touch-action: none` on canvas container to prevent browser scroll/zoom interference
- `stage.draggable(false)` during touch to prevent Konva drag conflict
- **MobileBottomNav** with 4 tabs (Overview → `/dashboard`, Events → `/operations/events`, Reservations → `/operations/reservations`, Menu → toggle drawer)
- Grid layer with 10,201 dots at 40px spacing
- Table shapes rendered from Firestore via TanStack Query
- Status color coding: free=gray stroke #9E9E9E, reserved=blue, occupied=orange — body
  always opaque neutral, status differentiated by stroke color
- Table status is derived from reservations per event via `deriveTableStatusMap()` and the shared `useTableStatusMap()`
  hook — not from the table doc `status` field. Tables that are reserved or occupied in day to day show the same here
  (`useDayToDayHolds`), and clicking one opens the list of all guests of that table; see [Which mode applies](restaurant-schedule.md#which-mode-applies).
- Table click routing: **reserved AND occupied** tables open `ReservationDetailModal` (the shared READ view); a free
  table opens `ReservationFormDialog` (create) — see Business Rules. Check In is withheld on an occupied table, so
  the two busy statuses open the *same modal with different actions*

### URL-Driven Modal Routing

Clicking a table navigates to a **status-specific URL** instead of managing modal state locally. The plain floor route
(`/operations/events/:eventId/floors/:floorId`) serves as the base — closing a modal or pressing browser-back returns
here.

**Route shapes and status mapping:**

| Derived status | URL suffix          | Modal                          |
|----------------|---------------------|--------------------------------|
| free           | `/tables/:tableId/add`     | `ReservationFormDialog` (create) |
| reserved       | `/tables/:tableId/details` | `ReservationDetailModal` (read-only, **with** Check In) |
| occupied       | `/tables/:tableId/details` | `ReservationDetailModal` (read-only, **without** Check In) |
| _(deep link / modal Edit)_ | `/tables/:tableId/edit` | `ReservationFormDialog` (edit) |

**Implementation:** `EventFloorPage` derives table action via module-scope `deriveTableAction` using `TABLE_ACTION_BY_STATUS`,
then reads the URL suffix to determine `activeReservation`, `tableLabel`, and `plainFloorPath`.

**A click never opens a form for a busy table.** `TABLE_ACTION_BY_STATUS` maps BOTH `reserved` and `occupied` to
`details`, so every role — hostess, host, manager — gets the same READ view and reaches editing from the **Edit button
inside the modal** (which navigates to `/edit`), exactly as `EventAllTablesPage`'s Floor Plan tab now does. There is no
`preferred === 'edit'` branch left in `handleTableClick`: no status resolves to it, and `details` itself needs no
permission bit. `TableAction`'s `'edit'` member and `isFormDialogOpen` still exist for the deep link and the cold-link
bounce guard (`shouldRedirect`) below.

**Only Check In differs between the two busy statuses.** Check In *is* the `reserved → occupied` write, so on a table
that is already occupied it is an action with no meaning left. `onCheckIn` is therefore withheld unless the operator
holds `reservations` UPDATE **and** the clicked table's derived status (`tableStatusOverride[tableId]`, live at render
time) is not `occupied`. The callback-presence pattern does the rest: `ReservationDetailModal` REMOVES the Check In
button when `onCheckIn` is `undefined` rather than rendering it dead. `onEdit` stays gated on `reservations` UPDATE
alone — only Check In is withheld.

The reservation's own status cannot decide this: `arrived` derives `occupied` at the table level while the modal's
internal `!isCheckedIn` guard is still false, so the page-level gate is what hides Check In for `arrived` too.

**No dead-end click.** Only reservations that still keep their table count (`useHeldReservations`), together with those of
day to day; whoever sits at the table comes first. A table without any opens an empty create form, or nothing without
CREATE. An `/edit` link to a table without a reservation of this event leads back to the floor.

**Deep-link / refresh behavior:** Navigating directly to a table URL (or refreshing the page) renders `EventFloorPage`
with the appropriate modal open — no prior state required.

**Close / browser-back:** Both return to the plain floor route (`.../floors/:floorId`), which renders the canvas
with no modal.

**Query param preservation:** `?highlight` is preserved in the URL when navigating to a table (modals are opened with
the highlight param intact). However, `?highlight` is **cleared** upon table interaction (clicking a table) and is
**not restored** after modal close — this is intentional to avoid stale highlight state. A highlighted table uses the
shared blinking red highlight (`#F87171`) from `TableShape`, drawn under the status border; navigation and
selection semantics are unchanged.

### Interaction Modes

The canvas switches interaction behavior based on device capabilities:

| Mode                   | Gesture          | Implementation                                                                                        |
|------------------------|------------------|-------------------------------------------------------------------------------------------------------|
| **Desktop zoom**       | Mouse wheel      | Pointer-anchored via Konva `onWheel`                                                                  |
| **Desktop pan (1)**    | Left-click drag  | Konva Stage built-in `draggable`                                                                      |
| **Desktop pan (2)**    | Right-click drag | Native `mousedown`/`mousemove`/`mouseup` on canvas container (Delta applied via `updatePanBy`)        |
| **Mobile pan**         | One-finger touch | Native `touchstart`/`touchmove`/`touchend`, delta to `transformRef.current` directly (bypasses React) |
| **Mobile zoom+pan**    | Two-finger pinch | Simultaneous midpoint-delta pan + cumulative scale, both every frame in one gesture                   |
| **Mobile zoom toggle** | Double-tap       | Toggles in/out vs auto-fit baseline, finger-anchored, instant commit                                  |

All gesture handlers use native DOM event listeners attached to the canvas container (not Konva's event system) to avoid
interference with Konva's own pointer event handling. Touch listeners use `passive: false` to allow `preventDefault()`,
which blocks browser scroll/zoom during canvas interaction.

### MobileBottomNav

`MobileBottomNav` is a fixed-position `BottomNavigation` component rendered at the bottom of the page on mobile only
(visible at `xs` breakpoint, hidden at `sm`+ via `display: {xs: 'block', sm: 'none'}`). It provides quick navigation
away from the floor view.

**Tabs:**

| Tab           | Icon                             | Navigation Target    | Navigation Method |
|---------------|----------------------------------|----------------------|-------------------|
| Overview      | `HomeIcon`                       | `/dashboard`         | `navigate()`      |
| Events        | `EventOutlinedIcon`              | `/operations/events` | `navigate()`      |
| Reservations  | `EventNoteOutlinedIcon`          | `/operations/reservations` | `navigate()` |
| Menu          | `MenuOutlinedIcon`               | —                    | `toggleDrawer()`  |

**Behavior:**

- `DashboardLayout` draws the bar and lights up Events for this address; `useMobileNavHandler` dispatches the navigation
- Uses `useDrawer` hook for the Menu tab — opens the navigation drawer
- Selected tab uses `beige.main` with a `gradientGold` underline
- Rendered inside a fixed `Paper` with `zIndex={1400}`

### Fallback State (when no floor map)

- Full-viewport centered column layout
- MapOutlinedIcon (72px, text.secondary, 60% opacity)
- "No dedicated floors found" heading (h5, fontWeight 600)
- "Please create and assign a floor to this event." body text (max-width 420px)
- "Go Back" button: contained, gradient bg, ArrowBackRoundedIcon, navigate(-1)

## Business Rules

1. **Missing eventId:** Shows "Event ID is missing" error message
2. **No auth data needed:** Does not read Redux auth state beyond the guard
3. **Data fetching:** Table data is fetched via TanStack Query (`useTablesByFloorMap`) when a floor map ID is resolved.
   Canvas still renders immediately while tables load asynchronously
4. **URL-driven table modals:** Clicking a table navigates to a status-specific URL (e.g. `/tables/:tableId/add`),
   driving the modal via the URL suffix rather than local state. `EventFloorPage` reads the suffix to derive
   `activeReservation`, `tableLabel`, and the appropriate modal component. See "URL-Driven Modal Routing" section
5. **Reserved table → detail modal WITH Check In:** The `/details` suffix opens the read-only
   `ReservationDetailModal` ("Reservation Details"). The modal targets the ACTIVE reservation for the table (stale
   `completed`/`cancelled` docs ignored). With `reservations` UPDATE it carries both Edit and Check In
6. **Occupied table → the same detail modal, WITHOUT Check In:** an occupied table opens `/details` too — for **every**
   role, because a click never pushes anyone into a form and editing is reached from the modal's Edit button. Check In is
   the `reserved → occupied` transition, so it is withheld on a table that is already occupied: the page passes
   `onCheckIn` only when the operator holds UPDATE **and** the clicked table's status is not `occupied`, and the modal
   REMOVES the button for an `undefined` callback instead of rendering it dead. Edit stays behind UPDATE alone
7. **Free table → form dialog:** Free tables (`/add` suffix) open `ReservationFormDialog` in create mode. `/edit` is no
   longer a click outcome; it is reached only by deep link or by the modal's Edit button. The shared create/edit dialog
   now offers a nullable **Phone Number** field and an optional **Email** on these floor deep links (blank phone
   input stores `null`); routing and permission behavior are unchanged, and both contact fields are stored on
   `guestProfiles`, not on the reservation.
   While guests of this event, or day-to-day guests of the same evening who are at most an hour late, still have no table, the form also shows
   **Add scheduled reservation**: a switch with a Guest name search listing all of them, earliest first (name, time, guest
   count) and under the headings Day to day and Event when there are both. Create then gives this table to the existing
   reservation (Reserved → `confirmed`, Occupied → `checked_in`) instead of making a new one. It needs UPDATE, and is refused
   when the guest got a table in the meantime (`assignScheduled`). Turning the switch off brings back what was typed.
   A day-to-day guest stays a day-to-day booking; changing the time moves its end along (`moveServiceBooking`).
   The switch and search are `ScheduledReservationField`, shared with the restaurant form. On phones the list opens in a sheet
   (`ScheduledGuestSheet`), see [the restaurant schedule](restaurant-schedule.md)
8. **Check In write:** Check In calls `useUpdateReservation` → `{status: 'checked_in'}`, then navigates back to the
   plain floor route. Query invalidation re-derives table status, so the canvas stroke flips from blue (reserved) to
   orange (occupied) automatically. The modal closes only on success; a failed check-in keeps it open and shows the reason.
   The floor shows other people's changes at once ([live reads](tanstack-query-hooks.md#live-reads-uselivequery)). An open
   booking form keeps the fields you typed in and takes over the others
9. **Hidden floor-plan action:** `ReservationDetailModal` renders with `hideFloorPlanAction` — the left "view floor
   plan / assign" icon button is suppressed (the user is already on the floor)
10. **Freeing a table:** through Edit, or with Free in the list of a table that also has day-to-day guests, see [Releasing a table](restaurant-schedule.md#releasing-a-table)

## Edge Cases

- **Loading:** Centered spinner while floor map query is in flight
- **No floor map (after loading complete):** Shows fallback page with Go Back button — no infinite spinner
- **Error:** Query or creation error shows "Unable to load the floor" error text
- **Auto-creation disabled:** Floor maps must be created manually in Venue Settings. `useAutoCreateFloorMap` returns
  undefined for `floorMapId` when no map exists
- **Auth — not authenticated:** Blocked by `AuthorizationGuard` before this page renders
- **Invalid eventId:** Any string accepted as-is; canvas renders with arbitrary eventId
- **Browser without ResizeObserver:** The Stage will not render (container size stays at 0×0)
- **Waiting-list reservation with tableId (legacy bug-state):** Structurally prevented — `moveReservationToWaitingList()`
  hardcodes `tableId: null` and wait-list creates write no tableId. Only legacy documents can hold this combo.
  `deriveTableStatusMap` handles it defensively: derives `reserved` (waiting counts as reserved), so the detail modal
  opens — but shows the waiting state ("Not assigned" table value, orange), no Check In button, and the left
  floor-plan/assign action stays hidden via `hideFloorPlanAction`
- **Guests/users not yet loaded:** `useBookingGuests`/`useUsersByOrganization` are excluded from the page loading
  gate — the canvas does not wait for them and modal display degrades to "Unknown"/"—" until they settle

### Table-click edge cases

| Clicked table                                    | `reservations` bits | Result                                                                          |
|--------------------------------------------------|---------------------|---------------------------------------------------------------------------------|
| reserved, active reservation                     | READ only           | `ReservationDetailModal` — no Edit, no Check In                                  |
| reserved, active reservation                     | UPDATE              | The same modal **with Edit and Check In**                                       |
| occupied, active reservation                     | READ only           | `ReservationDetailModal` — no Edit, no Check In                                  |
| occupied, active reservation                     | UPDATE              | The same modal **with Edit, no Check In** (the transition it performs is done)  |
| reserved **or** occupied by day-to-day guests   | any                 | `TableReservationsDialog`: a card for them ("Booked for: Day to day") and for the event booking; UPDATE adds Check, Free and Edit, CREATE adds Add reservation while the event has no booking there |
| free                                             | any write bit       | `/add` — `ReservationFormDialog` in create mode                                  |
| free, active reservation, no CREATE              | UPDATE              | `/details` — the CREATE-less fallback to the read view                          |
| free                                             | READ only           | **Nothing.** No dialog, no navigation, selection left exactly as it was          |

- **Deep link `/details` on an occupied table** opens the modal exactly as a click does — including the withheld Check
  In, because the gate reads the route's `tableId` against the live `tableStatusOverride`, not the navigation path.
- **Deep links `/add` and `/edit` are unchanged**: both still open their form when permitted, and a denial bounces
  (`replace`) to the plain floor path. The `/edit` denial still waits for the reservations read to settle, so a cold
  permitted link is not bounced before the reservation arrives.

## Dependencies

| Type           | File                                      | Purpose                                  |
|----------------|-------------------------------------------|------------------------------------------|
| Page           | `EventFloorPage.tsx`                      | Route-level page orchestrator            |
| Route config   | `routes.tsx`                              | Route definition + guard                 |
| Canvas         | `FloorCanvas.tsx` + `GridLayer.tsx`       | react-konva Stage + dot grid             |
| Desktop header | `EventFloorPage.tsx` (inlined)            | Page header (arrow + title + subtitle + recenter + burger on md+) |
| Table canvas   | `TableLayer.tsx` + `TableShape.tsx`       | Table shape rendering with status colors |
| Hooks          | `useCanvasZoom.ts`, `useContainerSize.ts` | Zoom/pan + responsive sizing             |
| Hooks          | `useResolveFloorMapId.ts`                 | Event → floor map resolution             |
| Hooks          | `useAutoCreateFloorMap.ts`                | Floor map auto-create (disabled)         |
| Mobile nav     | `MobileBottomNav.tsx`                     | Bottom navigation (Overview/Events/Reservations/Menu) |
| Nav state      | `useDrawer.ts`                            | Drawer toggle for Menu tab               |
| Utils          | `tableUtils.ts`                           | Table dimension/color constants          |
| Modal          | `ReservationDetailModal.tsx` (`@modules/reservations/components/`) | Read-only reservation details + Check In (reserved tables only — withheld when the table is already occupied) |
| Utils          | `reservations/types.ts` (`buildReservationDisplayData`) | Reservation → `ReservationDisplayData` for the modal |
| Hooks          | `guests.hooks.ts` (`useBookingGuests`) | Guest lookups for modal display        |
| Hooks          | `users.hooks.ts` (`useUsersByOrganization`)   | User (createdBy) lookups for modal display |
| Hooks          | `reservations.hooks.ts` (`useUpdateReservation`) | Check-in mutation (`{status: 'checked_in'}`) |
| Packages       | `konva@^10.3.0`, `react-konva@^19.2.4`    | Canvas engine + React bindings           |

See [Floor Canvas](./floor-canvas.md) for full component documentation.
