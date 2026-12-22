# Floor canvas: Components, state and types

> Build notes from the first version of the editor. Useful for the reasoning, but names and numbers can be out of
> date: check source. Current behaviour is in [Floor canvas](../floor-canvas.md).

## Original introduction

> Last verified: 2026-12-17 (selection-highlight mode split reconciled against `TableShape.tsx`)
>
> **Document scope:** this page describes **current implemented canvas behaviour**. For the target-state feature
> checklist use [UI & Functional Specification](../../architecture/floor-editor-spec.md);
> [Floor Plan Editor](../../archive/architecture/floor-plan-editor.md) is a historical design reference, not a second source of truth.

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
- `previewMode` + `tableClickable` is the event-floor operational mode (see [Event Floor](../event-floor.md)); it opts a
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
