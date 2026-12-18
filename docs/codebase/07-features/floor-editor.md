# Floor Editor

## Purpose

This page describes the canvas-based floor editor and the immutable snapshots created for events. It is written for developers working on canvas interactions and for reviewers checking snapshot semantics.

## Overview

The editor uses `react-konva` to draw a grid, table shapes, and a properties panel. A venue editor edits the live `floorMaps` document; an event editor works against an `eventFloorMaps` snapshot created at event time. "Live" status is derived from reservations and refreshed by polling.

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

Pages (`VenueFloorEditorPage`, `EventFloorPage`, `FloorEditorPage`) compose `FloorEditorShell` with `FloorCanvas`, `GridLayer`, `TableLayer`, and `TableShape`. Gesture and snapping utilities live in `src/modules/floorEditor/utils/`. Table status is derived, not stored, through `useTableStatusMap`. Editor selection renders a static, non-red primary-blue ring (`#5B8CFF`) with no overlay or animation; the high-visibility red ring (`#F87171`) plus a body-matching red overlay pulsing from opacity 0.2 to 0.6 is reserved for the event-floor operational surfaces (`EventFloorPage`, `EventAllTablesPage`, `ReservationFloorPlanPage`, which pass `previewMode + tableClickable`). Status-body colors remain unchanged. On `EventFloorPage` the header includes a subtitle and an accessible `recenter floor map` control (`CenterFocusStrong` → `fitToScreen`), and the page applies the shared subtle radial background.

## Implementation Details

1. **Entry point:** `floor-maps/floors/:floorMapId/edit` renders `VenueFloorEditorPage`; `operations/events/:eventId/floors/:floorId` renders `EventFloorPage`.
2. **Components:** `FloorEditorShell`, `FloorCanvas`, `GridLayer`, `TableLayer`, `TableShape`, `LibrarySidebar`, `PropertiesPanel`, `StatusBar`, `FloorEditorTopBar`, `ReservationFormDialog`.
3. **Hooks / state:** `useResolveFloorMapId`, `useAutoCreateFloorMap`, `useCanvasZoom`, `useSelection`, `useContainerSize`, `useTableStatusMap`; query keys `floorMapKeys`, `tableKeys`, `eventFloorMapKeys`.
4. **Services called:** `src/services/floorMaps.ts`, `src/services/tables.ts`, `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`), `src/services/events.ts`, `src/services/reservations.ts`, `src/services/guests.ts` (`findOrCreateGuest`).
5. **Collections accessed:** `floorMaps`, `tables`, `events`, `eventFloorMaps`, `reservations`, `guestProfiles`.
6. **Authorization checks:** Venue editor requires `floors:UPDATE`; `EventFloorPage` requires `events:READ`; preview surfaces use `floorPreview.view` through `Can`.
7. **Post-success behaviour:** Canvas/table writes call `updateTable`/`createTable` and invalidate `tableKeys`; event creation batches an `events` doc and an immutable snapshot and backfills `floorMapSnapshotId`.
8. **Error handling:** `ReservationFormDialog` validates inline; `ErrorState`/`ErrorDialog` and normalized service errors surface canvas and save failures. `VenueFloorEditorPage` waits for the map query and shows `ErrorDialog` with a Back to Floor Maps action when the map is missing or fails to load.

## Source Code References

- `src/modules/floorEditor/pages/VenueFloorEditorPage.tsx` (`VenueFloorEditorPage`)
- `src/modules/floorEditor/pages/EventFloorPage.tsx` (`EventFloorPage`, `deriveTableAction`)
- `src/modules/floorEditor/components/FloorCanvas.tsx` (`FloorCanvas`)
- `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`)
- `src/hooks/useTableStatusMap.ts` (`useTableStatusMap`)

## Dependencies and Relationships

The editor depends on [Floor Maps](../07-features/floor-maps.md) and [Tables](../07-features/tables.md), and creates the snapshots documented in [Events](../07-features/events.md). Derived statuses come from [Data Lifecycle](../05-data-model/data-lifecycle.md). External reference is [Floor Editor Specification](../../architecture/floor-editor-spec.md).

## Important Considerations

- `createEventWithSnapshot` serializes canvas metadata and table geometry into `canvasData`; `originalFloorMapVersion` uses `Date.now()`, not a version counter.
- Snapshots are immutable (`update: false` in rules); a new snapshot is created instead of editing one.
- "Real-time" status is opt-in 30-second polling, not `onSnapshot`.
- Rotation/resize handles, zones, undo/redo, and multi-select are not implemented.

## Related Documentation

- [Floor Editor Specification](../../architecture/floor-editor-spec.md)
- [Floor Maps](../07-features/floor-maps.md)
- [Reservations](../07-features/reservations.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Canvas editing, snapshots, status derivation, and poll-based updates.
> **Verified against:** `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`), `src/modules/floorEditor/pages/EventFloorPage.tsx` (`EventFloorPage`)
> **Not covered / gaps:** Rotation/resize, zones, undo/redo, and multi-select are not implemented.
