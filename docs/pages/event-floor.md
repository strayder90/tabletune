# Page: Event Floor View

> Last verified: 2026-08-31

> **Last updated:** 2026-08-31

## Purpose

Route-level page for viewing a specific event's floor map. Renders an interactive react-konva canvas with full-viewport
zoom/pan and clickable tables when a floor map exists, or a fallback page when no floor is assigned. Supports both
desktop (mouse wheel zoom + right-click drag pan) and mobile (touch gestures + bottom navigation bar) interaction.

## Route

- **URL:** `/operations/events/:eventId/floors/:floorId`
- **Page component:** `EventFloorPage` (`src/modules/floorEditor/pages/EventFloorPage.tsx`)
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated
- **Nested table routes** (all render `EventFloorPage`, modal driven by URL suffix):

| Route suffix                   | Table status | Modal opened              |
|--------------------------------|--------------|---------------------------|
| `/tables/:tableId/add`         | free         | New Reservation (create)  |
| `/tables/:tableId/details`     | reserved     | Detail modal (read-only)  |
| `/tables/:tableId/edit`        | occupied     | Edit Reservation          |
| _(no suffix — plain floor)_    | —            | No modal                  |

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
| **Loading**            | `queryResult.isLoading`                  | Centered `CircularProgress` spinner                                                                                                                                                                                                             |
| **Creating floor map** | `isCreating`                             | Spinner + "Creating floor plan..." text                                                                                                                                                                                                         |
| **No floor map**       | `!floorMapId` after resolution complete  | Fallback page: `MapOutlinedIcon` (72px, 60% opacity), "No dedicated floors found" heading, "Please create and assign a floor to this event." body text, "Go Back" button (gradient `#5B8CFF → #7C5CFC`, `ArrowBackRoundedIcon`, `navigate(-1)`) |
| **Error**              | `queryResult.isError` or `isCreateError` | Centered "Failed to load floor plan" error text                                                                                                                                                                                                 |
| **Floor map exists**   | `floorMapId` present                     | Full-viewport FloorCanvas with zoom/pan                                                                                                                                                                                                         |

### Mobile Layout

On mobile (<600px, MUI `xs`), the page reserves bottom clearance for `MobileBottomNav`. The shared constant
`MOBILE_NAV_LIFT` (`@utils/layout/constants`) encodes `max(80px, calc(64px + env(safe-area-inset-bottom)))` — an 80px
floor (the flat 64px bar + 16px breathing room), growing to cover the safe-area inset on inset devices such as notched
iPhones. The nav bar itself is a flat 64px (flush at the bottom, icons nudged up via 14px inner padding → 50px content
box); it does not grow with the safe-area inset — only the reserved clearance does.
The inner container uses the `NAV_CONTENT_HEIGHT_XS` fallback pair — `calc(100vh - 80px)` first (legacy Safari, no
`env()`/`max()` support), then `calc(100dvh - ${MOBILE_NAV_LIFT})`. The sticky header is visible (arrow + title, no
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
  │     │           └── Divider (mb: 2)
  │     └── flex:1 → Canvas wrapper (overflow: hidden)
  │           └── FloorCanvas or content
  └── MobileBottomNav (xs only, hidden on sm+; sibling of the inner container)
```

**Page layout structure — fallback / loading / error state:**

```
Box (flex column, height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}, overflow: hidden)
  ├── Inner container (flex column, height: {xs: NAV_CONTENT_HEIGHT_XS, sm: NAV_CONTENT_HEIGHT_SM}, overflow: hidden)
  │     ├── flexShrink:0
  │     │     └── Container → Header (always visible)
  │     └── flex:1 → Content (centered)
  └── MobileBottomNav (xs only, hidden on sm+; sibling of the inner container)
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
- **Canvas rendering:** Canvas renders immediately with local state only — tables/reservations load asynchronously via
  TanStack Query and the canvas is not gated on them
- **Modal display data:** `useGuestsByOrganization` + `useUsersByOrganization` populate guest/user lookups for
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
- **Center:** Event name (or "Floor Plan" fallback) — `h4`, `fontWeight=700`, `fontSize: {xs: '1.35rem', md: '1.75rem'}`
- **Right:**
    - `CenterFocusStrong` IconButton → `fitToScreen()` — recenters floor map in viewport (always visible)
    - `MenuOutlined` IconButton → `toggleDrawer` — burger menu (desktop only, `xs: 'none', md: 'inline-flex'`)
- **Divider:** `mb: 2`, `borderColor: 'rgba(255, 255, 255, 0.08)'` — constrained inside Container

**Mobile (<600px):**

- Same as desktop minus burger icon (hidden)
- Recenter button remains accessible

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
  hook — not from the table doc `status` field.
- Table click routing: reserved tables open `ReservationDetailModal` (read-only + Check In); free/occupied tables open
  `ReservationFormDialog` (create/edit) — see Business Rules

### URL-Driven Modal Routing

Clicking a table navigates to a **status-specific URL** instead of managing modal state locally. The plain floor route
(`/operations/events/:eventId/floors/:floorId`) serves as the base — closing a modal or pressing browser-back returns
here.

**Route shapes and status mapping:**

| Derived status | URL suffix          | Modal                          |
|----------------|---------------------|--------------------------------|
| free           | `/tables/:tableId/add`     | `ReservationFormDialog` (create) |
| reserved       | `/tables/:tableId/details` | `ReservationDetailModal` (read-only, Check In) |
| occupied       | `/tables/:tableId/edit`    | `ReservationFormDialog` (edit)   |

**Implementation:** `EventFloorPage` derives table action via module-scope `deriveTableAction` using `TABLE_ACTION_BY_STATUS`,
then reads the URL suffix to determine `activeReservation`, `tableLabel`, and `plainFloorPath`.

**Deep-link / refresh behavior:** Navigating directly to a table URL (or refreshing the page) renders `EventFloorPage`
with the appropriate modal open — no prior state required.

**Close / browser-back:** Both return to the plain floor route (`.../floors/:floorId`), which renders the canvas
with no modal.

**Query param preservation:** `?highlight` is preserved in the URL when navigating to a table (modals are opened with
the highlight param intact). However, `?highlight` is **cleared** upon table interaction (clicking a table) and is
**not restored** after modal close — this is intentional to avoid stale highlight state.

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
| Events        | `ContentPasteSearchOutlinedIcon` | `/operations/events` | `navigate()`      |
| Reservations  | `CalendarMonthOutlinedIcon`      | `/operations/reservations` | `navigate()` |
| Menu          | `MenuOutlinedIcon`               | —                    | `toggleDrawer()`  |

**Behavior:**

- State managed by `mobileSection` (`useState<MobileSection>`) in `EventFloorPage`
- `handleMobileNavChange` callback dispatches navigation based on the selected section
- Uses `useDrawer` hook for the Menu tab — opens the navigation drawer
- Selected tab color uses `beige.main` theme color
- Rendered inside a `Paper` with `elevation={8}` and `zIndex={1400}`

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
5. **Reserved table → detail modal:** The `/details` suffix opens the read-only `ReservationDetailModal`
   ("Reservation Details"). The modal targets the ACTIVE reservation for the table (stale `completed`/`cancelled`
   docs ignored)
6. **Free/occupied table → form dialog:** Free tables (`/add` suffix) open `ReservationFormDialog` in create mode;
   occupied tables (`/edit` suffix) open it in edit mode
7. **Check In (detail modal):** Check In calls `useUpdateReservation` → `{status: 'checked_in'}`, then navigates
   back to the plain floor route. Query invalidation re-derives table status, so the canvas stroke flips from blue
   (reserved) to orange (occupied) automatically. Mutation errors are silent (no error UI), matching the
   ReservationsPage check-in precedent
8. **Hidden floor-plan action:** `ReservationDetailModal` renders with `hideFloorPlanAction` — the left "view floor
   plan / assign" icon button is suppressed (the user is already on the floor)

## Edge Cases

- **Loading:** Centered spinner while floor map query is in flight
- **No floor map (after loading complete):** Shows fallback page with Go Back button — no infinite spinner
- **Error:** Query or creation error shows "Failed to load floor plan" error text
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
- **Guests/users not yet loaded:** `useGuestsByOrganization`/`useUsersByOrganization` are excluded from the page loading
  gate — the canvas renders immediately and modal display degrades to "Unknown"/"—" until they settle

## Dependencies

| Type           | File                                      | Purpose                                  |
|----------------|-------------------------------------------|------------------------------------------|
| Page           | `EventFloorPage.tsx`                      | Route-level page orchestrator            |
| Route config   | `routes.tsx`                              | Route definition + guard                 |
| Canvas         | `FloorCanvas.tsx` + `GridLayer.tsx`       | react-konva Stage + dot grid             |
| Desktop header | `EventFloorPage.tsx` (inlined)            | Page header (arrow + title + recenter + burger on md+) |
| Table canvas   | `TableLayer.tsx` + `TableShape.tsx`       | Table shape rendering with status colors |
| Hooks          | `useCanvasZoom.ts`, `useContainerSize.ts` | Zoom/pan + responsive sizing             |
| Hooks          | `useResolveFloorMapId.ts`                 | Event → floor map resolution             |
| Hooks          | `useAutoCreateFloorMap.ts`                | Floor map auto-create (disabled)         |
| Mobile nav     | `MobileBottomNav.tsx`                     | Bottom navigation (Overview/Events/Reservations/Menu) |
| Nav state      | `useDrawer.ts`                            | Drawer toggle for Menu tab               |
| Utils          | `tableUtils.ts`                           | Table dimension/color constants          |
| Modal          | `ReservationDetailModal.tsx` (`@modules/reservations/components/`) | Read-only reservation details + Check In (reserved tables) |
| Utils          | `reservations/types.ts` (`buildReservationDisplayData`) | Reservation → `ReservationDisplayData` for the modal |
| Hooks          | `guests.hooks.ts` (`useGuestsByOrganization`) | Guest lookups for modal display        |
| Hooks          | `users.hooks.ts` (`useUsersByOrganization`)   | User (createdBy) lookups for modal display |
| Hooks          | `reservations.hooks.ts` (`useUpdateReservation`) | Check-in mutation (`{status: 'checked_in'}`) |
| Packages       | `konva@^10.3.0`, `react-konva@^19.2.4`    | Canvas engine + React bindings           |

See [Floor Canvas](./floor-canvas.md) for full component documentation.
