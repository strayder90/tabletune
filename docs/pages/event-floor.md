# Page: Event Floor View

## Purpose

Handoff destination from the Dashboard event cards. Now renders the interactive Floor Editor Canvas (`FloorEditorPage`) with react-konva, replacing the original placeholder shell page.

**Route configuration:** `src/modules/routes.tsx:32`

## Route

- **URL:** `/events/:eventId/floor`
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated
- **Navigation entry point:** Clicking an event card in `Dashboard` → `handleOpenEventFloor(eventId)` → `navigate('/events/:eventId/floor')`

## User

Venue staff who need to view and manage the floor layout, table assignments, and reservations for a specific event.

## Data Flow

### Inputs
- **URL param:** `eventId` via `useParams()` — passed to `FloorCanvas` as prop

### Outputs
- **No Redux actions:** This page does not dispatch any Redux actions
- **No data fetching:** Canvas renders immediately with local state only

### Dependencies
- `FloorCanvas` component — react-konva Stage with zoom/pan and grid
- `useCanvasZoom`, `useContainerSize` hooks — canvas interaction + sizing
- `konva@^10.3.0`, `react-konva@^19.2.4` — canvas engine

## UI Sections

The page content has been replaced by the interactive canvas. See [Floor Canvas](./floor-canvas.md) for full component details.

### Before (Placeholder — Phase 1)
- Back Navigation button with `ArrowBackRounded` icon
- Event Identifier Chip with "Event Floor View" label
- Page title "Event Floor Management"
- Event ID display

### After (Floor Editor Canvas — Phase 2 Steps 3–4)
- Full-viewport react-konva Stage with dot grid
- Responsive sizing via ResizeObserver
- Mouse wheel zoom + drag-to-pan
- Grid layer with 10,201 dots at 40px spacing
- Table shapes rendered from Firestore via TanStack Query
- Status color coding: free=gray (opaque neutral fill #424242), reserved=yellow, confirmed=blue, occupied=red — body always opaque neutral, status differentiated by stroke color

## Business Rules

1. **Missing eventId:** `FloorEditorPage` shows a centered error message when `eventId` is undefined (instead of the old `'unknown-event'` fallback text)
2. **No auth data needed:** Does not read Redux auth state beyond the guard
3. **Data fetching:** Table data is fetched via TanStack Query (`useTablesByFloorMap`) when a floor map ID is resolved. Canvas still renders immediately while tables load asynchronously

## Edge Cases

- **Loading:** No loading state — the page renders immediately (no async data)
- **Empty:** No empty state — content is always present (grid renders regardless)
- **Error:** No error handling — page always renders successfully
- **Auth — not authenticated:** Blocked by `AuthorizationGuard` before this page renders
- **Missing eventId:** Shows "Event ID is missing" error message (instead of the old `'unknown-event'` fallback)
- **Invalid eventId:** Any string accepted as-is; canvas renders with arbitrary eventId
- **Browser without ResizeObserver:** The Stage will not render (container size stays at 0×0)

## Dependencies

| Type         | File                                      | Purpose                                      |
|--------------|-------------------------------------------|----------------------------------------------|
| Page         | `FloorEditorPage.tsx`                     | Route-level page (replaced `EventFloorView`) |
| Route config | `routes.tsx`                              | Route definition + guard                     |
| Canvas       | `FloorCanvas.tsx` + `GridLayer.tsx`       | react-konva Stage + dot grid                 |
| Table canvas | `TableLayer.tsx` + `TableShape.tsx`       | Table shape rendering with status colors     |
| Hooks        | `useCanvasZoom.ts`, `useContainerSize.ts` | Zoom/pan + responsive sizing                 |
| Hooks        | `useResolveFloorMapId.ts`                 | Event → floor map resolution                 |
| Utils        | `tableUtils.ts`                           | Table dimension/color constants              |
| Packages     | `konva@^10.3.0`, `react-konva@^19.2.4`    | Canvas engine + React bindings               |

See [Floor Canvas](./floor-canvas.md) for full component documentation.
