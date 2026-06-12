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

### After (Floor Editor Canvas — Phase 2 Step 3)
- Full-viewport react-konva Stage with dot grid
- Responsive sizing via ResizeObserver
- Mouse wheel zoom + drag-to-pan
- Grid layer with 10,201 dots at 40px spacing

## Business Rules

1. **Missing eventId:** `FloorEditorPage` shows a centered error message when `eventId` is undefined (instead of the old `'unknown-event'` fallback text)
2. **No auth data needed:** Does not read Redux auth state beyond the guard
3. **No data fetching:** Canvas renders immediately with local state only (server data integration planned for Step 4+)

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
| Hooks        | `useCanvasZoom.ts`, `useContainerSize.ts` | Zoom/pan + responsive sizing                 |
| Packages     | `konva@^10.3.0`, `react-konva@^19.2.4`    | Canvas engine + React bindings               |

See [Floor Canvas](./floor-canvas.md) for full component documentation.
