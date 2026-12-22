# Floor Editor — Complete UI & Functional Specification

> The [Floor canvas page](../pages/floor-canvas.md) describes the current implementation. This specification also records earlier design proposals and planned work, including image/PDF export and multi-select.

> Last updated: 2026-12-17 (selection highlight split between editor and event floor); 2026-11-21 (status reconciled
> against code; see [Documentation Audit](../archive/documentation-audit.md))
> This document is the canonical **target-state** specification. Current implemented behaviour is documented in
> [Floor Canvas](../pages/floor-canvas.md); [Floor Plan Editor](../archive/architecture/floor-plan-editor.md) is a historical design reference.

## Overview

The Floor Editor is a visual venue floor plan editor for creating and maintaining venue layouts. It serves as the
foundation for table management, reservations, guest placement, VIP management, capacity planning, event seating, and
operational planning.

The editor is built on a react-konva canvas with MUI 9 dark theme shell components. It supports placing, arranging, and
configuring tables and venue elements within a bounded room. The editor is used by venue managers to design floor
layouts that are then viewed and interacted with by staff during events.

**Target users:** Venue managers (Edit Mode), Hostesses and waitstaff (View Mode)

**Key principles:**

- Floor maps are created at the venue level, NOT at the event level (see §2a of `floor-plan-editor.md`)
- The editor has two modes: Edit Mode (desktop ≥1440px) and View Mode (all screen sizes)
- All furniture and structural elements are persisted to Firestore real-time

---

## Main Layout Structure

The editor is divided into four visual regions:

```
┌──────────────────────────────────────────────────────────────┐
│                      TOP TOOLBAR                             │
├───────────┬──────────────────────────────────┬───────────────┤
│   LEFT    │          CENTRAL CANVAS          │   RIGHT       │
│  SIDEBAR  │                                  │  SIDEBAR      │
│ (Element  │        (Floor Layout)            │  (Properties  │
│  Library) │                                  │   Panel)      │
│           │                                  │               │
│  180px    │        flex: 1                   │   280px       │
├───────────┴──────────────────────────────────┴───────────────┤
│                     BOTTOM STATUS BAR                        │
└──────────────────────────────────────────────────────────────┘
```

| Region                           | Purpose                                             | Status                                                          |
|----------------------------------|-----------------------------------------------------|-----------------------------------------------------------------|
| Top Toolbar                      | Floor name, import/export, undo/redo, zoom, save    | ✅ Implemented (Import/Export/Undo/Redo are placeholder buttons) |
| Left Sidebar (Element Library)   | Tool selection, drag-and-drop element library       | ⚠️ Partial (tables only)                                        |
| Central Canvas                   | Interactive venue floor layout (react-konva)        | ⚠️ Partial (tables + grid only)                                 |
| Right Sidebar (Properties Panel) | Floor settings + context-sensitive property editing | ⚠️ Partial (table fields only)                                  |
| Bottom Status Bar                | Cursor position, zoom level (relative %)            | ✅ Implemented                                                   |

---

## Section 1: Top Toolbar

Located at the top of the screen. Contains controls for floor management, navigation between edit/view modes, view
actions, and save.

**Status: ✅ IMPLEMENTED** (Import/Export/Undo/Redo are placeholder disabled buttons)

### Layout (left to right)

```
[Import] [Export] | [Undo] [Redo] |  Floor Name Input (centered, flexible space, max 400px)  | [Grid Toggle] [Preview] [Zoom Controls] [Save State]
```

### Floor Name Input

- Centered, takes remaining space (max-width 400px)
- Editable `TextField` (variant `standard`) showing current floor map name
- Changing name updates `floor_maps/{mapId}.name` on blur
- Must be non-empty, max 100 characters
- Syncs from prop via `useEffect`; trims on blur; resets to previous value if empty
- **Status: ✅ Implemented**

### Import / Export

- Import: load a previously saved floor layout (JSON, template, backup)
- Export: save layout as JSON, image (PNG/JPEG via Konva stage.toDataURL()), or PDF
- **Status: ❌ Placeholder** — disabled `IconButton` in the toolbar, no actual import/export logic wired

### Undo / Redo

- Undo: revert most recent action
- Redo: restore most recently reverted action
- Disabled when stack is empty at that end
- Stack size: 50 actions (configurable)
- Operates on local state only — does NOT hit Firestore
- Save clears the dirty stack
- **Status: ❌ Placeholder** — disabled `IconButton` in the toolbar, no undo/redo stack implemented

### Grid Toggle Button

- Icon: `GridOnIcon` / `GridOffIcon` (toggle)
- Purpose: Enables or disables the placement grid on the canvas
- When toggled off: grid dots are hidden, only background rect shown
- When toggled on: grid dots are visible with room boundary
- **Status: ✅ Implemented**

### Preview Button

- Icon: `VisibilityIcon` / `VisibilityOffIcon` (exit)
- Purpose: Switches from edit mode to a live operational view
- Hides all editor controls (sidebars, toolbar buttons, selection rings, drag handles)
- Shows the canvas in a clean read-only state — what staff will see during operations
- Clicking again or pressing Escape returns to edit mode
- **Status: ✅ Implemented**

### Zoom Controls

- Zoom Out button (−) — `ZoomOutIcon`
- Current Zoom Percentage display (e.g., "75%")
- Zoom In button (+) — `ZoomInIcon`
- Fit To Screen button — `FitScreenIcon`
- **Status: ⚠️ Partially implemented** — UI buttons with `aria-label` attributes exist; underlying zoom functions are
  exposed by `useCanvasZoom` (`zoomIn`, `zoomOut`, `fitToScreen`). Mouse wheel zoom also works.

### Save State Indicator

- Persists floor configuration to Firestore
- States: Saved (`CheckCircleIcon`) / Saving (`CircularProgress` spinner) / Unsaved (`WarningAmberIcon`)
- **Status: ✅ Implemented** (visual indicator only — no batch save logic yet; individual mutations persist immediately)

---

## Section 2: Left Sidebar (Element Library)

A dark-themed vertical panel serving as the toolbox and element library. Fixed width of 180px.

**Status: ⚠️ PARTIALLY IMPLEMENTED** — The sidebar exists with 3 collapsible sections (Tools, Tables & Seating, Venue
Features). Tables section has 4 table templates with inline SVG previews. Venue Features has 7 placeholder items (
locked, "coming soon"). Tools has Select (active) and Draw (placeholder).

### Dropdown Behavior

- All category headers have a dropdown arrow icon
- **Collapsed:** arrow points right ▶ (`ChevronRightIcon`)
- **Expanded:** arrow points down ▼ (`ExpandMoreIcon`)
- Categories can be expanded/collapsed independently
- Clicking the header toggles the category
- **Status: ✅ Implemented** (all 3 sections have collapsible headers)

### TOOLS Section

#### Select Tool (active by default)

- Click to select elements on canvas
- Editor selection shows a static, non-red primary-blue ring (#5B8CFF) — no pulse or body overlay
- Event-floor operational highlight (previewMode + tableClickable) keeps the red ring and pulsing overlay
- Click empty canvas to deselect
- **Status: ✅ Implemented**

#### Draw Tool

- Free placement mode for drawing custom shapes (walls, zones, structures)
- When active: click-and-drag on canvas creates a shape
- Shape types: rectangle, polygon, line
- **Status: ❌ Not implemented**

### ADD ELEMENTS Section

#### Basic Shapes

- Rectangle, Square, Circle, Line, Polygon
- Used for rooms, zones, boundaries, decorative elements
- Each has default dimensions, configurable after placement
- **Status: ❌ Not implemented**

#### Tables & Seating

Combined dropdown containing (currently 4 of 9 planned types):

- Round table (✅)
- Square table (✅)
- Rectangular table (✅)
- VIP Booth (✅)
- Cocktail table (❌ — small round, standing height, radius=20, capacity 2)
- Lounge table (❌ — low rectangular, 70×45, capacity 2-4)
- Single chair (❌)
- Bench (❌)
- Couch (❌)
- Booth seating (❌)

Each table supports: Table ID / Label, Capacity, Rotation, Color (customizable)

**Status: ⚠️ Partially implemented** — Round, Square, Rectangle, VIP Booth exist. Cocktail, Lounge, and all seating
elements are missing. Section is now a collapsible dropdown with `▶`/`▼` arrows.

#### Venue Features

New collapsible dropdown (collapsed by default) containing:

- Pool
- Palm Tree
- Stage
- DJ Booth
- Bar
- Fountain
- Decoration

These are decorative/structural venue elements placed on the canvas for visual layout.

**Status: ⚠️ Partially implemented** — Section exists with 7 placeholder items. Each item shows a `LockIcon`, dimmed
text, and "coming soon" label. Items are not interactive (opacity 0.5).

#### Structures

- Walls (straight/angled lines)
- Doors (wall cutout with swing arc)
- Windows (wall cutout)
- Partitions (movable dividers)
- Columns (structural)
- **Status: ❌ Not implemented**

#### Text & Labels

- Zone labels (VIP, General, Balcony)
- Room names (Green Room, Office)
- Custom text (Entrance, Exit, Restrooms, Bar, Stage)
- Each text element: editable content, font size, color, rotation
- **Status: ❌ Not implemented**

---

## Section 3: Central Canvas

The primary working area — an interactive react-konva Stage representing the venue floor. This is where all layout,
positioning, and visual arrangement occurs.

**Status: ⚠️ PARTIALLY IMPLEMENTED** — Canvas renders with a dot grid, room boundary, and draggable table shapes. Canvas
background is configurable via hex color (default: #1e1e1e).

### Canvas Background

- Background color is configurable via hex color code
- Default: #333333 (dark gray)
- Can be changed in the Properties Panel → Floor Settings → Background
- Uses a Konva `<Rect>` with `fill={backgroundColor}` as the bottom layer of GridLayer
- Updates persist to `floor_maps/{mapId}.backgroundColor`

### Grid System

- Small dotted grid drawn on the canvas
- **Purpose:** Alignment, precision placement, snapping
- Grid spacing: 40px — driven by the floor map's `gridSize` property (default: 40px)
- Dot radius: 1.5px
- Dot color: rgba(255, 255, 255, 0.06) (semi-transparent white — acceptable for canvas overlay)
- **Supports:**
    - Snap to Grid — placements and drags snap to nearest grid intersection
    - **Grid Snap:** Both visual grid and snap-to-grid use the same `gridSize` value from the floor map
    - Guides — visual alignment lines (future)
    - Alignment — optional visual helpers (future)
- **Grid Toggle:** Can be hidden via the Grid icon button in the Top Toolbar
- **Status: ✅ Implemented** — GridLayer component renders dot grid via Konva Shape. Snap to grid works on drag end and
  property blur.

### Canvas Dimensions

The canvas is configurable via Properties Panel → Floor Settings → Width / Height.

- Current constants: ROOM_WIDTH = 1200, ROOM_HEIGHT = 800 (to be reconciled with target)
- Target defaults: 900 × 900

### Canvas Controls

#### Panning

- Click and drag on empty canvas to pan
- Bounded: room stays within padded viewport
- When room < viewport: auto-centered
- **Status: ✅ Implemented**

#### Zooming

- Mouse wheel zoom centered on cursor
- Factor: 0.9 per step
- Range: 10% (0.1) to 200% (2.0)
- **Status: ✅ Implemented** (mouse wheel + zoom programs) — UI buttons in Top Toolbar are ✅ Implemented (−, %, +, Fit to
  Screen)

#### Selection

- Click element → selected (static primary-blue ring #5B8CFF in the editor; red ring + pulsing body overlay only on
  the event floor)
- Click same element again → deselects (toggle)
- Click empty canvas → deselects all
- **Status: ✅ Implemented** (single selection only)

---

### Example Venue Layout (for illustration only)

The following describes an example venue layout to illustrate what the editor can produce. Users can design any layout
they want — this example is for inspiration, NOT a strict build specification.

#### 1. Stage Area

- **Location:** Lower-left region of the canvas
- **Description:** Large rectangular structure, visually distinct from tables
- **Label:** "STAGE" (centered text)
- **Visual:** Dark fill with purple highlight/border
- **Purpose:** Performance area for DJs, bands, or performers
- **Status: ❌ Not implemented**

#### 2. DJ Booth

- **Location:** Near the center of the floor, surrounded by tables
- **Description:** Large black rounded structure
- **Label:** "DJ"
- **Visual:** Dark fill, prominent border, elevated visually above tables
- **Purpose:** DJ station with equipment space
- **Status: ❌ Not implemented**

#### 3. VIP Room

- **Location:** Top-right region of the canvas
- **Description:** Dedicated premium area, enclosed or visually separated
- **Label:** "VIP ROOM" (prominent text)
- **Visual:** Distinct background shading or border, premium color treatment
- **Contents:** VIP tables with private seating, higher-end furniture
- **Status: ❌ Not implemented**

#### 4. Tables

- **Location:** Majority of the floor space
- **Description:** Tables arranged in logical groupings throughout the venue
- **Labeling:** Unique IDs following the zone prefix convention:
    - Zone A: A1, A2, A3
    - Zone B: B1, B2, B3
    - Zone C: C1, C2, C3
    - Zone D: D1, D2, D3
    - Zone S (VIP/Special): S1, S2, S3
- **Status: ⚠️ Partially implemented** — tables render as shapes with auto-generated labels (T1, T2, etc.), but
  zone-based labeling is not yet implemented

#### 5. Seating Zones

- **Description:** Logical groupings of tables into zones (A, B, C, D, S)
- **Visual:** Each zone may have a colored background overlay or dashed boundary
- **Purpose:** Helps staff identify table locations, enables zone-based reservation management
- **Status: ❌ Not implemented**

#### 6. Walkways

- **Description:** Gray pathways for guest movement, service access, and emergency exits
- **Visual:** Gray/faded fill with directional arrows (optional)
- **Purpose:** Ensure the layout accounts for traffic flow, wheelchair access, fire safety
- **Status: ❌ Not implemented**

#### 7. Decorative / Structural Elements

- **Description:** Booth seating, lounge seating, dividers, railings, walls
- **Visual:** Distinct from tables — different shapes, colors, and labels
- **Purpose:** Complete the venue layout with non-table furniture and architectural features
- **Status: ❌ Not implemented**

#### 8. Selected Element Visual

- **Description:** When an element is selected, it shows visible handles
- **Visual:** Editor — static primary-blue (#5B8CFF) outer ring, no overlay and no animation. Event floor — static
  high-contrast red (#F87171) outer ring with a pulsing body-matching red overlay
- **Handles:** Move (entire element), Resize (corner handles), Rotate (top center handle)
- **Status: ⚠️ Partially implemented** — selected tables render a static ring (Circle or Rect offset by 6px with
  3px stroke): blue in the editor, red on the event floor. Only the event-floor highlight adds a body-matching red
  overlay pulsing from opacity 0.2 to 0.6 over 0.6s with EaseInOut/yoyo/infinite repeat. Status-body colors remain
  readable. Resize handles and rotation handles are NOT implemented.

---

## Section 4: Right Sidebar (Properties Panel)

A fixed panel (280px wide) that is ALWAYS visible. Divided into two areas:

1. **Floor Settings** — always shown at the top
2. **Element Properties** — shown below when an element is selected on the canvas

**Status: ✅ IMPLEMENTED** — PropertiesPanel is now always visible. Floor Settings section at the top with Width, Height,
Background hex input, and 8 preset color swatches (4×2 grid). Element Properties shown below a divider when a table is
selected.

### Floor Settings (always visible, top section)

These settings control global floor properties for the current floor map.

| Field          | Type            | Default | Description                      | Status        |
|----------------|-----------------|---------|----------------------------------|---------------|
| **Width**      | Number input    | 1200    | Defines floor width in pixels    | ✅ Implemented |
| **Height**     | Number input    | 800     | Defines floor height in pixels   | ✅ Implemented |
| **Background** | Hex color input | #333333 | Controls canvas background color | ✅ Implemented |

#### Preset Colors

A quick color palette shown below the Background field. Clicking a preset sets the Background value.

Presets (example palette):

- #333333 (Dark Gray — default)
- #1a1a1a (Near Black)
- #2d2d2d (Medium Dark)
- #3d3d3d (Lighter Dark)
- #1e3a5f (Deep Blue)
- #3d1e1e (Deep Red)
- #1e3d1e (Deep Green)
- #4a2d1e (Warm Brown)

Purpose: Quick theme switching, floor customization.

These settings update `floor_maps/{mapId}.canvasWidth`, `.canvasHeight`, and a new `.backgroundColor` field.

---

### Element Properties (shown when an element is selected)

#### Element Properties Heading

- Displays the type of selected element (e.g., "Square Table", "Round Table", "VIP Booth")
- Shows a small icon or visual indicator of the element type
- **Status: ❌ Not implemented** — currently shows "Table Properties" for all selections, not the specific type name

#### Position Controls

| Field | Type         | Behavior                                           | Status        |
|-------|--------------|----------------------------------------------------|---------------|
| X     | Number input | Position in canvas pixels, snapped to grid on blur | ✅ Implemented |
| Y     | Number input | Position in canvas pixels, snapped to grid on blur | ✅ Implemented |

- Values are integers (pixel positions)
- On blur: raw value is parsed, snapped to nearest grid step, clamped to room bounds, and persisted via `useUpdateTable`
- **Status: ✅ Implemented** — X/Y fields with grid snap on blur and immediate Firestore persistence

#### Size Controls

| Field | Type         | Behavior                     | Status        |
|-------|--------------|------------------------------|---------------|
| W     | Number input | Width in pixels (minimum 1)  | ✅ Implemented |
| H     | Number input | Height in pixels (minimum 1) | ✅ Implemented |

- Only shown for non-round shapes (Round table dimensions are derived from capacity)
- On blur: raw value is parsed, snapped to grid, minimum value enforced (1), persisted via `useUpdateTable`
- No canvas resize handles exist — sizing is keyboard-only
- **Status: ✅ Implemented** — W/H fields shown for Square, Rectangle, VIP Booth; hidden for Round

#### Rotation

| Control           | Type                   | Behavior                                    | Status            |
|-------------------|------------------------|---------------------------------------------|-------------------|
| Rotation Slider   | MUI Slider (0–360)     | Drag to set rotation angle visually         | ❌ Not implemented |
| Rotation Input    | Number input (degrees) | Type exact value, 0–360                     | ❌ Not implemented |
| Increment Buttons | + / − buttons          | Increase/decrease by 1° or 5° on each click | ❌ Not implemented |

- The `rotation` field already exists in Firestore `Table` type and `UpdateTableInput`
- The `TableShape` component already reads `rotation` from table data: `rotation={rotation ?? 0}`
- What's missing is the **UI control** in the properties panel
- On change: immediately persist to Firestore via `useUpdateTable`
- On canvas: the Konva Group applies rotation automatically via its `rotation` prop
- **Status: ❌ Not implemented** — UI controls need to be built. Slider + input + buttons in a horizontal layout.

**Why now:** Rotation already exists in the Firestore schema and the Konva architecture already supports it via
`Group.rotation`. Tables, bars, walls, stages, pools, and custom shapes all benefit from rotation control.

#### Table Label

| Field | Type       | Behavior                                                | Status        |
|-------|------------|---------------------------------------------------------|---------------|
| Label | Text input | Editable table identifier, must be unique per floor map | ✅ Implemented |

- Persisted on blur via `useUpdateTable`
- Loaded from `table.label` in Firestore
- **Status: ✅ Implemented** — label field with save-on-blur pattern

#### Capacity Controls

| Field    | Type         | Behavior                         | Status        |
|----------|--------------|----------------------------------|---------------|
| Capacity | Number input | Integer, clamped to 1–20 on blur | ✅ Implemented |

- For round tables: changing capacity recalculates the radius (`radius = 24 + capacity * 2`)
- **Status: ✅ Implemented** — capacity field with min/max enforcement

#### Shape Selector

| Field | Type                  | Options                             | Status        |
|-------|-----------------------|-------------------------------------|---------------|
| Shape | Dropdown (`<select>`) | Round, Square, Rectangle, VIP Booth | ✅ Implemented |

- Changing shape also resets width/height to the new shape's defaults
- **Status: ✅ Implemented** — shape select with immediate mutation

#### Appearance

Color customization for tables and elements. This overrides or complements the status-based color scheme.

| Control       | Type         | Behavior                                                | Status            |
|---------------|--------------|---------------------------------------------------------|-------------------|
| Fill Color    | Color picker | Hex color input + swatch picker. Overrides status fill  | ❌ Not implemented |
| Border Color  | Color picker | Optional, collapses by default. Overrides status border | ❌ Not implemented |
| Reset Default | Button       | Clears appearance, reverts to status-based colors       | ❌ Not implemented |

**Firestore storage:** `tables/{tableId}.appearance`

```typescript
appearance: {
    fillColor: string;     // Hex, e.g., "#ff6b6b"
    borderColor?: string;  // Optional hex
}
```

- When `appearance` is set, the canvas uses those colors instead of the status-based colors
- When `appearance` is null/undefined, status-based colors apply (current behavior)
- Preset color swatches convenient for: VIP tables (gold), Premium sections (purple), Reserved (pink)
- **Status: ❌ Not implemented**

**Why now:** Users need VIP table colors, premium section differentiation, zone color coding, and custom venue branding.

#### Actions Section

| Action        | Description                                   | Status            |
|---------------|-----------------------------------------------|-------------------|
| Copy          | Duplicate the selected element                | ❌ Not implemented |
| Move Backward | Move element one layer down (z-index −1)      | ❌ Not implemented |
| Move Forward  | Move element one layer up (z-index +1)        | ❌ Not implemented |
| Move to Back  | Move element to the bottom of the layer stack | ❌ Not implemented |
| Move to Front | Move element to the top of the layer stack    | ❌ Not implemented |
| Delete        | Remove the element from the floor map         | ✅ Implemented     |

**Delete behavior (current):**

- Confirms deletion via `useDeleteTable` mutation
- On success: closes the properties panel (calls `onClose`)
- On error: shows error alert within the panel
- **Status: ✅ Implemented** — Delete button with error handling

---

## Section 5: Bottom Status Bar

A compact bar at the bottom of the editor. Content is right-aligned.

**Status: ✅ IMPLEMENTED**

### Display

```
                                                                                  x: 345  y: 658  |  Zoom: 0%
```

- Shows the current mouse cursor position in canvas coordinates: `x: {value}  y: {value}`
- Shows the current zoom level as a relative percentage (0% = auto-fitted baseline): `Zoom: {value}%`
- Content is right-aligned in the status bar
- The position updates in real-time as the user moves the mouse over the canvas
- The zoom level updates when the user zooms in/out
- On initial mount, the room auto-fits to the viewport — zoom displays `0%`
- Component: 28px `Box` with `bgcolor: 'background.default'`, `borderTop: 1` with divider color
- Cursor position is computed in `FloorCanvas.handleStageMouseMove`:
  ```typescript
  const canvasX = (pointer.x - position.x) / scale;
  const canvasY = (pointer.y - position.y) / scale;
  ```
- Zoom display: `relativeZoom` from `useCanvasZoom` computed as `((currentScale / fittedScale) - 1) * 100`

---

## Functional Goals (Target Features)

The editor must eventually support the following features. This table tracks the complete feature set against current
implementation status.

| Feature                                       | Status             | Notes                                                                                                                                             |
|-----------------------------------------------|--------------------|---------------------------------------------------------------------------------------------------------------------------------------------------|
| **Canvas & Grid**                             |
| Dot grid (40px spacing)                       | ✅ Implemented      | GridLayer with Konva Shape scene function                                                                                                         |
| Room boundary                                 | ✅ Implemented      | Dashed rect, 1200×800                                                                                                                             |
| Bounded pan                                   | ✅ Implemented      | `clampPanBounds` utility                                                                                                                          |
| Snap to Grid                                  | ✅ Implemented      | On drag end and property blur                                                                                                                     |
| Grid toggle                                   | ✅ Implemented      | Grid icon button in Top Toolbar toggles visibility                                                                                                |
| Preview mode                                  | ✅ Implemented      | Eye icon button in Top Toolbar hides editors                                                                                                      |
| Floor Settings (width, height, background)    | ✅ Implemented      | Properties Panel → Floor Settings section                                                                                                         |
| **Tables**                                    |
| Table shapes (Round, Square, Rect, VIP Booth) | ✅ Implemented      | 4 of 6 planned types                                                                                                                              |
| Cocktail table type                           | ❌ Not implemented  | Missing template                                                                                                                                  |
| Lounge table type                             | ❌ Not implemented  | Missing template                                                                                                                                  |
| Status color coding                           | ✅ Implemented      | 3 statuses → 3 colors: free=gray `#9E9E9E`, reserved=blue `#3b82f6`, occupied=orange `#FF9800`. Derived from reservations per event (see ADR-009) |
| Table label rendering                         | ✅ Implemented      | Centered text on shape                                                                                                                            |
| Capacity indicator                            | ✅ Implemented      | "(6)" text below label                                                                                                                            |
| Click-to-place from library                   | ✅ Implemented      | Places at viewport center                                                                                                                         |
| Drag-to-move                                  | ✅ Implemented      | Grid snap + room bounds clamp                                                                                                                     |
| Drag and drop from sidebar                    | ❌ Not implemented  | Currently click-to-place only                                                                                                                     |
| Resize (on canvas via handles)                | ❌ Not implemented  | Size edited via Properties Panel only                                                                                                             |
| Rotate (on canvas via handle)                 | ❌ Not implemented  | Rotation data exists, no handle UI                                                                                                                |
| Table Rotation UI in panel                    | ❌ Not implemented  | `rotation` field exists in data, no control                                                                                                       |
| Appearance color picker                       | ❌ Not implemented  | Colors are status-driven only                                                                                                                     |
| **Selection**                                 |
| Single-click selection                        | ✅ Implemented      | Static blue ring (#5B8CFF) in editor; event floor keeps red ring + pulsing overlay (#F87171); toggle deselect                                   |
| Multi-selection (Ctrl+click)                  | ❌ Not implemented  | Single selection only                                                                                                                             |
| Shift-drag rectangle selection                | ❌ Not implemented  | No marquee select                                                                                                                                 |
| Selection ring with handles                   | ⚠️ Partial         | Static ring exists (blue in editor, red on event floor with pulsing overlay); resize/rotate handles missing                                    |
| **Properties Panel**                          |
| Label field                                   | ✅ Implemented      | Save-on-blur                                                                                                                                      |
| Capacity field                                | ✅ Implemented      | Clamped 1–20                                                                                                                                      |
| Shape selector                                | ✅ Implemented      | 4 shape options                                                                                                                                   |
| X/Y position fields                           | ✅ Implemented      | Grid snap on blur                                                                                                                                 |
| W/H dimension fields                          | ✅ Implemented      | Non-round shapes only                                                                                                                             |
| Element type display                          | ❌ Not implemented  | Shows "Table Properties" not type name                                                                                                            |
| Rotation field                                | ❌ Not implemented  | Field exists in data model                                                                                                                        |
| Color picker                                  | ❌ Not implemented  | No appearance controls                                                                                                                            |
| Copy action                                   | ❌ Not implemented  | No element duplication                                                                                                                            |
| Layer controls                                | ❌ Not implemented  | No z-ordering UI                                                                                                                                  |
| Delete button                                 | ✅ Implemented      | With error handling                                                                                                                               |
| **Sidebar**                                   |
| Tables section (4 templates)                  | ✅ Implemented      | Round, Square, Rectangle, VIP Booth                                                                                                               |
| SVG shape previews                            | ✅ Implemented      | Inline SVG icons per template                                                                                                                     |
| Basic Shapes section                          | ❌ Not implemented  | No line, polygon, etc.                                                                                                                            |
| Tables & Seating section (combined)           | ✅ Implemented      | 4 table types (Round, Square, Rectangle, VIP Booth). Missing cocktail, lounge, chairs, benches, etc.                                              |
| Venue Features section                        | ⚠️ Partial         | 7 placeholder items — locked, "coming soon" labels                                                                                                |
| Structures section                            | ❌ Not implemented  | No walls, doors, columns                                                                                                                          |
| Text & Labels section                         | ❌ Not implemented  | No zone labels, annotations                                                                                                                       |
| Tools section (Select/Draw)                   | ⚠️ Partial         | Select shown with green dot; Draw is text placeholder                                                                                             |
| Collapsible categories with ▶/▼ arrows        | ✅ Implemented      | 3 sections independently collapsible with ▶/▼                                                                                                     |
| **Venue Elements**                            |
| Stage area                                    | ❌ Not implemented  | Lower-left, large rectangular structure                                                                                                           |
| DJ Booth                                      | ❌ Not implemented  | Center, black rounded structure                                                                                                                   |
| VIP Room                                      | ❌ Not implemented  | Top-right, dedicated premium area                                                                                                                 |
| Seating Zones (A, B, C, D, S)                 | ❌ Not implemented  | Zone labels and visual grouping                                                                                                                   |
| Walkways                                      | ❌ Not implemented  | Gray pathways                                                                                                                                     |
| Decorative elements                           | ❌ Not implemented  | Dividers, railings, booths                                                                                                                        |
| **Top Toolbar**                               |
| Floor name input                              | ✅ Implemented      | Editable TextField, save on blur, non-empty validation                                                                                            |
| Import button                                 | ❌ Placeholder      | Disabled IconButton in toolbar                                                                                                                    |
| Export button                                 | ❌ Placeholder      | Disabled IconButton in toolbar                                                                                                                    |
| Undo / Redo buttons                           | ❌ Placeholder      | Disabled IconButton in toolbar                                                                                                                    |
| Grid toggle button                            | ✅ Implemented      | GridOnIcon/GridOffIcon toggle                                                                                                                     |
| Preview button                                | ✅ Implemented      | VisibilityIcon, hides editors, Escape exits                                                                                                       |
| Zoom controls (− / + / fit)                   | ✅ Implemented      | UI buttons with aria-labels, zoom programs exist                                                                                                  |
| Save button with state                        | ✅ Implemented      | 3-state indicator (Saved/Saving/Unsaved)                                                                                                          |
| **Bottom Status Bar**                         |
| Cursor position (x, y)                        | ✅ Implemented      | Canvas coordinates from pointer + scale + offset                                                                                                  |
| Zoom level display                            | ✅ Implemented      | Relative percentage display (0% baseline), updates on zoom                                                                                        |
| **Editor Infrastructure**                     |
| Undo/redo stack (50 actions)                  | ❌ Not implemented  | No history tracking                                                                                                                               |
| Keyboard shortcuts                            | ❌ Not implemented  | No key bindings                                                                                                                                   |
| Copy/paste elements                           | ❌ Not implemented  | No clipboard operations                                                                                                                           |
| Element grouping                              | ❌ Not implemented  | No group/ungroup                                                                                                                                  |
| Layer management                              | ❌ Not implemented  | No z-ordering                                                                                                                                     |
| Multi-selection                               | ❌ Not implemented  | Single selection only                                                                                                                             |
| Context menu                                  | ❌ Not implemented  | No right-click menu                                                                                                                               |
| Floor templates                               | ❌ Not implemented  | No preset layouts                                                                                                                                 |
| Import/export (JSON, image, PDF)              | ❌ Not implemented  | No file operations                                                                                                                                |
| **Reservation Integration**                   |
| Reservation popup on table tap                | ✅ Implemented      | `EventFloorPage` + `ReservationFormDialog` on table tap (`…/tables/:tableId/{add,details,edit}`); consistent with §Implementation Status row 3   |
| Guest placement                               | ❌ Future (Phase 3) | Drag guest to table                                                                                                                               |
| Real-time status updates                      | ⚠️ Partial          | Dashboard polls Firestore with `refetchInterval` (`useDashboardOverview`); no `onSnapshot` listener / floor-editor live subscription exists yet    |

---

## Data Model

### Floor Map (`floor_maps/{mapId}`)

```typescript
interface FloorMap {
    id: string;
    venueId: string;
    organizationId: string;
    name: string;            // "Main Floor", "VIP Floor", "Friday Setup"
    activeMap: boolean;      // Only one true per venue
    canvasWidth: number;     // Room width in pixels
    canvasHeight: number;    // Room height in pixels
    backgroundColor: string; // Hex color, default "#333333"
    gridSize: number;        // Grid snap and rendering step (default: 40)
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
```

**✅ RESOLVED:** Both `gridUtils.ts` and `snapUtils.ts` now read from `floorMap.gridSize`. The visual grid and
snap-to-grid use the same value. Default is 40px. The field is named `gridSize` for clarity.

**Floor map lifecycle:** Floor maps are children of Venues (`venues/{venueId}/floor_maps/{mapId}`). Events reference a
floor map via `event.floorMapId` but never own one. The current auto-create flow (`useAutoCreateFloorMap`) is a
temporary dev shortcut that must be removed before production.

### Table (`tables/{tableId}`)

```typescript
interface Table {
    id: string;
    venueId: string;
    floorMapId: string | null;
    label: string;           // "T1", "VIP-01", "A3"
    capacity: number;        // 1–20
    shape: TableShape;       // 'round' | 'square' | 'rectangle' | 'vip_booth'
    status: TableStatus;     // 'free' | 'reserved' | 'occupied'
    currentReservationId: string | null;
    positionX: number | null;
    positionY: number | null;
    width: number | null;
    height: number | null;
    rotation: number | null; // Degrees — field exists, no UI yet
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
```

### Status Color Mapping

`TableStatus` has been simplified from 4 values (`free | reserved | confirmed | occupied`) to 3 values (
`free | reserved | occupied`). Legacy `confirmed` status is handled via `getTableStatusColors()` which falls back to
reserved colors. The `StatusColors` type and `DEFAULT_STATUS_COLORS` constant reflect the 3-value system.

| Status     | Fill      | Border    | Text      | Hex    |
|------------|-----------|-----------|-----------|--------|
| `free`     | `#424242` | `#9E9E9E` | `#F9F9F9` | Gray   |
| `reserved` | `#424242` | `#3b82f6` | `#F9F9F9` | Blue   |
| `occupied` | `#424242` | `#FF9800` | `#F9F9F9` | Orange |

*Note: All statuses share opaque neutral fill `#424242` with `#F9F9F9` text for readability on dark theme. Status
differentiation is via stroke color only. Table status is derived per-event from reservation documents. Table docs
themselves always have `status: 'free'` (default on creation) and are never written by reservation operations.*

### Unified Floor Element Type (future direction)

All floor elements (tables, seating, venue features, structures, decorative elements) should eventually conform to this
unified type:

```typescript
interface FloorElement {
    id: string;
    type: string;                    // 'table' | 'seat' | 'stage' | 'dj_booth' | 'pool' | 'wall' | 'text_label' | ...
    elementType: string;             // Specific variant: 'round_table' | 'square_table' | 'vip_booth' | 'bar' | ...

    position: {
        x: number;
        y: number;
    };

    size: {
        width: number;
        height: number;
    };

    rotation: number;                // 0–360 degrees

    appearance: {
        fillColor?: string;            // Hex color override
        borderColor?: string;          // Hex border override
    };

    label: string;                   // Display name / identifier
    metadata: Record<string, unknown>; // Type-specific data (capacity, status, reservationId, etc.)

    floorMapId: string;
    venueId: string;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
```

**Why:**

- Ensures rotation, colors, layering, templates, and reservation metadata work across all element types
- Avoids future migrations when adding new element types
- The current `Table` type will eventually be refactored to match this shape (or become a view over it)
- New element types (Pool, Palm Tree, Stage, DJ Booth, etc.) should use this structure from the start

### Selection Highlight

`TableShape` renders one of two visually distinct selection cues based on mode:

- **Editor selection** (`previewMode = false`): a static primary-blue ring (`#5B8CFF`) only. No body overlay, no
  opacity animation and no `Konva.Tween`. This is deliberate — a pulsing red table reads as an alarm while laying out
  a floor. Selection still drives `PropertiesPanel`.
- **Event-floor operational highlight** (`previewMode = true` and `tableClickable = true`, used by `EventFloorPage`,
  `EventAllTablesPage` and `ReservationFloorPlanPage`): the high-visibility red cue is unchanged —
  - Color: #F87171 (high-contrast red, distinct from every status-body color)
  - Static ring: round Circle uses `radius + 6`; rectangular Rect uses `x = -3, y = -3, width + 6, height + 6`;
    both use `strokeWidth = 3`. The ring has no animated opacity.
  - Body overlay: body-matching Circle/Rect with `fill = #F87171`, baseline `opacity = 0.2`, `listening = false`,
    no stroke and no shadow
  - Pulse: overlay opacity 0.2 → 0.6, `duration = 0.6`, `Konva.Easings.EaseInOut`, `yoyo: true`, `repeat: Infinity`;
    tween destroyed with overlay opacity restored to 0.2 on deselect/unmount

Shared ring geometry (`radius + 6` / `+ 6px` rect, `strokeWidth = 3`) applies to both modes; only the color, overlay and
animation differ. Preview mode without `tableClickable` hides selection entirely.

---

## Current Implementation Reference

The following files constitute the current floor editor implementation. New features should follow the established
module structure.

| File                                                       | Purpose                                                                                                                                            |
|------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------|
| `src/modules/floorEditor/pages/FloorEditorPage.tsx`        | Route page, orchestrates all components, manages floor map resolution                                                                              |
| `src/modules/floorEditor/components/FloorEditorTopBar.tsx` | Top toolbar — floor name, grid/preview toggles, zoom controls, save state                                                                          |
| `src/modules/floorEditor/components/FloorCanvas.tsx`       | Konva Stage container, zoom/pan, table drag gating, container size tracking, mouse move tracking                                                   |
| `src/modules/floorEditor/components/GridLayer.tsx`         | Dot grid (40px spacing) + dashed room boundary + dynamic background color                                                                          |
| `src/modules/floorEditor/components/LibrarySidebar.tsx`    | 180px left sidebar with 3 collapsible sections (Tools, Tables, Venue Features)                                                                     |
| `src/modules/floorEditor/components/StatusBar.tsx`         | 28px bottom status bar — cursor position and relative zoom percentage                                                                              |
| `src/modules/floorEditor/components/TableLayer.tsx`        | Fetches and renders all tables from Firestore for a floor map                                                                                      |
| `src/modules/floorEditor/components/TableShape.tsx`        | Single table as Konva Group (shape + label-only text with verticalAlign='middle'; static blue editor selection ring or red event-floor ring with pulsing body overlay — capacity is stored but not rendered on canvas) |
| `src/modules/floorEditor/components/PropertiesPanel.tsx`   | Right sidebar (280px, always visible) — Floor Settings + Element Properties                                                                        |
| `src/modules/floorEditor/hooks/useCanvasZoom.ts`           | Zoom/pan state management, mouse wheel handler, programmatic zoom controls (zoomIn, zoomOut, fitToScreen, setZoom)                                 |
| `src/modules/floorEditor/hooks/useContainerSize.ts`        | ResizeObserver tracking of canvas container dimensions                                                                                             |
| `src/modules/floorEditor/hooks/useSelection.ts`            | Single-table selection state with toggle deselect                                                                                                  |
| `src/modules/floorEditor/hooks/useResolveFloorMapId.ts`    | Resolves URL eventId → floorMapId via Firestore query                                                                                              |
| `src/modules/floorEditor/hooks/useAutoCreateFloorMap.ts`   | Auto-creates default floor map when none exists (StrictMode-safe)                                                                                  |
| `src/modules/floorEditor/utils/gridUtils.ts`               | Grid constants, room dimensions, `clampPanBounds`                                                                                                  |
| `src/modules/floorEditor/utils/snapUtils.ts`               | `snapToGrid`, `getViewportCenter`, `clampToRoomBounds`                                                                                             |
| `src/modules/floorEditor/utils/tableUtils.ts`              | Table dimensions, status colors, library templates, shape helpers                                                                                  |
| `src/modules/floorEditor/types.ts`                         | TypeScript interfaces for all component props and editor state                                                                                     |
| `src/modules/floorEditor/styles/FloorEditorPage.styles.ts` | MUI sx styles for page layout                                                                                                                      |
| `src/modules/floorEditor/components/PropertiesPanel.styles.ts` | MUI sx styles for properties panel (including Floor Settings styles)                                                                               |

---

## Design Constraints

1. **Mobile-first responsive**: The editor should work across mobile (<600px), tablet (600–1024px), and desktop (>
   1024px). On mobile and tablet, the sidebars should collapse or slide in/out as overlays. The canvas must adapt to
   available viewport width.

2. **Dark theme**: The editor has a dark background with visible grid. Follow existing MUI 9 dark theme (
   `background.default`, `background.paper`, gold accent #d4a853). All sidebar panels use `background.paper`.

3. **Performance**: Canvas rendering must be performant with 50+ tables and decorative elements. Use Konva `Shape` scene
   functions for batched drawing (as already done in `GridLayer.tsx`). Avoid unnecessary re-renders — memoize Konva
   components with `React.memo` where applicable.

4. **Edit Mode requires ≥1440px viewport**: Per the two-mode architecture, Edit Mode is restricted to large screens.
   View Mode works on all screen sizes.

5. **All imports must use path aliases** (no relative imports). Follow the existing pattern using `@/` for source files.

6. **New or changed behaviour MUST be tested**, per `.ai/rules/testing-rules.md`; there is no per-file test or coverage quota.
   Follow the existing test patterns in `src/modules/floorEditor/__tests__/`.

7. **TanStack Query for all Firestore reads/writes**. Never use raw Firestore SDK calls in components. Always go through
   the hooks layer (`useTable`, `useCreateTable`, `useUpdateTable`, `useDeleteTable`, etc.).

8. **The two-mode architecture must be respected**: Edit Mode for layout editing (venue settings), View Mode for daily
   operations (event floor view). Floor maps are venue-level, not event-level.

9. **Floor map lifecycle:** Floor maps belong to Venues, not Events. Hierarchy is `Venue → Floors[]`. Each floor is
   explicitly created by the user in Venue Settings → Floor Management. The current `useAutoCreateFloorMap` auto-create
   is a temporary development shortcut and MUST be removed before production.

---

## Architectural Decisions

| #       | Decision                                              | Status    | Details                                                                                                                                                    |
|---------|-------------------------------------------------------|-----------|------------------------------------------------------------------------------------------------------------------------------------------------------------|
| ADR-016 | Grid size unified as `gridSize` on floor map          | ✅ Adopted | `gridUtils` and `snapUtils` both read from `floorMap.gridSize`. Default: 40px.                                                                             |
| ADR-017 | Floor maps are venue-level, managed in Venue Settings | ✅ Adopted | Event pages reference a floor map via `event.floorMapId` but never own one. Auto-create is a temporary dev shortcut. See Design Constraint #9.             |
| ADR-018 | Rotation UI implemented immediately                   | ✅ Adopted | Slider (0°–360°) + numeric input + increment buttons. Data already exists in Firestore.                                                                    |
| ADR-019 | Appearance color picker with fill + border override   | ✅ Adopted | `appearance: { fillColor, borderColor? }` on table document. Optional override of status colors.                                                           |
| ADR-020 | Unified floor element type for all future elements    | ⏳ Planned | All new element types (seating, venue features, structures) should use `FloorElement` base type. Existing `Table` type remains unchanged until refactored. |

---

## Implementation Phasing

### Current Phase (MVP) — Phase 2 + 2.5 (Completed Steps)

| Step | Feature                                                           | Status |
|------|-------------------------------------------------------------------|--------|
| 1    | Firestore collections (organizations, venues, tables, floor_maps) | ✅      |
| 2    | TanStack Query hooks for tables + floor maps CRUD                 | ✅      |
| 3    | Basic react-konva Stage with dot grid                             | ✅      |
| 4    | Table shapes rendering from Firestore (status colors)             | ✅      |
| 5    | Drag to move tables + grid snap + room bounds clamp               | ✅      |
| 6    | Library sidebar (click to place at viewport center)               | ✅      |
| 7    | Selection system (click, static blue editor ring / red pulsing event-floor highlight, toggle deselect) | ✅  |
| 8    | Properties panel (label, capacity, shape, X, Y, W, H, delete)     | ✅      |
| 9    | Auto-create default floor map                                     | ✅      |
| 10   | Zoom (mouse wheel, centered on cursor)                            | ✅      |
| 11   | Top toolbar (floor name, grid, preview, zoom controls, save)      | ✅      |
| 12   | Bottom status bar (cursor position, relative zoom percentage)     | ✅      |
| 13   | Floor Settings (width, height, background, preset colors)         | ✅      |
| 14   | Grid toggle button                                                | ✅      |
| 15   | Preview button (view mode toggle)                                 | ✅      |
| 16   | Collapsible sidebar sections (Tools, Tables, Venue Features)      | ✅      |

### Next Phase — Phase 2.5 (Missing MVP Features)

| Priority | Feature                                                       | Status | Dependencies     |
|----------|---------------------------------------------------------------|--------|------------------|
| 1        | Top toolbar (floor name, save, zoom controls, undo/redo)      | ✅      | None             |
| 2        | Save button with state indicator (Saved/Saving/Unsaved)       | ✅      | Top toolbar      |
| 3        | Zoom UI controls (− / + / fit)                                | ✅      | Top toolbar      |
| 4        | More table templates (cocktail, lounge)                       | ⬜      | Library sidebar  |
| 5        | Rotation UI in properties panel                               | ⬜      | Properties panel |
| 6        | Appearance color picker                                       | ⬜      | Properties panel |
| 7        | Drag-and-drop from sidebar (instead of click-to-place)        | ⬜      | Library sidebar  |
| 8        | Floor Settings (width, height, background, preset colors)     | ✅      | Properties panel |
| 9        | Bottom status bar (cursor position, relative zoom percentage) | ✅      | None             |
| 10       | Grid toggle button                                            | ✅      | Top toolbar      |
| 11       | Preview button (view mode toggle)                             | ✅      | Top toolbar      |
| 12       | Venue Features section (pool, palm tree, stage, etc.)         | ⚠️     | Library sidebar  |
| 13       | Seating elements (chairs, benches, couches, booths)           | ⬜      | Library sidebar  |

> **Note:** Rotation UI and Appearance Color Picker are formally decided and will be implemented in Phase 2.5 per the
> resolutions in this document.

### Phase 3 — Reservations & View Mode

| Priority | Feature                                            | Status     | Dependencies         |
|----------|----------------------------------------------------|------------|----------------------|
| 1        | View Mode (read-only canvas, all screen sizes)     | ⬜          | None                 |
| 2        | Viewport gate (block Edit Mode on <1440px)         | ⬜          | View Mode            |
| 3        | Reservation popup on table tap (View Mode)         | ✅ Complete | View Mode            |
| 4        | Zones (A, B, C, D, S) with labels and colors       | ⬜          | Canvas               |
| 5        | Venue layout elements (Stage, DJ Booth, VIP Room)  | ⬜          | Canvas               |
| 6        | Walkways and structural elements                   | ⬜          | Canvas               |
| 7        | Multi-selection                                    | ⬜          | Selection system     |
| 8        | Resize handles on canvas                           | ⬜          | Selection system     |
| 9        | Copy/paste elements                                | ⬜          | Selection system     |
| 10       | Context menu (right-click)                         | ⬜          | Selection system     |
| 11       | Reservation integration (table status transitions) | ✅ Complete | Phase 3 reservations |
| 12       | Import/export (JSON, image, PDF)                   | ⬜          | Top toolbar          |

### Phase 4 — Editor Polish

| Priority | Feature                                           | Dependencies    |
|----------|---------------------------------------------------|-----------------|
| 1        | Undo/redo system (50 action stack)                | All mutations   |
| 2        | Layer management (z-ordering UI)                  | Canvas          |
| 3        | Element grouping (group/ungroup)                  | Multi-selection |
| 4        | Floor templates (preset layouts)                  | Import/export   |
| 5        | Keyboard shortcuts (Delete, Ctrl+Z, Ctrl+S, etc.) | All features    |
| 6        | Floor map selector + new map creation             | Top toolbar     |

### Future

| Feature                                       | Notes                             |
|-----------------------------------------------|-----------------------------------|
| Canvas minimap                                | Navigation aid for large floors   |
| Background image upload                       | Real floor plan overlay           |
| Floor plan overlay                            | Reference blueprint overlay       |
| Pinch-to-zoom on touch devices                | Implemented — View & Manage modes |
| Tonight's availability timeline in properties | Requires reservation data         |

---

## Cross-References

- `docs/archive/architecture/floor-plan-editor.md` — Original detailed specification (two-mode architecture, View Mode,
  reservation popup, data flow)
- `docs/architecture/firestore-data-model.md` — §2.4 floor_maps schema, tables schema
- `docs/architecture/firestore-data-model-diagram.md` — Visual collection relationships
- `.ai/context/decisions.md` — ADR-014 (react-konva), ADR-015 (floor map persistence)
- `.ai/context/responsive-strategy.md` — Breakpoints, viewport rules
- `docs/archive/progress.md` — Current implementation progress tracker
- `docs/pages/floor-canvas.md` — Floor Canvas page documentation
