# Page: Event Floor View

> **Last updated:** 2026-06-30

## Purpose

Route-level page for viewing a specific event's floor map. Renders an interactive react-konva canvas with full-viewport
zoom/pan and clickable tables when a floor map exists, or a fallback page when no floor is assigned. Supports both
desktop (mouse wheel zoom + right-click drag pan) and mobile (touch gestures + bottom navigation bar) interaction.

## Route

- **URL:** `/events/:eventId/floor`
- **Page component:** `EventFloorPage` (`src/modules/floorEditor/pages/EventFloorPage.tsx`)
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated
- **Navigation entry points:**
    - Clicking an event card in Dashboard → `handleOpenEventFloor(eventId)` → `navigate('/events/:eventId/floor')`
    - Clicking an event card in Events Management with `hasFloorMap` → `/events/:eventId/floor`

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

On mobile (<600px, MUI `xs`), the page layout reserves 56px at the bottom for `MobileBottomNav`. The inner container
uses `calc(100vh - 56px)`. The desktop header is hidden via `display: {xs: 'none', sm: 'flex'}`, so the canvas gets the
full inner container height.

Tablet and desktop (≥600px, MUI `sm`+) use `height: 100vh` for the inner container. The bottom nav is hidden via
`display: {xs: 'block', sm: 'none'}`. The desktop header (48px) is shown above the canvas, and the canvas wrapper uses
`flex: 1` to fill the remaining viewport height (`100vh - 48px`).

**Page layout structure — canvas-ready state (floor map exists):**

```
Box (flex column, height: 100vh, overflow: hidden)
  ├── Inner container (flex column, height: {xs: 'calc(100vh - 56px)', sm: '100vh'}, overflow: hidden)
  │     ├── Desktop Header (xs: none, sm+: flex, height: 48px)
  │     └── Canvas wrapper (flex: 1, overflow: hidden)
  │           └── FloorCanvas or content
  └── MobileBottomNav (xs only, hidden on sm+)
```

**Page layout structure — fallback / loading / error state:**

```
Box (flex column, height: 100vh, overflow: hidden)
  ├── Inner container (height: {xs: 'calc(100vh - 56px)', sm: '100vh'}, overflow: hidden)
  │     └── Content (height: 100%, centered)
  └── MobileBottomNav (xs only, hidden on sm+)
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
- **No data fetching:** Canvas renders immediately with local state only

### Dependencies

- `FloorCanvas` component — react-konva Stage with zoom/pan and grid
- `useCanvasZoom`, `useContainerSize` hooks — canvas interaction + sizing
- `useResolveFloorMapId`, `useAutoCreateFloorMap` — floor map resolution hooks
- `konva@^10.3.0`, `react-konva@^19.2.4` — canvas engine

## UI Sections

See [Floor Canvas](./floor-canvas.md) for full component details.

### Desktop Header

A responsive page header rendered only in the **canvas-ready** state (not in loading, error, creating, or fallback
states), visible at the `sm+` breakpoint (≥600px) and hidden on mobile (`xs`).

**Layout:**

- Container: `Box` with `display: {xs: 'none', sm: 'flex'}` — flex row, `justifyContent: 'space-between'`
- Height: 48px with `flexShrink: 0` so it does not compress
- Bottom divider: `borderBottom: 1, borderColor: 'divider'`
- Background: `background.paper`

**Left side:**

- `Typography variant='h6'` with `fontWeight: 600` displaying "Floor Plan"

**Right side:**

- "Dashboard" button: `variant='contained'`, `size='small'`, gradient background
  (`linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)`)
- `startIcon={<HomeOutlinedIcon />}`
- `onClick={() => navigate('/dashboard')}` — navigates to the dashboard route
- Rounded corners (`borderRadius: 1.5`), `textTransform: 'none'`, `fontWeight: 600`

**Purpose:**
The header provides desktop users a clear page title ("Floor Plan") and a quick "Dashboard" navigation button without
needing to scroll or use the mobile bottom nav. On mobile, the header is hidden and navigation is handled by
`MobileBottomNav` instead.

**Data-testid:** `event-floor-header`

### Canvas State (when floor map exists)

- Full-viewport react-konva Stage with dot grid
- Responsive sizing via ResizeObserver
- Desktop: mouse wheel zoom (pointer-anchored) + right-click drag to pan + Konva built-in drag-to-pan
- Mobile: one-finger touch pan, two-finger pinch zoom, double-tap to zoom in
- `touch-action: none` on canvas container to prevent browser scroll/zoom interference
- **MobileBottomNav** with 3 tabs (Overview → `/dashboard`, Events → `/operations/events`, Menu → toggle drawer)
- Grid layer with 10,201 dots at 40px spacing
- Table shapes rendered from Firestore via TanStack Query
- Status color coding: free=gray (opaque neutral fill #424242), reserved=yellow, confirmed=blue, occupied=red — body
  always opaque neutral, status differentiated by stroke color

### Interaction Modes

The canvas switches interaction behavior based on device capabilities:

| Mode                | Gesture          | Implementation                                                                                 |
|---------------------|------------------|------------------------------------------------------------------------------------------------|
| **Desktop zoom**    | Mouse wheel      | Pointer-anchored via Konva `onWheel`                                                           |
| **Desktop pan (1)** | Left-click drag  | Konva Stage built-in `draggable`                                                               |
| **Desktop pan (2)** | Right-click drag | Native `mousedown`/`mousemove`/`mouseup` on canvas container (Delta applied via `updatePanBy`) |
| **Mobile pan**      | One-finger touch | Native `touchstart`/`touchmove`/`touchend`, delta via `updatePanBy`                            |
| **Mobile zoom**     | Two-finger pinch | Native touch events, distance ratio → `setZoom`                                                |
| **Mobile zoom in**  | Double-tap       | Native touch, timing-based detection → `zoomIn`                                                |

All gesture handlers use native DOM event listeners attached to the canvas container (not Konva's event system) to avoid
interference with Konva's own pointer event handling. Touch listeners use `passive: false` to allow `preventDefault()`,
which blocks browser scroll/zoom during canvas interaction.

### MobileBottomNav

`MobileBottomNav` is a fixed-position `BottomNavigation` component rendered at the bottom of the page on mobile only
(visible at `xs` breakpoint, hidden at `sm`+ via `display: {xs: 'block', sm: 'none'}`). It provides quick navigation
away from the floor view.

**Tabs:**

| Tab      | Icon                             | Navigation Target    | Navigation Method |
|----------|----------------------------------|----------------------|-------------------|
| Overview | `HomeIcon`                       | `/dashboard`         | `navigate()`      |
| Events   | `ContentPasteSearchOutlinedIcon` | `/operations/events` | `navigate()`      |
| Menu     | `MenuOutlinedIcon`               | —                    | `toggleDrawer()`  |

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

## Edge Cases

- **Loading:** Centered spinner while floor map query is in flight
- **No floor map (after loading complete):** Shows fallback page with Go Back button — no infinite spinner
- **Error:** Query or creation error shows "Failed to load floor plan" error text
- **Auto-creation disabled:** Floor maps must be created manually in Venue Settings. `useAutoCreateFloorMap` returns
  undefined for `floorMapId` when no map exists
- **Auth — not authenticated:** Blocked by `AuthorizationGuard` before this page renders
- **Invalid eventId:** Any string accepted as-is; canvas renders with arbitrary eventId
- **Browser without ResizeObserver:** The Stage will not render (container size stays at 0×0)

## Dependencies

| Type           | File                                      | Purpose                                  |
|----------------|-------------------------------------------|------------------------------------------|
| Page           | `EventFloorPage.tsx`                      | Route-level page orchestrator            |
| Route config   | `routes.tsx`                              | Route definition + guard                 |
| Canvas         | `FloorCanvas.tsx` + `GridLayer.tsx`       | react-konva Stage + dot grid             |
| Desktop header | `EventFloorPage.tsx` (inlined)            | Page title + Dashboard nav button (sm+)  |
| Table canvas   | `TableLayer.tsx` + `TableShape.tsx`       | Table shape rendering with status colors |
| Hooks          | `useCanvasZoom.ts`, `useContainerSize.ts` | Zoom/pan + responsive sizing             |
| Hooks          | `useResolveFloorMapId.ts`                 | Event → floor map resolution             |
| Hooks          | `useAutoCreateFloorMap.ts`                | Floor map auto-create (disabled)         |
| Mobile nav     | `MobileBottomNav.tsx`                     | Bottom navigation (Overview/Events/Menu) |
| Nav state      | `useDrawer.ts`                            | Drawer toggle for Menu tab               |
| Utils          | `tableUtils.ts`                           | Table dimension/color constants          |
| Packages       | `konva@^10.3.0`, `react-konva@^19.2.4`    | Canvas engine + React bindings           |

See [Floor Canvas](./floor-canvas.md) for full component documentation.
