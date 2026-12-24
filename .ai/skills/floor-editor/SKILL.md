---
name: floor-editor
description: Table Tune floor plans and canvas (Konva). Use when changing the floor editor, table or structure shapes, zoom, pan, gestures, undo, floor import/export, or any page or preview that draws a floor map.
---

# Floor editor and canvas

Code: `src/modules/floorEditor/`. The list of floor maps is a different module, `floors`.

| Surface | Entry | Notes |
|---|---|---|
| Venue floor editor | `VenueFloorEditorPage` → `FloorEditorShell` | `/floor-maps/floors/:floorMapId/edit` |
| Event floor | `EventFloorPage` | Live status; opens reservation dialogs |
| Restaurant floor, tables, reservations | shared `FloorCanvas` | Operational or read-only views |
| Dashboard preview | `EventFloorPreview` | HTML, not Konva; uses the same dimensions from `tableUtils` |

`FloorEditorPage` is not routed. Don't extend it.

## How it fits together

- `FloorCanvas` → `GridLayer`, `StructureLayer`, `TableLayer` → `TableShape`. A change to `TableShape` or `tableUtils`
  shows on **every** surface above, so check them all.
- `useCanvasZoom` owns zoom, pan and touch gestures; the maths is in `utils/canvasGestures.ts`. In the editor it lives in
  `EditorCanvas`, so zooming never renders the panels. Read "Speed on large floors" in `docs/pages/floor-canvas.md` first.
- `useFloorDraft` holds edits, undo and redo in memory. `useFloorPersistence` checks permissions and saves the difference in one
  atomic commit. Don't call table or floor mutations directly from editor components.
- Pure geometry lives in `utils/` (`editorGeometry`, `structureGeometry`, `snapUtils`, `gridUtils`, `tableUtils`). Put new
  maths there and test it there.

## Rules

- Take constants from source, not docs: `ROOM_WIDTH`, `ROOM_HEIGHT`, `MIN_ZOOM`, `MAX_ZOOM`, `DEFAULT_GRID_STEP`,
  `MAX_STRUCTURES`. A floor map overrides room size and step with `canvasWidth`, `canvasHeight` and `gridStep`.
- Tables hold layout only. Status comes from `useTableStatusMap()`; shape and position never encode it.
- Tables stay inside the room (`clampToRoomBounds`) and snap to the grid.
- Selection in the editor is a static blue ring; the blinking red highlight belongs to operational
  floors only (event, restaurant, reservation and table floors).
- A table referenced by a reservation can't be deleted. Labels are unique per floor, ignoring case.
- Save writes only what the draft changed. A new table or floor field must be added to `utils/floorPlanChanges.ts`,
  `utils/floorPlanFile.ts` and `services/floorPlanPersistence.ts`, or it is not saved, exported or duplicated.
- Create, update and delete have separate permission bits on `tables`; room and structure changes need `floors` UPDATE.
- Event floors are immutable snapshots: editing the venue floor doesn't change existing events.
- Canvas objects are memoized: use `useStableCallback` for handlers. Batch drawing into one Konva `Shape` where possible, and remove native listeners on unmount.
- After gesture changes, check wheel, right- and middle-button drag (`useButtonPan`), pinch and double-tap.

## Tests and docs

Test geometry and history logic with plain unit tests; for components, mock `react-konva` as the existing tests do.
Behaviour: `docs/pages/floor-canvas.md`, `docs/pages/event-floor.md`, `docs/pages/floor-maps.md`. Past mistakes: search
`.ai/memory/lessons/floor-editor.md`.
