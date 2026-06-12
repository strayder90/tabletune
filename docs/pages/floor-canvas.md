# Floor Canvas — Phase 2 Steps 3–8

> **Phase 2, Steps 3–8** — react-konva canvas foundation with dot grid, zoom/pan, responsive sizing, table shape rendering from Firestore with status color coding, drag-to-move with grid snap, library sidebar for placing tables, auto-creation of default floor maps, table selection with gold ring, and a right-side properties panel for editing table attributes.
> Last updated: 2026-06-13

---

## Overview

This document describes the canvas foundation, table shape rendering layers, interaction system, library sidebar, selection system, and properties panel of the Floor Plan Editor:

- **react-konva `Stage`** — full-viewport Konva canvas with ResizeObserver-based sizing
- **Dot grid** — 10,201 dots rendered as a single batched Konva `Shape` for performance
- **Table shapes** — status-colored table shapes (Circle, Rect, VIP Booth) rendered from Firestore data via TanStack Query
- **Zoom & pan** — mouse wheel zoom anchored to pointer position, drag-to-pan with grab/grabbing cursor
- **Drag to move** — existing tables are draggable; position snaps to nearest grid step on drag end and persists to Firestore
- **Library sidebar** — 180px MUI sidebar with 4 table type items (Round, Square, Rectangle, VIP Booth) for click-to-place at viewport center
- **Selection system** — click a table to select (gold `#d4a853` ring), click same table or empty canvas to deselect
- **Properties panel** — 280px MUI Paper right sidebar with editable fields (Label, Capacity, Shape, X/Y, W/H), read-only status chip, and delete button
- **Auto-create floor map** — when no active floor map exists, a "Default Floor" map is created automatically with 8000×8000 canvas and 24px grid step
- **Grid snap utility** — pixel values are rounded to the nearest grid step for both drag and placement operations
- **Responsive container** — `useContainerSize` hook drives Stage dimensions from container pixel size

Tables are loaded via `useTablesByFloorMap` and rendered as Konva Groups on a dedicated Layer above the grid.

---

## Architecture

### Module Structure

```
src/modules/floorEditor/
├── pages/
│   └── FloorEditorPage.tsx        # Route-level page, reads eventId, resolves floor map, auto-creates, handles placement
├── components/
│   ├── FloorCanvas.tsx             # Orchestrates Stage, zoom/pan hooks, grid + table layers, syncs viewport ref
│   ├── GridLayer.tsx               # Single Konva Shape drawing all grid dots
│   ├── LibrarySidebar.tsx          # 180px MUI sidebar with table type items for click-to-place
│   ├── TableLayer.tsx              # Queries tables via useTablesByFloorMap, wires drag-end mutations
│   ├── TableShape.tsx              # Single table as Konva Group with status colors; draggable with grid snap, gold selection ring
│   ├── PropertiesPanel.tsx         # 280px MUI Paper right sidebar for editing selected table properties
│   └── PropertiesPanel.styles.ts   # Extracted sx-style objects for the PropertiesPanel layout
├── hooks/
│   ├── useAutoCreateFloorMap.ts    # Auto-creates default floor map when none exists (ref-guarded)
│   ├── useCanvasZoom.ts            # Pointer-anchored wheel zoom + drag pan
│   ├── useContainerSize.ts         # ResizeObserver tracking container dimensions
│   ├── useResolveFloorMapId.ts     # Resolves eventId → floorMapId
│   └── useSelection.ts             # Table selection state (selectTable toggle, deselect, handleCanvasClick)
├── utils/
│   ├── gridUtils.ts                # Grid constants (spacing, extent, dot, zoom bounds)
│   ├── snapUtils.ts                # Grid snap (snapToGrid, getViewportCenter, DEFAULT_GRID_STEP)
│   └── tableUtils.ts               # Table dimension/color constants + LIBRARY_TABLE_TEMPLATES
├── styles/
│   └── FloorEditorPage.styles.ts   # Reserved for future MUI styles
├── types.ts                        # CanvasPosition, CanvasState, ContainerSize, StatusColors,
│                                   # CanvasViewportRef, PlaceTableParams, LibraryTableTemplate,
│                                   # LibrarySidebarProps, updated FloorCanvasProps, TableLayerProps,
│                                   # TableShapeProps (with isSelected, onTableClick), PropertiesPanelProps
└── __tests__/                      # Unit tests for all components, hooks, utils
```

### Dependency Direction

```
FloorEditorPage → LibrarySidebar
               ├── FloorCanvas → GridLayer
               │              ├── TableLayer → TableShape
               │              ├── useCanvasZoom
               │              └── useContainerSize
               ├── PropertiesPanel
               ├── useResolveFloorMapId
               ├── useAutoCreateFloorMap
               ├── useSelection (selectedTableId, selectTable, deselect, handleCanvasClick)
               ├── useCreateTable
               └── snapUtils (snapToGrid, getViewportCenter)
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

| State                 | Location                          | Managed By                                              |
|-----------------------|-----------------------------------|---------------------------------------------------------|
| Scale & pan           | `useCanvasZoom`                   | `useState<CanvasState>`                                 |
| Dragging flag         | `useCanvasZoom`                   | `useState<boolean>`                                     |
| Container size        | `useContainerSize`                | `useState<ContainerSize>`                               |
| Grid visibility       | `FloorCanvas`                     | Passed as `showGrid` prop to GridLayer                  |
| Floor map ID          | `FloorEditorPage`                 | `useResolveFloorMapId` + `useAutoCreateFloorMap`        |
| Grid step             | `FloorEditorPage`                 | Derived from active floor map's `gridStep` (default 24) |
| Table data            | `TableLayer`                      | TanStack Query: `useTablesByFloorMap`                   |
| Table creation        | `FloorEditorPage`                 | TanStack Query mutation: `useCreateTable`               |
| Table position update | `TableLayer`                      | TanStack Query mutation: `useUpdateTable`               |
| Table selection       | `FloorEditorPage`                 | `useSelection` hook (local state)                       |
| Canvas viewport ref   | `FloorCanvas` → `FloorEditorPage` | `useRef<CanvasViewportRef>` synced via `useEffect`      |

---

## Component Reference

### `FloorEditorPage`

| Property  | Value                                                                                      |
|-----------|--------------------------------------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/pages/FloorEditorPage.tsx`                                        |
| **Route** | `/events/:eventId/floor`                                                                   |
| **Guard** | `AuthorizationGuard`                                                                       |
| **Props** | None (reads `eventId` from `useParams`; reads optional `?floorMap` from `useSearchParams`) |

**Purpose:** Route-level page. Reads `eventId` from URL parameters and optional `?floorMap` query override, resolves the active floor map ID via `useResolveFloorMapId`, auto-creates a default floor map if none exists via `useAutoCreateFloorMap`, manages table selection via `useSelection`, and renders a flex row layout: `[LibrarySidebar (180px) | Canvas (flex: 1) | PropertiesPanel (280px, conditional)]`.

**Key responsibilities:**

1. **Floor map resolution** — resolves active floor map ID; if none exists, `useAutoCreateFloorMap` creates a "Default Floor" map.
2. **Grid step** — derived from the active floor map's `gridStep` property, falls back to `DEFAULT_GRID_STEP` (24).
3. **Canvas viewport ref** — creates a shared `useRef<CanvasViewportRef>` that `FloorCanvas` writes to and `LibrarySidebar` reads from for viewport-center placement calculations.
4. **Table creation (`handlePlaceTable`)** — called by `LibrarySidebar` when a user clicks a table type. Computes the viewport center via `getViewportCenter`, snaps coordinates to grid via `snapToGrid`, generates an auto-incrementing label (`T1`, `T2`, ...), and calls `useCreateTable.mutate`.
5. **Table selection** — manages `selectedTableId` via `useSelection` hook; passes `onTableClick` and `onCanvasClick` to `FloorCanvas`.
6. **Properties panel** — conditionally renders `<PropertiesPanel>` on the right side when `selectedTableId` is truthy; passes `deselect` as `onClose`.

**Edge case — missing eventId:**
If `eventId` is undefined (navigated to `/events//floor` or similar), the page renders a loading spinner (the previous early-return error was replaced to align with the auto-create flow).

**Page layout (Steps 7+8):**
```tsx
<Box sx={{width: '100%', height: '100vh', display: 'flex', overflow: 'hidden'}}>
    <LibrarySidebar ... />                                     {/* left (180px) */}
    <Box sx={{flex: 1, overflow: 'hidden', position: 'relative'}}>
        <FloorCanvas ... />
    </Box>
    {selectedTableId && (
        <PropertiesPanel tableId={selectedTableId} ... />       {/* right (280px, conditional) */}
    )}
</Box>
```

The page container uses `overflow: hidden` and `height: 100vh` to prevent scrollbars from interfering with the canvas. The `PropertiesPanel` is rendered conditionally on the right side when a table is selected.

---

### `FloorCanvas`

| Property  | Value                                                        |
|-----------|--------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/FloorCanvas.tsx          |
| **Props** | `FloorCanvasProps` — `{ eventId: string; floorMapId?: string | null; showGrid?: boolean; canvasViewportRef: React.RefObject<CanvasViewportRef>; gridStep: number; selectedTableId?: string; onTableClick?: (tableId: string) => void; onCanvasClick?: (e) => void }` |

**Purpose:** The core canvas orchestrator. Creates a full-viewport Konva `Stage` with zoom/pan, grid layer, and table shape layer (when `floorMapId` is provided). Syncs viewport state (scale, position, containerSize) to the shared `canvasViewportRef` on every change so `LibrarySidebar` can read it for placement calculations.

**Internal state breakdown:**

| Item                | Type                           | Source                        |
|---------------------|--------------------------------|-------------------------------|
| `containerRef`      | `RefObject<HTMLDivElement>`    | Local `useRef`                |
| `stageRef`          | `RefObject<Konva.Stage>`       | Local `useRef`                |
| `scale`             | `number`                       | `useCanvasZoom` return        |
| `position`          | `CanvasPosition`               | `useCanvasZoom` return        |
| `handleWheel`       | callback                       | `useCanvasZoom` return        |
| `handleDragEnd`     | callback                       | `useCanvasZoom` return        |
| `handleDragStart`   | callback                       | `useCanvasZoom` return        |
| `isDragging`        | `boolean`                      | `useCanvasZoom` return        |
| `containerSize`     | `ContainerSize`                | `useContainerSize` return     |
| `floorMapId`        | `string \| null`               | `FloorCanvasProps` (prop)     |
| `showGrid`          | `boolean`                      | `FloorCanvasProps` (prop)     |
| `gridStep`          | `number`                       | `FloorCanvasProps` (prop)     |
| `canvasViewportRef` | `RefObject<CanvasViewportRef>` | `FloorCanvasProps` (prop)     |
| `tables`            | `Table[]`                      | TanStack Query via TableLayer |
| `selectedTableId`   | `string \| undefined`          | `FloorCanvasProps` (prop)     |
| `onTableClick`      | callback                       | `FloorCanvasProps` (prop)     |
| `onCanvasClick`     | callback                       | `FloorCanvasProps` (prop)     |

**Stage configuration:**

```tsx
useStrictMode(true);
```

The `useStrictMode` call from react-konva enables strict mode for the Konva canvas (not to be confused with React StrictMode). It helps catch rendering issues during development.

Stage dimensions are driven entirely by `containerSize` — no hardcoded widths. The Stage only renders when `containerSize.width > 0 && containerSize.height > 0` to avoid zero-dimension rendering.

**Selection wiring:**
```tsx
<Stage
    onClick={(e) => { onCanvasClick?.(e as unknown as {target: EventTarget; currentTarget: EventTarget}); }}
    onTap={(e) => { onCanvasClick?.(e as unknown as {target: EventTarget; currentTarget: EventTarget}); }}
    {/* ... other props ... */}
/>
```

Both `onClick` and `onTap` fire on the Stage level so clicking the empty background deselects the current table. The `onCanvasClick` handler checks `e.target === e.currentTarget` to distinguish stage background from children (table shapes).

**Cursor feedback:**
```tsx
<Stage
    style={{cursor: isDragging ? 'grabbing' : 'grab'}}
    {/* ... other props ... */}
/>
```

**Viewport sync:**
```tsx
useEffect(() => {
    canvasViewportRef.current = {
        scale,
        position,
        containerSize,
    };
}, [scale, position, containerSize, canvasViewportRef]);
```

This runs on every viewport change (zoom, pan, resize) so `LibrarySidebar` always has current viewport state for placement calculations.

---

### `LibrarySidebar`

| Property  | Value                                                                                                                                                                                    |
|-----------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/LibrarySidebar.tsx`                                                                                                                                  |
| **Props** | `LibrarySidebarProps` — `{ floorMapId: string \| undefined; gridStep: number; canvasViewportRef: React.RefObject<CanvasViewportRef>; onPlaceTable: (params: PlaceTableParams) => void }` |

**Purpose:** A 180px fixed-width MUI sidebar on the left of the canvas (Step 6). Displays 4 table type items that users click to place a new table on the canvas at the current viewport center.

**Table type items:**

| Index | Label     | Shape       | Default Capacity | Inline SVG Preview                          |
|-------|-----------|-------------|------------------|---------------------------------------------|
| 0     | Round     | `round`     | 4                | Circle, green tint fill, green stroke       |
| 1     | Square    | `square`    | 4                | Rect, green tint fill, green stroke         |
| 2     | Rectangle | `rectangle` | 6                | Wider Rect, green tint fill, green stroke   |
| 3     | VIP Booth | `vip_booth` | 4                | Rounded Rect, green tint fill, green stroke |

**Disabled state:**
```tsx
...(disabled && {
    opacity: 0.4,
    pointerEvents: 'none',
})
```
When `floorMapId` is `undefined`, the sidebar is dimmed and non-interactive — table placement requires an active floor map.

**Click-to-place flow:**
1. User clicks a `ButtonBase` item in the sidebar
2. `handleClick` calls `onPlaceTable` with the template's shape, capacity, width, height
3. `FloorEditorPage.handlePlaceTable` computes viewport center via `getViewportCenter`, snaps to grid via `snapToGrid`, generates an auto-incrementing label, and calls `useCreateTable.mutate`

**Inline SVG previews:**
Each item renders an inline SVG (24×24px, green tint) matching the table shape. SVGs use `aria-hidden="true"` since they are purely decorative. The shapes use the free-status green color (`rgba(34,197,94,.12)` fill, `#22c55e` stroke) to match the canvas status color scheme.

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

// Status Color Mapping
interface StatusColors {
    free: {fill: string; stroke: string; text: string};
    reserved: {fill: string; stroke: string; text: string};
    confirmed: {fill: string; stroke: string; text: string};
    occupied: {fill: string; stroke: string; text: string};
}

// Canvas Viewport Ref (shared between FloorCanvas and LibrarySidebar)
interface CanvasViewportRef {
    scale: number;
    position: {x: number; y: number};
    containerSize: {width: number; height: number};
}

// Library Sidebar
interface PlaceTableParams {
    shape: TableShape;
    capacity: number;
    width: number;
    height: number;
}

interface LibraryTableTemplate {
    shape: TableShape;
    label: string;
    defaultCapacity: number;
    defaultWidth: number;
    defaultHeight: number;
}

interface LibrarySidebarProps {
    floorMapId: string | undefined;
    gridStep: number;
    canvasViewportRef: React.RefObject<CanvasViewportRef>;
    onPlaceTable: (params: PlaceTableParams) => void;
}

// Component Props (updated for Steps 5+8)
interface FloorCanvasProps {
    eventId: string;
    floorMapId?: string | null;
    showGrid?: boolean;
    canvasViewportRef: React.RefObject<CanvasViewportRef>;
    gridStep: number;
    selectedTableId?: string;
    onTableClick?: (tableId: string) => void;
    onCanvasClick?: (e: {target: EventTarget; currentTarget: EventTarget}) => void;
}

interface TableLayerProps {
    floorMapId: string;
    gridStep: number;
    selectedTableId?: string;
    onTableClick?: (tableId: string) => void;
}

interface TableShapeProps {
    table: Pick<Table, 'id' | 'label' | 'shape' | 'status' | 'positionX' | 'positionY' | 'width' | 'height' | 'rotation' | 'capacity'>;
    gridStep: number;
    isSelected?: boolean;
    onTableClick?: (tableId: string) => void;
    onDragEnd?: (tableId: string, x: number, y: number) => void;
}

// Properties Panel (Step 8)
interface PropertiesPanelProps {
    tableId: string;
    gridStep: number;
    onClose: () => void;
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

Each table renders as a Konva `<Group>` at its `positionX`/`positionY` with status-colored fill, stroke, and text. Shapes are now **draggable** (Step 5) — users can click and drag to reposition them.

### Data Flow (Steps 3–8 combined)

```
URL (`/events/:eventId/floor`)
  ↓
FloorEditorPage reads eventId from useParams
  ↓
useResolveFloorMapId resolves eventId → floorMapId
  (uses ?floorMap query param override if present,
   otherwise loads stub venue's active floor map)
  ↓
(if no active map found)
useAutoCreateFloorMap creates "Default Floor"   ← TanStack Query mutation
  with 8000×8000 canvas, 24px grid step, activeMap: true
  ↓
FloorEditorPage derives gridStep from active floor map (or 24 default)
  ↓
FloorEditorPage creates shared canvasViewportRef (useRef)
  ↓
FloorEditorPage initializes useSelection (selectedTableId state)
  ↓
┌── Flex Row Layout ─────────────────────────────────────────────────┐
│                                                                    │
│  LibrarySidebar (180px)    Canvas (flex: 1)     PropertiesPanel    │
│  ┌─────────────────────┐  FloorCanvas           (280px, cond.)     │
│  │ Tables              │  ├── GridLayer        ┌─────────────────┐ │
│  │ ┌─────────────────┐│  ├── TableLayer        │ Identity        │ │
│  │ │ ○ Round     (4) ││  │   └── TableShape[]  │ Label: [T1    ]│ │
│  │ │ □ Square    (4) ││  │       (←select,     │ Capacity:[ 6  ]│ │
│  │ │ ▭ Rectangle (6) ││  │        drag↓)       │ Shape: [Round▼]│ │
│  │ │ ⌆ VIP Booth (4) ││  ├── useCanvasZoom     │ Transform      │ │
│  │ └─────────────────┘│  └── useContainerSize  │ X:[24]  Y:[48] │ │
│  └─────────────────────┘                       │ W:[80]  H:[80] │ │
│  User clicks item →   ↕                         │ Status         │ │
│  onPlaceTable fires ───→ 1. getViewportCenter  │ ● Free         │ │
│                         2. snapToGrid           │ Actions        │ │
│                         3. useCreateTable       │ [Delete Table] │ │
│                         4. TableLayer updates   └─────────────────┘ │
│  User clicks table →     ↕                      (shown when        │
│  selectTable(id) ───────→ TableShape onClick     selectedTableId   │
│    → gold ring shown     → onTableClick(id)      is truthy)        │
│    → PropertiesPanel     → FloorEditorPage                          │
│      opens on right        selectTable(id)                          │
└────────────────────────────────────────────────────────────────────┘

When a table is dragged:
  TableShape.onDragEnd → snapToGrid(x, gridStep) → snapToGrid(y, gridStep)
    → e.target.position({x: snappedX, y: snappedY})  (visual snap)
    → onDragEnd(tableId, snappedX, snappedY)
    → TableLayer.handleTableDragEnd
    → useUpdateTable.mutate({tableId, data: {positionX, positionY}})
    → TanStack Query invalidates ['tables', floorMapId]
```

---

### Component Reference

---

#### `TableLayer`

| Property  | Value                                                                                                                              |
|-----------|------------------------------------------------------------------------------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/TableLayer.tsx`                                                                                |
| **Props** | `TableLayerProps` — `{ floorMapId: string; gridStep: number; selectedTableId?: string; onTableClick?: (tableId: string) => void }` |

**Purpose:** Fetches tables for the current floor map via `useTablesByFloorMap` and renders a `<TableShape>` for each positioned table. Wires drag-end events to `useUpdateTable` to persist position changes to Firestore.

**States:**

| State       | Behavior                                                                                                                                          |
|-------------|---------------------------------------------------------------------------------------------------------------------------------------------------|
| **Loading** | Returns `null` (no visual while loading — tables appear on arrival)                                                                               |
| **Empty**   | Returns `null` (no tables on this map — canvas shows grid only)                                                                                   |
| **Error**   | Returns `null` (no inline error text — proper error UI to be added)                                                                               |
| **Success** | Renders `<TableShape>` for each table with valid positionX/Y; passes `isSelected={table.id === selectedTableId}` and `onTableClick` for selection |

**Drag persistence:**

```tsx
const handleTableDragEnd = useCallback(
    (tableId: string, x: number, y: number) => {
        updateTable.mutate({tableId, data: {positionX: x, positionY: y}});
    },
    [updateTable]
);
```

When a table drag ends, the snapped position is persisted to Firestore immediately via `useUpdateTable`. This is intentional for MVP — saving on every drag end eliminates the need for a separate save flow at this stage.

**Edge cases handled:**
- Table with missing `positionX`/`positionY` → filtered out (not rendered)
- Empty tables array → renders nothing (canvas shows grid only)

---

#### `TableShape`

| Property  | Value                                                                                                                                                                                 |
|-----------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/TableShape.tsx`                                                                                                                                   |
| **Props** | `TableShapeProps` — `{ table: Table; gridStep: number; isSelected?: boolean; onTableClick?: (tableId: string) => void; onDragEnd?: (tableId: string, x: number, y: number) => void }` |

**Purpose:** Renders a single table as a Konva `<Group>` with shape variant, status colors, label text, and capacity indicator. Tables are **draggable** — on drag end, the position snaps to the nearest grid step and fires `onDragEnd` to persist the move.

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

**Rendered output structure (Step 7 adds selection ring):**
```tsx
<Group x={positionX} y={positionY} draggable={true} onDragEnd={handleDragEnd} listening={true}
       onClick={onTableClick ? () => onTableClick(table.id) : undefined}
       onTap={onTableClick ? () => onTableClick(table.id) : undefined}>
  {isSelected && selectionRingEl}                                    {/* Gold ring (Step 7) */}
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

**Drag behavior (`handleDragEnd`):**

```tsx
const handleDragEnd = useCallback(
    (e: KonvaDragEvent) => {
        const rawX = e.target.x();
        const rawY = e.target.y();
        const snappedX = snapToGrid(rawX, gridStep);
        const snappedY = snapToGrid(rawY, gridStep);

        // Snap visual position immediately
        e.target.position({x: snappedX, y: snappedY});

        onDragEnd?.(table.id, snappedX, snappedY);
    },
    [gridStep, onDragEnd, table.id]
);
```

1. On drag end, raw pixel positions are read from the Konva target
2. Both coordinates are passed through `snapToGrid(value, gridStep)` to snap to the nearest grid intersection
3. The visual position is updated immediately via `e.target.position()` for responsive feedback
4. `onDragEnd` fires with the snapped coordinates, which `TableLayer` passes to `useUpdateTable` for Firestore persistence

---

#### `useResolveFloorMapId`

| Property   | Value                                                   |
|------------|---------------------------------------------------------|
| **Path**   | `src/modules/floorEditor/hooks/useResolveFloorMapId.ts` |
| **Return** | `UseQueryResult<FloorMap \| null>`                      |

**Purpose:** Resolves the active floor map ID from the current route context. Resolution order:

1. `?floorMap=xxx` URL query parameter (explicit override, for testing/extensibility)
2. Stub venue's active floor map via `useActiveFloorMap('dev-venue-001')` (production path)

Returns `data: <FloorMap>` if a floor map is active, or `data: null` if no active floor map exists (which triggers `useAutoCreateFloorMap`).

---

#### `useAutoCreateFloorMap`

| Property   | Value                                                                              |
|------------|------------------------------------------------------------------------------------|
| **Path**   | `src/modules/floorEditor/hooks/useAutoCreateFloorMap.ts`                           |
| **Return** | `{ floorMapId: string \| undefined; isCreating: boolean; isCreateError: boolean }` |

**Purpose:** Auto-creates a default floor map when no active floor map exists for the venue. Called in `FloorEditorPage` after `useResolveFloorMapId`.

**Creation trigger:**

```typescript
useEffect(() => {
    if (!eventId || queryResult.isLoading || queryResult.isError || hasTriggeredRef.current) {
        return;
    }
    // Only fire when data is definitely null (no active map)
    if (queryResult.data === undefined) return; // Still initializing
    if (queryResult.data !== null) return; // Active map exists

    // No active map — create one
    hasTriggeredRef.current = true;
    createFloorMap.mutate({...});
}, [eventId, queryResult.isLoading, queryResult.isError, queryResult.data]);
```

**Default map values:**

| Field            | Value             |
|------------------|-------------------|
| `name`           | `"Default Floor"` |
| `activeMap`      | `true`            |
| `canvasWidth`    | `8000`            |
| `canvasHeight`   | `8000`            |
| `gridStep`       | `24`              |
| `venueId`        | `dev-venue-001`   |
| `organizationId` | `dev-org-001`     |

**Key design decisions:**

- Uses a `useRef<boolean>` guard (`hasTriggeredRef`) to prevent double-fire in React 19 StrictMode (StrictMode double-invokes effects in development)
- Returns `floorMapId` as `autoCreatedMapId ?? queryResult.data?.id` — falls through to the existing map's ID if one was found, otherwise uses the newly created one
- `isCreating` and `isCreateError` enable loading/error UI in `FloorEditorPage`
- Does not create a new floor map when one already exists — only fires on `data: null`

---

#### `tableUtils`

| Property | Value                                         |
|----------|-----------------------------------------------|
| **Path** | `src/modules/floorEditor/utils/tableUtils.ts` |

**Exports:**

| Export                    | Type                                                    | Description                                            |
|---------------------------|---------------------------------------------------------|--------------------------------------------------------|
| `DEFAULT_STATUS_COLORS`   | `StatusColors`                                          | Fill/stroke/text colors per table status               |
| `SHAPE_DIMENSIONS`        | `Record<TableShape, { width: number; height: number }>` | Default dimensions per shape variant                   |
| `getTableDimensions`      | `(shape, capacity, width?, height?) => TableDimensions` | Returns computed width, height, cornerRadius           |
| `getCornerRadius`         | `(shape: TableShape) => number`                         | Returns corner radius for shape type                   |
| `LIBRARY_TABLE_TEMPLATES` | `LibraryTableTemplate[]`                                | Sidebar templates with default size/capacity per shape |

**Dimension logic:**
- For `round` tables: radius is `24 + capacity × 2`; width/height are derived from radius
- For `square`, `rectangle`, `vip_booth`: use `SHAPE_DIMENSIONS` defaults or explicit width/height overrides
- Corner radius: `8` for `vip_booth`, `0` for all other rect shapes

**`LIBRARY_TABLE_TEMPLATES` values:**

| shape        | label        | defaultCapacity | defaultWidth | defaultHeight |
|--------------|--------------|-----------------|--------------|---------------|
| `round`      | Round        | 4               | 80           | 80            |
| `square`     | Square       | 4               | 60           | 60            |
| `rectangle`  | Rectangle    | 6               | 80           | 50            |
| `vip_booth`  | VIP Booth    | 4               | 80           | 60            |

These templates are consumed by `LibrarySidebar` to render the 4 table type items and by `FloorEditorPage.handlePlaceTable` to provide shape/capacity/width/height when creating a new table.

---

#### `snapUtils`

| Property | Value                                             |
|----------|---------------------------------------------------|
| **Path** | `src/modules/floorEditor/utils/snapUtils.ts`      |

**Exports:**

| Export                  | Type                                                   | Description                                               |
|-------------------------|--------------------------------------------------------|-----------------------------------------------------------|
| `snapToGrid`            | `(value: number, gridStep?: number) => number`         | Rounds a pixel value to the nearest grid step             |
| `getViewportCenter`     | `(canvasState) => { x: number; y: number }`            | Computes the canvas-space center of the visible viewport  |
| `DEFAULT_GRID_STEP`     | `24` (constant)                                        | Default grid step used when floor map has none set        |

**`snapToGrid` algorithm:**

```typescript
export function snapToGrid(value: number, gridStep: number = DEFAULT_GRID_STEP): number {
    return Math.round(value / gridStep) * gridStep;
}
```

Examples:
- `snapToGrid(17, 24)` → `24`
- `snapToGrid(10, 24)` → `0`
- `snapToGrid(35, 24)` → `48`

**`getViewportCenter` algorithm:**

```typescript
export function getViewportCenter(canvasState: {
    containerWidth: number;
    containerHeight: number;
    position: {x: number; y: number};
    scale: number;
}): {x: number; y: number} {
    return {
        x: (canvasState.containerWidth / 2 - canvasState.position.x) / canvasState.scale,
        y: (canvasState.containerHeight / 2 - canvasState.position.y) / canvasState.scale,
    };
}
```

Converts screen-space viewport center to canvas-space coordinates, accounting for current pan (`position`) and zoom (`scale`). Used by `LibrarySidebar`'s click-to-place to position new tables at the center of the visible canvas area.

---

## Step 5: Drag to Move

This step adds drag-to-move interaction to existing table shapes, with grid snapping and immediate Firestore persistence.

### Architecture

```
TableShape (draggable={true})
  │
  ├── onDragEnd fires
  │     ↓
  ├── snapToGrid(rawX, gridStep) → snappedX
  ├── snapToGrid(rawY, gridStep) → snappedY
  ├── e.target.position({x: snappedX, y: snappedY})  ← visual snap feedback
  │     ↓
  └── onDragEnd(tableId, snappedX, snappedY)
        ↓
  TableLayer.handleTableDragEnd
        ↓
  useUpdateTable.mutate({tableId, data: {positionX, positionY}})
        ↓
  Firestore document updated → TanStack Query cache invalidated
```

### Key components

| Component    | Role                                                                   |
|--------------|------------------------------------------------------------------------|
| `TableShape` | Sets `draggable={true}` on Group; implements `handleDragEnd` with snap |
| `TableLayer` | Wires `onDragEnd` to `useUpdateTable` mutation                         |
| `snapUtils`  | `snapToGrid` utility rounds to nearest grid step                       |

### Snap behavior

- Grid step is read from the active floor map's `gridStep` field (default `24` via `DEFAULT_GRID_STEP`)
- Both X and Y are snapped independently:
  ```typescript
  const snappedX = snapToGrid(rawX, gridStep); // Math.round(rawX / 24) * 24
  const snappedY = snapToGrid(rawY, gridStep);
  ```
- The visual position is snapped immediately via `e.target.position()` for responsive feedback before Firestore persistence

### Persistence strategy

Positions are persisted to Firestore **immediately** on every drag end via `useUpdateTable`. This is an intentional MVP choice:

- **Pros:** No separate save flow needed; positions survive page reload even without explicit save
- **Cons:** Each drag end fires a Firestore write; acceptable for MVP scale (<50 tables per map)
- **Future consideration:** Batch saves (Step 12 in the full spec) will replace this with a debounced save flow

### Important notes

- `onDragEnd` receives the **snapped** coordinates, not raw pixel positions
- The `snapToGrid` call is inside `useCallback` with `[gridStep, onDragEnd, table.id]` dependencies
- Tables that haven't been moved remain at their Firestore-stored positions

---

## Step 6: Library Sidebar

This step adds a click-to-place sidebar that lets users add new tables to the canvas. The sidebar shows 4 table type items with inline SVG previews, and clicking one creates a table at the viewport center.

### Architecture

```
FloorEditorPage (flex row layout)
  │
  ├── LibrarySidebar (180px fixed width)
  │     │
  │     ├── Renders 4 items from LIBRARY_TABLE_TEMPLATES
  │     ├── Each item: inline SVG (24×24, green tint) + label + capacity badge
  │     ├── Disabled when floorMapId is undefined (opacity 0.4, pointerEvents: none)
  │     │
  │     └── onClick → onPlaceTable({shape, capacity, width, height})
  │
  └── FloorCanvas (flex: 1)
        │
        └── canvasViewportRef (synced on every zoom/pan/resize)
              │
              └── read by FloorEditorPage.handlePlaceTable

handlePlaceTable(params):
  1. Read canvasViewportRef.current → {scale, position, containerSize}
  2. getViewportCenter({containerWidth, containerHeight, position, scale})
  3. snapToGrid(center.x, gridStep), snapToGrid(center.y, gridStep)
  4. Generate label: `T${existingCount + 1}`
  5. useCreateTable.mutate({label, shape, capacity, positionX, positionY, width, height, venueId, floorMapId})
```

### Viewport center calculation

```typescript
const center = getViewportCenter({
    containerWidth: viewport.containerSize.width,
    containerHeight: viewport.containerSize.height,
    position: viewport.position,
    scale: viewport.scale,
});
```

Converts the screen-space center of the visible viewport to canvas-space coordinates. This means:

- If a user has zoomed into a specific area, new tables appear in that area — not at an invisible off-screen location
- If the canvas is panned to the right, new tables appear in the right portion of the canvas
- The formula: `canvasX = (screenCenterX - panX) / zoomScale`

### Auto-incrementing labels

Labels are auto-generated as `T1`, `T2`, `T3`, etc. based on the current table count:

```typescript
const existingCount = tables?.length ?? 0;
const nextLabel = `T${existingCount + 1}`;
```

This ensures labels are sequential even if tables are added and deleted (the count only increases). Future steps may add manual label editing via the Properties Panel.

### Layout structure

The page layout was restructured from a single full-viewport canvas to a flex row:

```tsx
<Box sx={{width: '100%', height: '100vh', display: 'flex', overflow: 'hidden'}}>
    <LibrarySidebar
        floorMapId={floorMapId}
        gridStep={gridStep}
        canvasViewportRef={canvasViewportRef}
        onPlaceTable={handlePlaceTable}
    />
    <Box sx={{flex: 1, overflow: 'hidden', position: 'relative'}}>
        <FloorCanvas
            eventId={eventId!}
            floorMapId={floorMapId}
            canvasViewportRef={canvasViewportRef}
            gridStep={gridStep}
        />
    </Box>
</Box>
```

### Important notes

- `LibrarySidebar` is always rendered (no viewport gate for MVP), unlike the full spec which hides it in View Mode
- The canvas viewport ref is created once in `FloorEditorPage` and passed to both `FloorCanvas` (writer) and `FloorEditorPage.handlePlaceTable` (reader)
- `useAutoCreateFloorMap` must resolve before `LibrarySidebar` becomes interactive (disabled state while `floorMapId` is undefined)

---

## Step 7 — Selection System

This step adds click-to-select interaction for tables on the canvas. A selected table gets a gold (`#d4a853`) ring rendered outside its main shape, and the `useSelection` hook manages selection state in `FloorEditorPage`.

### Architecture

```
FloorEditorPage (owns selection state)
  │
  ├── useSelection() hook
  │     ├── selectedTableId: string | null
  │     ├── selectTable(id): toggle on/off
  │     ├── deselect(): clear
  │     └── handleCanvasClick(e): deselect on background click
  │
  ├── FloorCanvas ← selectedTableId, onTableClick, onCanvasClick
  │     └── Stage ← onClick → onCanvasClick
  │           └── TableLayer ← selectedTableId, onTableClick
  │                 └── TableShape[] ← isSelected={table.id === selectedTableId}
  │                       ├── onClick → onTableClick(table.id)
  │                       └── onTap → onTableClick(table.id)
  │
  └── PropertiesPanel (conditional: rendered only when selectedTableId is truthy)
        └── onClose → deselect()
```

### `useSelection` Hook

| Property    | Value                                                                                  |
|-------------|----------------------------------------------------------------------------------------|
| **Path**    | `src/modules/floorEditor/hooks/useSelection.ts`                                        |
| **Returns** | `UseSelectionReturn` — `{ selectedTableId, selectTable, deselect, handleCanvasClick }` |

**Purpose:** Manages the selected table ID. Exposes a toggle-based `selectTable` (click same table → deselect), a `deselect` to clear, and a `handleCanvasClick` that deselects when the stage background (not a shape) is clicked.

**Key behaviors:**

- `selectTable(id)`: If `id` matches the current `selectedTableId`, it sets `null` (toggle off). Otherwise sets the new `id`.
- `handleCanvasClick(e)`: Uses `e.target === e.currentTarget` to distinguish stage background clicks from shape clicks. Only calls `deselect()` when the user clicks the empty canvas.

**Source code — hook core:**

```typescript
// src/modules/floorEditor/hooks/useSelection.ts
export function useSelection(): UseSelectionReturn {
    const [selectedTableId, setSelectedTableId] = useState<string | null>(null);

    const selectTable = useCallback((tableId: string) => {
        setSelectedTableId((prev) => (prev === tableId ? null : tableId));
    }, []);

    const deselect = useCallback(() => {
        setSelectedTableId(null);
    }, []);

    const handleCanvasClick = useCallback(
        (e: {target: EventTarget; currentTarget: EventTarget}) => {
            if (e.target === e.currentTarget) {
                deselect();
            }
        },
        [deselect]
    );

    return {selectedTableId, selectTable, deselect, handleCanvasClick};
}
```

**Data flow — selection:**
```
User clicks a table shape
  └→ TableShape.onClick → onTableClick(table.id)
       └→ FloorCanvas.onTableClick → FloorEditorPage.selectTable(id)
            └→ useSelection sets selectedTableId

User clicks the same table again
  └→ TableShape.onClick → onTableClick(table.id)
       └→ FloorEditorPage.selectTable(id) — toggles to null
            └→ TableShape.isSelected becomes false → ring hidden

User clicks empty canvas
  └→ Stage.onClick → onCanvasClick(e)
       └→ FloorEditorPage.handleCanvasClick(e) → e.target === e.currentTarget
            └→ deselect() → selectedTableId = null
```

### Gold Selection Ring in `TableShape`

| Property  | Value                                                                                                                                                                                                          |
|-----------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**  | `src/modules/floorEditor/components/TableShape.tsx`                                                                                                                                                            |
| **Props** | `TableShapeProps` — accepts `isSelected?: boolean` and `onTableClick?: (tableId: string) => void` (added in Step 7)                                                                                            |

When `isSelected` is `true`, the component renders a **second shape** (Circle or Rect) behind the main shape with:
- Gold stroke: `#d4a853`
- `strokeWidth: 3`
- +6px padding around the main shape dimensions

The selection ring is always positioned in screen space relative to the Group origin (0,0):

```tsx
// Selection ring for Circle (round tables)
<Circle
    radius={(dims as {radius: number}).radius + 6}
    stroke="#d4a853"
    strokeWidth={3}
/>

// Selection ring for Rect (square, rectangle, vip_booth)
<Rect
    x={-3}
    y={-3}
    width={dims.width + 6}
    height={dims.height + 6}
    stroke="#d4a853"
    strokeWidth={3}
    cornerRadius={cornerRadius}
/>
```

**Why render order matters:** The selection ring is rendered **before** the main shape element (`shapeEl`) in the Group's children array. This ensures the gold ring sits beneath the main shape, creating a clean offset border effect rather than overlaying on top.

**Click handler wiring on the Group:**
```tsx
<Group
    ...
    onClick={onTableClick ? () => onTableClick(table.id) : undefined}
    onTap={onTableClick ? () => onTableClick(table.id) : undefined}
    ...
>
```

Both `onClick` (mouse) and `onTap` (touch) are wired so that touch device users can select tables.

**Interaction with drag:** The Group remains `draggable={true}` — click-to-select does not interfere with drag-to-move because Konva differentiates between a click (no movement) and a drag (pointer moved). A drag ends with `onDragEnd`, not `onClick`.

---

## Step 8 — Properties Panel

This step adds a right-side properties panel that appears when a table is selected. The panel shows editable fields for the table's identity, transform, status, and provides a delete action.

### Architecture

```
FloorEditorPage
  │
  ├── conditionally renders:
  │   {selectedTableId && <PropertiesPanel tableId={selectedTableId} ... />}
  │
  └── PropertiesPanel (280px MUI Paper, right sidebar)
        ├── Header: "Table Properties" + close (X) button
        ├── Identity section:
        │     ├── Label (TextField)
        │     ├── Capacity (NumberTextField, min=1, max=20)
        │     └── Shape (Select dropdown: Round/Square/Rectangle/VIP Booth)
        ├── Transform section:
        │     ├── X / Y (side-by-side NumberTextFields, snapped to grid on save)
        │     └── W / H (side-by-side NumberTextFields, hidden for round tables)
        ├── Status section:
        │     └── Read-only Chip (color-coded to table status)
        ├── Actions section:
        │     └── Delete Table (Button, calls useDeleteTable + onClose)
        └── Loading/Error states:
              ├── Loading → CircularProgress spinner
              └── Error → "Failed to load table data" text
```

### `PropertiesPanel` Component

| Property  | Value                                                                                 |
|-----------|---------------------------------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/PropertiesPanel.tsx`                              |
| **Props** | `PropertiesPanelProps` — `{ tableId: string; gridStep: number; onClose: () => void }` |

**Purpose:** A 280px-wide MUI Paper that slides in on the right when a table is selected. Loads the full table data via `useTable(tableId)` and exposes editable fields for table properties. Every field change immediately calls the corresponding TanStack Query mutation — there is no debounce or save button for MVP.

### Section Reference

| Section       | Fields       | Type                | Behavior                                                                                                     |
|---------------|--------------|---------------------|--------------------------------------------------------------------------------------------------------------|
| **Identity**  | Label        | `TextField`         | `onChange → updateTable.mutate({tableId, data: {label}})` — immediate                                        |
|               | Capacity     | `TextField[number]` | Clamped to `[1, 20]`. `NaN` → `1`. Immediate mutation.                                                       |
|               | Shape        | `Select`            | Dropdown from `LIBRARY_TABLE_TEMPLATES`. On change: updates shape + width + height from template defaults.   |
| **Transform** | X            | `TextField[number]` | Snapped to grid via `snapToGrid(value, gridStep)`. `NaN` → `0`. Immediate mutation.                          |
|               | Y            | `TextField[number]` | Same as X.                                                                                                   |
|               | W            | `TextField[number]` | Hidden when `table.shape === 'round'`. Minimum `1`. Immediate mutation.                                      |
|               | H            | `TextField[number]` | Same as W.                                                                                                   |
| **Status**    | Status badge | `Chip`              | Read-only. Color-coded via `DEFAULT_STATUS_COLORS[table.status]`. Displayed as title case (e.g. "Reserved"). |
| **Actions**   | Delete       | `Button[error]`     | Calls `deleteTable.mutate({tableId})` then `onClose()` to deselect and close the panel.                      |

**Shape change auto-updates dimensions:**

```typescript
const handleShapeChange = useCallback(
    (e: {target: {value: unknown}}) => {
        const newShape = e.target.value as TableShape;
        const template = LIBRARY_TABLE_TEMPLATES.find((t) => t.shape === newShape);

        if (template) {
            updateTable.mutate({
                tableId,
                data: {
                    shape: newShape,
                    width: template.defaultWidth,
                    height: template.defaultHeight,
                },
            });
        }
    },
    [updateTable, tableId]
);
```

When the user changes the shape type, both the shape and the width/height are updated atomically. This prevents a round table from briefly retaining its old Rect dimensions. The template values come from `LIBRARY_TABLE_TEMPLATES` in `tableUtils.ts`.

**Position snapping:**

```typescript
const handlePositionChange = useCallback(
    (axis: 'positionX' | 'positionY') => (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = parseInt(e.target.value, 10);
        const snapped = snapToGrid(Number.isNaN(raw) ? 0 : raw, gridStep);
        updateTable.mutate({tableId, data: {[axis]: snapped}});
    },
    [updateTable, tableId, gridStep]
);
```

User-entered position values are always snapped to the nearest grid step before persisting. This keeps the table aligned with the canvas grid even when coordinates are manually typed.

**Layout measurement:**

| Property       | Value                                             |
|----------------|---------------------------------------------------|
| Width          | `280px` fixed (`panelPaperSx.width`)              |
| Height         | `100vh` (full viewport height)                    |
| Background     | `background.paper` (MUI theme)                    |
| Border         | `borderLeft: 1`, `borderColor: 'divider'`         |
| Content scroll | `overflowY: 'auto'` within the content area       |
| Delete button  | `mt: 'auto'` — pushed to bottom of scroll area    |

**Panel positioning (in `FloorEditorPage`):**
```tsx
<Box sx={{width: '100%', height: '100vh', display: 'flex', overflow: 'hidden', bgcolor: 'background.default'}}>
    <LibrarySidebar ... />          {/* left (180px) */}
    <Box sx={{flex: 1, ...}}>       {/* center (canvas area) */}
        <FloorCanvas ... />
    </Box>
    {selectedTableId && (
        <PropertiesPanel           {/* right (conditional, 280px) */}
            tableId={selectedTableId}
            gridStep={gridStep}
            onClose={deselect}
        />
    )}
</Box>
```

The panel is rendered conditionally (only when `selectedTableId` is truthy). When no table is selected, the canvas fills the full remaining width. When a table is selected, the canvas shrinks to accommodate the 280px panel on the right.

### Loading and Error States

| State       | Rendering                                                                    |
|-------------|------------------------------------------------------------------------------|
| **Loading** | Panel shell with header (close button visible) + centered `CircularProgress` |
| **Error**   | Panel shell with header + centered "Failed to load table data" text          |

Both states preserve the close button so the user can dismiss the panel even if the table data fails to load.

### Immediate Mutation Pattern

All property changes in the MVP use **immediate mutation** — no debounce, no save button:

```typescript
// Every field change directly fires:
updateTable.mutate({tableId, data: {field: newValue}});
```

This is intentional for MVP:
- **Pros:** No local dirty state to manage; changes survive page reload immediately
- **Cons:** Each keystroke/select change fires a Firestore write; acceptable for MVP scale
- **Future:** Debounced saves or batch commit (Step 12 in full spec) will replace this

### `PropertiesPanel.styles`

| Property    | Value                                                                                               |
|-------------|-----------------------------------------------------------------------------------------------------|
| **Path**    | `src/modules/floorEditor/components/PropertiesPanel.styles.ts`                                      |
| **Exports** | `panelPaperSx`, `panelHeaderSx`, `panelContentSx`, `sectionLabelSx`, `fieldRowSx`, `deleteButtonSx` |

Extracted sx objects that define the panel layout, keeping `PropertiesPanel.tsx` focused on logic. Key values:

- `panelPaperSx`: 280px width, 100vh height, flex column, `borderLeft: 1` with divider color
- `panelContentSx`: Scrollable content area with `gap: 2` between sections
- `sectionLabelSx`: `overline` typography style for section headings
- `deleteButtonSx`: `mt: 'auto'` to push the delete button to the bottom of the panel

### Data Flow — Properties Panel Save

```
User edits a field in PropertiesPanel
  │
  ├── Label changed → updateTable.mutate({tableId, data: {label: "T1"}})
  ├── Capacity changed → updateTable.mutate({tableId, data: {capacity: 6}})
  ├── Shape changed → updateTable.mutate({tableId, data: {shape, width, height}})
  ├── X/Y changed → snapToGrid(value, gridStep) → updateTable.mutate({tableId, data: {positionX/Y}})
  ├── W/H changed → Math.max(value, 1) → updateTable.mutate({tableId, data: {width/height}})
  └── Delete clicked → deleteTable.mutate({tableId}) → onClose()
        ↓
  TanStack Query mutation
        ↓
  Firestore document updated → cache invalidated → UI refreshes
```

---

## Auto-Create Floor Map

When a venue has no active floor map (fresh database, first-time setup), `useAutoCreateFloorMap` automatically creates one so the editor always has a valid map to work with.

### Flow

```
FloorEditorPage mounts
  ↓
useResolveFloorMapId(eventId) → TanStack Query
  ↓
queryResult.data === null  (no active floor map found)
  ↓
useAutoCreateFloorMap(eventId, queryResult)
  ├── hasTriggeredRef.current === false?  ← StrictMode guard
  ├── Yes → createFloorMap.mutate({
  │         venueId: 'dev-venue-001',
  │         organizationId: 'dev-org-001',
  │         name: 'Default Floor',
  │         activeMap: true,
  │         canvasWidth: 8000,
  │         canvasHeight: 8000,
  │         gridStep: 24,
  │       })
  │
  ├── onSuccess(newMapId) → setAutoCreatedMapId(newMapId)
  │
  └── Returned floorMapId:
      autoCreatedMapId ?? queryResult.data?.id
      (newly created ID if auto-created, otherwise existing map's ID)
```

### StrictMode guard

The `hasTriggeredRef` useRef ensures the mutation fires only once even in React 19 StrictMode (which double-invokes effects in development):

```typescript
const hasTriggeredRef = useRef(false);

// In the effect:
if (hasTriggeredRef.current) return;
hasTriggeredRef.current = true;
createFloorMap.mutate({...});
```

### Edge cases

| Scenario                     | Behavior                                                    |
|------------------------------|-------------------------------------------------------------|
| Active map exists            | `data` is not null → no auto-create                         |
| Query still loading          | `data` is `undefined` → no auto-create (wait)               |
| Query errored                | `isError` is true → no auto-create (surface error)          |
| Auto-create in progress      | `isCreating` is true → loading spinner in `FloorEditorPage` |
| Auto-create failed           | `isCreateError` is true → error UI in `FloorEditorPage`     |
| Multiple mounts (StrictMode) | `hasTriggeredRef` prevents double-fire                      |

---

## What's Next (Steps 9+)

The canvas now has table shapes rendered with selection and properties editing. Remaining features (in priority order):

| Step | Feature                              | Depends On                    | Status   |
|------|--------------------------------------|-------------------------------|----------|
| 5    | **Drag to move** + grid snap         | Step 4                        | ✅ Done   |
| 6    | **Library sidebar** (click to place) | Step 4                        | ✅ Done   |
| 7    | **Selection system** (gold ring)     | Step 4                        | ✅ Done   |
| 8    | **Properties panel**                 | Step 7                        | ✅ Done   |
| 9    | **Resize handles**                   | Step 7                        | ⬜        |
| 10   | **Zone overlays**                    | Step 4                        | ⬜        |
| 11   | **Zoom controls** UI + fit to screen | This step                     | ⬜        |

Full specification: [`docs/architecture/floor-plan-editor.md`](/docs/architecture/floor-plan-editor.md)

---

## File Map

```
src/modules/floorEditor/
├── pages/
│   └── FloorEditorPage.tsx           # Route-level page (eventId, floorMap, auto-create, placement, selection, properties)
├── components/
│   ├── FloorCanvas.tsx               # Stage orchestrator (grid + table layers, viewport ref sync)
│   ├── GridLayer.tsx                 # Dot grid Shape
│   ├── LibrarySidebar.tsx            # 180px sidebar with click-to-place table types (Step 6)
│   ├── PropertiesPanel.tsx           # 280px right sidebar for editing selected table properties (Step 8)
│   ├── PropertiesPanel.styles.ts     # Extracted sx-style objects for PropertiesPanel
│   ├── TableLayer.tsx                # Queries + renders table shapes, wires drag-end mutations, passes selection
│   └── TableShape.tsx                # Single table as Konva Group, draggable with grid snap, gold selection ring
├── hooks/
│   ├── useAutoCreateFloorMap.ts      # Auto-creates default floor map when none exists
│   ├── useCanvasZoom.ts              # Zoom + pan
│   ├── useContainerSize.ts           # ResizeObserver
│   ├── useResolveFloorMapId.ts       # Event → floor map resolution
│   └── useSelection.ts               # Table selection state (select, deselect, canvas click) (Step 7)
├── utils/
│   ├── gridUtils.ts                  # Grid constants
│   ├── snapUtils.ts                  # Grid snap utilities (snapToGrid, getViewportCenter)
│   └── tableUtils.ts                 # Table dimension/color constants + LIBRARY_TABLE_TEMPLATES
├── styles/
│   └── FloorEditorPage.styles.ts     # Reserved
├── types.ts                          # Canvas + table + sidebar + viewport ref + selection + properties panel types
└── __tests__/
    ├── pages/
    │   └── FloorEditorPage.test.tsx
    ├── components/
    │   ├── FloorCanvas.test.tsx
    │   ├── GridLayer.test.tsx
    │   ├── LibrarySidebar.test.tsx
    │   ├── PropertiesPanel.test.tsx
    │   ├── TableLayer.test.tsx
    │   └── TableShape.test.tsx
    ├── hooks/
    │   ├── useAutoCreateFloorMap.test.ts
    │   ├── useCanvasZoom.test.ts
    │   ├── useContainerSize.test.ts
    │   ├── useResolveFloorMapId.test.ts
    │   └── useSelection.test.ts
    └── utils/
        ├── gridUtils.test.ts
        ├── snapUtils.test.ts
        └── tableUtils.test.ts
```

---

## Links

- [Architecture Spec — Floor Plan Editor](/docs/architecture/floor-plan-editor.md) — full feature scope
- [Event Floor View](/docs/pages/event-floor.md) — previous placeholder page, now replaced
- [TanStack Query Hooks](/docs/pages/tanstack-query-hooks.md) — data hooks for table rendering
- [Progress Tracker](/docs/progress.md) — Phase 2 task status
