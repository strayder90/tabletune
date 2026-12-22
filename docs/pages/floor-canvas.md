# Floor Canvas — Phase 2 Steps 3–8

> Last verified: 2026-12-17 (selection-highlight mode split reconciled against `TableShape.tsx`)
>
> **Document scope:** this page describes **current implemented canvas behaviour**. For the target-state feature
> checklist use [UI & Functional Specification](../architecture/floor-editor-spec.md);
> [Floor Plan Editor](../architecture/floor-plan-editor.md) is a historical design reference, not a second source of truth.

> **Phase 2, Steps 3–8** — react-konva canvas foundation with dot grid, zoom/pan, responsive sizing, table shape
> rendering from Firestore with status color coding, drag-to-move with grid snap, library sidebar for placing tables,
> auto-creation of default floor maps, table selection with a static non-red blue ring in the editor (the red pulsing
> highlight is reserved for the event floor), a right-side properties panel for editing table
> attributes, and touch/gesture support for mobile viewers.
> Last updated: 2026-12-17

> **Current routing (2026-11-20):** the event floor page is `EventFloorPage` at
> `/operations/events/:eventId/floors/:floorId` (+ `tables/:tableId/{add,details,edit}` dialog routes); venue floor
> editing is `VenueFloorEditorPage` at `/floor-maps/floors/:floorMapId/edit`. Both use the shared
> `FloorCanvas`; the venue editor also uses `FloorEditorShell`. `FloorEditorPage` still exists in source but is **not routed**.
> The venue editor waits for the floor map query and shows the shared `ErrorDialog` with a return action on a
> missing map or load failure.
> Rendering notes below describe the current shared floor visuals. Older phase walkthroughs retain historical implementation details.
>
> The venue editor, event floor, restaurant floor, event tables map and reservation map panel render table shapes through
> `FloorCanvas` → `TableLayer` → `TableShape`. The table body, seat placement, label, rotation and status treatments
> are drawn by the shared canvas. Editor selection and operational highlighting remain distinct. The dashboard
> preview uses an HTML projection of the same table dimensions, seating geometry and surface colors from
> `tableUtils.ts`. Round, square and rectangular tables show individual seats, while VIP booths use a bench.
> Operational status strokes and selection highlights remain specific to their views.
>
> Page-name attributions in the sections below are historical — use `src/modules/routes.tsx` as the route registry.

---

## Overview

This document describes the canvas foundation, table shape rendering layers, interaction system, library sidebar,
selection system, and properties panel of the Floor Plan Editor:

- **react-konva `Stage`** — full-viewport Konva canvas with ResizeObserver-based sizing
- **Dot grid** — dot grid bounded to the room area, rendered as a single batched Konva `Shape` for performance; dot
  spacing follows the floor map's `gridStep` value, clamped to a 4px visual minimum
- **Table shapes** — gradient table bodies with shared seat geometry, labels and status-colored strokes, rendered from Firestore data via TanStack Query
- **Zoom & pan** — mouse wheel zoom anchored to pointer position, drag-to-pan with grab/grabbing cursor, right-click
  drag to pan
- **Touch gestures** — one-finger touch pan, two-finger simultaneous pinch-zoom-and-pan (midpoint tracking),
  double-tap to toggle zoom in/out; native DOM event listeners with `passive: false`; `touch-action: none` on container;
  no inertia (map stops dead on finger lift)
- **Drag to move** — existing tables are draggable; position snaps to nearest grid step on drag end and persists to
  Firestore
- **Library sidebar** — 180px MUI sidebar with 4 table type items (Round, Square, Rectangle, VIP Booth) for
  click-to-place at viewport center
- **Selection system** — click a table to select (static primary-blue `#5B8CFF` ring in the editor — no pulse or overlay; the event-floor operational highlight keeps the red `#F87171` ring and pulsing body overlay), click same table or empty canvas to deselect
- **Properties panel** — 280px MUI Paper right sidebar with editable fields (Label, Capacity, Shape, X/Y, W/H),
  read-only status chip, and delete button
- **Auto-create floor map** — when no active floor map exists, a "Default Floor" map is created automatically with
  1200×800 canvas (matching room dimensions) and 24px grid step
- **Grid snap utility** — pixel values are rounded to the nearest grid step for both drag and placement operations
- **Responsive container** — `useContainerSize` hook drives Stage dimensions from container pixel size
- **Room boundary** — visible dashed rectangle at 1200×800 with bounded panning; canvas cannot pan beyond the padded
  room area
- **Drag-viewport conflict resolution** — Stage `draggable` toggles off during table drags so viewport panning does not
  interfere with table repositioning
- **Table drag bounds** — tables cannot be dragged or placed outside the 1200×800 room boundary; `clampToRoomBounds`
  enforces this on every drag move and drag end

Tables are loaded via `useTablesByFloorMap` and rendered as Konva Groups on a dedicated Layer above the grid.

---

## Structural layer

`StructureLayer` draws walls, doors, windows, columns, dividers, stairs, entrances and exits from the floor map's
optional `structureElements`. The editor uses `StructureLibrary` and `StructureInspector` to place and edit elements.
Positions use the floor's top-left origin, with rotation in degrees. Locked elements remain selectable and cannot
be dragged. Operational views render the layer without editing interactions.
The editor supports free rotation and wall endpoint editing. Its layer controls order tables and structural elements
together using the optional floor `objectOrder`, with legacy ordering retained for older maps.

## Architecture

### Module Structure

```
src/modules/floorEditor/
├── pages/
│   └── FloorEditorPage.tsx        # Route-level page, reads eventId, resolves floor map, auto-creates, handles placement
├── components/
│   ├── FloorEditorTopBar.tsx      # Top toolbar with floor name, grid toggle, preview, zoom, save state
│   ├── FloorCanvas.tsx             # Orchestrates Stage, zoom/pan hooks, grid + table layers, syncs viewport ref
│   ├── GridLayer.tsx               # Single Konva Shape drawing all grid dots (dynamic room size, background color)
│   ├── LibrarySidebar.tsx          # 180px MUI sidebar with 3 collapsible sections (Tools, Tables, Venue Features)
│   ├── TableLayer.tsx              # Queries tables via useTablesByFloorMap, wires drag-end mutations
│   ├── TableShape.tsx              # Single table as Konva Group with status colors; draggable with grid snap, static blue editor selection ring / red event-floor ring + pulsing body overlay
│   ├── PropertiesPanel.tsx         # 280px MUI Paper right sidebar — always visible (Floor Settings + Element Properties)
│   ├── PropertiesPanel.styles.ts   # Extracted sx-style objects for the PropertiesPanel layout
│   └── StatusBar.tsx               # 28px bottom bar (cursor position and relative zoom percentage, positioned inside canvas column)
├── hooks/
│   ├── useAutoCreateFloorMap.ts    # Auto-creates default floor map when none exists (ref-guarded)
│   ├── useCanvasZoom.ts            # Pointer-anchored wheel zoom + drag pan
│   ├── useContainerSize.ts         # ResizeObserver tracking container dimensions
│   ├── useResolveFloorMapId.ts     # Resolves eventId → floorMapId
│   └── useSelection.ts             # Table selection state (selectTable toggle, deselect, handleCanvasClick)
├── utils/
│   ├── gridUtils.ts                # Grid + room constants (spacing, room dimensions, zoom bounds), clampPanBounds
│   ├── snapUtils.ts                # Grid snap (snapToGrid, getViewportCenter, DEFAULT_GRID_STEP), clampToRoomBounds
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
FloorEditorPage → FloorEditorTopBar ← FloorEditorPage (passes all state + handlers, state lives in page)
               ├── LibrarySidebar (floorMapId, onPlaceTable)
               ├── FloorCanvas → GridLayer
               │              ├── TableLayer → TableShape
               │              │   └── snapUtils (clampToRoomBounds)
               │              ├── useCanvasZoom
               │              │   └── gridUtils (clampPanBounds)
               │              └── useContainerSize
               ├── PropertiesPanel
               ├── StatusBar ← FloorEditorPage (passes cursorPosition, zoomPercent)
               ├── useResolveFloorMapId
               ├── useAutoCreateFloorMap
               ├── useSelection (selectedTableId, selectTable, deselect, handleCanvasClick)
               ├── useCreateTable
               ├── useUpdateFloorMap
               ├── gridUtils (ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING)
               ├── snapUtils (snapToGrid, getViewportCenter, clampToRoomBounds)
               └── tableUtils (getTableDimensions, getCircleDimensions)
```

### Integration with Routing

The routed event floor page is `EventFloorPage`; venue editing uses `VenueFloorEditorPage`:

```tsx
// Inside the RoutesConfig array (abridged):
{path: 'operations/events/:eventId/floors/:floorId', element: <EventFloorPage/>}
{path: 'floor-maps/floors/:floorMapId/edit', element: <VenueFloorEditorPage/>}
```

`FloorEditorPage` (event-editor variant) exists in source but has no route in `RoutesConfig`.

The page is nested inside `DashboardLayout` and protected by `AuthorizationGuard`, consistent with all other
authenticated routes.

### State Management

All canvas state is **local** — no Redux, no TanStack Query:

| State                  | Location                          | Managed By                                                    |
|------------------------|-----------------------------------|---------------------------------------------------------------|
| Scale & pan            | `useCanvasZoom`                   | `useState<CanvasState>`                                       |
| Dragging flag          | `useCanvasZoom`                   | `useState<boolean>`                                           |
| Container size         | `useContainerSize`                | `useState<ContainerSize>`                                     |
| Grid visibility        | `FloorEditorPage`                 | `useState<boolean>` (`isGridVisible`)                         |
| Preview mode           | `FloorEditorPage`                 | `useState<boolean>` (`isPreviewMode`)                         |
| Save state             | `FloorEditorPage`                 | `useState<SaveState>` (`'saved' \| 'saving' \| 'unsaved'`)    |
| Cursor position        | `FloorEditorPage`                 | `useState<CursorPosition \| null>`                            |
| Local floor name       | `FloorEditorPage`                 | `useState<string>` (synced from floor map data)               |
| Floor map ID           | `FloorEditorPage`                 | `useResolveFloorMapId` + `useAutoCreateFloorMap`              |
| Grid step              | `FloorEditorPage`                 | Derived from active floor map's `gridStep` (default 24)       |
| Room dimensions        | `FloorEditorPage`                 | Derived from active floor map's `canvasWidth`/`canvasHeight`  |
| Floor background color | `FloorEditorPage`                 | Derived from active floor map's `backgroundColor`             |
| Table data             | `TableLayer`                      | TanStack Query: `useTablesByFloorMap`                         |
| Table creation         | `FloorEditorPage`                 | TanStack Query mutation: `useCreateTable`                     |
| Table position update  | `TableLayer`                      | TanStack Query mutation: `useUpdateTable`                     |
| Table dragging flag    | `FloorCanvas`                     | `useState<boolean>` (`isTableDragging`)                       |
| Table selection        | `FloorEditorPage`                 | `useSelection` hook (local state)                             |
| Canvas viewport ref    | `FloorCanvas` → `FloorEditorPage` | `useRef<CanvasViewportRef>` synced via `useEffect`            |
| Pan bounds config      | `FloorEditorPage`                 | `useMemo` from roomWidth, roomHeight, `ROOM_BOUNDARY_PADDING` |

---

## Component Reference

### `FloorEditorPage`

| Property  | Value                                                                                      |
|-----------|--------------------------------------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/pages/FloorEditorPage.tsx`                                        |
| **Route** | not routed (unreferenced editor variant); routed equivalents: `EventFloorPage`, `VenueFloorEditorPage`             |
| **Guard** | `AuthorizationGuard`                                                                       |
| **Props** | None (reads `eventId` from `useParams`; reads optional `?floorMap` from `useSearchParams`) |

**Purpose:** Route-level page. Reads `eventId` from URL parameters and optional `?floorMap` query override, resolves the
active floor map ID via `useResolveFloorMapId`, auto-creates a default floor map if none exists via
`useAutoCreateFloorMap`, manages table selection via `useSelection`, and renders a vertical flex layout:
`[TopToolbar (48px) | [LibrarySidebar (180px) | Canvas (flex: 1) | PropertiesPanel (280px, always visible)] | StatusBar (28px)]`.

**Key responsibilities:**

1. **Floor map resolution** — resolves active floor map ID; if none exists, `useAutoCreateFloorMap` creates a "Default
   Floor" map.
2. **Grid step** — derived from the active floor map's `gridStep` property, falls back to `DEFAULT_GRID_STEP` (24).
3. **Room dimensions** — reads `canvasWidth`, `canvasHeight`, and `backgroundColor` from the active floor map. These are
   dynamic and passed to the canvas and PropertiesPanel for editing.
4. **Canvas viewport ref** — creates a shared `useRef<CanvasViewportRef>` that `FloorCanvas` writes to and
   `LibrarySidebar` reads from for viewport-center placement calculations.
5. **Table creation (`handlePlaceTable`)** — called by `LibrarySidebar` when a user clicks a table type. Computes the
   viewport center via `getViewportCenter`, snaps coordinates to grid via `snapToGrid`, clamps to room bounds via
   `clampToRoomBounds`, generates an auto-incrementing label (`T1`, `T2`, ...), and calls `useCreateTable.mutate`.
6. **Table selection** — manages `selectedTableId` via `useSelection` hook; passes `onTableClick` and `onCanvasClick` to
   `FloorCanvas`.
7. **Properties panel** — always renders `<PropertiesPanel>` on the right side. Floor Settings are always visible.
   Element Properties appear below the divider when `selectedTableId` is truthy. Passes `deselect` as `onClose`.
8. **Pan bounds config** — derives `panBoundsConfig` from `ROOM_WIDTH`, `ROOM_HEIGHT`, and `ROOM_BOUNDARY_PADDING` (via
   `useMemo`) and passes it to `FloorCanvas` for bounded panning and room-boundary clamping of tables.
9. **Editor state management** — manages `isGridVisible`, `isPreviewMode`, `saveState`, `cursorPosition`, and
   `localFloorName` as local state. Passes these down to toolbar, canvas, and status bar components.

**Edge case — missing eventId:**
If `eventId` is undefined (navigated to `/events//floor` or similar), the page renders a loading spinner (the previous
early-return error was replaced to align with the auto-create flow).

**Page layout (Phase 2.5):**

```tsx
<Box sx={{width: '100%', height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}, display: 'flex', flexDirection: 'column', overflow: 'hidden'}}>
    <FloorEditorTopBar ... /> {/* top toolbar (48px) */}
    <Box sx={{display: 'flex', flex: 1, overflow: 'hidden'}}>
        {!isPreviewMode && <LibrarySidebar ... />}               {/* left (180px, hidden in preview) */}
            <Box sx={{flex: 1, overflow: 'hidden', position: 'relative'}}>
        <FloorCanvas ... />
    </Box>
    {!isPreviewMode && <PropertiesPanel ... />}              {/* right (280px, always visible) */}
</Box>
<StatusBar ... />               {/* bottom status bar (28px) */}
</Box>
```

The page container uses `flexDirection: 'column'` to stack toolbar, main area, and status bar vertically. The
`PropertiesPanel` is now always rendered (not conditional on table selection) — Floor Settings are always visible, and
Element Properties appear below a divider when a table is selected. In preview mode, `LibrarySidebar` and
`PropertiesPanel` are hidden.

---

### `FloorCanvas`

| Property  | Value                                                        |
|-----------|--------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/FloorCanvas.tsx          |
| **Props** | `FloorCanvasProps` — `{ eventId: string; floorMapId?: string | null; showGrid?: boolean; previewMode?: boolean; tableClickable?: boolean; backgroundColor?: string; canvasViewportRef: React.RefObject<CanvasViewportRef>; gridStep: number; selectedTableId?: string; onTableClick?: (tableId: string) => void; onCanvasClick?: (e) => void; onMouseMove?: (pos: CursorPosition) => void; onFloorMapChange?: () => void; panBoundsConfig: PanBoundsConfig; roomWidth: number; roomHeight: number; stageRef: React.RefObject<Konva.Stage | null>; canvasContainerRef: React.RefCallback<HTMLDivElement>; containerWidth: number; containerHeight: number; scale: number; position: CanvasPosition; handleWheel: (e) => void; handleDragEnd: (e) => void; handleDragStart: (e) => void; isDragging: boolean; onDoubleTap?: (e) => void; updatePanBy?: (deltaX: number, deltaY: number) => void; zoomIn?: () => void; setZoom?: (newScale: number) => void; }` |

**Purpose:** The core canvas orchestrator. Creates a full-viewport Konva `Stage` with zoom/pan, grid layer, and table
shape layer (when `floorMapId` is provided). Syncs viewport state (scale, position, containerSize) to the shared
`canvasViewportRef` on every change so `LibrarySidebar` can read it for placement calculations.

**Internal state breakdown:**

| Item                | Type                           | Source                                     |
|---------------------|--------------------------------|--------------------------------------------|
| `containerRef`      | `RefObject<HTMLDivElement>`    | Local `useRef`                             |
| `stageRef`          | `RefObject<Konva.Stage>`       | Local `useRef`                             |
| `scale`             | `number`                       | `useCanvasZoom` return                     |
| `position`          | `CanvasPosition`               | `useCanvasZoom` return                     |
| `handleWheel`       | callback                       | `useCanvasZoom` return                     |
| `handleDragEnd`     | callback                       | `useCanvasZoom` return                     |
| `handleDragStart`   | callback                       | `useCanvasZoom` return                     |
| `isDragging`        | `boolean`                      | `useCanvasZoom` return                     |
| `isTableDragging`   | `boolean`                      | Local `useState`                           |
| `isRightDragging`   | `boolean`                      | Local `useState` (right-click drag active) |
| `containerSize`     | `ContainerSize`                | `useContainerSize` return                  |
| `floorMapId`        | `string \| null`               | `FloorCanvasProps` (prop)                  |
| `showGrid`          | `boolean`                      | `FloorCanvasProps` (prop)                  |
| `previewMode`       | `boolean`                      | `FloorCanvasProps` (prop)                  |
| `backgroundColor`   | `string \| undefined`          | `FloorCanvasProps` (prop)                  |
| `gridStep`          | `number`                       | `FloorCanvasProps` (prop)                  |
| `canvasViewportRef` | `RefObject<CanvasViewportRef>` | `FloorCanvasProps` (prop)                  |
| `panBoundsConfig`   | `PanBoundsConfig`              | `FloorCanvasProps` (prop)                  |
| `roomWidth`         | `number`                       | `FloorCanvasProps` (prop)                  |
| `roomHeight`        | `number`                       | `FloorCanvasProps` (prop)                  |
| `tables`            | `Table[]`                      | TanStack Query via TableLayer              |
| `selectedTableId`   | `string \| undefined`          | `FloorCanvasProps` (prop)                  |
| `onTableClick`      | callback                       | `FloorCanvasProps` (prop)                  |
| `onCanvasClick`     | callback                       | `FloorCanvasProps` (prop)                  |
| `onMouseMove`       | callback                       | `FloorCanvasProps` (prop)                  |
| `updatePanBy`       | `(deltaX, deltaY) => void`     | `FloorCanvasProps` (prop)                  |
| `onDoubleTap`       | `(e) => void`                  | `FloorCanvasProps` (prop)                  |
| `zoomIn`            | `() => void`                   | `FloorCanvasProps` (prop)                  |
| `setZoom`           | `(newScale) => void`           | `FloorCanvasProps` (prop)                  |

**Stage configuration:**

```tsx
useStrictMode(true);
```

The `useStrictMode` call from react-konva enables strict mode for the Konva canvas (not to be confused with React
StrictMode). It helps catch rendering issues during development.

Stage dimensions are driven entirely by `containerSize` — no hardcoded widths. The Stage only renders when
`containerSize.width > 0 && containerSize.height > 0` to avoid zero-dimension rendering.

**Drag-viewport conflict gating:**

```tsx
<Stage
    draggable={!isTableDragging && !previewMode}
    ...
/>
```

The Stage's `draggable` prop is set to `false` while a table drag is in progress (`isTableDragging === true`) **or**when
preview mode is active (`previewMode === true`). This prevents the Stage pan from competing with table drag events, and
disables all Stage interaction during preview. When a table drag starts, `FloorCanvas.handleTableDragStart` sets
`isTableDragging = true` and directly mutates `stageRef.current.draggable(false)` to ensure the Konva node is
non-draggable. On table drag end, `TableShape` fires `onDragEnd`, and `FloorCanvas` is notified (via the table drag end
callback) to restore Stage `draggable` to `true`.  
The dual mechanism (React prop + direct Konva node mutation) ensures the Stage responds immediately without waiting for
the next render cycle.

**Selection wiring:**

```tsx
<Stage
    onClick={(e) => {
        onCanvasClick?.(e as unknown as {target: EventTarget; currentTarget: EventTarget});
    }}
    onTap={(e) => {
        onCanvasClick?.(e as unknown as {target: EventTarget; currentTarget: EventTarget});
    }}
    {/* ... other props ... */}
/>
```

Both `onClick` and `onTap` fire on the Stage level so clicking the empty background deselects the current table. The
`onCanvasClick` handler checks `e.target === e.currentTarget` to distinguish stage background from children (table
shapes).

**Cursor feedback (five-state):**

```tsx
const cursorStyle = isDragging || isRightDragging ? 'grabbing' : isTableDragging ? 'default' : previewMode ? 'default' : 'grab';
```

- `grab` — idle state, Stage can be panned (Konva drag or right-click drag)
- `grabbing` — Stage is actively being panned (left-drag or right-drag)
- `default` — table is being dragged (Stage interaction is suppressed)
- `default` — preview mode (Stage is non-interactive, cursor is default)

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

This runs on every viewport change (zoom, pan, resize) so `FloorEditorPage.handlePlaceTable` can read current viewport
state for placement calculations.

### Preview Mode

Preview mode provides a read-only view of the floor layout, hiding all editor chrome. It is designed to show what staff
will see during operations.

**Activation:** Click the eye icon (`VisibilityIcon`) in the top toolbar.

**Deactivation:** Click the exit button (`VisibilityOffIcon` with "Exit preview mode" label) or press the `Escape` key.

**Effects when active:**

| Component        | Behavior                                                                |
|------------------|-------------------------------------------------------------------------|
| Top Toolbar      | Minimal layout — only floor name (centered text) + exit button          |
| LibrarySidebar   | Hidden (`!isPreviewMode` guards rendering)                              |
| PropertiesPanel  | Hidden (`!isPreviewMode` guards rendering)                              |
| FloorCanvas      | Stage `draggable={false}`, cursor is `default`, no pan/zoom interaction |
| TableLayer       | Selection highlight is hidden (`previewMode` prop suppresses it)        |
| TableShape       | Tables are not draggable in preview mode                                |
| Selection system | No table selection — tables are display-only                            |

**Implementation notes:**

- `isPreviewMode` state is managed in `FloorEditorPage` and passed as a prop to all affected components
- `FloorEditorTopBar` renders a completely different JSX subtree when `isPreviewMode` is true
- The `previewMode` prop is passed through `FloorCanvas` → `TableLayer` → `TableShape` to suppress draggability and
  the selection highlight (unless `tableClickable` is set)
- `previewMode` + `tableClickable` is the event-floor operational mode (see [Event Floor](event-floor.md)); it opts a
  selected table back into the high-visibility red ring and pulsing overlay. Without `tableClickable`, preview mode
  hides selection entirely — it never shows the red pulse.
- An `Escape` key listener is registered on `window` when preview mode is active

---

### `LibrarySidebar`

| Property  | Value                                                                                                           |
|-----------|-----------------------------------------------------------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/LibrarySidebar.tsx`                                                         |
| **Props** | `LibrarySidebarProps` — `{ floorMapId: string \| undefined; onPlaceTable: (params: PlaceTableParams) => void }` |

**Purpose:** A 180px fixed-width MUI sidebar on the left of the canvas. Restructured with 3 collapsible sections: *
*Tools**, **Tables & Seating**, and **Venue Features**. Each section has a clickable header with `▶`/`▼` arrow icons for
expand/collapse.

**Collapsible sections:**

| Section              | State     | Contents                                                                  |
|----------------------|-----------|---------------------------------------------------------------------------|
| **Tools**            | Collapsed | Select (active, gray bullet), Draw (placeholder, dimmed)                  |
| **Tables & Seating** | Expanded  | 4 table templates (Round, Square, Rectangle, VIP Booth) with SVG previews |
| **Venue Features**   | Collapsed | 7 placeholder items (locked, "coming soon" label)                         |
| **Basic Shapes**     | Expanded  | 5 items (Rectangle, Circle, Line, Arrow, Diamond) — locked, "coming soon" |

**Section collapse behavior:**

- Clicking a section header toggles `toolsExpanded`, `tablesExpanded`, or `venueExpanded` state independently
- Expanded: arrow points down (`▼` — `ExpandMoreIcon`)
- Collapsed: arrow points right (`▶` — `ChevronRightIcon`)
- Sections are separated by a 1px divider line

**Tools section (collapsed by default):**

- **Select** — indicated by a gray dot with default text; active by default in the canvas
- **Draw** — placeholder text, dimmed with `color: 'text.disabled'` and `opacity: 0.5`

**Tables & Seating section (expanded by default):**

| Index | Label     | Shape       | Default Capacity | Inline SVG Preview                   |
|-------|-----------|-------------|------------------|--------------------------------------|
| 0     | Round     | `round`     | 4                | Circle, gray fill, gray stroke       |
| 1     | Square    | `square`    | 4                | Rect, gray fill, gray stroke         |
| 2     | Rectangle | `rectangle` | 6                | Wider Rect, gray fill, gray stroke   |
| 3     | VIP Booth | `vip_booth` | 4                | Rounded Rect, gray fill, gray stroke |

**Venue Features section (collapsed by default):**

| # | Feature    | Display                                 |
|---|------------|-----------------------------------------|
| 1 | Pool       | Lock icon + dimmed text + "coming soon" |
| 2 | Palm Tree  | Lock icon + dimmed text + "coming soon" |
| 3 | Stage      | Lock icon + dimmed text + "coming soon" |
| 4 | DJ Booth   | Lock icon + dimmed text + "coming soon" |
| 5 | Bar        | Lock icon + dimmed text + "coming soon" |
| 6 | Fountain   | Lock icon + dimmed text + "coming soon" |
| 7 | Decoration | Lock icon + dimmed text + "coming soon" |

All venue features are placeholder items — rendered with a `LockIcon`, `opacity: 0.5`, and "coming soon" label. They are
not interactive.

**Basic Shapes section (expanded by default):**

| # | Shape     | Display                                 |
|---|-----------|-----------------------------------------|
| 1 | Rectangle | Lock icon + dimmed text + "coming soon" |
| 2 | Circle    | Lock icon + dimmed text + "coming soon" |
| 3 | Line      | Lock icon + dimmed text + "coming soon" |
| 4 | Arrow     | Lock icon + dimmed text + "coming soon" |
| 5 | Diamond   | Lock icon + dimmed text + "coming soon" |

All Basic Shapes are placeholder items — rendered with a `LockIcon`, `opacity: 0.5`, and "coming soon" label. They are
not interactive.

**Disabled state:**

```tsx
...
(disabled && {
    opacity: 0.4,
    pointerEvents: 'none',
})
```

When `floorMapId` is `undefined`, the entire sidebar is dimmed and non-interactive — table placement requires an active
floor map.

**Click-to-place flow:**

1. User clicks a `ButtonBase` item in the Tables & Seating section
2. `handleClick` calls `onPlaceTable` with the template's shape, capacity, width, height
3. `FloorEditorPage.handlePlaceTable` computes viewport center via `getViewportCenter`, snaps to grid via `snapToGrid`,
   clamps to room bounds via `clampToRoomBounds`, generates an auto-incrementing label, and calls`useCreateTable.mutate`

**Inline SVG previews:**
Each table item renders an inline SVG (24×24px, gray fill) matching the table shape. SVGs use `aria-hidden="true"` since
they are purely decorative. Sidebar previews keep their compact gray seating hint; placed canvas table bodies render
with opaque neutral fills and status-specific strokes.

---

### `GridLayer`

| Property  | Value                                                                                                      |
|-----------|------------------------------------------------------------------------------------------------------------|
| **Path**  | `src/modules/floorEditor/components/GridLayer.tsx                                                          |
| **Props** | `GridLayerProps` — `{ showGrid: boolean; roomWidth: number; roomHeight: number; backgroundColor: string; gridStep?: number }` |

**Purpose:** Renders the dot grid as a single `<Shape>` with an imperative `sceneFunc`, a dashed room boundary `<Rect>`,
and a background fill `<Rect>`. This is a performance-critical decision — a single batched canvas drawing for all dots
avoids creating hundreds of React components. Room dimensions and background color are now dynamic, driven by the active
floor map's `canvasWidth`, `canvasHeight`, and `backgroundColor` fields.

**Rendering behavior:**

- Always renders a background `<Rect>` using the `backgroundColor` prop, filling the room area
- When `showGrid` is `false`, renders only the background `<Rect>` (no grid dots, no room boundary)
- When `showGrid` is `true`, renders a background `<Rect>` + dashed room boundary `<Rect>` + a single `<Shape>` (dot
  grid)
- All elements have `listening={false}` (no pointer events — purely decorative)

**sceneFunc implementation:**

```typescript
function drawGrid(context: Konva.Context, roomWidth: number, roomHeight: number, gridStep: number): void {
    context.beginPath();

    for (let x = 0; x < roomWidth; x += gridStep) {
        for (let y = 0; y < roomHeight; y += gridStep) {
            context.moveTo(x, y);
            context.arc(x, y, GRID_DOT_RADIUS, 0, Math.PI * 2);
        }
    }

    context.fillStyle = GRID_DOT_COLOR;
    context.fill();
}
```

The grid loops from `(0, 0)` to `(roomWidth, roomHeight)`, bounding dots strictly within the room area. Dot spacing
follows the `gridStep` prop (which matches the floor map's snap grid step; falls back to 20px if omitted, clamped to a
4px visual minimum so small snap values don't overlap the 3px cross half-arms). The
`sceneFunc` is wrapped in `useCallback` with `[roomWidth, roomHeight, gridStep]` dependencies — it re-creates when room
dimensions or grid step change via the Properties Panel.

---

### `useCanvasZoom`

| Property   | Value                                                                                                                                                                                 |
|------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Path**   | `src/modules/floorEditor/hooks/useCanvasZoom.ts                                                                                                                                       |
| **Params** | `stageRef: React.RefObject<Konva.Stage \| null>`, `panBoundsConfig?: PanBoundsConfig`, `containerSize?: {width: number; height: number}`, `roomWidth?: number`, `roomHeight?: number` |

**Purpose:** Provides pointer-anchored mouse wheel zoom and drag-to-pan for the Konva Stage. When `panBoundsConfig` and
`containerSize` are provided, the pan position is clamped so the room boundary stays visible.

**Returns:**

```typescript
type UseCanvasZoomReturn = {
    scale: number;
    position: CanvasPosition;
    handleWheel: (event: WheelEvent) => void;
    handleDragEnd: (event: DragEvent) => void;
    handleDragStart: () => void;
    isDragging: boolean;
    zoomIn: () => void;
    zoomOut: () => void;
    fitToScreen: () => void;
    setZoom: (newScale: number) => void;
    relativeZoom: number;
    /** Direct position update by delta (screen pixels). Position clamped to panBoundsConfig.
     *  Used by right-click drag and programmatic controls (zoom buttons). */
    updatePanBy: (deltaX: number, deltaY: number) => void;
    /** Shared mutable transform state — single source of truth during gestures.
     *  Touch handlers write directly to this ref (no React state batching). */
    transformRef: React.MutableRefObject<TransformState>;
    /** Sync transformRef to React state. Called on gesture boundaries (touch end, wheel end, drag end). */
    commitTransform: () => void;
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

**Auto-fit on initial load:**
When the hook first mounts and `containerSize`, `roomWidth`, and `roomHeight` become available, the room is
automatically centered and fitted to the viewport. The scale is calculated via `fitToScreen()` logic, called
automatically via `useEffect`:

```typescript
const fittedScale = Math.min(containerSize.width / roomWidth, containerSize.height / roomHeight) * 0.9;
```

The fitted scale is stored in `autoFitScaleRef` for relative zoom calculations. This auto-fit fires once via a
`hasAutoFittedRef` guard (prevents double-fire in StrictMode).

**`updatePanBy` — programmatic pan:**

```typescript
const updatePanBy = useCallback((deltaX: number, deltaY: number) => {
    setCanvasState((prev) => {
        const newPosition: CanvasPosition = {
            x: prev.position.x + deltaX,
            y: prev.position.y + deltaY,
        };

        if (panBoundsConfig && containerSize && containerSize.width > 0 && containerSize.height > 0) {
            const clamped = clampPanBounds({
                position: newPosition,
                scale: prev.scale,
                containerWidth: containerSize.width,
                containerHeight: containerSize.height,
                roomWidth: panBoundsConfig.roomWidth,
                roomHeight: panBoundsConfig.roomHeight,
                padding: panBoundsConfig.padding,
            });
            return {scale: prev.scale, position: clamped};
        }

        return {scale: prev.scale, position: newPosition};
    });
}, [panBoundsConfig, containerSize]);
```

Moves the viewport position by a delta in screen pixels. Unlike `fitToScreen` or `setZoom`, this is an **incremental**
operation — it adds to the existing position rather than computing an absolute value. Delta values are clamped to
`panBoundsConfig` boundaries when configured.

Used by:

- **Programmatic zoom buttons** — Zoom In/Out/Fit in toolbar
- **Right-click drag** — delta from `mousemove` screen position differences

> **Note:** Touch gestures no longer use `updatePanBy`. Touch handlers in `FloorCanvas.tsx` write directly to
> `transformRef.current` and call `commitTransform()` on gesture end. This bypasses React state batching for 60fps
> gesture performance.

**Drag behavior:**

- Leverages Konva's built-in `draggable` on the Stage
- `onDragStart`/`onDragEnd` sync the position back to local state and toggle the grab cursor
- On `onDragEnd`, the position is clamped through `clampPanBounds` before being written to state
- **No inertia** — Konva's default drag inertia is disabled; map stops immediately when drag ends

---

### `useContainerSize`

| Property  | Value                                              |
|-----------|----------------------------------------------------|
| **Path**  | `src/modules/floorEditor/hooks/useContainerSize.ts |
| **Param** | None (no parameters — returns a callback ref)      |

**Purpose:** Tracks the pixel width and height of a container element using `ResizeObserver` via a callback ref pattern.

**Returns:** `ContainerSize & {ref: React.RefCallback<HTMLDivElement>}` —
`{width: number, height: number, ref: React.RefCallback<HTMLDivElement>}`

```typescript
export function useContainerSize(): ContainerSize & {ref: React.RefCallback<HTMLDivElement>} {
    const [size, setSize] = useState<ContainerSize>({width: 0, height: 0});
    const observerRef = useRef<ResizeObserver | null>(null);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            observerRef.current?.disconnect();
        };
    }, []);

    const ref = useCallback((element: HTMLDivElement | null) => {
        // Clean up old observer when element changes or unmounts
        if (observerRef.current) {
            observerRef.current.disconnect();
            observerRef.current = null;
        }

        // Set up new observer on the new element
        if (element) {
            const observer = new ResizeObserver((entries) => {
                const entry = entries[0];
                if (entry) {
                    const {width, height} = entry.contentRect;
                    setSize((prev) => {
                        // Avoid unnecessary re-renders when size hasn't changed
                        if (prev.width === width && prev.height === height) return prev;
                        return {width, height};
                    });
                }
            });
            observer.observe(element);
            observerRef.current = observer;
        }
    }, []);

    return {width: size.width, height: size.height, ref};
}
```

**Key behaviors:**

- No parameter required — hook provides its own callback ref via the return value
- Returns `{width, height, ref}` — the `ref` callback is attached to the container element via JSX `ref` attribute
- Uses `useRef` for the observer and `useEffect` for cleanup on unmount
- Uses `useCallback` for the ref function — stable reference, no re-renders from parent
- Equality check (`prev.width === width && prev.height === height`) avoids unnecessary re-renders when size hasn't
  changed
- Initial state is `{width: 0, height: 0}` — forces the Stage to wait for the first ResizeObserver callback before
  rendering

---

## Zoom & Pan Behavior

### Desktop

| Behavior                   | Implementation                                                                         |
|----------------------------|----------------------------------------------------------------------------------------|
| **Zoom trigger**           | Mouse wheel (`onWheel` on Stage)                                                       |
| **Zoom anchor**            | Pointer position — zoom stays centered under cursor                                    |
| **Direction**              | Scroll up = zoom in, scroll down = zoom out                                            |
| **Factor**                 | Exponential: `ZOOM_FACTOR = 0.9` per step                                              |
| **Zoom in**                | `newScale = Math.min(prevScale / 0.9, 2.0)`                                            |
| **Zoom out**               | `newScale = Math.max(prevScale * 0.9, 0.1)`                                            |
| **Clamp range**            | `[0.1 — 2.0]` (10% to 200%)                                                            |
| **Pan (left-drag)**        | Konva built-in `draggable` on Stage                                                    |
| **Pan (right-click drag)** | Native `mousedown`/`mousemove`/`mouseup` on container; delta applied via `updatePanBy` |
| **Bounded pan**            | `clampPanBounds` on wheel zoom and drag end                                            |
| **Centering**              | When room fits viewport, position auto-centers                                         |
| **Cursor**                 | `grab` (idle) → `grabbing` (any drag active) → `default` (table drag/preview)          |
| **Inertia**                | None — Konva drag inertia disabled; map stops dead on release                          |

### Mobile (Touch)

| Behavior                               | Implementation                                                                                                                                                                                     |
|----------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Pan (one-finger)**                   | Native `touchstart`/`touchmove`/`touchend` on container. Delta applied directly to `transformRef.current.x/y` (bypasses React state for 60fps). `passive: false` to `preventDefault()`             |
| **Zoom + pan (two-finger pinch)**      | Simultaneous scale + translation. Midpoint delta applied as screen-space pan first, then cumulative scale anchored at midpoint. Both operations update every frame in a single gesture              |
| **Zoom in/out toggle (double-tap)**    | Timestamp comparison (<300ms) detects double-tap. Toggles between current zoom and auto-fit baseline. Finger-anchored at tap position. No programmatic animation — instant commit                   |
| **Gesture conflict prevention**        | `stage.draggable(false)` set on `touchstart`, restored to `true` on `touchend`. Prevents Konva built-in drag from fighting custom touch handlers                                                    |
| **Clamping**                           | No mid-gesture clamping. `clampAndCommit()` called only at gesture end (all fingers up). Keeps finger anchor stable during pinch                                                                    |
| **2→1 finger transition**              | When one finger lifts during pinch, remaining finger continues panning seamlessly. No interruption                                                                                                  |
| **Inertia**                            | None — no velocity tracking, no RAF deceleration, no momentum. Map stops dead on finger lift                                                                                                       |
| **Prevention**                         | `touch-action: none` on container CSS. `e.preventDefault()` on `touchmove` during active gestures                                                                                                  |
| **Event system**                       | Native DOM listeners attached/detached via `useEffect`. Gesture state stored in `useRef` (stable object, avoids re-attaching listeners)                                                            |

### Container-Level Constraints

The canvas container applies `touch-action: none` and `overflow: hidden` so browser-native scroll and zoom gestures
do not interfere with canvas interaction. Native DOM event listeners are attached to the container element in a
`useEffect` with cleanup.

```
Container Box
  touchAction: 'none'    ← CSS property, prevents browser from handling touch gestures
  overflow: 'hidden'     ← prevents scrollbar layout shifts
  ├── touchstart         ← passive: false, set stage.draggable(false), start pan/pinch/double-tap detection
  ├── touchmove          ← passive: false, apply pan delta or pinch-zoom-and-pan
  ├── touchend           ← clampAndCommit(), restore stage.draggable(true), handle 2→1 finger transition
  ├── mousedown          ← button: 2 detection for right-click drag
  ├── mousemove          ← apply right-click drag delta
  ├── contextmenu        ← preventDefault() to suppress browser context menu
  └── (window) mouseup   ← end right-click drag
```

---

### Bounded Panning

The canvas has **bounded panning** — the viewport cannot pan so far that the room area leaves the visible area. Two
mechanisms enforce this:

1. **`clampPanBounds`** — called after every wheel zoom (`handleWheel`) and every Stage drag end (`handleDragEnd`). It
   takes the current or new position, scale, container dimensions, and room parameters (`ROOM_WIDTH`, `ROOM_HEIGHT`,
   `ROOM_BOUNDARY_PADDING`), then clamps the position so the room stays within the padded viewport.

2. **Auto-centering** — when the room area is smaller than the viewport (e.g., at high zoom-out or on large screens),
   `clampPanBounds` centers the room within the viewport instead of clamping to edges:

```typescript
const clampedX = minX >= maxX
    ? (containerWidth - roomWidth * scale) / 2
    : Math.max(minX, Math.min(maxX, position.x));
```

**`panBoundsConfig`:**
A `PanBoundsConfig` object is derived once in `FloorEditorPage` (via `useMemo`) and passed down through `FloorCanvas`,
`TableLayer`, and `TableShape`:

| Property     | Source                       | Description                     |
|--------------|------------------------------|---------------------------------|
| `roomWidth`  | `ROOM_WIDTH` (1200)          | Room area width                 |
| `roomHeight` | `ROOM_HEIGHT` (800)          | Room area height                |
| `padding`    | `ROOM_BOUNDARY_PADDING` (50) | Min distance from viewport edge |

Both the `handleWheel` and `handleDragEnd` callbacks in `useCanvasZoom` clamp the position via `clampPanBounds` when a
`panBoundsConfig` is provided and `containerSize` is available.

---

## Touch & Gesture Interaction

The canvas supports touch-based navigation via native DOM event listeners attached to the canvas container. These run
outside Konva's event system to avoid interference with Konva's pointer event handling.

Touch handlers **write directly to `transformRef.current`** (mutates in place) for 60fps gesture performance. React
state is only synced at gesture boundaries via `commitTransform()`.

### Gesture State Management

Gesture state is stored in a single `useRef` object (`gestureRef`) inside `FloorCanvas.tsx`:

```typescript
const gestureRef = useRef({
    isPanning: false,
    isPinching: false,
    lastTouchX: 0,
    lastTouchY: 0,
    initialPinchDistance: 0,
    initialPinchScale: 1,
    initialPinchX: 0,
    initialPinchY: 0,
    lastPinchMidX: 0,
    lastPinchMidY: 0,
    lastTapTime: 0,
    lastTapX: 0,
    lastTapY: 0,
});
```

This ref is never reassigned — only its properties mutate. Callbacks close over `gestureRef.current` (stable identity)
so DOM listeners never need re-attaching. Unlike the previous design, there are **no callback refs** — the handlers
mutate `transformRef.current` directly instead of calling prop callbacks.

### Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| **`stage.draggable(false)` on touchstart** | Prevents Konva built-in drag + custom touch handlers from fighting each other. Restored to `true` on touchend |
| **Cumulative pinch (initial state snapshot)** | Distance ratio computed against initial distance from touchstart — no per-frame error accumulation. Scale is stable, never drifts |
| **Midpoint delta as translation** | Before each zoom frame, the midpoint movement (Δ screen pixels) is applied as a screen-space translation. Gives 1:1 finger tracking |
| **No mid-gesture clamping** | `clampAndCommit()` runs only at gesture end. Clamping mid-gesture would shift the finger anchor and break zoom tracking |
| **No inertia** | Velocity tracking, RAF deceleration, and momentum removed entirely. Map stops dead on finger lift. User explicitly rejected inertia |
| **No programmatic animation** | Double-tap zoom and fit-to-screen commit instantly — no spring or easing animations |

### Gesture Details

**One-finger touch pan:**

```
touchstart (1 touch)
  → set isPanning = true, isPinching = false
  → store lastTouchX/Y
  → detect double-tap (timestamp check)

touchmove (1 touch)
  → e.preventDefault()
  → compute deltaX/Y from lastTouchX/Y
  → transformRef.current.x += deltaX; y += deltaY
  → applyTransform() — writes to Konva Stage directly
  → update lastTouchX/Y

touchend (0 touches)
  → clampAndCommit() — clamps position to bounds, syncs to React state
  → stageRef.current.draggable(true) — re-enable Konva drag
  → reset isPanning/isPinching
```

**Two-finger pinch (simultaneous zoom + pan):**

```
touchstart (2 touches)
  → set isPinching = true, isPanning = false
  → store initialPinchDistance, initialPinchScale/X/Y (cumulative baseline)
  → store lastPinchMidX/Y (for delta tracking)

touchmove (2 touches)
  → e.preventDefault()
  → calculate current midpoint (midX, midY) and finger distance
  → STEP 1 — PAN: apply midpoint delta as screen-space translation
      panX = midX - lastPinchMidX
      panY = midY - lastPinchMidY
      pannedX = transform.x + panX
      pannedY = transform.y + panY
  → STEP 2 — SCALE: compute cumulative ratio
      ratio = currentDistance / initialPinchDistance
      newScale = clamp(initialPinchScale * ratio, [MIN_ZOOM, MAX_ZOOM])
  → STEP 3 — ANCHOR: compute world point at midpoint using current post-pan transform
      worldX = (midX - pannedX) / currentScale
      worldY = (midY - pannedY) / currentScale
  → STEP 4 — APPLY: position so world point stays at screen midpoint at new scale
      transformRef.current = {x: midX - worldX * newScale, y: midY - worldY * newScale, scale: newScale}
  → applyTransform()
  → update lastPinchMidX/Y for next frame

touchend (2→1 transition)
  → isPinching = false, isPanning = true
  → store remaining finger position as lastTouchX/Y
  → remaining finger continues panning

touchend (0 touches)
  → clampAndCommit()
  → stageRef.current.draggable(true)
  → reset flags
```

> **Why this works:** Pan and zoom are not separate phases. Both midpoint delta (pan) and distance ratio (zoom) are
> computed from the same touch positions every frame. The midpoint delta ensures the map follows finger movement 1:1,
> while the cumulative ratio provides drift-free scale changes. No finger lift needed between pan and zoom.

**Double-tap zoom toggle:**

```
touchstart (1 touch, second within 300ms)
  → verify tap is on Stage background (elementFromPoint — misses tables)
  → compare current scale against autoFitScale × 1.3
  → if zoomed in → zoom out to auto-fit level
  → if not zoomed in → zoom in by DOUBLE_TAP_ZOOM_IN_FACTOR (1.8×)
  → finger-anchored at tap position: compute world point at tap, position at new scale
  → clampAndCommit() — instant, no animation
  → reset lastTapTime to 0 (prevents re-trigger)
```

### Right-Click Drag Pan

Desktop right-click drag provides an alternative pan mechanism when the Konva Stage `draggable` might be disabled
(e.g., during table interaction or in `tableClickable` mode). It uses native mouse events with `e.button === 2`
detection. Unlike touch handlers, right-click drag uses `updatePanBy` from `useCanvasZoom` (goes through React state
batching, acceptable for desktop performance):

```
mousedown (button: 2)
  → e.preventDefault()
  → set isRightDragging = true
  → store mouse position

mousemove (while right-dragging)
  → compute delta from previous position
  → updatePanBy(deltaX, deltaY)
  → update lastMousePos

mouseup
  → set isRightDragging = false

contextmenu
  → e.preventDefault() → suppress browser context menu
```

### Event Cleanup

All native DOM listeners are attached in a single `useEffect` with proper cleanup:

```typescript
useEffect(() => {
    const container = localContainerRef.current;
    if (!container) return;

    container.addEventListener('touchstart', handleTouchStart, {passive: false});
    container.addEventListener('touchmove', handleTouchMove, {passive: false});
    container.addEventListener('touchend', handleTouchEnd);

    return () => {
        container.removeEventListener('touchstart', handleTouchStart);
        container.removeEventListener('touchmove', handleTouchMove);
        container.removeEventListener('touchend', handleTouchEnd);
    };
}, [handleTouchStart, handleTouchMove, handleTouchEnd]);
```

Right-click drag listeners use the same cleanup pattern with `mousedown`/`mousemove`/`contextmenu`/`mouseup`. The
`mouseup` listener is attached to `window` to ensure the drag ends even if the mouse leaves the canvas area.

---

## Grid Specification

| Parameter         | Value                       | Notes                                              |
|-------------------|-----------------------------|----------------------------------------------------|
| `GRID_SPACING`    | Dynamic (from `gridStep`)   | Dot spacing matches floor map's snap grid step; defaults to 20px; visual minimum 4px |
| `ROOM_WIDTH`      | `1200` px                   | Room area width                   |
| `ROOM_HEIGHT`     | `800` px                    | Room area height                  |
| **Total dots**    | Variable                    | `(roomWidth/gridStep + 1) × (roomHeight/gridStep + 1)` |
| `GRID_DOT_RADIUS` | `1.5` px                    | Small, subtle dots                |
| `GRID_DOT_COLOR`  | `rgba(255, 255, 255, 0.06)` | Near-invisible on dark background |

The grid is bounded to the room area `(0, 0)` to `(1200, 800)`. The grid origin is at the room's top-left corner
`(0, 0)`, unlike the previous implementation where the grid was centered on `(0, 0)` with ±2000px extent.

### Room Boundary

A dashed white `<Rect>` is rendered behind the dot grid (same Layer, lower z-order) to visually demarcate the room area:

| Parameter                  | Value                       | Notes                                      |
|----------------------------|-----------------------------|--------------------------------------------|
| `ROOM_BORDER_COLOR`        | `rgba(255, 255, 255, 0.15)` | Subtle dashed border                       |
| `ROOM_BORDER_DASH`         | `[10, 10]`                  | Dashed line pattern                        |
| `ROOM_BORDER_STROKE_WIDTH` | `2`                         | Border thickness                           |
| `ROOM_BOUNDARY_PADDING`    | `50` px                     | Min distance from viewport edge during pan |

The boundary rect spans from `(0, 0)` to `(1200, 800)` matching `ROOM_WIDTH` × `ROOM_HEIGHT`. Like the grid dots, it is
`listening={false}` (no pointer events).

---

## Performance Notes

### Single Shape Batching

The most critical performance decision: **all grid dots are drawn in a single `<Shape>` using imperative canvas API.**

**Why this matters:**

- Rendering hundreds of individual `<Circle>` components would create hundreds of React fibers, Konva nodes, and canvas
  draw calls
- A single `<Shape>` with `sceneFunc` issues **one** `beginPath()`, many `arc()` calls, and **one** `fill()` — all in
  native canvas, no React reconciliation
- The Shape's `listening={false}` skips all pointer event registration on grid dots

### UseCallback Stability

```typescript
const sceneFunc = useCallback(
    (context: Konva.Context): void => {
        drawGrid(context, roomWidth, roomHeight, gridStep);
    },
    [roomWidth, roomHeight, gridStep]
);
```

The dependency array ensures `sceneFunc` re-creates when room dimensions or grid step change. This prevents React from
re-creating the Konva Shape on every parent re-render while keeping the grid in sync with the floor map settings.

### Container Overflow

The container `<Box>` has `overflow: hidden` to prevent scrollbar layout shifts from triggering resize loops.

---

## Dependencies

| Package       | Version   | Purpose                  |
|---------------|-----------|--------------------------|
| `konva`       | `^10.3.0` | Canvas rendering engine  |
| `react-konva` | `^19.2.4` | React bindings for Konva |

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

// ── Pan Bounds Configuration ──
interface PanBoundsConfig {
    roomWidth: number;
    roomHeight: number;
    padding: number;
}

// Status Color Mapping
interface StatusColors {
    free: {fill: string; stroke: string; text: string};
    reserved: {fill: string; stroke: string; text: string};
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
    onPlaceTable: (params: PlaceTableParams) => void;
}

// Component Props
interface FloorCanvasProps {
    eventId: string;
    floorMapId?: string | null;
    showGrid?: boolean;
    previewMode?: boolean;
    tableClickable?: boolean;
    backgroundColor?: string;
    canvasViewportRef: React.RefObject<CanvasViewportRef>;
    gridStep: number;
    selectedTableId?: string;
    onTableClick?: (tableId: string) => void;
    onCanvasClick?: (e: {target: EventTarget; currentTarget: EventTarget}) => void;
    onMouseMove?: (pos: CursorPosition) => void;
    onFloorMapChange?: () => void;
    panBoundsConfig: PanBoundsConfig;
    roomWidth: number;
    roomHeight: number;
    stageRef: React.RefObject<Konva.Stage | null>;
    canvasContainerRef: React.RefCallback<HTMLDivElement>;
    containerWidth: number;
    containerHeight: number;
    scale: number;
    position: CanvasPosition;
    handleWheel: (e: KonvaWheelEvent) => void;
    handleDragEnd: (e: KonvaDragEvent) => void;
    handleDragStart: (e: KonvaDragEvent) => void;
    isDragging: boolean;
    /** Fired when a double-tap is detected on the Stage background */
    onDoubleTap?: (e: {target: EventTarget; currentTarget: EventTarget}) => void;
    /** Direct position update by delta (used by touch pan + right-click drag) */
    updatePanBy?: (deltaX: number, deltaY: number) => void;
    /** Zoom in by a step (used by double-tap) */
    zoomIn?: () => void;
    /** Set zoom to an exact scale value (used by pinch zoom) */
    setZoom?: (newScale: number) => void;
}

interface TableLayerProps {
    floorMapId: string;
    gridStep: number;
    selectedTableId?: string;
    onTableClick?: (tableId: string) => void;
    onTableDragStart?: (tableId: string) => void;
    panBoundsConfig: PanBoundsConfig;
}

interface TableShapeProps {
    table: Pick<Table, 'id' | 'label' | 'shape' | 'status' | 'positionX' | 'positionY' | 'width' | 'height' | 'rotation' | 'capacity'>;
    gridStep: number;
    isSelected?: boolean;
    onTableClick?: (tableId: string) => void;
    onDragEnd?: (tableId: string, x: number, y: number) => void;
    onDragStart?: (tableId: string) => void;
    panBoundsConfig: PanBoundsConfig;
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
                    └── Error → "Failed to load table data" text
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

Historical design document: [`docs/architecture/floor-plan-editor.md`](../architecture/floor-plan-editor.md) — see the scope note at the top of this page for which document is authoritative.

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
│   └── TableShape.tsx                # Single table as Konva Group, draggable with grid snap, static blue editor ring / red event-floor ring + pulsing body overlay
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
│   ├── FloorEditorPage.styles.ts     # Reserved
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

- [UI & Functional Specification](../architecture/floor-editor-spec.md) — canonical target-state spec
- [Floor Plan Editor (historical design)](../architecture/floor-plan-editor.md) — original design reference
- [Event Floor View](event-floor.md) — page-level behavior for the routed floor view
- [TanStack Query Hooks](tanstack-query-hooks.md) — data hooks for table rendering
- [Progress Tracker](../progress.md) — Phase 2 task status
