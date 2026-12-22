# Floor Plan Editor — Spec

> Production-grade interactive floor plan editor for venue table management.
> Built with react-konva + MUI 9 dark theme.
> Full feature scope — not an MVP.
>
> **Document scope (2026-11-21 audit):** this is the **original design document**, kept for rationale and terminology.
> It is not the implementation source of truth. Use [UI & Functional Specification](../../architecture/floor-editor-spec.md) for the
> target-state checklist and [Floor Canvas](../../pages/floor-canvas.md) for current behaviour.
> **2026-11-27 alignment:** only the guest phone wording/validation note in §View Mode was updated to match the shipped
> shared dialog (`Phone Number`, blank → `null`, no format validation); all other original design detail remains historical.

---

## 1. Technology Stack

| Layer          | Technology                         | Purpose                                                         |
|----------------|------------------------------------|-----------------------------------------------------------------|
| Canvas         | react-konva + konva                | Interactive 2D canvas with drag, select, transform, resize      |
| UI Shell       | MUI 9                              | Toolbar, panels, inputs, buttons, dialogs                       |
| State (local)  | React useState + useReducer        | Editor state: selection, tool mode, canvas viewport, undo stack |
| State (server) | TanStack Query                     | Table CRUD, floor map CRUD, persist layout                      |
| Data model     | Firestore `floor_maps/`, `tables/` | Named saved layouts, table positions, zone groupings            |
| Screen gate    | MUI `useMediaQuery`                | Block edit mode on viewports <1440px                            |

---

## 2. Two-Mode Architecture

### Edit Mode

Full interactive canvas with all editing tools. **Requires viewport width ≥1440px** (maps to ~15.6" laptop screen).

| Feature                           | Available |
|-----------------------------------|-----------|
| Drag from library to place tables | ✅         |
| Drag to move tables               | ✅         |
| Resize handles                    | ✅         |
| Selection (click, multi-select)   | ✅         |
| Delete tables                     | ✅         |
| Zone overlays                     | ✅         |
| Zoom (controls + mouse wheel)     | ✅         |
| Grid snap toggle                  | ✅         |
| Undo/redo                         | ✅         |
| Keyboard shortcuts                | ✅         |
| Save/publish floor maps           | ✅         |
| Properties panel                  | ✅         |

### View Mode

The active floor map — tables, zones (BAR, DJ, STAGE, DANCE FLOOR), everything set up in Edit Mode — rendered on an
interactive canvas. **Available on ALL screen sizes: mobile, tablet, laptop, desktop.** Staff use this as their daily
workspace to view table status and manage reservations at a glance.

| Feature                 | Available                                   |
|-------------------------|---------------------------------------------|
| View complete floor map | ✅ (all tables, zones, labels)               |
| Status color coding     | ✅ (free gray, reserved blue, occupied gold) |
| Tap a table             | ✅ (opens reservation form popup — see §6)   |
| Basic zoom              | ✅                                           |
| Edit the floor layout   | ❌ (switch to Edit Mode)                     |

### Mode Detection

```tsx
const isEditModeAllowed = useMediaQuery('(min-width:1440px)');
const [mode, setMode] = useState<'edit' | 'view'>('view');

// Attempt to enter edit mode
if (userClicksEdit && !isEditModeAllowed) {
    // Show BlockedDialog explaining min screen size requirement
    // Do NOT enter edit mode
}
```

If the user resizes below 1440px while in edit mode, show a persistent banner: "Screen too small — edits will be saved.
Please use a larger screen to continue editing."

---

### 2a. Floor Map Lifecycle — Events vs Venue Management

**Critical architectural rule: Floor maps are created at the VENUE level, not at the EVENT level.**

#### The Correct Flow

1. **Venue setup** (venue manager / admin):
    - Navigate to Venue Settings → Floor Maps
    - Click "Create Floor Map" → enters Edit Mode
    - Add tables, zones, labels — design the venue layout
    - Save and Publish the floor map (sets `activeMap: true`)

2. **Event creation** (manager):
    - Create a new event
    - Select an existing published floor map to assign to this event
    - The floor map is now linked to the event (read-only reference)

3. **Event operations** (staff: hostess, waiter, security):
    - Open the event → see the floor map in **View Mode**
    - Table statuses update live as reservations are made
    - Tap a table → create/view reservation (never edit the layout)

4. **Floor map updates** (venue manager, between events):
    - Edit the floor map in Edit Mode (separate from any event)
    - Republish → all events referencing that map see the updated layout

#### What This Changes

| Current (wrong)                                        | Correct                                                                 |
|--------------------------------------------------------|-------------------------------------------------------------------------|
| Auto-creates a default floor map when opening an event | Floor maps must be created manually in Venue Settings                   |
| Floor editor opens when you open an event              | Event page shows the floor in **View Mode** (read-only)                 |
| Edit Mode accessible from event page                   | Edit Mode is accessed from Venue Settings → Floor Maps                  |
| `useAutoCreateFloorMap` creates a stub map on the fly  | No auto-creation — if no floor map exists, show "No floor map assigned" |

#### Implementation Impact

- **Remove** `useAutoCreateFloorMap` auto-creation behavior (keep the hook for manual creation)
- **Add** "Floor Maps" section to Venue Settings page
- **Add** "Select Floor Map" dropdown to Event creation/edit form
- **Add** `floorMapId` field to the `events/` Firestore collection
- **Restrict** Edit Mode entry point to Venue Settings only (not from event page)
- **Event page** always opens in View Mode regardless of screen size
- **View Mode** shows a reservation popup on table tap (see §6)

> **Note**: For Phase 2 MVP, the current auto-create behavior is acceptable as a temporary development shortcut. The
> correct flow must be implemented before Phase 3 (Reservations).

---

## 3. Layout Structure (Edit Mode)

```
┌───────────────────────────────────────────────────────────────────────┐
│ ┌─────────┐  Top Bar — Venue name, map selector, save/publish etc.   │
├───┼─────────┴────────────────────────────────────────────────────────┤
│ L │              Canvas (react-konva)                                 │
│ i │   ┌──────────────────────────────────────────────────────┐       │
│ b │   │ Grid Layer (dot pattern)                             │       │
│   │   │ Table Layer (draggable shapes)                       │       │
│ S │   │   ┌────────┐  ┌────────┐  ┌──────────┐              │       │
│ i │   │   │ T1     │  │ T2     │  │ T3       │              │       │
│ d │   │   └────────┘  └────────┘  └──────────┘              │       │
│ e │   └──────────────────────────────────────────────────────┘       │
│   │                                                                  │
│ b │   Canvas Toolbar (future)                                        │
│ a │                                                                  │
│ r │                                                                  │
│   │                                                                  │
│ ( │                                                                  │
│ 1 │                                                                  │
│ 8 │                                                                  │
│ 0 │                                                                  │
│ ) │                                                                  │
├───┴──────────────────────────────────────────────────────────────────┤
│ Footer (future)                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 4. Component Tree

```
FloorEditorPage (mode gate: viewport check)
├── [Future] FloorEditorTopBar
│   ├── VenueBreadcrumb (Venue > Map)
│   ├── MapSelector (dropdown to switch between maps for this venue)
│   │   └── MapList (Friday Setup *, Saturday VIP, New Year's Eve...)
│   ├── ViewTabs (Edit | Live View) — Edit disabled if viewport <1440px
│   ├── TopActions
│   │   ├── SaveButton (flushes pending changes to Firestore)
│   │   ├── PublishButton (sets this map as activeMap: true)
│   │   └── NewMapButton (creates a new floor map for this venue)
│   └── ModeIndicator ("Edit Mode" or "View Mode" badge)
│
├── FloorEditorMain (flex row: sidebar | canvas)
│   ├── LibrarySidebar (180px, always rendered)
│   │   ├── Tables section
│   │   │   ├── LibraryItem (Round — click to place at viewport center)
│   │   │   ├── LibraryItem (Square)
│   │   │   ├── LibraryItem (Rectangle)
│   │   │   └── LibraryItem (VIP Booth)
│   │   └── [Future] Zones section
│   │       ├── LibraryItem (Bar area)
│   │       ├── LibraryItem (DJ Booth)
│   │       ├── LibraryItem (Stage)
│   │       └── LibraryItem (Dance Floor)
│   │
│   ├── FloorCanvas (flex: 1)
│   │   ├── Stage (zoomable via scaleX/scaleY, draggable for pan)
│   │   │   ├── Layer (Grid)
│   │   │   │   └── GridPattern (dot grid, 40px spacing)
│   │   │   └── Layer (Tables)
│   │   │       └── TableShape[] (draggable with grid snap, status colors)
│   │   └── [Future] CanvasToolbar (overlaid on canvas)
│   │       ├── ZoomControls ( - | 75% | + | Fit )
│   │       ├── GridToggle (on/off)
│   │       └── CoordinatesDisplay (mouse X, Y)
│   │
│   └── [Future] PropertiesPanel (right sidebar)
│       ├── MapInfo (map name, last saved timestamp)
│       ├── SelectionInfo
│       │   ├── LabelField (text input)
│       │   ├── CapacityField (number input)
│       │   ├── ShapeSelector (Round | Square | Rectangle | VIP Booth)
│       │   └── DeleteButton (removes table from map)
│       ├── TransformFields
│       │   ├── PositionX (number input)
│       │   ├── PositionY (number input)
│       │   ├── Width (number input — for rect shapes)
│       │   ├── Height (number input — for rect shapes)
│       │   └── Rotation (number input — degrees)
│       ├── StatusIndicator (read-only badge with color)
│       └── TonightPreview (availability timeline)
│
└── [Future] FloorEditorFooter
    ├── ZoomSlider (- 〇━━━━━━━━━ +)
    ├── ToolModeToggle (Select | Pan)
    ├── SnapToGrid (toggle with step indicator)
    ├── UndoButton / RedoButton
    └── MapStatus (draft | saved | published badge)
```

### View Mode Component Tree

When in View Mode:

- LibrarySidebar → hidden entirely
- PropertiesPanel → **replaced by TablePopup** (click/tap a table → popup overlay)
    - Shows: label, status, shape (capacity is in Properties Panel only)
    - "Create Reservation" button (opens reservation form)
    - If table is occupied/reserved: shows current reservation details
- Canvas → static (tables not draggable, no selection ring)
- CanvasToolbar → shows zoom + fit only (no grid/snap toggles)
- Footer → hidden (no editing tools)
- TopBar → shows map selector + view tabs + publish info

---

## 5. Canvas Structure (react-konva)

### Stage Setup

```tsx
<Stage
    width={canvasWidth}
    height={canvasHeight}
    scaleX={zoomLevel}
    scaleY={zoomLevel}
    draggable={toolMode === 'pan'}
    onWheel={handleWheelZoom}
    onMouseDown={handleStageClick}
    onTouchStart={handleStageClick}
>
```

### Layers (top to bottom in z-order, bottom to top in list)

| Layer        | Content                                             | Edit Mode     | View Mode      |
|--------------|-----------------------------------------------------|---------------|----------------|
| Grid         | Dot/line grid pattern at map.gridStep interval      | ✅             | ✅ (if enabled) |
| Zones        | Colored dashed rectangles (BAR, STAGE, DANCE FLOOR) | ✅             | ✅              |
| Tables       | Draggable table shapes — Circle/Rect variants       | ✅ (draggable) | ✅ (static)     |
| Selection    | Gold ring + resize handles on active table          | ✅             | ❌              |
| Drag Preview | Ghost shape while dragging from library             | ✅             | ❌              |

### Table Shapes

Each table is a `Group`:

```
Group
  ├── Shape (Circle for round, Rect for square/rect, rounded Rect for VIP)
  ├── Status fill + border color (based on table.status)
  ├── Text (table label only — centered with verticalAlign='middle')
  └── (if selected + Edit Mode) SelectionRing
      ├── Gold border (2px, #d4a853)
      ├── Corner resize handles (8x8 gold squares)
      └── Rotation handle (gold circle at top center)
```

**Table shape variants:**

| Type      | Konva Shape                    | Default Size               | Notes                               |
|-----------|--------------------------------|----------------------------|-------------------------------------|
| Round     | `<Circle>`                     | radius = 24 + capacity * 2 | Seats arranged around circumference |
| Square    | `<Rect>`                       | 60x60                      | Fixed aspect ratio                  |
| Rectangle | `<Rect>`                       | 80x50                      | Wider than tall                     |
| VIP Booth | `<Rect>` with cornerRadius={8} | 80x60                      | Rounded corners, largest            |

### Status Color Coding

Table fill/border/text colors based on `table.status`:

| Status     | Fill      | Border    | Text      | Hex  |
|------------|-----------|-----------|-----------|------|
| `free`     | `#424242` | `#969696` | `#F9F9F9` | Gray |
| `reserved` | `#424242` | `#3b82f6` | `#F9F9F9` | Blue |
| `occupied` | `#424242` | `#eab308` | `#F9F9F9` | Gold |

---

## 6. Interactions (Edit Mode)

### Click from Library

1. User clicks a LibraryItem ("Round 6 seats") in the sidebar
2. Table is created at the viewport center (snapped to grid)
3. Auto-generated label (`T1`, `T2`, ...) is assigned
4. Table appears on the canvas at the snapped position
5. See "Click to Place" below for the full flow

### Click to Place (alternative)

1. User clicks a LibraryItem in the sidebar
2. `getViewportCenter` computes canvas-space center of the visible viewport
3. Coordinates snapped to nearest grid step via `snapToGrid`
4. Auto-generated label (`T1`, `T2`, ...) assigned based on table count
5. `useCreateTable` mutation persists to Firestore immediately
6. Table appears at the snapped, viewport-centered position

### Drag to Move

1. Click and drag an existing table (Konva `draggable={true}` on Group)
2. Table position updates in real-time locally via Konva's built-in drag
3. `onDragEnd` fires → raw position snapped to grid via `snapToGrid`
4. Visual position updated immediately via `e.target.position({x, y})`
5. Snapped coordinates persisted to Firestore immediately via `useUpdateTable` mutation
6. TanStack Query cache invalidated → UI refreshes

**MVP note:** Positions are saved immediately on every drag end, not batched. This avoids needing a separate save flow
at this stage. Future batches (Step 12) will replace this.

### Resize

1. Select a table → corner resize handles appear
2. Drag a corner handle → table dimensions update
3. Width/height shown in properties panel
4. Round tables resize via radius (converted to capacity)

### Selection

- Click table → select it (gold ring appears, properties panel opens)
- Click empty canvas → deselect all
- Ctrl/Cmd + click → add/remove from multi-selection
- Multi-selected tables show a combined properties panel
- Shift+drag → rectangle selection (selects all tables in rectangle) — future

### Zoom

- Mouse wheel → zoom in/out centered on cursor position
- Canvas toolbar: - / + buttons, percentage display
- Fit to screen → calculates bounding box of all tables, sets zoom to fit
- Pinch zoom on touch devices — implemented: simultaneous zoom+pan with midpoint tracking, no inertia

### Keyboard Shortcuts

| Key                    | Action                      |
|------------------------|-----------------------------|
| `Delete` / `Backspace` | Delete selected table(s)    |
| `Ctrl+Z`               | Undo last action            |
| `Ctrl+Shift+Z`         | Redo last action            |
| `Ctrl+S`               | Save floor map              |
| `Ctrl+D`               | Duplicate selected table(s) |
| `Escape`               | Deselect all                |
| `Ctrl+A`               | Select all tables on canvas |
| `+` / `-`              | Zoom in / out               |
| `0`                    | Fit to screen               |

### View Mode — Table Reservation Popup

View Mode is used by waitstaff and hostesses on the floor — on mobile, tablet, or desktop. Tapping a table opens a full
reservation form directly in the popup:

**Free table tapped — reservation form popup:**

```
┌────────────────────────────────────────────┐
│  📍 Table T1  ·  Round  ·  6 seats         │
│  Status: ● Free                            │
│                                            │
│  ── Reservation Details ──                 │
│  Guest name:  [________________]           │
│  Phone Number:[________________]           │
│  Party size:  [___]   (max: 6)             │
│  Notes:       [________________]           │
│                                            │
│  [Cancel]              [Create Reservation] │
└────────────────────────────────────────────┘
```

The form is rendered with React Hook Form + Zod validation directly inside the popup. No page navigation — it's an MUI
Dialog or Popper overlay on the canvas.

**Occupied/Reserved table tapped — info popup:**

```
┌────────────────────────────────────────────┐
│  📍 Table VIP-3  ·  VIP Booth  ·  4 seats  │
│  Status: ● Occupied  (since 9:15pm)        │
│                                            │
│  Guest:    John Smith                       │
│  Phone Number: +1 555-0123                  │
│  Party:    3 of 4 seats                     │
│  Reserved by: Sarah (hostess) @ 8:30pm      │
│                                            │
│  [View Full Reservation]  [Check Out]      │
└────────────────────────────────────────────┘
```

**Implementation:**

- Free table → show the form directly (name, phone number, party size, notes fields)
- Occupied/reserved table → show reservation data (guest name, phone number, party size, check-in time, staff who seated them)
- Form validation with Zod (name required, no guest phone-format validation, party size 1–max capacity); a blank phone number is stored as `null`
- On submit → `useCreateReservation` mutation → TanStack Query invalidates
- Popup rendered as MUI Dialog centered on the canvas
- Keyboard: Enter submits, Escape closes

### Undo/Redo

- Maintains a stack of actions: add table, delete table, move table, resize table, change property
- Stack size: 50 actions (configurable)
- Actions are tracked in local state only — undo/redo does NOT hit Firestore
- Save action clears the dirty stack

### Grid Snap

- Grid step from `floor_maps/{id}.gridStep` (default 24px)
- When snap is on: table position X/Y rounded to nearest grid step
- When snap is off: tables move freely (pixel-level)
- Grid visualization: dot grid shown on the Grid layer

---

## 7. Properties Panel

When a table is selected in Edit Mode, the properties panel shows:

| Section       | Fields       | Type           | Notes                                                     |
|---------------|--------------|----------------|-----------------------------------------------------------|
| **Map Info**  | Map name     | Readonly       | Current floor map name                                    |
|               | Last saved   | Readonly       | Timestamp of last save                                    |
| **Identity**  | Label        | Text input     | "T1", "VIP-01"                                            |
|               | Capacity     | Number input   | Integer, 1-20                                             |
|               | Shape        | Dropdown       | Round, Square, Rectangle, VIP Booth                       |
|               | Zone         | Readonly       | Decorative zone label on canvas (BAR, STAGE, etc.)        |
| **Transform** | X            | Number input   | Position in pixels (snapped if grid on)                   |
|               | Y            | Number input   | Position in pixels (snapped if grid on)                   |
|               | Width        | Number input   | For rect shapes (pixels)                                  |
|               | Height       | Number input   | For rect shapes (pixels)                                  |
|               | Rotation     | Number input   | Degrees — future                                          |
| **Status**    | Status badge | Readonly badge | Color-coded, driven by reservation                        |
| **Actions**   | Delete       | Button         | Removes table from map                                    |
| **Tonight**   | Availability | Timeline view  | Shows reserved time slots for this table at current event |

---

## 8. Floor Map Persistence

### The `floor_maps/` Collection

```typescript
// floor_maps/{mapId}
{
    id: string;
    venueId: string;
    organizationId: string;
    name: string;            // "Friday Setup", "New Year's Eve"
    activeMap: boolean;      // Only one true per venue
    canvasWidth: number;     // Viewport width at last save
    canvasHeight: number;    // Viewport height at last save
    gridStep: number;        // Grid snap size (default 24)
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
```

See `docs/architecture/firestore-data-model.md` §2.4 for full schema details.

### Save Flow

```
User clicks "Save" (Ctrl+S)
  ↓
1. Collect all table positions, dimensions, shapes from local state
2. Batch write to Firestore:
   - Update floor_maps/{mapId}.updatedAt, canvasWidth, canvasHeight
   - Batch update all tables on this map (positions, sizes)
3. TanStack Query invalidates: ['tables', mapId], ['floor_maps']
4. Show "Saved" toast notification
5. Clear dirty flag
```

### Publish Flow

```
User clicks "Publish"
  ↓
1. Save everything (same as save flow)
2. Transaction:
   a. Set floor_maps/{newMap}.activeMap = true
   b. Set all other maps in this venue's activeMap = false
3. TanStack Query invalidates: ['floor_maps', venueId]
4. Show "Published — 'Friday Setup' is now the active floor map" toast
5. Update map status badge to "Published"
```

### Map Selector (Top Bar)

- Dropdown listing all maps for the current venue
- Shows: map name + status badge (Draft / Saved / Published)
- Switching maps: saves current map first, then loads the selected map's tables
- New Map button: creates a new `floor_maps/` doc, switches to empty canvas

### Active Map Logic

- When viewing a venue's floor plan (any mode): load the active map
- Active map = `floor_maps` where `venueId == X && activeMap == true`
- If no active map exists: show empty canvas with "No floor map created yet" prompt
- The active map is what appears in Live View and in the dashboard venue overview

---

## 9. Data Flow

### Query Flow

```
Firestore
├── floor_maps/{mapId}           → useFloorMap(mapId)       → Map metadata
├── floor_maps (by venueId)      → useFloorMaps(venueId)    → Map list for selector
├── tables (by floorMapId)       → useTablesByMap(mapId)    → Table positions/shapes
└── tables/{tableId}             → useTable(tableId)        → Single table details
```

### Mutation Flow

```
Save Layout (future):
  useSaveFloorMap(mapId)  ──→  batch write to Firestore
    ├── floor_maps/{mapId}  (metadata update)
    └── tables/*            (position/size updates for all tables on this map)

Publish Map (future):
  usePublishFloorMap(mapId)  ──→  Firestore transaction
    ├── floor_maps/{mapId}.activeMap = true
    └── floor_maps/{otherMaps}.activeMap = false

Create Table:
  useCreateTable  ──→  Firestore doc write
    ├── tables/{newId} with floorMapId, position, shape
    └── Invalidate ['tables', mapId]

Update Table:
  useUpdateTable  ──→  Firestore doc update
    ├── tables/{tableId} with updated fields (positionX, positionY, etc.)
    └── Used by TableLayer on every drag-end

Create Floor Map:
  useCreateFloorMap  ──→  Firestore doc write
    ├── floor_maps/{newMapId} with name, activeMap, canvas size, gridStep
    └── Used by useAutoCreateFloorMap when no active map exists

Delete Table:
  useDeleteTable  ──→  Firestore doc delete or set floorMapId = null
    └── Invalidate ['tables', mapId]
```

### Coordinate Mapping

```
Konva coordinate system:
  x = pixels from left of Stage
  y = pixels from top of Stage

Firestore mapping:
  positionX = Math.round(konvaX / gridStep) * gridStep  (snapped)
  positionY = Math.round(konvaY / gridStep) * gridStep  (snapped)
  width     = Math.round(konvaWidth)                     (for rect shapes)
  height    = Math.round(konvaHeight)                    (for rect shapes)
```

No unit conversion needed — Konva pixels map 1:1 to Firestore integers.

### Query Key Hierarchy

```
['floor_maps']                          → All maps for venue
['floor_maps', venueId]                 → All maps for a venue
['floor_map', mapId]                    → Single map
['tables']                              → All tables for venue
['tables', mapId]                       → All tables on a floor map
['table', tableId]                      → Single table
['tables', mapId, 'active']            → Active map tables (view mode)
```

---

## 10. View Mode (All Screens) + Edit Mode (Desktop Only)

### View Mode — Works on Every Screen

View Mode is the **default experience on all devices**. It shows the complete floor map with all tables, zones (BAR,
STAGE, DANCE FLOOR, DJ), and status colors. Staff use it daily:

- **Mobile** ( < 600px ): Full read-only canvas, tap table → reservation form popup, pinch-to-zoom
- **Tablet** ( 600–1440px ): Same as mobile, larger canvas area, more comfortable reservation form
- **Desktop** ( ≥1440px ): Same as smaller screens, but user can also switch to Edit Mode via the "Edit Floor Plan"
  button

View Mode is NOT a "mobile-only" mode — it's the universal floor view used by everyone at every screen size.

### Edit Mode — Desktop Only (≥1440px)

Edit Mode requires a **viewport width of at least 1440px** (~15.6" laptop screen). On smaller screens, the "Edit Floor
Plan" button opens a dialog:

```
┌─────────────────────────────────┐
│                                 │
│   📐 Floor Plan Editor          │
│                                 │
│   This tool requires a larger   │
│   screen. Please open this      │
│   page on a laptop or desktop   │
│   computer (minimum 15.6").     │
│                                 │
│   [View Floor Plan] [Got It]    │
│                                 │
└─────────────────────────────────┘
```

- "View Floor Plan" switches to View Mode
- If user resizes below 1440px while editing: persistent warning banner + auto-save and switch to View Mode

---

## 11. Full Feature Scope Checklist

| Feature                                                | Status | Phase |
|--------------------------------------------------------|--------|-------|
| react-konva Stage + Layers with dot grid               | ✅      | 2     |
| Library sidebar with table types (click to place)      | ✅      | 2     |
| Click to place alternative                             | ✅      | 2     |
| Table shapes rendering (Circle, Rect, Rect rounded)    | ✅      | 2     |
| Status color coding (3 states → 3 colors)              | ✅      | 2     |
| Zone overlays (BAR, STAGE, DANCE FLOOR, DJ)            | ⬜      | 2     |
| Drag to move with grid snap                            | ✅      | 2     |
| Resize handles on selected tables                      | ⬜      | 2     |
| Selection system (click, multi-select Ctrl+click)      | ⬜      | 2     |
| Properties panel (label, capacity, shape, X, Y, W, H)  | ⬜      | 2     |
| Zoom controls (- / + / fit / mouse wheel)              | ⬜      | 2     |
| Undo/redo stack (50 actions)                           | ⬜      | 2     |
| Keyboard shortcuts (Delete, Ctrl+Z, Ctrl+S, etc.)      | ⬜      | 2     |
| Floor map persistence (floor_maps/ collection)         | ✅      | 2     |
| Save layout (batch write tables + map metadata)        | ⬜      | 2     |
| Publish map (set activeMap, deactivate others)         | ⬜      | 2     |
| Map selector (switch between maps in top bar)          | ⬜      | 2     |
| Create new map                                         | ⬜      | 2     |
| Viewport gate (block edit on <1440px)                  | ⬜      | 2     |
| View Mode (all screens, interactive reservation popup) | ⬜      | 2     |
| View mode table info popover (tap to see details)      | ⬜      | 2     |
| Screen resize warning banner                           | ⬜      | 2     |
| TanStack Query hooks for floor maps + tables           | ✅      | 2     |
| Tests for all components, hooks, services              | ⬜      | 2     |

---

## 12. Implementation Order

| Step | What                                                                     | Depends on               | Completed |
|------|--------------------------------------------------------------------------|--------------------------|-----------|
| 1    | Create Firestore collections (organizations, venues, tables, floor_maps) | Nothing                  | ✅         |
| 2    | TanStack Query hooks for floor maps + tables CRUD                        | Step 1                   | ✅         |
| 3    | Basic react-konva Stage with dot grid                                    | Step 2                   | ✅         |
| 4    | Table shapes rendering from Firestore data (status colors)               | Steps 2, 3               | ✅         |
| 5    | Drag to move tables + grid snap                                          | Step 4                   | ✅         |
| 6    | Library sidebar (click to place)                                         | Step 4                   | ✅         |
| 7    | Selection system (click, gold ring)                                      | Step 4                   | ✅         |
| 8    | Properties panel (label, capacity, shape, X, Y, W, H)                    | Step 7                   | ✅         |
| 9    | Resize handles                                                           | Step 7                   |           |
| 10   | Zone overlays (decorative dashed rectangles)                             | Step 4                   |           |
| 11   | Zoom controls + mouse wheel zoom + fit to screen                         | Step 3                   |           |
| 12   | Save layout (batch write to Firestore)                                   | Steps 2, 4               |           |
| 13   | Publish map (activeMap transaction)                                      | Step 12                  |           |
| 14   | Map selector dropdown + new map creation                                 | Step 12                  |           |
| 15   | Undo/redo stack                                                          | Steps 5, 9               |           |
| 16   | Keyboard shortcuts                                                       | Steps 5, 7, 8, 9, 12, 15 |           |
| 17   | Viewport gate (useMediaQuery, BlockedDialog)                             | Step 3                   |           |
| 18   | View Mode (reservation popup form, all screens)                          | Steps 4, 7               |           |
| 19   | Screen resize warning banner                                             | Step 17                  |           |
| 20   | Tests for all components and hooks                                       | All                      |           |

---

## 13. Design DNA (from Concept Prototypes)

The editor's visual design draws from two concept prototypes in `docs/floorEditor/`:

### From Concept A (SaaS-style):

- Clean top bar with venue name, visual tabs
- Sectioned library sidebar (Tables / Zones / Structure)
- Canvas toolbar overlay (zoom, fit, grid)
- Tonight's availability in the properties panel
- Blue selection ring → adapted to gold for hospitality feel

### From Concept B (Hospitality/Nightclub):

- **Dark theme** — matches existing MUI 9 dark theme
- **Gold accent (#d4a853)** — selection ring, resize handles, active indicators
- **Status-coded tables** — free gray, reserved blue, occupied gold
- **Zone overlays** — colored dashed borders (purple BAR, red DJ, green STAGE, blue DANCE FLOOR)
- **Properties panel** with tonight's availability timeline
- **Coordinates tooltip** on hover
- **Snap to grid toggle** with step indicator
- **Map selector** dropdown with status badges

The dominant design language is **Concept B** — hospitality-focused, dark, gold-accented — with Concept A's cleaner
layout structure for the toolbar and panel organization.

---

## References

- `.ai/context/decisions.md` — ADR-014 (react-konva), ADR-015 (floor_maps collection)
- `docs/architecture/firestore-data-model.md` — §2.4 floor_maps schema, tables schema with floorMapId
- `docs/architecture/firestore-data-model-diagram.md` — visual collection relationships
- `.ai/context/responsive-strategy.md` — breakpoints, viewport rules
- `docs/floorEditor/floor_plan_editor_concept_A_saas.html` — concept prototype A
- `docs/floorEditor/floor_plan_editor_concept_B_hospitality.html` — concept prototype B
