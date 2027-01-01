# Floor canvas and floor editor

How floor plans are drawn and edited today. The canvas is shared by the venue editor, the event floor, the restaurant
floor and the table maps, so a visual change shows on all of them. Code: `src/modules/floorEditor/`.

The editor uses `react-konva` to draw a grid and table shapes alongside a library and properties panel. The venue editor edits live `floorMaps` and `tables` documents. Event floor views show the live floor too; only older events have a stored copy (snapshot) of their own. Table status is derived from reservations and follows them live.

```mermaid
flowchart LR
  F["Floor Map"] --> T["Tables"]
  F --> S["Event floor (older events: stored snapshot)"]
  E["Event"] --> S
  S --> C["Canvas Data JSON"]
  T --> C
  E --> RS["Reservations"]
  RS --> TS["Derived Table Status"]
```

## Rendering and selection

The venue editor composes `FloorEditorShell` with `EditorCanvas` (zoom, position and size), `FloorCanvas`, `GridLayer`, `TableLayer`, and `TableShape`. The event floor page uses the shared canvas for operational display. Gesture and snapping utilities live in `src/modules/floorEditor/utils/`. Table status is derived, not stored, through `useTableStatusMap`. Editor selection renders a static, non-red primary-blue ring (`#5B8CFF`) with no overlay or animation; the high-visibility red ring (`#F87171`) plus a body-matching red overlay pulsing from opacity 0.2 to 0.6 is reserved for the event-floor operational surfaces (`EventFloorPage`, `EventAllTablesPage`, `ReservationFloorPlanPage`, which pass `previewMode + tableClickable`). Status-body colors remain unchanged. The dashboard preview projects the shared table dimensions, seat geometry, surface colors, and floor structures into HTML. It retains its read-only layout and status strokes. On `EventFloorPage` the header includes a subtitle and an accessible `recenter floor map` control (`CenterFocusStrong` → `fitToScreen`), and the page applies the shared subtle radial background.

## Mobile floor orientation

The dashboard preview and operational floor views offer rotation in windows under 1200 px wide. On devices
with a coarse primary pointer, such as a touchscreen tablet, the control remains available up to and including
1366 px, even in landscape.

On these screens the view turns the room 90° clockwise automatically
when that lets the map fit at least 15% larger. Both orientations use the same maximum zoom and an 8 px inset
on each side for this comparison. Operational views also use that inset when fitting the room to the screen.
Table labels stay upright as the room turns. On the operational canvas, labels of up to four characters use
18 px instead of 16 px before scaling when the table is at least 60 px wide and tall.

Use the rotate button to turn the view clockwise in 90° steps. The device remembers your choice separately
for each account, floor map and level. Even a manual return to 0° overrides automatic rotation.
If browser storage is blocked, the choice lasts only in the open view. Rotation leaves the saved layout,
wider views outside these limits and the floor editor unchanged.

## Editor sidebars and navigation

On two-floor maps, choose **Floor 1** or **Floor 2** beside the zoom controls. Single-floor maps hide the switch,
and so does preview, which shows the floor you were on. Switching keeps one unsaved draft
and undo history for the map. Undo and Redo open the floor where the affected change was made. Each level has separate canvas settings, objects, zones and table positions.
Table layout tools act on the displayed level and check labels across both levels.

Version 2 JSON includes both layouts and a shared table list. Import validates each level's zone memberships
and stacking references, rejects upstairs tables without an upstairs layout, and remaps references to fresh
table IDs. The 200-table limit applies to the whole file.

The Library groups its tools into collapsible sections. Its chevron points right when collapsed and down when expanded.
Sections appear in this order when available: Structure, Basic Shapes, Tables & Seating, Venue Features, Zones & Regions, Tools.
The inspector has collapsible Floor Settings, Properties and History sections, with the chevron before the label.
Library and inspector sections share full-width headers and an animated collapse. Expanded content has inset spacing.
Section headers highlight on hover. The toolbar controls library visibility from a single toggle.
The canvas adjusts as the sidebars open and close, with transitions disabled when reduced motion is requested.
Preview resizing retains the canvas viewport anchor. Selection changes preserve the objects' stack order.
Selecting a table or structure opens Properties. History contains the draft changes and Undo/Redo controls.
Round table diameter and rotation share a row in Properties. Duplicate and Delete actions use a two-column layout.
Structure properties group Rotation and Color in a row. The stacking controls are labelled Layer order.
The sidebars scroll independently without visible scrollbars.

Floor backgrounds, zones, area labels, structures and shapes use a shared color picker. In the editor sidebar
on larger screens, it opens 8 px beside the swatch, preferring the right side. On phones or when neither side
fits, it opens above or below the swatch, wherever there is more
room. Only the color controls scroll. **Apply** and **Cancel** stay visible above the phone navigation bar and keyboard.

Choose a color visually, enter
HEX or RGB values, or select a preset or recent color. Recent colors are stored on the device. Supported browsers
also offer a screen eyedropper. The picker popup hides during screen sampling and returns after selection or
cancel. HEX Copy and Paste and RGB Copy use the device clipboard when available, with a
green check icon for successful actions. Apply commits the picker selection; Cancel closes it without changing
the color. HEX fields also commit valid values on blur.

Pan mode clears the selection and allows dragging the canvas over tables or structures without moving them.
Switch back to selection mode to edit objects. Leaving with unsaved changes opens an Unsaved changes dialog.
The dialog shows a warning icon. Close or No returns to the editor. Yes exits and loses the unsaved changes.

## Structural elements

Floor maps can store an optional `structureElements` array for walls, doors, windows, columns, dividers, stairs,
entrances and exits. Elements have floor-local positions, dimensions, rotation, color, lock state and layer order.
Doors and windows can reference a wall. Doors can also store `hinge` (`left` or `right`) and `swing` (`up` or `down`,
relative to the unrotated door); doors without them hinge left and open up. The shared canvas draws these elements on operational maps and in the editor.
The editor library and inspector provide placement, wall drawing, endpoint handles, property editing, locking, duplication and deletion.
Existing maps without the array render with no structural elements.

## Decorative furniture and venue features

The Library offers chairs, sofas, bar stools and high tables under Tables & Seating. These are independent decorative
objects and do not receive reservations or change a table's generated seats. Venue Features includes bars, DJ booths,
dance floors, stages, reception desks, kitchens, restrooms, cloakrooms, storage, plants, palm trees, pools, sunbeds,
parasols, cabanas, offices, rope dividers, elevators and service stations. Smoking Area, Outdoor Terrace and VIP Area
are named zones. Place an item from the Library or drag it onto the canvas. Properties supports position, size,
rotation, locking, duplication, deletion and layer ordering.

Areas are translucent, color-coded zones placed behind other objects by default. Edit Area name in Properties.
Tables inside an area remain independently reservable. Names are saved with the decorations and round-trip through JSON.
Elevator and Service Station use illustrated artwork and the regular decoration layer controls.

## Zones and regions

Use Zones & Regions to add a zone, rename it, change its color or hide its boundary. Assign tables in Properties
by opening Select tables from list or dragging a rectangle on the canvas. The list starts collapsed and supports search.
Drawing selects tables whose visual centres fall
inside the rectangle. Click individual tables to add or remove them. A table can belong to only one zone, including
hidden zones. Drawing or moving a zone rejects overlaps with other zones and tables assigned elsewhere. A selected
drawn zone can be moved on the canvas. Older zones without drawn bounds fit assigned tables' rotated footprints
with padding. The library shows table and seat counts. Named area features can also contain table assignments.
Closing Properties, pressing Escape or hiding the inspector cancels table assignment mode.

In Properties, position the area name at the top left, top centre, top right or centre. Use **Font color** beside
**Font size** to change the label independently of **Zone color** and opacity. Type a HEX value directly or open
the color swatch for copy and paste controls. Unlock a locked area before editing.
Saved labels keep their custom color in `style.fill`, including through JSON export and import. Areas without a
custom color retain their default label colors. Saved boundaries use solid borders. The table picker scrolls with the sidebar.

Zones group tables for display and do not change individual reservations. Operational floor maps and the dashboard
preview render zone boundaries. The app no longer makes event snapshots. Stored ones that hold table IDs keep
their own layout; those without use the existing floor resolution. JSON export
uses table indexes for zone references and import remaps them to the new table IDs.

Decorations are stored in the optional `decorElements` array on the floor document. Existing floors without it remain
valid. The shared canvas and dashboard preview render the same artwork. Event snapshots include decorations when
created, and version 2 JSON import/export supports up to 300 decorations. Furniture and structures have separate IDs
and share the floor's `objectOrder` with tables.

## Basic shapes and text

Basic Shapes provides Rectangle, Circle, Line, Arrow, Polygon, Text label and Direction indicator. Place or drag them
from the Library, then use Properties to adjust geometry, rotation and styling. Shape styles include fill, border,
border thickness and opacity where applicable. Rectangles also support corner radius. Text labels and direction
indicators support label text, font size, weight and alignment. Polygons support 3–12 sides and draggable vertex handles.
Circles keep equal width and height when resized.
Properties groups geometry under Position & size for tables, structures and decorations, with a divider after it.
Zones use their boundary controls instead of numeric position fields. Zone color follows opacity, and a divider
separates the appearance controls from Show zone.
Structures and Basic Shapes have an Appearance section. For Basic Shapes, opacity is at the end of that section.

Shapes use `decorElements` and share the same layer controls, undo/redo, event snapshots and version 2 JSON import/export
as other decorations. Optional style and polygon point values preserve defaults for older floor maps.

## Table layout

Open Table layout in the inspector and select a positioned table as the source for a horizontal or vertical row
or a grid. The panel opens in Row mode, or Renumber when table creation is unavailable. The preview shows the new
tables before applying the layout. Spacing is measured between rotated
table footprints. The planner rejects overlaps, layouts outside the floor and layouts exceeding 200 tables.

Renumber applies a prefix and starting number to selected tables or all tables. It orders tables by visual centre
from top to bottom, then left to right, and rejects duplicate labels. Renumbering keeps existing table IDs and
reservation references. Duplicated tables receive new IDs. Each applied layout is one local undo/redo step and
uses the existing draft Save workflow.

For selected tables, open Select tables from list to search and check entries. The list starts collapsed and retains
selections when closed.

The Tools section provides multi-select, measurement, alignment, distribution, locking and grid snapping. In
Multi-select, tap tables, structures or decorations to toggle selection, then drag a selected object to move them all.
Zones and locked objects are excluded. Align requires two selected objects and Distribute requires three.
Lock selection applies to tables, structures and decorations. Moves and arrangements form one draft undo/redo step.
Measure takes two canvas points and displays their distance in canvas units; Clear measurement removes it.
The Snap to grid switches in Tools and the status bar share an explanatory tooltip. In Tools, the tooltip covers
the label and switch row.

### Selecting and editing several objects

With the Select tool, Shift, Ctrl or Cmd and a click adds an object to the selection or removes it. Dragging with the mouse
from an empty spot selects everything the rectangle touches. A locked object or a zone can only be selected on its own.
Properties then offers Group, Ungroup, Send to back, Bring to front, Lock, Duplicate and Delete for the whole selection.
Every action is one undo step.

- **Groups** are saved in the floor's `objectGroups`. Clicking or dragging one member selects or moves the group. An object
  belongs to one group at most. Locked members stay behind.
- **Table locks** are saved in `lockedTableIds` and need `floors` UPDATE. Structures and decorations keep their own `locked` field.
  A locked table can be selected, but not moved, resized, edited or deleted.
- **Copies** get new IDs and the next free table labels, and are never locked. Doors, zones and groups are linked to the copied
  walls and tables. The clipboard works between both floors of a map and is cleared when the editor closes. Tables are placed
  in the nearest free space; other objects are offset by one grid step per copy.
- **Doors and windows** follow a wall that is moved. Moved on their own, they join the nearest wall or leave theirs.
- **Smart guides** appear while dragging when an edge or centre lines up with another object. The object snaps to the line, which
  takes priority over the grid on that axis. A single wall joins other walls instead.
- **Overlaps** are outlined in red and counted in the status bar. They compare true rotated outlines of tables with other tables,
  walls, columns, dividers, stairs, bars and rooms such as a kitchen. Seating, zones and shapes are ignored. Overlaps never block saving.
- **Layers** in the inspector lists every object, front first. Click to select, drag or use the arrows to reorder, and lock or unlock.

| Shortcut | Action |
|---|---|
| Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z | Undo, redo |
| Ctrl+C, Ctrl+V, Ctrl+D | Copy, paste, duplicate |
| Ctrl+A | Select all |
| Ctrl+G, Ctrl+Shift+G | Group, ungroup |
| Delete or Backspace | Delete the selection |
| Arrow keys, with Shift | Move by one grid step, by one unit |
| Escape | Leave the current tool, then deselect |
| Space and drag | Pan |

On a Mac, Cmd replaces Ctrl. Shortcuts do nothing while typing in a field or while a dialog or menu is open. To pan with the mouse,
hold the right or middle button and drag, from an empty spot or an object, or use Space or the Pan tool; one finger on an empty spot still pans on touch screens. Two fingers zoom, also when
they rest on objects, which stay where they are. While one finger is dragging an object, a second finger is ignored.

Before a save that deletes tables, the editor asks whether any of them is reserved. If one is, nothing is written and the
message names it. Undo the deletion to save the other changes.

The library groups structural tools in a collapsible section with icons. Select a tool to place an element or draw a wall. Draw wall shows an inline drag instruction. One finger draws on touch
screens, and a second finger cancels the wall and zooms instead.

Walls join along their centre lines. An endpoint within one grid step, or 12 units if that is larger, snaps to another wall's endpoint
when a wall is drawn, placed, moved or has an endpoint dragged. This also applies with grid snapping off. Doors and windows stay centred
across the thickness of their wall.

Canvas handles resize the selected element. Walls use endpoint handles for length and side handles for thickness, and doors
and windows only change width. A resize that does not fit in the room is discarded.
The inspector exposes numeric geometry, color, wall attachment and lock controls. Free rotation supports arbitrary angles. Rotating a door or window detaches it from its wall.
Doors have Flip hinge and Flip side buttons. Color changes are applied once when confirmed in the picker.

`utils/structureAppearance.ts` defines how each element looks. `StructureLayer` (Konva) and `StructurePreview` (SVG, on the
dashboard) both draw from it, so change it there rather than in either component.
The table, structure and decoration inspectors provide stacking controls to bring an object forward or to the front, or send it
backward or to the back. The optional floor `objectOrder` records table, structure and decoration keys together. Older floors use
the existing structure layer order as a fallback. JSON export replaces table IDs with positional keys and import
remaps those keys to the new table IDs. Groups and table locks are exported and remapped the same way.

The arrays are stored on the floor document under the existing floor update permission. Version 2 JSON includes
structures and decorations and validates their IDs and wall references; version 1 imports remain supported. Event snapshot
serialization includes structures and decorations in `canvasData`. Snapshot contents and live floor rendering can differ
where an operational view resolves the original floor.

## How it works

1. **Entry point:** `floor-maps/floors/:floorMapId/edit` renders `VenueFloorEditorPage`; `operations/events/:eventId/floors/:floorId` renders `EventFloorPage`.
2. **Components:** `FloorEditorShell`, `EditorCanvas`, `FloorCanvas`, `GridLayer`, `TableLayer`, `TableShape`, `LibrarySidebar`, `PropertiesPanel`, `StatusBar`, `FloorEditorTopBar`, `ReservationFormDialog`.
3. **Hooks / state:** `useFloorDraft` stages edits in memory and supports undo/redo before saving. `useFloorPersistence` checks permissions and writes a whole draft in one commit. `useCanvasZoom`, `useSelection` and `useContainerSize` manage canvas interaction. Query keys include `floorMapKeys` and `tableKeys`.
4. **Services called:** `src/services/floorMaps.ts`, `src/services/tables.ts`, `src/services/eventFloorMaps.ts` (reads the snapshots of older events), `src/services/events.ts`, `src/services/reservations.ts`, `src/services/guests.ts` (`findOrCreateGuest`).
5. **Collections accessed:** `floorMaps`, `tables`, `events`, `eventFloorMaps`, `reservations`, `guestProfiles`.
6. **Authorization checks:** Venue editor requires `floors:UPDATE`; `EventFloorPage` requires `events:READ`; preview surfaces use `floorPreview.view` through `Can`.
7. **Save behaviour:** Edits appear immediately in the local draft. Save compares the draft with the floor it started from (`utils/floorPlanChanges.ts`) and writes only the difference, in one atomic commit (`saveFloorPlan`). Either everything is saved or nothing is, so a failed save leaves the draft intact to correct and save again. Fields changed elsewhere since the draft began are left alone unless the draft changed them too. Discard restores the last loaded state. Deletion is refused when a reservation references the table.
   Discard is next to Undo and Redo in the canvas toolbar and is unavailable while saving.
   Read-only and error notices use the shared information and error banners.
8. **Error handling:** `ReservationFormDialog` validates inline; `ErrorState`/`ErrorDialog` and normalized service errors surface canvas and save failures. `VenueFloorEditorPage` waits for the map query and shows `ErrorDialog` with a Back to Floor Maps action when the map is missing or fails to load.

## Good to know

- `createEventWithSnapshot`, which nothing calls at the moment, serializes canvas metadata and table geometry into `canvasData`; `originalFloorMapVersion` uses `Date.now()`, not a version counter.
- Stored snapshots are immutable (`update: false` in rules).
- Tables, floor maps and reservations are [live reads](tanstack-query-hooks.md#live-reads-uselivequery). Floor edits reach others when the editor saves, not while dragging. When two people edit one floor, the last save wins for the same part.
- The venue editor supports table placement, drag, resize and rotation handles, numeric properties, snapping, preview, zones, multi-select, groups, locks, layers and keyboard shortcuts.
- **JSON** import and export use a versioned TableTune file. Export is in the menu of the editor, import in the [Add floor map](floor-maps.md) window (`CreateFloorMapDialog`). Export validates the file before download. Import accepts versions 1 and 2, checks size (1 MB), geometry, unique labels and grid density, and says where a damaged file is wrong or that it needs a newer app. It creates a new inactive floor in one commit and gives every table, structure, decoration and group a new ID, keeping their relationships, look and layer order. Unknown fields are refused, so reservations, guests and ownership IDs can never come in. Import requires floor and table creation permissions. When a change makes the file unreadable for older apps, raise `FILE_VERSION` and add an upgrade step in `floorPlanFile.ts`.
- **Image and PDF** export is in the same menu. `FloorImageExport` draws the floor once out of sight with the same `FloorCanvas` in preview mode, so grid, selection and zoom never show. PNG holds the floor on screen, at most 4,096 pixels on its longest side. PDF has an A4 page for every floor, turned to suit the room. Both show the draft as it is, saved or not. `utils/imagePdf.ts` writes the PDF without a library.
- Drafts live in memory until Save. Leaving the editor with unsaved changes prompts for confirmation, and browser unload requests a warning. JSON export requires a clean draft. Editing controls are disabled while saving. Undo/redo is local to the editor session. Table deletion checks existing reservation references before deleting. This client-side check is not atomic with concurrent reservation creation. History checks can also detect changes made elsewhere before replay, although the read and write are separate operations.

## Constants

Take these from source rather than from any document: room size, zoom limits and grid drawing in
`utils/gridUtils.ts`, snapping and room bounds in `utils/snapUtils.ts`, table sizes, seats and colours in
`utils/tableUtils.ts`, structure limits in `utils/structureGeometry.ts`. A floor map overrides the room size and grid
step with `canvasWidth`, `canvasHeight` and `gridStep`.

## Preview mode

Preview hides the library, inspector and editing handles, and keeps zoom and pan. Details:
[Components](floor-canvas/components.md#preview-mode).

## Build notes by topic

Written while the first version was built. Open only the one you need.

| Topic | File |
|---|---|
| Components, props, state, types | [components](floor-canvas/components.md) |
| Zoom, pan, touch gestures, grid, performance | [canvas-and-gestures](floor-canvas/canvas-and-gestures.md) |
| Table shapes, drag, snapping, saving positions | [tables-and-dragging](floor-canvas/tables-and-dragging.md) |
| Library sidebar, placing tables, selection | [library-and-selection](floor-canvas/library-and-selection.md) |
| Properties panel, auto-created floor, file map | [properties-panel](floor-canvas/properties-panel.md) |

Related: [Event floor](event-floor.md), [Floor maps](floor-maps.md), [Tables](tables.md),
[target-state specification](../architecture/floor-editor-spec.md).

## Speed on large floors

The editor is meant to stay quick at the limit of 200 tables per floor map.

- Canvas objects (`TableShape`, `StructureObject`, `DecorObject`) are memoized, so selecting or moving one draws only that one
  again in React. Pass them handlers through `useStableCallback`, and keep the identity of objects that did not change.
- All chairs of a table are one Konva shape. Draw repeated details in one `sceneFunc` rather than as separate nodes.
- Do not give a shape both a stroke and a shadow without `shadowForStrokeEnabled={false}`. Konva otherwise paints it through a
  second canvas as large as the screen.
- Furniture, chairs and table shadows are painted once per kind, size and zoom step by `drawSprite` and then reused as a
  picture. Everything that changes the look must be part of its key.
- Konva repaints the whole floor for every attribute that changes. A tap that moves nothing must change none; dragging is switched
  through `setStageDraggable`, which does not repaint.
- Zoom, position and size live in `EditorCanvas`, not in `FloorEditorShell`, so they never render the panels. Values that
  change many times a second (zoom percentage, mouse position) are a `LiveValue`, read only by the component that shows them.
- Library, toolbar, properties and canvas are memoized. The shell passes them handlers from `useStableHandlers`.
- The canvas follows every wheel step directly. React state follows 150 ms after the last step, or at once when something is
  pressed. During a wheel or pinch zoom `pauseHitDetection` skips the hidden canvas Konva uses to find clicked objects.
- When a side panel opens or closes, `holdWidth` keeps the canvas at the larger of the two widths and centred while the panel
  moves, so the floor is drawn once and not on every frame.
