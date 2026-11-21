# Floor Maps

## Purpose

This page describes floor-map listing, creation, renaming, deletion, and activation. It is written for developers working on map lifecycle and for reviewers checking delete guards.

## Overview

`FloorMapsPage` lists maps with a table on desktop and cards on mobile. `getFloorMapUsage` scans events and snapshots before deletion, distinguishing `direct` and `snapshot` references. `setActiveFloorMap` enforces one active map per venue.

| Route | Operation |
|---|---|
| `floor-maps` | List (`floors:READ`) |
| `floor-maps/add` | Create (`floors:CREATE`) |
| `floor-maps/:floorMapId/edit` | Rename/update (`floors:UPDATE`) |
| `floor-maps/floors/:floorMapId/edit` | Open [Floor Editor](../07-features/floor-editor.md) |

## Architecture

The production `floorMaps` collection shares its name with legacy onboarding documents. Production maps carry `organizationId`, `venueId`, and canvas config; legacy maps carry `ownerId` and `hasBeenUpdated`. Services `floorMaps.ts` and `floors.ts` handle the two shapes separately.

## Implementation Details

1. **Entry point:** `floor-maps` renders `FloorMapsPage` (`src/modules/floors/pages/FloorMapsPage.tsx`).
2. **Components:** `FloorMapsTable`, `MobileFloorMapCard`, `CreateFloorMapDialog`, `RenameFloorMapDialog`, `DeleteFloorMapDialog`.
3. **Hooks / state:** `useFloorMaps` (calls `getFloorMapUsage` for delete guards), `floorMapKeys`, Redux `selectSelectedVenueId`.
4. **Services called:** `src/services/floorMaps.ts` (`getFloorMapsByVenue`, `createFloorMap`, `updateFloorMap`, `setActiveFloorMap`, `deleteFloorMap`, `getFloorMapUsage`), `src/services/floors.ts` for legacy shape.
5. **Collections accessed:** `floorMaps`, plus `events` and `eventFloorMaps` during usage scans.
6. **Authorization checks:** `PermissionGuard` gates floors READ/CREATE/UPDATE; rules apply `can('floors', action)` plus org/venue checks for production maps and owner scope for legacy maps.
7. **Post-success behaviour:** Mutations invalidate `floorMapKeys`; `setActiveFloorMap` batch-updates active flags; blocked deletions surface usage details.
8. **Error handling:** `floorMapSchema` validates creation/rename; `FirestoreServiceError` from services maps to inline errors.

## Source Code References

- `src/modules/floors/pages/FloorMapsPage.tsx` (`FloorMapsPage`)
- `src/modules/floors/hooks/useFloorMaps.ts` (`useFloorMaps`)
- `src/services/floorMaps.ts` (`getFloorMapUsage`, `setActiveFloorMap`)
- `src/modules/floors/forms/floorMapSchema.ts` (`floorMapSchema`)

## Dependencies and Relationships

Maps feed the [Floor Editor](../07-features/floor-editor.md) and are snapshotted into `eventFloorMaps` by [Events](../07-features/events.md). The heterogeneous shape is explained in [Collections and Documents](../05-data-model/collections-and-documents.md). External reference is [Pages: Floor Maps](../../pages/floor-maps.md).

## Important Considerations

- `getFloorMapUsage` flags orphaned maps and unreadable snapshots before allowing deletion.
- The collection holds two shapes; rules branch on the presence of the `organizationId` key.
- `getFloorMapsByOwner` in `src/services/floors.ts` has no non-service caller.
- Rename and delete are gated by floors UPDATE and DELETE bits in rules.

## Related Documentation

- [Pages: Floor Maps](../../pages/floor-maps.md)
- [Floor Editor](../07-features/floor-editor.md)
- [Data Model Overview](../05-data-model/data-model-overview.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Map lifecycle, activation, delete guards, and shape handling.
> **Verified against:** `src/services/floorMaps.ts` (`getFloorMapUsage`), `src/modules/floors/hooks/useFloorMaps.ts` (`useFloorMaps`)
> **Not covered / gaps:** Legacy onboarding map flow is retained for compatibility.
