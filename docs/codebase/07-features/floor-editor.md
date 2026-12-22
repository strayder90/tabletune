# Floor Editor

## Purpose

This page describes the canvas-based floor editor and the immutable snapshots created for events. It is written for developers working on canvas interactions and for reviewers checking snapshot semantics.

## Overview

The editor uses `react-konva` to draw a grid and table shapes alongside a library and properties panel. The venue editor edits live `floorMaps` and `tables` documents. Event floor views use the event snapshot for operational display. Table status is derived from reservations and refreshed by polling.

### Diagram D8 Event Floor Map Relationships
```mermaid
flowchart LR
  F["Floor Map"] --> T["Tables"]
  F --> S["Event Floor Map Snapshot"]
  E["Event"] --> S
  S --> C["Canvas Data JSON"]
  T --> C
  E --> RS["Reservations"]
  RS --> TS["Derived Table Status"]
```

## Architecture

The venue editor composes `FloorEditorShell` with `FloorCanvas`, `GridLayer`, `TableLayer`, and `TableShape`. The event floor page uses the shared canvas for operational display. Gesture and snapping utilities live in `src/modules/floorEditor/utils/`. Table status is derived, not stored, through `useTableStatusMap`. Editor selection renders a static, non-red primary-blue ring (`#5B8CFF`) with no overlay or animation; the high-visibility red ring (`#F87171`) plus a body-matching red overlay pulsing from opacity 0.2 to 0.6 is reserved for the event-floor operational surfaces (`EventFloorPage`, `EventAllTablesPage`, `ReservationFloorPlanPage`, which pass `previewMode + tableClickable`). Status-body colors remain unchanged. The dashboard preview projects the shared table dimensions, seat geometry, surface colors, and floor structures into HTML. It retains its read-only layout and status strokes. On `EventFloorPage` the header includes a subtitle and an accessible `recenter floor map` control (`CenterFocusStrong` → `fitToScreen`), and the page applies the shared subtle radial background.

## Structural elements

Floor maps can store an optional `structureElements` array for walls, doors, windows, columns, dividers, stairs,
entrances and exits. Elements have floor-local positions, dimensions, rotation, color, lock state and layer order.
Doors and windows can reference a wall. The shared canvas draws these elements on operational maps and in the editor.
The editor library and inspector provide placement, wall drawing, endpoint handles, property editing, locking, duplication and deletion.
Existing maps without the array render with no structural elements.

The library groups structural tools in a collapsible section with icons. Select a tool to place an element or draw a wall. Draw wall shows an inline drag instruction.
The inspector exposes numeric geometry, color, wall attachment and lock controls. Free rotation supports arbitrary angles. Rotating a door or window detaches it from its wall.
The table and structure inspectors provide stacking controls to bring an object forward or to the front, or send it
backward or to the back. The optional floor `objectOrder` records table and structure keys together. Older floors use
the existing structure layer order as a fallback. JSON export replaces table IDs with positional keys and import
remaps those keys to the new table IDs.

The array is stored on the floor document under the existing floor update permission. Version 2 JSON includes
structures and validates their IDs and wall references; version 1 imports remain supported. Event snapshot
serialization includes the structures in `canvasData`. Snapshot contents and live floor rendering can differ
where an operational view resolves the original floor.

## Implementation Details

1. **Entry point:** `floor-maps/floors/:floorMapId/edit` renders `VenueFloorEditorPage`; `operations/events/:eventId/floors/:floorId` renders `EventFloorPage`.
2. **Components:** `FloorEditorShell`, `FloorCanvas`, `GridLayer`, `TableLayer`, `TableShape`, `LibrarySidebar`, `PropertiesPanel`, `StatusBar`, `FloorEditorTopBar`, `ReservationFormDialog`.
3. **Hooks / state:** `useFloorEditorHistory` serializes writes, tracks up to 50 reversible actions and exposes save/error state. `useCanvasZoom`, `useSelection` and `useContainerSize` manage canvas interaction. Query keys include `floorMapKeys` and `tableKeys`.
4. **Services called:** `src/services/floorMaps.ts`, `src/services/tables.ts`, `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`), `src/services/events.ts`, `src/services/reservations.ts`, `src/services/guests.ts` (`findOrCreateGuest`).
5. **Collections accessed:** `floorMaps`, `tables`, `events`, `eventFloorMaps`, `reservations`, `guestProfiles`.
6. **Authorization checks:** Venue editor requires `floors:UPDATE`; `EventFloorPage` requires `events:READ`; preview surfaces use `floorPreview.view` through `Can`.
7. **Post-success behaviour:** Table edits are shown optimistically and rolled back on failure. Writes refresh the relevant query caches. Undo and redo check current values before replaying changes. Deletion is refused when a reservation references the table, and restoration retains its original ID.
8. **Error handling:** `ReservationFormDialog` validates inline; `ErrorState`/`ErrorDialog` and normalized service errors surface canvas and save failures. `VenueFloorEditorPage` waits for the map query and shows `ErrorDialog` with a Back to Floor Maps action when the map is missing or fails to load.

## Source Code References

- `src/modules/floorEditor/pages/VenueFloorEditorPage.tsx` (`VenueFloorEditorPage`)
- `src/modules/floorEditor/pages/EventFloorPage.tsx` (`EventFloorPage`, `deriveTableAction`)
- `src/modules/floorEditor/components/FloorCanvas.tsx` (`FloorCanvas`)
- `src/modules/floorEditor/hooks/useFloorEditorHistory.ts` (`useFloorEditorHistory`)
- `src/modules/floorEditor/utils/floorPlanFile.ts` (portable JSON validation)
- `src/services/floorPlanPersistence.ts` (atomic import and ID-preserving restoration)
- `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`)
- `src/hooks/useTableStatusMap.ts` (`useTableStatusMap`)

## Dependencies and Relationships

The editor depends on [Floor Maps](../07-features/floor-maps.md) and [Tables](../07-features/tables.md), and creates the snapshots documented in [Events](../07-features/events.md). Derived statuses come from [Data Lifecycle](../05-data-model/data-lifecycle.md). External reference is [Floor Editor Specification](../../architecture/floor-editor-spec.md).

## Important Considerations

- `createEventWithSnapshot` serializes canvas metadata and table geometry into `canvasData`; `originalFloorMapVersion` uses `Date.now()`, not a version counter.
- Snapshots are immutable (`update: false` in rules); a new snapshot is created instead of editing one.
- "Real-time" status is opt-in 30-second polling, not `onSnapshot`.
- The venue editor supports table placement, drag, resize and rotation handles, numeric properties, snapping, preview, and keyboard undo/redo. Zones and multi-select remain outside this phase.
- Import and export use versioned TableTune JSON. Export validates the file before download. Import validates size (1 MB), geometry, unique labels and grid density, then creates a new inactive floor with new table IDs in one batch. Reservations and ownership IDs are never copied. Import requires floor and table creation permissions.
- Undo/redo is local to the editor session. Table deletion checks existing reservation references before deleting. This client-side check is not atomic with concurrent reservation creation. History checks can also detect changes made elsewhere before replay, although the read and write are separate operations.

## Related Documentation

- [Floor Editor Specification](../../architecture/floor-editor-spec.md)
- [Floor Maps](../07-features/floor-maps.md)
- [Reservations](../07-features/reservations.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Canvas editing, local history, JSON import/export, snapshots, status derivation, and poll-based updates.
> **Verified against:** `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`), `src/modules/floorEditor/pages/EventFloorPage.tsx` (`EventFloorPage`)
> **Not covered / gaps:** Zones, multi-select, and image/PDF export remain planned. See this page for concurrency limits on history and deletion.
