# Floor Canvas — Phase 2 Steps 3–4

> **Phase 2, Steps 3–4** — react-konva canvas foundation with dot grid, zoom/pan, responsive sizing, and table shape rendering from Firestore with status color coding.
> Last updated: 2026-06-13

---

## Overview

This document describes the canvas foundation and table shape rendering layers of the Floor Plan Editor:

- **react-konva `Stage`** — full-viewport Konva canvas with ResizeObserver-based sizing
- **Dot grid** — 10,201 dots rendered as a single batched Konva `Shape` for performance
- **Table shapes** — status-colored table shapes (Circle, Rect, VIP Booth) rendered from Firestore data via TanStack Query
- **Zoom & pan** — mouse wheel zoom anchored to pointer position, drag-to-pan with grab/grabbing cursor
- **Responsive container** — `useContainerSize` hook drives Stage dimensions from container pixel size

Tables are loaded via `useTablesByFloorMap` and rendered as Konva Groups on a dedicated Layer above the grid.

---

## Architecture

### Module Structure

```
src/modules/floorEditor/
├── pages/
│   └── FloorEditorPage.tsx        # Route-level page, reads eventId + floorMap param
├── components/
│   ├── FloorCanvas.tsx             # Orchestrates Stage, zoom/pan hooks, grid + table layers
│   ├── GridLayer.tsx               # Single Konva Shape drawing all grid dots
│   ├── TableLayer.tsx              # Queries tables via useTablesByFloorMap, renders TableShape[]
│   └── TableShape.tsx              # Single table as Konva Group with status colors
├── hooks/
│   ├── useCanvasZoom.ts            # Pointer-anchored wheel zoom + drag pan
│   ├── useContainerSize.ts         # ResizeObserver tracking container dimensions
│   └── useResolveFloorMapId.ts     # Resolves eventId → floorMapId
├── utils/
│   ├── gridUtils.ts                # Grid constants (spacing, extent, dot, zoom bounds)
│   └── tableUtils.ts               # Table dimension/color constants
├── styles/
│   └── FloorEditorPage.styles.ts   # Reserved for future MUI styles
├── types.ts                        # CanvasPosition, CanvasState, ContainerSize, StatusColors, etc.
└── __tests__/                      # Unit tests for all components, hooks, utils
```

### Dependency Direction

```
FloorEditorPage → FloorCanvas → GridLayer
                              ├── TableLayer → TableShape
                              ├── useCanvasZoom
                              ├── useContainerSize
                              └── useResolveFloorMapId
```

### Integration with Routing

The route at `/events/:eventId/floor` now renders `FloorEditorPage` (replacing the old `EventFloorView` placeholder):

```tsx
// Inside the RoutesConfig array:
const route: RouteObject = {
    path: 'events/:eventId/floor',
    element: <FloorEditorPage />,
};
```

The page is nested inside `DashboardLayout` and protected by `AuthorizationGuard`, consistent with all other authenticated routes.

### State Management

All canvas state is **local** — no Redux, no TanStack Query:

| State             | Location              | Managed By                               |
|-------------------|-----------------------|------------------------------------------|
| Scale & pan       | `useCanvasZoom`       | `useState<CanvasState>`                  |
| Dragging flag     | `useCanvasZoom`       | `useState<boolean>`                      |
| Container size    | `useContainerSize`    | `useState<ContainerSize>`                |
| Grid visibility   | `FloorCanvas`         | Passed as `showGrid` prop to GridLayer   |
| Floor map ID      | `FloorEditorPage`     | `useResolveFloorMapId`                   |
| Table data        | `TableLayer`          | TanStack Query: `useTablesByFloorMap`    |

---

## Component Reference

### `FloorEditorPage`

| Property  | Value                                                                                      |
|-----------|--------------------------------------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/pages/FloorEditorPage.tsx`                                        |
| **Route** | `/events/:eventId/floor`                                                                   |
| **Guard** | `AuthorizationGuard`                                                                       |
| **Props** | None (reads `eventId` from `useParams`; reads optional `?floorMap` from `useSearchParams`) |

**Purpose:** Route-level page. Reads `eventId` from URL parameters and optional `?floorMap` query override, resolves the active floor map ID via `useResolveFloorMapId`, and renders a full-viewport `FloorCanvas` with table shapes.

**Edge case — missing eventId:**
If `eventId` is undefined (navigated to `/events//floor` or similar), the page renders a centered error message instead of the canvas:

```tsx
if (!eventId) {
    return (
        <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh'}}>
            <Typography color='error'>Event ID is missing</Typography>
        </Box>
    );
}
```

The page container uses `overflow: hidden` and `height: 100vh` to prevent scrollbars from interfering with the canvas.

---

### `FloorCanvas`

| Property  | Value                                                       |
|-----------|-------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/FloorCanvas.tsx         |
| **Props** | `FloorCanvasProps` — `{ eventId: string; floorMapId: string | null; showGrid?: boolean }` |

**Purpose:** The core canvas orchestrator. Creates a full-viewport Konva `Stage` with zoom/pan, grid layer, and table shape layer (when `floorMapId` is provided).

**Internal state breakdown:**

| Item              | Type                        | Source                        |
|-------------------|-----------------------------|-------------------------------|
| `containerRef`    | `RefObject<HTMLDivElement>` | Local `useRef`                |
| `stageRef`        | `RefObject<Konva.Stage>`    | Local `useRef`                |
| `scale`           | `number`                    | `useCanvasZoom` return        |
| `position`        | `CanvasPosition`            | `useCanvasZoom` return        |
| `handleWheel`     | callback                    | `useCanvasZoom` return        |
| `handleDragEnd`   | callback                    | `useCanvasZoom` return        |
| `handleDragStart` | callback                    | `useCanvasZoom` return        |
| `isDragging`      | `boolean`                   | `useCanvasZoom` return        |
| `containerSize`   | `ContainerSize`             | `useContainerSize` return     |
| `floorMapId`      | `string \| null`            | `FloorCanvasProps` (prop)     |
| `showGrid`        | `boolean`                   | `FloorCanvasProps` (prop)     |
| `tables`          | `Table[]`                   | TanStack Query via TableLayer |

**Stage configuration:**

```tsx
useStrictMode(true);
```

The `useStrictMode` call from react-konva enables strict mode for the Konva canvas (not to be confused with React StrictMode). It helps catch rendering issues during development.

Stage dimensions are driven entirely by `containerSize` — no hardcoded widths. The Stage only renders when `containerSize.width > 0 && containerSize.height > 0` to avoid zero-dimension rendering.

**Cursor feedback:**
```tsx
<Stage
    style={{cursor: isDragging ? 'grabbing' : 'grab'}}
    {/* ... other props ... */}
/>
```

---

### `GridLayer`

| Property  | Value                                             |
|-----------|---------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/GridLayer.tsx |
| **Props** | `showGrid: boolean`                               |

**Purpose:** Renders the dot grid as a single `<Shape>` with an imperative `sceneFunc`. This is a performance-critical decision — a single batched canvas drawing for 10,201 dots avoids creating 10,201 React components.

**Rendering behavior:**
- When `showGrid` is `false`, returns `null` (no DOM output)
- When `showGrid` is `true`, renders a single `<Shape>` with `listening={false}` (no pointer events — grid is purely decorative)

**sceneFunc implementation:**

```typescript
function drawGrid(context: Konva.Context): void {
    context.beginPath();

    for (let x = -GRID_EXTENT; x <= GRID_EXTENT; x += GRID_SPACING) {
        for (let y = -GRID_EXTENT; y <= GRID_EXTENT; y += GRID_SPACING) {
            context.moveTo(x, y);
            context.arc(x, y, GRID_DOT_RADIUS, 0, Math.PI * 2);
        }
    }

    context.fillStyle = GRID_DOT_COLOR;
    context.fill();
}
```

The `sceneFunc` is wrapped in `useCallback(..., [])` with **empty dependency array** — it never re-creates, keeping the Konva Shape stable across re-renders.

---

### `useCanvasZoom`

| Property  | Value                                            |
|-----------|--------------------------------------------------|
| **Path**  | `src/modules/floorEditor/hooks/useCanvasZoom.ts  |
| **Param** | `stageRef: React.RefObject<Konva.Stage \| null>` |

**Purpose:** Provides pointer-anchored mouse wheel zoom and drag-to-pan for the Konva Stage.

**Returns:**

```typescript
type UseCanvasZoomReturn = {
    scale: number;
    position: CanvasPosition;
    handleWheel: (event: WheelEvent) => void;
    handleDragEnd: (event: DragEvent) => void;
    handleDragStart: () => void;
    isDragging: boolean;
};
```

**Zoom algorithm:**

```
1. Get pointer position relative to Stage
2. Calculate the point under the pointer in canvas coordinates:
     mousePointTo = (pointer - position) / scale
3. Determine zoom direction from deltaY (negative = zoom in, positive = zoom out)
4. Calculate new scale, clamped to [MIN_ZOOM, MAX_ZOOM]:
     zoom in:  newScale = Math.min(prevScale / ZOOM_FACTOR, MAX_ZOOM)
     zoom out: newScale = Math.max(prevScale * ZOOM_FACTOR, MIN_ZOOM)
5. Adjust position so the pointer stays on the same canvas point:
     newPosition = pointer - mousePointTo * newScale
```

**Drag behavior:**
- Leverages Konva's built-in `draggable` on the Stage
- `onDragStart`/`onDragEnd` sync the position back to local state and toggle the grab cursor
- Konva's default drag inertia is active

---

### `useContainerSize`

| Property  | Value                                              |
|-----------|----------------------------------------------------|
| **Path**  | `src/modules/floorEditor/hooks/useContainerSize.ts |
| **Param** | `ref: React.RefObject<HTMLElement \| null>`        |

**Purpose:** Tracks the pixel width and height of a container element using `ResizeObserver`.

**Returns:** `ContainerSize` — `{width: number, height: number}`

```typescript
export function useContainerSize(ref: React.RefObject<HTMLElement | null>): ContainerSize {
    const [size, setSize] = useState<ContainerSize>({width: 0, height: 0});

    useEffect(() => {
        const element = ref.current;
        if (!element) return;

        const observer = new ResizeObserver((entries) => {
            const entry = entries[0];
            if (entry) {
                const {width, height} = entry.contentRect;
                setSize({width, height});
            }
        });

        observer.observe(element);

        return () => {
            observer.disconnect();
        };
    }, [ref]);

    return size;
}
```

**Key behaviors:**
- Initial state is `{width: 0, height: 0}` — forces the Stage to wait for the first ResizeObserver callback before rendering
- Cleanup disconnects the observer when the ref changes or the component unmounts
- Fires on every resize — the container element's `overflow: hidden` prevents layout thrash

---

## Zoom & Pan Behavior

| Behavior        | Implementation                                      |
|-----------------|-----------------------------------------------------|
| **Trigger**     | Mouse wheel (`onWheel` on Stage)                    |
| **Anchor**      | Pointer position — zoom stays centered under cursor |
| **Direction**   | Scroll up = zoom in, scroll down = zoom out         |
| **Factor**      | Exponential: `ZOOM_FACTOR = 0.9` per step           |
| **Zoom in**     | `newScale = Math.min(prevScale / 0.9, 5.0)`         |
| **Zoom out**    | `newScale = Math.max(prevScale * 0.9, 0.1)`         |
| **Clamp range** | `[0.1 — 5.0]` (10% to 500%)                         |
| **Drag pan**    | Konva built-in `draggable` on Stage                 |
| **Cursor**      | `grab` (idle) → `grabbing` (during drag)            |
| **Inertia**     | Konva default drag inertia                          |

---

## Grid Specification

| Parameter         | Value                        | Notes                               |
|-------------------|------------------------------|-------------------------------------|
| `GRID_SPACING`    | `40` px                      | Distance between dots               |
| `GRID_EXTENT`     | `2000` px                    | Range: `[-2000, 2000]` on both axes |
| **Total dots**    | `101 x 101 = 10,201`         | `(4000/40 + 1)²`                    |
| `GRID_DOT_RADIUS` | `1.5` px                     | Small, subtle dots                  |
| `GRID_DOT_COLOR`  | `rgba(255, 255, 255, 0.06)`  | Near-invisible on dark background   |

The grid is centered on the canvas origin `(0, 0)`. With 40px spacing and ±2000px extent, the grid covers an 8000×8000 pixel area, giving ample room for table placement while maintaining precise alignment.

---

## Performance Notes

### Single Shape Batching

The most critical performance decision: **all 10,201 dots are drawn in a single `<Shape>` using imperative canvas API.**

**Why this matters:**
- Rendering 10,201 individual `<Circle>` components would create 10,201 React fibers, 10,201 Konva nodes, and 10,201 canvas draw calls
- A single `<Shape>` with `sceneFunc` issues **one** `beginPath()`, **10,201** `arc()` calls, and **one** `fill()` — all in native canvas, no React reconciliation
- The Shape's `listening={false}` skips all pointer event registration on grid dots

### UseCallback Stability

```typescript
const sceneFunc = useCallback(
    (context: Konva.Context): void => {
        drawGrid(context);
    },
    []
);
```

The empty dependency array means `sceneFunc` is created once and never re-referenced. This prevents React from re-creating the Konva Shape on every parent re-render.

### Container Overflow

The container `<Box>` has `overflow: hidden` to prevent scrollbar layout shifts from triggering resize loops.

---

## Dependencies

| Package        | Version     | Purpose                     |
|----------------|-------------|-----------------------------|
| `konva`        | `^10.3.0`   | Canvas rendering engine     |
| `react-konva`  | `^19.2.4`   | React bindings for Konva    |

Both were installed specifically for this step. No other packages depend on them.

---

## Types

```typescript
// src/modules/floorEditor/types.ts

interface CanvasPosition {
    x: number;
    y: number;
}

interface CanvasState {
    scale: number;
    position: CanvasPosition;
}

interface ContainerSize {
    width: number;
    height: number;
}

// Step 4 additions

interface StatusColors {
    fill: string;
    stroke: string;
    text: string;
}

interface FloorCanvasProps {
    eventId: string;
    floorMapId: string | null;
    showGrid?: boolean;
}

interface TableLayerProps {
    floorMapId: string | null;
}

interface TableShapeProps {
    table: Table;
}
```

---

## Step 4: Table Shapes

This step adds table shape rendering on the canvas, loading table data from Firestore via TanStack Query and rendering status-colored Konva shapes on a dedicated Layer.

### Architecture

The canvas now uses a two-layer system:

```
Layer 1 (bottom): GridLayer — dot grid (existing, Step 3)
Layer 2 (top):    TableLayer — table shapes (new, Step 4)
```

Each table renders as a Konva `<Group>` at its `positionX`/`positionY` with status-colored fill, stroke, and text. Shapes are read-only — no dragging, selection, or click handlers are attached yet.

### Data Flow

```
URL (`/events/:eventId/floor?floorMap=xxx`)
  ↓
FloorEditorPage reads eventId from useParams
  ↓
useResolveFloorMapId resolves eventId → floorMapId
  (uses ?floorMap query param override if present,
   otherwise loads stub venue's active floor map)
  ↓
FloorCanvas receives floorMapId prop
  ↓
TableLayer uses useTablesByFloorMap(floorMapId)   ← TanStack Query
  (disabled when floorMapId is null/undefined)
  ↓
For each positioned table: TableShape renders
  <Group><Circle|Rect> + <Text> with status colors
```

---

### Component Reference

---

#### `TableLayer`

| Property  | Value                                                |
|-----------|------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/TableLayer.tsx`  |
| **Props** | `TableLayerProps` — `{ floorMapId: string \| null }` |

**Purpose:** Fetches tables for the current floor map via `useTablesByFloorMap` and renders a `<TableShape>` for each positioned table.

**States:**

| State       | Behavior                                                            |
|-------------|---------------------------------------------------------------------|
| **Loading** | Returns `null` (no visual while loading — tables appear on arrival) |
| **Empty**   | Returns `null` (no tables on this map — canvas shows grid only)     |
| **Error**   | Renders a small red `<Text>` node: `"Failed to load tables"`        |
| **Success** | Renders `<TableShape>` for each table with valid positionX/Y        |

**Edge cases handled:**
- `floorMapId` is `null` or `undefined` → query hook is disabled, renders nothing
- Table with missing `positionX`/`positionY` → filtered out (not rendered)
- Empty tables array → renders nothing (canvas shows grid only)

---

#### `TableShape`

| Property   | Value                                                 |
|------------|-------------------------------------------------------|
| **Path**   | `src/modules/floorEditor/components/TableShape.tsx`   |
| **Props**  | `TableShapeProps` — `{ table: Table }`                |

**Purpose:** Renders a single table as a Konva `<Group>` with shape variant, status colors, label text, and capacity indicator.

**Shape variants:**

| Table `shape` | Konva Element | Dimensions                   | cornerRadius |
|---------------|---------------|------------------------------|--------------|
| `round`       | `<Circle>`    | radius = 24 + capacity × 2   | N/A          |
| `square`      | `<Rect>`      | 60 × 60                      | 0            |
| `rectangle`   | `<Rect>`      | 80 × 50                      | 0            |
| `vip_booth`   | `<Rect>`      | 80 × 60                      | 8            |

**Status color coding (from `DEFAULT_STATUS_COLORS` in tableUtils):**

| Status      | Fill                    | Stroke    | Text      |
|-------------|-------------------------|-----------|-----------|
| `free`      | `rgba(34,197,94,0.12)`  | `#22c55e` | `#22c55e` |
| `reserved`  | `rgba(250,204,21,0.12)` | `#eab308` | `#eab308` |
| `confirmed` | `rgba(59,130,246,0.12)` | `#3b82f6` | `#3b82f6` |
| `occupied`  | `rgba(239,68,68,0.12)`  | `#ef4444` | `#ef4444` |

**Rendered output structure:**
```tsx
<Group x={positionX} y={positionY} listening={true}>
  {shape === 'round' ? (
    <Circle radius={radius} fill={color.fill} stroke={color.stroke} strokeWidth={2} />
  ) : (
    <Rect width={width} height={height} cornerRadius={cornerRadius}
      fill={color.fill} stroke={color.stroke} strokeWidth={2} />
  )}
  <Text text={label} fill={color.text} ... />            {/* Table label */}
  <Text text={`(${capacity})`} fill={color.text} ... />   {/* Capacity indicator */}
</Group>
```

**Interaction readiness:** `listening={true}` on the Group enables pointer events for future drag-to-move, selection, and click interactions. No event handlers are attached yet — this is purely a read-only rendering step.

---

#### `useResolveFloorMapId`

| Property   | Value                                                   |
|------------|---------------------------------------------------------|
| **Path**   | `src/modules/floorEditor/hooks/useResolveFloorMapId.ts` |
| **Return** | `string \| null`                                        |

**Purpose:** Resolves the active floor map ID from the current route context. Resolution order:

1. `?floorMap=xxx` URL query parameter (explicit override, for testing/extensibility)
2. Stub venue's active floor map via `useActiveFloorMap('dev-venue-001')` (production path)

Returns `null` if no floor map can be resolved (TableLayer renders nothing).

---

#### `tableUtils`

| Property | Value                                         |
|----------|-----------------------------------------------|
| **Path** | `src/modules/floorEditor/utils/tableUtils.ts` |

**Exports:**

| Export                  | Type                                                    | Description                                  |
|-------------------------|---------------------------------------------------------|----------------------------------------------|
| `DEFAULT_STATUS_COLORS` | `StatusColors`                                          | Fill/stroke/text colors per table status     |
| `SHAPE_DIMENSIONS`      | `Record<TableShape, { width: number; height: number }>` | Default dimensions per shape variant         |
| `getTableDimensions`    | `(shape, capacity, width?, height?) => TableDimensions` | Returns computed width, height, cornerRadius |
| `getCornerRadius`       | `(shape: TableShape) => number`                         | Returns corner radius for shape type         |

**Dimension logic:**
- For `round` tables: radius is `24 + capacity × 2`; width/height are derived from radius
- For `square`, `rectangle`, `vip_booth`: use `SHAPE_DIMENSIONS` defaults or explicit width/height overrides
- Corner radius: `8` for `vip_booth`, `0` for all other rect shapes

---

## What's Next (Steps 5+)

The canvas now has table shapes rendered. Remaining features (in priority order):

| Step | Feature                              | Depends On                    |
|------|--------------------------------------|-------------------------------|
| 5    | **Drag to move** + grid snap         | Step 4                        |
| 6    | **Library sidebar** (drag to place)  | Step 4                        |
| 7    | **Selection system** (gold ring)     | Step 4                        |
| 8    | **Properties panel**                 | Step 7                        |
| 9    | **Resize handles**                   | Step 7                        |
| 10   | **Zone overlays**                    | Step 4                        |
| 11   | **Zoom controls** UI + fit to screen | This step                     |

Full specification: [`docs/architecture/floor-plan-editor.md`](/docs/architecture/floor-plan-editor.md)

---

## File Map

```
src/modules/floorEditor/
├── pages/
│   └── FloorEditorPage.tsx           # Route-level page (eventId + floorMap resolution)
├── components/
│   ├── FloorCanvas.tsx               # Stage orchestrator (grid + table layers)
│   ├── GridLayer.tsx                 # Dot grid Shape
│   ├── TableLayer.tsx                # Queries + renders table shapes
│   └── TableShape.tsx                # Single table as Konva Group
├── hooks/
│   ├── useCanvasZoom.ts              # Zoom + pan
│   ├── useContainerSize.ts           # ResizeObserver
│   └── useResolveFloorMapId.ts       # Event → floor map resolution
├── utils/
│   ├── gridUtils.ts                  # Grid constants
│   └── tableUtils.ts                 # Table dimension/color constants
├── styles/
│   └── FloorEditorPage.styles.ts     # Reserved
├── types.ts                          # Canvas + table types
└── __tests__/
    ├── pages/
    │   └── FloorEditorPage.test.tsx
    ├── components/
    │   ├── FloorCanvas.test.tsx
    │   ├── GridLayer.test.tsx
    │   ├── TableLayer.test.tsx
    │   └── TableShape.test.tsx
    ├── hooks/
    │   ├── useCanvasZoom.test.ts
    │   ├── useContainerSize.test.ts
    │   └── useResolveFloorMapId.test.ts
    └── utils/
        ├── gridUtils.test.ts
        └── tableUtils.test.ts
```

---

## Links

- [Architecture Spec — Floor Plan Editor](/docs/architecture/floor-plan-editor.md) — full feature scope
- [Event Floor View](/docs/pages/event-floor.md) — previous placeholder page, now replaced
- [TanStack Query Hooks](/docs/pages/tanstack-query-hooks.md) — data hooks for table rendering
- [Progress Tracker](/docs/progress.md) — Phase 2 task status
