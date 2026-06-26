# Page: Event Floor View

## Purpose

Route-level page for viewing a specific event's floor map. Renders the interactive Floor Editor Canvas with react-konva
when a floor map exists, or a fallback page when no floor is assigned.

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

### Canvas State (when floor map exists)

- Full-viewport react-konva Stage with dot grid
- Responsive sizing via ResizeObserver
- Mouse wheel zoom + drag-to-pan
- Grid layer with 10,201 dots at 40px spacing
- Table shapes rendered from Firestore via TanStack Query
- Status color coding: free=gray (opaque neutral fill #424242), reserved=yellow, confirmed=blue, occupied=red — body
  always opaque neutral, status differentiated by stroke color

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

| Type         | File                                      | Purpose                                  |
|--------------|-------------------------------------------|------------------------------------------|
| Page         | `EventFloorPage.tsx`                      | Route-level page orchestrator            |
| Route config | `routes.tsx`                              | Route definition + guard                 |
| Canvas       | `FloorCanvas.tsx` + `GridLayer.tsx`       | react-konva Stage + dot grid             |
| Table canvas | `TableLayer.tsx` + `TableShape.tsx`       | Table shape rendering with status colors |
| Hooks        | `useCanvasZoom.ts`, `useContainerSize.ts` | Zoom/pan + responsive sizing             |
| Hooks        | `useResolveFloorMapId.ts`                 | Event → floor map resolution             |
| Hooks        | `useAutoCreateFloorMap.ts`                | Floor map auto-create (disabled)         |
| Utils        | `tableUtils.ts`                           | Table dimension/color constants          |
| Packages     | `konva@^10.3.0`, `react-konva@^19.2.4`    | Canvas engine + React bindings           |

See [Floor Canvas](./floor-canvas.md) for full component documentation.
