# Floor canvas: Properties panel, auto-create and file map

> Build notes from the first version of the editor. Useful for the reasoning, but names and numbers can be out of
> date: check source. Current behaviour is in [Floor canvas](../floor-canvas.md).

## Step 8 — Properties Panel (Updated in Phase 2.5)

This step adds a right-side properties panel that is **always visible**. It includes two sections:

1. **Floor Settings** — always at the top (width, height, background, preset colors)
2. **Element Properties** — shown below a divider when a table is selected

### Architecture

```
FloorEditorPage
  │
  ├── always renders:
  │   <PropertiesPanel floorMapId={...} roomWidth={...} roomHeight={...} backgroundColor={...} ... />
  │
  └── PropertiesPanel (280px MUI Paper, right sidebar)
        ├── Header: "Floor Properties"
        ├── Floor Settings (always visible):
        │     ├── Width / Height (side-by-side NumberTextFields)
        │     ├── Background (hex TextField)
        │     └── Preset Colors (8 swatches, 4×2 grid)
        ├── Divider
        └── Element Properties (when tableId is set):
              ├── Header: "Identity"
              │     ├── Label (TextField)
              │     ├── Capacity (NumberTextField, min=1, max=20)
              │     └── Shape (Select dropdown: Round/Square/Rectangle/VIP Booth)
              ├── Header: "Transform"
              │     ├── X / Y (side-by-side NumberTextFields, snapped to grid on blur)
              │     └── W / H (side-by-side NumberTextFields, hidden for round tables)
              ├── Header: "Status"
              │     └── Read-only Chip (color-coded to table status)
              ├── Header: "Actions"
              │     └── Delete Table (Button, calls useDeleteTable + onClose)
              └── Loading/Error states:
                    ├── Loading → CircularProgress spinner
                    └── Error → "Unable to load the tables" with Retry, or "This table no longer exists."
```

### `PropertiesPanel` Component

| Property  | Value                                                                                                                                                                      |
|-----------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/PropertiesPanel.tsx`                                                                                                                   |
| **Props** | `PropertiesPanelProps` — `{ tableId?: string; floorMapId: string; gridStep: number; roomWidth: number; roomHeight: number; backgroundColor: string; onClose: () => void }` |

**Purpose:** A 280px-wide MUI Paper that is always visible on the right side. Displays Floor Settings at the top (Width,
Height, Background hex input + 8 preset color swatches) and Element Properties below a divider when a table is selected.
Floor Settings are persisted via `useUpdateFloorMap` (save-on-blur). Element properties are persisted via
`useUpdateTable` (save-on-blur).

### Section Reference

| Section            | Fields        | Type                | Behavior                                                                                                               |
|--------------------|---------------|---------------------|------------------------------------------------------------------------------------------------------------------------|
| **Floor Settings** | Width         | `TextField[number]` | Parsed on blur, min 1. Persists to `floor_maps/{mapId}.canvasWidth`.                                                   |
|                    | Height        | `TextField[number]` | Same as Width. Persists to `floor_maps/{mapId}.canvasHeight`.                                                          |
|                    | Background    | `TextField`         | Hex input (`/^#[0-9a-fA-F]{6}$/`). Invalid values reset to previous. Persists to `floor_maps/{mapId}.backgroundColor`. |
|                    | Preset Colors | 8 color swatches    | 4×2 grid of preset hex colors. Click sets immediately. Gold border on selected.                                        |
| **Identity**       | Label         | `TextField`         | Save-on-blur via `updateTable.mutate`.                                                                                 |
|                    | Capacity      | `TextField[number]` | Clamped to `[1, 20]`. `NaN` → `1`. Save-on-blur.                                                                       |
|                    | Shape         | `Select`            | Dropdown from `LIBRARY_TABLE_TEMPLATES`. On change: updates shape + width + height from template defaults.             |
| **Transform**      | X             | `TextField[number]` | Snapped to grid via `snapToGrid(value, gridStep)`. `NaN` → `0`. Save-on-blur.                                          |
|                    | Y             | `TextField[number]` | Same as X.                                                                                                             |
|                    | W             | `TextField[number]` | Hidden when `table.shape === 'round'`. Minimum `1`. Snapped to grid. Save-on-blur.                                     |
|                    | H             | `TextField[number]` | Same as W.                                                                                                             |
| **Status**         | Status badge  | `Chip`              | Read-only. Color-coded via `DEFAULT_STATUS_COLORS[table.status]`. Displayed as title case (e.g. "Reserved").           |
| **Actions**        | Delete        | `Button[error]`     | Calls `deleteTable.mutate({tableId})` then `onClose()` to deselect. Error alert on failure.                            |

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

When the user changes the shape type, both the shape and the width/height are updated atomically. This prevents a round
table from briefly retaining its old Rect dimensions. The template values come from `LIBRARY_TABLE_TEMPLATES` in
`tableUtils.ts`.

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

User-entered position values are always snapped to the nearest grid step before persisting. This keeps the table aligned
with the canvas grid even when coordinates are manually typed.

**X/Y coordinate origin:**
All X/Y position values in the Properties Panel are relative to the room's top-left origin `(0, 0)`. Position `(0, 0)`
corresponds to the top-left corner of the room boundary rectangle. This is consistent with the canvas coordinate system:
the grid and room boundary both span from `(0, 0)` to `(1200, 800)`.

**Layout measurement:**

| Property       | Value                                                |
|----------------|------------------------------------------------------|
| Width          | `280px` fixed (`panelPaperSx.width`)                 |
| Height         | `100%` (fills available space within flex container) |
| Background     | `background.paper` (MUI theme)                       |
| Border         | `borderLeft: 1`, `borderColor: 'divider'`            |
| Content scroll | `overflowY: 'auto'` within the content area          |
| Delete button  | `mt: 'auto'` — pushed to bottom of scroll area       |

**Panel positioning (in `FloorEditorPage`):**

```tsx
<Box sx={{
    width: '100%',
    height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']},
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    bgcolor: 'background.default'
}}>
    <FloorEditorTopBar ... /> {/* top toolbar (48px) */}
    <Box sx={{display: 'flex', flex: 1, overflow: 'hidden'}}>
        {!isPreviewMode && <LibrarySidebar ... />}   {/* left (180px, hidden in preview) */}
            <Box sx={{flex: 1, ...}}>    {/* center (canvas area) */}
        <FloorCanvas ... />
    </Box>
    {!isPreviewMode && (
    <PropertiesPanel        {/* right (always visible, 280px) */}
        floorMapId={floorMapId}
        tableId={selectedTableId ?? undefined}
        roomWidth={roomWidth}
        roomHeight={roomHeight}
        backgroundColor={floorBgColor}
    ...
    />
    )}
</Box>
<StatusBar ... />               {/* bottom status bar (28px) */}
</Box>
```

The panel is always rendered (not conditional on table selection). Floor Settings are always visible at the top. Element
Properties appear below a divider when a table is selected. The panel is only hidden during preview mode.

### Loading and Error States

| State       | Rendering                                                                    |
|-------------|------------------------------------------------------------------------------|
| **Loading** | Panel shell with header (close button visible) + centered `CircularProgress` |
| **Error**   | Panel shell with header + "Unable to load the tables" with Retry, or "This table no longer exists."          |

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

| Property    | Value                                                                                                                                                               |
|-------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Path**    | `src/modules/floorEditor/components/PropertiesPanel.styles.ts`                                                                                                      |
| **Exports** | `panelPaperSx`, `panelHeaderSx`, `panelContentSx`, `sectionLabelSx`, `fieldRowSx`, `deleteButtonSx`, `floorSettingsSectionSx`, `presetColorGridSx`, `colorSwatchSx` |

Extracted sx objects that define the panel layout, keeping `PropertiesPanel.tsx` focused on logic. Key values:

- `panelPaperSx`: 280px width, 100% height, flex column, `borderLeft: 1` with divider color
- `panelContentSx`: Scrollable content area with `gap: 2` between sections
- `sectionLabelSx`: `overline` typography style for section headings
- `deleteButtonSx`: `mt: 'auto'` to push the delete button to the bottom of the panel

### Data Flow — Properties Panel Save

```
User edits a field in PropertiesPanel
  │
  ├── Floor Settings ──
  │   ├── Width → parseInt → min 1 → onBlur → useUpdateFloorMap.mutate({mapId, data: {canvasWidth}})
  │   ├── Height → parseInt → min 1 → onBlur → useUpdateFloorMap.mutate({mapId, data: {canvasHeight}})
  │   ├── Background → hex validate → onBlur → useUpdateFloorMap.mutate({mapId, data: {backgroundColor}})
  │   └── Preset color → immediate → useUpdateFloorMap.mutate({mapId, data: {backgroundColor}})
  │
  └── Element Properties ──
      ├── Label changed → onBlur → updateTable.mutate({tableId, data: {label}})
      ├── Capacity changed → clamp [1,20] → onBlur → updateTable.mutate({tableId, data: {capacity}})
      ├── Shape changed → onChange → updateTable.mutate({tableId, data: {shape, width, height}})
      ├── X/Y changed → snapToGrid → onBlur → updateTable.mutate({tableId, data: {positionX/Y}})
      ├── W/H changed → snapToGrid → min 1 → onBlur → updateTable.mutate({tableId, data: {width/height}})
      └── Delete clicked → deleteTable.mutate({tableId}) → onClose()
            ↓
      TanStack Query mutation
            ↓
      Firestore document updated → cache invalidated → UI refreshes
```

---

## Auto-Create Floor Map

When a venue has no active floor map (fresh database, first-time setup), `useAutoCreateFloorMap` automatically creates
one so the editor always has a valid map to work with.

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
  │         canvasWidth: ROOM_WIDTH,   // 1200
  │         canvasHeight: ROOM_HEIGHT, // 800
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

The `hasTriggeredRef` useRef ensures the mutation fires only once even in React 19 StrictMode (which double-invokes
effects in development):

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

## What's Next (Phase 3)

The canvas now has table shapes, selection, properties editing, bounded panning, drag-viewport conflict resolution, and
the full editor UI shell (top toolbar, bottom status bar, floor settings, restructured sidebar). Remaining features (in
priority order):

| Step | Feature                                       | Depends On       | Status     |
|------|-----------------------------------------------|------------------|------------|
| —    | Top Toolbar (floor name, grid, preview, zoom) | —                | ✅ Done     |
| —    | Bottom Status Bar (cursor pos, zoom)          | —                | ✅ Done     |
| —    | Floor Settings (width, height, background)    | Properties Panel | ✅ Done     |
| —    | Restructured sidebar (collapsible sections)   | Library Sidebar  | ✅ Done     |
| —    | Venue Features (7 placeholders)               | Library Sidebar  | ⚠️ Partial |
| —    | Zoom UI buttons (− / + / fit)                 | Top Toolbar      | ⚠️ Partial |
| 9    | **Resize handles**                            | Step 7           | ⬜          |
| 10   | **Zone overlays**                             | Step 4           | ⬜          |

Historical design document: [`docs/archive/architecture/floor-plan-editor.md`](../../archive/architecture/floor-plan-editor.md) — see the scope note at the top of this page for which document is authoritative.

---

## File Map

```
src/modules/floorEditor/
├── pages/
│   └── FloorEditorPage.tsx           # Route-level page (eventId, floorMap, auto-create, placement, selection, properties)
├── components/
│   ├── FloorEditorTopBar.tsx         # Top toolbar (floor name, grid toggle, preview, zoom controls, save state)
│   ├── FloorCanvas.tsx               # Stage orchestrator (grid + table layers, viewport ref sync, table-drag gating)
│   ├── GridLayer.tsx                 # Dot grid Shape + background color + dynamic room size
│   ├── LibrarySidebar.tsx            # 180px sidebar with 3 collapsible sections (Tools, Tables, Venue Features)
│   ├── PropertiesPanel.tsx           # 280px right sidebar — always visible (Floor Settings + Element Properties)
│   ├── PropertiesPanel.styles.ts     # Extracted sx-style objects for PropertiesPanel
│   ├── StatusBar.tsx                 # 28px bottom bar (cursor position, relative zoom percentage)
│   ├── TableLayer.tsx                # Queries + renders table shapes, wires drag-end mutations, passes selection
│   └── TableShape.tsx                # Single table as Konva Group, draggable with grid snap, static blue editor ring / blinking red border on operational floors
├── hooks/
│   ├── useAutoCreateFloorMap.ts      # Auto-creates default floor map when none exists
│   ├── useCanvasZoom.ts              # Zoom + pan (exposes zoomIn, zoomOut, fitToScreen, setZoom)
│   ├── useContainerSize.ts           # ResizeObserver
│   ├── useResolveFloorMapId.ts       # Event → floor map resolution
│   └── useSelection.ts               # Table selection state (select, deselect, canvas click)
├── utils/
│   ├── gridUtils.ts                  # Grid + room constants, clampPanBounds
│   ├── snapUtils.ts                  # Grid snap utilities (snapToGrid, getViewportCenter), clampToRoomBounds
│   └── tableUtils.ts                 # Table dimension/color constants + LIBRARY_TABLE_TEMPLATES
├── styles/
│   └── PropertiesPanel.styles.ts     # SX style objects for PropertiesPanel layout + Floor Settings
├── types.ts                          # Canvas + table + sidebar + viewport ref + selection + properties panel + toolbar + status bar types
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

- [UI & Functional Specification](../../architecture/floor-editor-spec.md) — canonical target-state spec
- [Floor Plan Editor (historical design)](../../archive/architecture/floor-plan-editor.md) — original design reference
- [Event Floor View](../event-floor.md) — page-level behavior for the routed floor view
- [TanStack Query Hooks](../tanstack-query-hooks.md) — data hooks for table rendering
- [Progress Tracker](../../archive/progress.md) — Phase 2 task status
