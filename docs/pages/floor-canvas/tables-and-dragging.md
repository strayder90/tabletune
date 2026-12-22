# Floor canvas: Table shapes and dragging

> Build notes from the first version of the editor. Useful for the reasoning, but names and numbers can be out of
> date: check source. Current behaviour is in [Floor canvas](../floor-canvas.md).

## Step 4: Table Shapes

This step adds table shape rendering on the canvas, loading table data from Firestore via TanStack Query and rendering
opaque neutral Konva shapes with status-specific strokes on a dedicated Layer.

### Architecture

The canvas now uses a two-layer system:

```
Layer 1 (bottom): GridLayer — dot grid (existing, Step 3)
Layer 2 (top):    TableLayer — table shapes (new, Step 4)
```

Each table renders as a Konva `<Group>` at its `positionX`/`positionY` with an opaque neutral fill, status-colored
stroke, and label-only text. Shapes are now **draggable** (Step 5) — users can click and drag to reposition them.

### Data Flow (Steps 3–8 combined)

```
URL (`/operations/events/:eventId/floors/:floorId`)
  ↓
FloorEditorPage reads eventId from useParams
  ↓
useResolveFloorMapId resolves eventId → floorMapId
  (uses ?floorMap query param override if present,
   otherwise loads stub venue's active floor map)
  ↓
(if no active map found)
useAutoCreateFloorMap creates "Default Floor"   ← TanStack Query mutation
  with 1200×800 canvas, 24px grid step, activeMap: true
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
│                         3. clampToRoomBounds    │ [Delete Table] │ │
│                         4. useCreateTable       │ [Delete Table] │ │
│                         5. TableLayer updates   └─────────────────┘ │
│  User clicks table →     ↕                      (shown when        │
│  selectTable(id) ───────→ TableShape onClick     selectedTableId   │
│    → red highlight       → onTableClick(id)      is truthy)        │
│    → PropertiesPanel     → FloorEditorPage                          │
│      opens on right        selectTable(id)                          │
└────────────────────────────────────────────────────────────────────┘

When a table is dragged:
  TableShape.onDragStart → onTableDragStart(tableId)
    → FloorCanvas sets stageRef.current.draggable(false)  (disable Stage pan)
  TableShape.onDragMove  → clampToRoomBounds(rawX, rawY, ...)
    → e.target.position({x: clamped.x, y: clamped.y})     (real-time clamp)
  TableShape.onDragEnd → snapToGrid(x, gridStep) → snapToGrid(y, gridStep)
    → clampToRoomBounds(snappedX, snappedY, ...) → clamped
    → e.target.position({x: clamped.x, y: clamped.y})     (visual snap + clamp)
    → onDragEnd(tableId, clamped.x, clamped.y)
    → TableLayer.handleTableDragEnd
    → useUpdateTable.mutate({tableId, data: {positionX, positionY}})
    → TanStack Query invalidates ['tables', floorMapId]
    → Stage draggable restored (isTableDragging = false)
```

---

### Component Reference

---

#### `TableLayer`

| Property  | Value                                                                                                                                                                                                              |
|-----------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/TableLayer.tsx`                                                                                                                                                                |
| **Props** | `TableLayerProps` — `{ floorMapId: string; gridStep: number; selectedTableId?: string; onTableClick?: (tableId: string) => void; onTableDragStart?: (tableId: string) => void; panBoundsConfig: PanBoundsConfig }` |

**Purpose:** Fetches tables for the current floor map via `useTablesByFloorMap` and renders a `<TableShape>` for each
positioned table. Wires drag-end events to `useUpdateTable` to persist position changes to Firestore.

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

When a table drag ends, the snapped position is persisted to Firestore immediately via `useUpdateTable`. This is
intentional for MVP — saving on every drag end eliminates the need for a separate save flow at this stage.

**Edge cases handled:**

- Table with missing `positionX`/`positionY` → filtered out (not rendered)
- Empty tables array → renders nothing (canvas shows grid only)

---

#### `TableShape`

| Property  | Value                                                                                                                                                                                                                                                            |
|-----------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/TableShape.tsx`                                                                                                                                                                                                              |
| **Props** | `TableShapeProps` — `{ table: Table; gridStep: number; isSelected?: boolean; onTableClick?: (tableId: string) => void; onDragEnd?: (tableId: string, x: number, y: number) => void; onDragStart?: (tableId: string) => void; panBoundsConfig: PanBoundsConfig }` |

**Purpose:** Renders a single table as a Konva `<Group>` with shape variant, opaque neutral body fill, status-colored
stroke, and label-only text. Capacity remains stored and editable in the Properties Panel, but it is not rendered on
placed canvas table shapes. Tables are **draggable** — on drag end, the position snaps to the nearest grid step and
fires `onDragEnd` to persist the move.

**Shape variants:**

| Table `shape` | Konva Element | Dimensions                 | cornerRadius |
|---------------|---------------|----------------------------|--------------|
| `round`       | `<Circle>`    | radius = 24 + capacity × 2 | N/A          |
| `square`      | `<Rect>`      | 60 × 60                    | 0            |
| `rectangle`   | `<Rect>`      | 80 × 50                    | 0            |
| `vip_booth`   | `<Rect>`      | 80 × 60                    | 8            |

**Status color coding (from `DEFAULT_STATUS_COLORS` in tableUtils):**

| Status      | Fill      | Stroke    | Text      |
|-------------|-----------|-----------|-----------|
| `free`     | `#424242` | `#9E9E9E` | `#F9F9F9` |
| `reserved` | `#424242` | `#3b82f6` | `#F9F9F9` |
| `occupied` | `#424242` | `#FF9800` | `#F9F9F9` |

**Rendered output structure (Step 7 adds the selection highlight):**

```tsx
<Group x={positionX} y={positionY} draggable={true} onDragEnd={handleDragEnd} listening={true}
       onClick={onTableClick ? () => onTableClick(table.id) : undefined}
       onTap={onTableClick ? () => onTableClick(table.id) : undefined}>
    {shape === 'round' ? (
        <Circle radius={radius} fill={color.fill} stroke={color.stroke} strokeWidth={2}/>
    ) : (
        <Rect width={width} height={height} cornerRadius={cornerRadius}
              fill={color.fill} stroke={color.stroke} strokeWidth={2}/>
    )}
    {showSelection && isOperationalHighlight && selectionOverlayEl} {/* Red body-matching pulse — event floor only (Step 7) */}
    {showSelection && selectionRingEl}    {/* Static ring: blue in editor, red on event floor (Step 7), after the overlay */}
    <Text text={label} fill={color.text} verticalAlign='middle' ...
    /> {/* Table label only — vertically centered within 20px bounding box */}
</Group>
```

**Drag behavior:**

**`handleDragStart` — notifies parent when table drag begins:**

```tsx
const handleDragStart = useCallback(
    (e: KonvaDragEvent) => {
        e.target.setAttrs({draggable: true});
        onDragStart?.(table.id);
    },
    [onDragStart, table.id]
);
```

This fires `onDragStart(table.id)`, which propagates to `FloorCanvas` to disable Stage dragging (see drag-viewport
conflict gating above).

**`handleDragMove` — real-time clamping during drag:**

```tsx
const handleDragMove = useCallback(
    (e: KonvaDragEvent) => {
        const rawX = e.target.x();
        const rawY = e.target.y();
        // compute effectiveWidth/effectiveHeight based on shape type
        const clamped = clampToRoomBounds({
            x: rawX,
            y: rawY,
            width: effectiveWidth,
            height: effectiveHeight,
            isCenterAnchored: isRound,
            roomWidth: panBoundsConfig.roomWidth,
            roomHeight: panBoundsConfig.roomHeight,
        });
        e.target.position({x: clamped.x, y: clamped.y});
    },
    [shape, capacity, width, height, panBoundsConfig]
);
```

Called on every pointer-move during a drag. Enforces room boundary in real time — the table cannot leave the room during
drag.

**`handleDragEnd` — snap + clamp + persist:**

```tsx
const handleDragEnd = useCallback(
    (e: KonvaDragEvent) => {
        const rawX = e.target.x();
        const rawY = e.target.y();
        const snappedX = snapToGrid(rawX, gridStep);
        const snappedY = snapToGrid(rawY, gridStep);

        // Compute effective dimensions for clamping
        let effectiveWidth: number;
        let effectiveHeight: number;
        // ... (depends on shape type)

        const clamped = clampToRoomBounds({
            x: snappedX,
            y: snappedY,
            width: effectiveWidth,
            height: effectiveHeight,
            isCenterAnchored: isRound,
            roomWidth: panBoundsConfig.roomWidth,
            roomHeight: panBoundsConfig.roomHeight,
        });

        // Snap visual position immediately
        e.target.position({x: clamped.x, y: clamped.y});

        onDragEnd?.(table.id, clamped.x, clamped.y);
    },
    [gridStep, onDragEnd, table.id, shape, capacity, width, height, panBoundsConfig]
);
```

1. On drag end, raw pixel positions are read from the Konva target
2. Both coordinates are passed through `snapToGrid(value, gridStep)` to snap to the nearest grid intersection
3. Table dimensions are computed based on shape type (circle radius × 2 for round, width/height for rects)
4. `clampToRoomBounds` ensures the table stays within the room boundary
5. The visual position is updated immediately via `e.target.position()` for responsive feedback
6. `onDragEnd` fires with the clamped coordinates, which `TableLayer` passes to `useUpdateTable` for Firestore
   persistence

---

#### `useResolveFloorMapId`

| Property   | Value                                                   |
|------------|---------------------------------------------------------|
| **Path**   | `src/modules/floorEditor/hooks/useResolveFloorMapId.ts` |
| **Return** | `UseQueryResult<FloorMap \| null>`                      |

**Purpose:** Resolves the active floor map ID from the current route context. Resolution order:

1. `?floorMap=xxx` URL query parameter (explicit override, for testing/extensibility)
2. Stub venue's active floor map via `useActiveFloorMap('dev-venue-001')` (production path)

Returns `data: <FloorMap>` if a floor map is active, or `data: null` if no active floor map exists (which triggers
`useAutoCreateFloorMap`).

---

#### `useAutoCreateFloorMap`

| Property   | Value                                                                              |
|------------|------------------------------------------------------------------------------------|
| **Path**   | `src/modules/floorEditor/hooks/useAutoCreateFloorMap.ts`                           |
| **Return** | `{ floorMapId: string \| undefined; isCreating: boolean; isCreateError: boolean }` |

**Purpose:** Auto-creates a default floor map when no active floor map exists for the venue. Called in `FloorEditorPage`
after `useResolveFloorMapId`.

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

| Field            | Value               |
|------------------|---------------------|
| `name`           | `"Default Floor"`   |
| `activeMap`      | `true`              |
| `canvasWidth`    | `ROOM_WIDTH` (1200) |
| `canvasHeight`   | `ROOM_HEIGHT` (800) |
| `gridStep`       | `24`                |
| `venueId`        | `dev-venue-001`     |
| `organizationId` | `dev-org-001`       |

**Key design decisions:**

- Uses a `useRef<boolean>` guard (`hasTriggeredRef`) to prevent double-fire in React 19 StrictMode (StrictMode
  double-invokes effects in development)
- Returns `floorMapId` as `autoCreatedMapId ?? queryResult.data?.id` — falls through to the existing map's ID if one was
  found, otherwise uses the newly created one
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

| shape       | label     | defaultCapacity | defaultWidth | defaultHeight |
|-------------|-----------|-----------------|--------------|---------------|
| `round`     | Round     | 4               | 80           | 80            |
| `square`    | Square    | 4               | 60           | 60            |
| `rectangle` | Rectangle | 6               | 80           | 50            |
| `vip_booth` | VIP Booth | 4               | 80           | 60            |

These templates are consumed by `LibrarySidebar` to render the 4 table type items and by
`FloorEditorPage.handlePlaceTable` to provide shape/capacity/width/height when creating a new table.

---

#### `snapUtils`

| Property | Value                                        |
|----------|----------------------------------------------|
| **Path** | `src/modules/floorEditor/utils/snapUtils.ts` |

**Exports:**

| Export              | Type                                                            | Description                                                  |
|---------------------|-----------------------------------------------------------------|--------------------------------------------------------------|
| `snapToGrid`        | `(value: number, gridStep?: number) => number`                  | Rounds a pixel value to the nearest grid step                |
| `getViewportCenter` | `(canvasState) => { x: number; y: number }`                     | Computes the canvas-space center of the visible viewport     |
| `clampToRoomBounds` | `(params: ClampToRoomBoundsParams) => { x: number; y: number }` | Clamps a table position so it stays within the room boundary |
| `DEFAULT_GRID_STEP` | `24` (constant)                                                 | Default grid step used when floor map has none set           |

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

Converts screen-space viewport center to canvas-space coordinates, accounting for current pan (`position`) and zoom (
`scale`). Used by `LibrarySidebar`'s click-to-place to position new tables at the center of the visible canvas area.

---

## Step 5: Drag to Move

This step adds drag-to-move interaction to existing table shapes, with grid snapping and immediate Firestore
persistence.

### Architecture

```
FloorEditorPage
  │
  ├── panBoundsConfig (derived from ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING)
  │     ↓
  └── FloorCanvas
        │
        ├── isTableDragging state (local useState)
        ├── Stage draggable={!isTableDragging}   ← conflict gating
        │
        ├── handleTableDragStart(tableId)
        │     ├── stageRef.current.draggable(false)  ← direct Konva mutation
        │     └── setTableIsDragging(true)
        │
        └── TableLayer → TableShape (draggable={true})
              │
              ├── onDragStart → handleDragStart
              │     └── onDragStart?.(table.id) → FloorCanvas disables Stage drag
              │
              ├── onDragMove → clampToRoomBounds       ← real-time clamping
              │     └── e.target.position({x: clamped.x, y: clamped.y})
              │
              ├── onDragEnd fires
              │     ├── snapToGrid(rawX, gridStep) → snappedX
              │     ├── snapToGrid(rawY, gridStep) → snappedY
              │     ├── clampToRoomBounds(snappedX, snappedY, ...) → clamped
              │     ├── e.target.position({x: clamped.x, y: clamped.y})  ← visual
              │     └── onDragEnd(tableId, clamped.x, clamped.y)
              │           ↓
              │     TableLayer.handleTableDragEnd
              │           ↓
              │     useUpdateTable.mutate({tableId, data: {positionX, positionY}})
              │           ↓
              │     Firestore document updated → cache invalidated
              │
              └── onDragEnd also restores Stage draggable → isTableDragging = false
```

### Key components

| Component     | Role                                                                                                                                                      |
|---------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------|
| `TableShape`  | Sets `draggable={true}` on Group; implements `handleDragEnd` with snap + clamp, `handleDragMove` with real-time clamp, `handleDragStart` to notify parent |
| `TableLayer`  | Wires `onDragEnd` to `useUpdateTable` mutation; passes `onTableDragStart` and `panBoundsConfig`                                                           |
| `FloorCanvas` | Manages `isTableDragging` state; toggles Stage `draggable` on table drag start/end                                                                        |
| `snapUtils`   | `snapToGrid` rounds to nearest grid step; `clampToRoomBounds` enforces room boundary                                                                      |
| `gridUtils`   | Room dimension constants (`ROOM_WIDTH`, `ROOM_HEIGHT`) used for boundary clamping                                                                         |

### Snap + Clamp behavior

- Grid step is read from the active floor map's `gridStep` field (default `24` via `DEFAULT_GRID_STEP`)
- Both X and Y are snapped independently:
  ```typescript
  const snappedX = snapToGrid(rawX, gridStep); // Math.round(rawX / 24) * 24
  const snappedY = snapToGrid(rawY, gridStep);
  ```
- After snapping, the position is **clamped to room bounds** via `clampToRoomBounds`:
  ```typescript
  const clamped = clampToRoomBounds({
      x: snappedX,
      y: snappedY,
      width: effectiveWidth,
      height: effectiveHeight,
      isCenterAnchored: isRound,  // true for round tables, false for rects
      roomWidth: panBoundsConfig.roomWidth,
      roomHeight: panBoundsConfig.roomHeight,
  });
  ```
- For center-anchored shapes (round tables), the position represents the circle center and is clamped to
  `[radius, roomWidth - radius]`
- For top-left anchored shapes (rectangular tables), the position represents the top-left corner and is clamped to
  `[0, roomWidth - width]`
- When a table is larger than the room dimension, it is centered within the room
- The visual position is updated immediately via `e.target.position()` for responsive feedback before Firestore
  persistence

### Real-time drag-move clamping

In addition to the end-of-drag clamping, `TableShape` implements `handleDragMove` (called on every pointer move during a
drag) to **clamp the table position in real time**:

```typescript
const handleDragMove = useCallback(
    (e: KonvaDragEvent) => {
        const rawX = e.target.x();
        const rawY = e.target.y();
        // ... compute effectiveWidth/effectiveHeight ...
        const clamped = clampToRoomBounds({...});
        e.target.position({x: clamped.x, y: clamped.y});
    },
    [shape, capacity, width, height, panBoundsConfig]
);
```

This prevents the table from visually leaving the room at any point during the drag — the user cannot drag a table
partially outside the boundary. Previous versions only clamped at drag-end, which allowed temporary boundary violations
during the drag gesture.

### Drag-viewport conflict gating

A common problem with Konva canvases that have both draggable Stage (pan) and draggable Groups (tables): when a user
starts dragging a table, the Stage also registers a drag event, shifting the viewport.

**Solution:** When a table drag starts, `TableShape.handleDragStart` fires `onDragStart(table.id)`. This propagates up
to `FloorCanvas.handleTableDragStart`, which:

1. Directly mutates `stageRef.current.draggable(false)` — prevents the Stage from reacting to pointer events during the
   table drag
2. Sets `isTableDragging = true` — updates the Stage's `draggable` React prop and switches the cursor to `default`

When the table drag ends (`onDragEnd`), the `FloorCanvas` component has no explicit "restore" callback for the Stage.
Instead, the Stage re-enables `draggable` on the next render cycle when `isTableDragging` returns to `false`. The direct
mutation (`stageRef.current.draggable(false)`) ensures the Stage becomes non-draggable immediately without waiting for a
React render, while the React prop `draggable={!isTableDragging}` keeps the two in sync on subsequent renders.

### Persistence strategy

Positions are persisted to Firestore **immediately** on every drag end via `useUpdateTable`. This is an intentional MVP
choice:

- **Pros:** No separate save flow needed; positions survive page reload even without explicit save
- **Cons:** Each drag end fires a Firestore write; acceptable for MVP scale (<50 tables per map)
- **Future consideration:** Batch saves (Step 12 in the full spec) will replace this with a debounced save flow

### Room-bound persistence

The coordinates persisted to Firestore (`positionX`, `positionY`) are the **clamped** values, not the raw pixel
positions. This guarantees that:

- Tables loaded from Firestore on subsequent page loads are always within the room bounds
- The `clampToRoomBounds` call during `handleDragEnd` serves as both a visual constraint and a data integrity constraint
- Manual coordinate edits in the Properties Panel also snap to grid (but are not clamped to bounds — a future
  improvement)

### Important notes

- `onDragEnd` receives the **snapped and clamped** coordinates, not raw pixel positions
- Both `snapToGrid` and `clampToRoomBounds` are inside `useCallback` with appropriate dependencies
- `handleDragMove` clamps in real time during drag (not just at drag end) so the table never visually leaves the room
- Tables that haven't been moved remain at their Firestore-stored positions

---
