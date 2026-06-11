# Floor Canvas — Phase 2 Step 3

> **Phase 2, Step 3** — react-konva canvas foundation with dot grid, zoom/pan, and responsive sizing.
> Last updated: 2026-06-11

---

## Overview

This document describes the canvas foundation layer of the Floor Plan Editor:

- **react-konva `Stage`** — full-viewport Konva canvas with ResizeObserver-based sizing
- **Dot grid** — 10,201 dots rendered as a single batched Konva `Shape` for performance
- **Zoom & pan** — mouse wheel zoom anchored to pointer position, drag-to-pan with grab/grabbing cursor
- **Responsive container** — `useContainerSize` hook drives Stage dimensions from container pixel size

This is the visual substrate that subsequent steps (table shapes, drag-to-move, selection, zones) will render on top of.

---

## Architecture

### Module Structure

```
src/modules/floorEditor/
├── pages/
│   └── FloorEditorPage.tsx        # Route-level page, reads eventId from URL
├── components/
│   ├── FloorCanvas.tsx             # Orchestrates Stage, zoom/pan hooks, grid layer
│   └── GridLayer.tsx               # Single Konva Shape drawing all grid dots
├── hooks/
│   ├── useCanvasZoom.ts            # Pointer-anchored wheel zoom + drag pan
│   └── useContainerSize.ts         # ResizeObserver tracking container dimensions
├── utils/
│   └── gridUtils.ts                # Grid constants (spacing, extent, dot, zoom bounds)
├── styles/
│   └── FloorEditorPage.styles.ts   # Reserved for future MUI styles
├── types.ts                        # CanvasPosition, CanvasState, ContainerSize
└── __tests__/                      # Unit tests for all components, hooks, utils
```

### Dependency Direction

```
FloorEditorPage → FloorCanvas → GridLayer
                              ├── useCanvasZoom
                              └── useContainerSize
```

### Integration with Routing

The route at `/events/:eventId/floor` now renders `FloorEditorPage` (replacing the old `EventFloorView` placeholder):

```tsx
// src/modules/routes.tsx:32
{path: 'events/:eventId/floor', element: <FloorEditorPage />},
```

The page is nested inside `DashboardLayout` and protected by `AuthorizationGuard`, consistent with all other authenticated routes.

### State Management

All canvas state is **local** — no Redux, no TanStack Query:

| State           | Location          | Managed By                              |
|-----------------|-------------------|-----------------------------------------|
| Scale & pan     | `useCanvasZoom`   | `useState<CanvasState>`                 |
| Dragging flag   | `useCanvasZoom`   | `useState<boolean>`                     |
| Container size  | `useContainerSize`| `useState<ContainerSize>`               |
| Grid visibility | `FloorCanvas`     | Passed as `showGrid` prop to GridLayer  |

Server data (tables, floor maps) will be added in later steps via TanStack Query hooks.

---

## Component Reference

### `FloorEditorPage`

| Property   | Value                                       |
|------------|---------------------------------------------|
| **Path**   | `src/modules/floorEditor/pages/FloorEditorPage.tsx` |
| **Route**  | `/events/:eventId/floor`                    |
| **Guard**  | `AuthorizationGuard`                        |
| **Props**  | None (reads `eventId` from `useParams`)     |

**Purpose:** Route-level page. Reads `eventId` from URL parameters and renders a full-viewport `FloorCanvas`.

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

| Property   | Value                                         |
|------------|-----------------------------------------------|
| **Path**   | `src/modules/floorEditor/components/FloorCanvas.tsx |
| **Props**  | `eventId: string`                             |

**Purpose:** The core canvas orchestrator. Creates a full-viewport Konva `Stage` with zoom/pan and grid layer.

**Internal state breakdown:**

| Item               | Type               | Source                              |
|--------------------|--------------------|-------------------------------------|
| `containerRef`     | `RefObject<HTMLDivElement>` | Local `useRef`             |
| `stageRef`         | `RefObject<Konva.Stage>`     | Local `useRef`             |
| `scale`            | `number`           | `useCanvasZoom` return              |
| `position`         | `CanvasPosition`   | `useCanvasZoom` return              |
| `handleWheel`      | callback           | `useCanvasZoom` return              |
| `handleDragEnd`    | callback           | `useCanvasZoom` return              |
| `handleDragStart`  | callback           | `useCanvasZoom` return              |
| `isDragging`       | `boolean`          | `useCanvasZoom` return              |
| `containerSize`    | `ContainerSize`    | `useContainerSize` return           |

**Stage configuration:**

```tsx
useStrictMode(true);
```

The `useStrictMode` call from react-konva enables strict mode for the Konva canvas (not to be confused with React StrictMode). It helps catch rendering issues during development.

Stage dimensions are driven entirely by `containerSize` — no hardcoded widths. The Stage only renders when `containerSize.width > 0 && containerSize.height > 0` to avoid zero-dimension rendering.

**Cursor feedback:**
```tsx
style={{cursor: isDragging ? 'grabbing' : 'grab'}}
```

---

### `GridLayer`

| Property   | Value                                          |
|------------|------------------------------------------------|
| **Path**   | `src/modules/floorEditor/components/GridLayer.tsx      |
| **Props**  | `showGrid: boolean`                            |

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

| Property   | Value                                            |
|------------|--------------------------------------------------|
| **Path**   | `src/modules/floorEditor/hooks/useCanvasZoom.ts           |
| **Param**  | `stageRef: React.RefObject<Konva.Stage \| null>` |

**Purpose:** Provides pointer-anchored mouse wheel zoom and drag-to-pan for the Konva Stage.

**Returns:**

```typescript
{
    scale: number;               // Current zoom level (1 = 100%)
    position: CanvasPosition;    // Current pan offset {x, y}
    handleWheel: (e) => void;    // Wheel event handler
    handleDragEnd: (e) => void;  // Drag end handler
    handleDragStart: () => void; // Drag start handler
    isDragging: boolean;         // True during drag
}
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

| Property   | Value                                             |
|------------|---------------------------------------------------|
| **Path**   | `src/modules/floorEditor/hooks/useContainerSize.ts        |
| **Param**  | `ref: React.RefObject<HTMLElement \| null>`       |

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

| Behavior          | Implementation                                             |
|-------------------|------------------------------------------------------------|
| **Trigger**       | Mouse wheel (`onWheel` on Stage)                           |
| **Anchor**        | Pointer position — zoom stays centered under cursor        |
| **Direction**     | Scroll up = zoom in, scroll down = zoom out                |
| **Factor**        | Exponential: `ZOOM_FACTOR = 0.9` per step                  |
| **Zoom in**       | `newScale = Math.min(prevScale / 0.9, 5.0)`                |
| **Zoom out**      | `newScale = Math.max(prevScale * 0.9, 0.1)`                |
| **Clamp range**   | `[0.1 — 5.0]` (10% to 500%)                               |
| **Drag pan**      | Konva built-in `draggable` on Stage                        |
| **Cursor**        | `grab` (idle) → `grabbing` (during drag)                  |
| **Inertia**       | Konva default drag inertia                                 |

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
```

---

## What's Next (Step 4+)

The canvas foundation supports the following upcoming features (in priority order):

| Step | Feature                              | Depends On          |
|------|--------------------------------------|---------------------|
| 4    | **Table shapes** from Firestore data | TanStack Query hooks (Step 2) |
| 5    | **Drag to move** + grid snap         | Step 4              |
| 6    | **Library sidebar** (drag to place)  | Step 4              |
| 7    | **Selection system** (gold ring)     | Step 4              |
| 8    | **Properties panel**                 | Step 7              |
| 9    | **Resize handles**                   | Step 7              |
| 10   | **Zone overlays**                    | Step 4              |
| 11   | **Zoom controls** UI + fit to screen | This step           |

Full specification: [`docs/architecture/floor-plan-editor.md`](/docs/architecture/floor-plan-editor.md)

---

## File Map

```
src/modules/floorEditor/
├── pages/
│   └── FloorEditorPage.tsx           # Route-level page
├── components/
│   ├── FloorCanvas.tsx               # Stage orchestrator
│   └── GridLayer.tsx                 # Dot grid Shape
├── hooks/
│   ├── useCanvasZoom.ts              # Zoom + pan
│   └── useContainerSize.ts           # ResizeObserver
├── utils/
│   └── gridUtils.ts                  # Grid constants
├── styles/
│   └── FloorEditorPage.styles.ts     # Reserved
├── types.ts                          # Canvas types
└── __tests__/
    ├── pages/
    │   └── FloorEditorPage.test.tsx
    ├── components/
    │   ├── FloorCanvas.test.tsx
    │   └── GridLayer.test.tsx
    ├── hooks/
    │   ├── useCanvasZoom.test.ts
    │   └── useContainerSize.test.ts
    └── utils/
        └── gridUtils.test.ts
```

---

## Links

- [Architecture Spec — Floor Plan Editor](/docs/architecture/floor-plan-editor.md) — full feature scope
- [Event Floor View](/docs/pages/event-floor.md) — previous placeholder page, now replaced
- [TanStack Query Hooks](/docs/pages/tanstack-query-hooks.md) — data hooks for Step 4+ table rendering
- [Progress Tracker](/docs/progress.md) — Phase 2 task status
