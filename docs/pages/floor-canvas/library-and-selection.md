# Floor canvas: Library sidebar and selection

> Build notes from the first version of the editor. Useful for the reasoning, but names and numbers can be out of
> date: check source. Current behaviour is in [Floor canvas](../floor-canvas.md).

## Step 6: Library Sidebar

This step adds a click-to-place sidebar that lets users add new tables to the canvas. The sidebar shows 4 table type
items with inline SVG previews, and clicking one creates a table at the viewport center.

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
  4. clampToRoomBounds({x: snappedX, y: snappedY, width, height, isCenterAnchored, roomWidth: 1200, roomHeight: 800})
  5. Generate label: `T${existingCount + 1}`
  6. useCreateTable.mutate({label, shape, capacity, positionX, positionY, width, height, venueId, floorMapId})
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

This ensures labels are sequential even if tables are added and deleted (the count only increases). Future steps may add
manual label editing via the Properties Panel.

### Layout structure

The page layout was restructured from a single full-viewport canvas to a flex row:

```tsx
<Box sx={{width: '100%', height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}, display: 'flex', overflow: 'hidden'}}>
    <LibrarySidebar
        floorMapId={floorMapId}
        onPlaceTable={handlePlaceTable}
    />
    <Box sx={{flex: 1, overflow: 'hidden', position: 'relative'}}>
        <FloorCanvas
            eventId={eventId!}
            floorMapId={floorMapId}
            canvasViewportRef={canvasViewportRef}
            gridStep={gridStep}
            panBoundsConfig={panBoundsConfig}
        />
    </Box>
</Box>
```

### Important notes

- `LibrarySidebar` is always rendered (no viewport gate for MVP), unlike the full spec which hides it in View Mode
- The canvas viewport ref is created once in `FloorEditorPage`, written by `FloorCanvas` on every zoom/pan/resize, and
  read by `FloorEditorPage.handlePlaceTable` on placement
- `useAutoCreateFloorMap` must resolve before `LibrarySidebar` becomes interactive (disabled state while `floorMapId` is
  undefined)

---

## Step 7 — Selection System

This step adds click-to-select interaction for tables on the canvas. `TableShape` renders two distinct selection cues
based on mode; the `useSelection` hook manages selection state in `FloorEditorPage`:

- **Editor selection** (`previewMode = false`, including `/floor-maps/floors/:floorMapId/edit`): a static, non-red
  primary-blue (`#5B8CFF`) ring outside the main shape. There is **no** body overlay and **no** `Konva.Tween` — a
  blinking red table reads as an alarm in a floor editor. Selection still opens `PropertiesPanel`.
- **Event-floor operational highlight** (`previewMode = true` + `tableClickable = true`): the high-visibility red
  (`#F87171`) ring plus a body-matching red overlay that pulses between opacity 0.2 and 0.6 over 0.6s with
  EaseInOut/yoyo/infinite repeat. This red highlight is deliberately distinct from every status-body color so a
  highlighted table stays immediately visible on the event floor, the event tables page and the reservation floor plan.

Preview mode without `tableClickable` hides selection entirely (editor preview) and never shows the pulse.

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

**Purpose:** Manages the selected table ID. Exposes a toggle-based `selectTable` (click same table → deselect), a
`deselect` to clear, and a `handleCanvasClick` that deselects when the stage background (not a shape) is clicked.

**Key behaviors:**

- `selectTable(id)`: If `id` matches the current `selectedTableId`, it sets `null` (toggle off). Otherwise sets the new
  `id`.
- `handleCanvasClick(e)`: Uses `e.target === e.currentTarget` to distinguish stage background clicks from shape clicks.
  Only calls `deselect()` when the user clicks the empty canvas.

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

### Selection Highlight in `TableShape`

| Property  | Value                                                                                                               |
|-----------|---------------------------------------------------------------------------------------------------------------------|
| **File**  | `src/modules/floorEditor/components/TableShape.tsx`                                                                 |
| **Props** | `TableShapeProps` — accepts `isSelected?: boolean` and `onTableClick?: (tableId: string) => void` (added in Step 7) |

Selection visibility and highlight style are governed by two flags:

```tsx
const showSelection = isSelected && (!previewMode || tableClickable);
const isOperationalHighlight = previewMode && tableClickable;
const highlightColor = isOperationalHighlight ? OPERATIONAL_HIGHLIGHT_COLOR : EDITOR_SELECTION_COLOR;
```

- `showSelection` controls whether any selection cue is drawn at all. Preview mode without `tableClickable` hides it.
- `isOperationalHighlight` is true only on the event-floor operational surfaces (`EventFloorPage`,
  `EventAllTablesPage`, `ReservationFloorPlanPage`), which pass `previewMode = true` and `tableClickable = true`. It is
  the **only** path that renders the red pulse.

**Editor selection** (`showSelection && !isOperationalHighlight`) renders exactly one extra shape after the body and no
animation:

- Static outer ring using `EDITOR_SELECTION_COLOR = '#5B8CFF'` (mirrors `theme.palette.primary.main`), `strokeWidth: 3`,
  `shadowBlur: 12`, `shadowOpacity: 0.8`, +6px padding (Circle `radius + 6`; Rect `x/y = -3`, `width/height + 6`);
  its opacity is never animated
- No body overlay and no `Konva.Tween` — the editor must never blink red. Selection still opens `PropertiesPanel`.

**Event-floor operational highlight** (`showSelection && isOperationalHighlight`) keeps the original red cue:

- Static outer ring using `OPERATIONAL_HIGHLIGHT_COLOR = '#F87171'` (mirrors `theme.palette.error.light`), same geometry
  and stroke/shadow settings as the editor ring; its opacity is never animated
- Pulsing body overlay: same geometry as the body, `fill = #F87171`, baseline `opacity = 0.2`, `listening = false`,
  no stroke and no shadow, so status-body colors remain readable
- Konva pulse on the overlay node only: tween to `opacity: 0.6`, `duration = 0.6`, `Konva.Easings.EaseInOut`,
  `yoyo: true`, `repeat: Infinity`; `play()` on selection, `destroy()` and `opacity(0.2)` on deselect/unmount or when
  the table switches back to editor selection

The red highlight is deliberately distinct from the status-body colors, so a highlighted table reads as **selection**
rather than a different reservation status — on event-floor `?highlight=` deep links, and from the tables-page table-card
and reservation-details entry surfaces.

The selection highlight is always positioned in screen space relative to the Group origin (0,0):

```tsx
const OPERATIONAL_HIGHLIGHT_COLOR = '#F87171'; // mirrors theme.palette.error.light
const EDITOR_SELECTION_COLOR = '#5B8CFF';      // mirrors theme.palette.primary.main

// Pulsing body overlay for Circle — EVENT FLOOR ONLY
{showSelection && isOperationalHighlight && (
    <Circle
        radius={(dims as {radius: number}).radius}
        fill={OPERATIONAL_HIGHLIGHT_COLOR}
        opacity={0.2}
        listening={false}
    />
)}

// Static selection ring for Circle (round tables) — blue in editor, red on event floor
<Circle
    radius={(dims as {radius: number}).radius + 6}
    stroke={highlightColor}
    strokeWidth={3}
    shadowColor={highlightColor}
    shadowBlur={12}
    shadowOpacity={0.8}
/>

// Pulsing body overlay for Rect — EVENT FLOOR ONLY
{showSelection && isOperationalHighlight && (
    <Rect
        width={dims.width}
        height={dims.height}
        fill={OPERATIONAL_HIGHLIGHT_COLOR}
        opacity={0.2}
        cornerRadius={cornerRadius}
        listening={false}
    />
)}

// Static selection ring for Rect (square, rectangle, vip_booth)
<Rect
    x={-3}
    y={-3}
    width={dims.width + 6}
    height={dims.height + 6}
    stroke={highlightColor}
    strokeWidth={3}
    cornerRadius={cornerRadius}
    shadowColor={highlightColor}
    shadowBlur={12}
    shadowOpacity={0.8}
/>
```

**Render order:** `TableShape.tsx` renders the main shape (`shapeEl`), then `selectionOverlayEl` (event floor only), then
`selectionRingEl` — the ring remains the later sibling in the Group's children array. Earlier docs that placed the ring
before the body were stale.

**Click handler wiring on the Group:**

```tsx
<Group
    ...
onClick = {onTableClick ? () => onTableClick(table.id) : undefined}
onTap = {onTableClick ? () => onTableClick(table.id) : undefined}
...
>
```

Both `onClick` (mouse) and `onTap` (touch) are wired so that touch device users can select tables.

**Interaction with drag:** The Group remains `draggable={true}` — click-to-select does not interfere with drag-to-move
because Konva differentiates between a click (no movement) and a drag (pointer moved). A drag ends with `onDragEnd`, not
`onClick`.

---
