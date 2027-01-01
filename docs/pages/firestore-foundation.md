# Firestore Foundation — Types, Services, Indexes

> Last verified: 2026-11-21 (collection names and index references reconciled)

> **Phase 2, Step 1** — Created alongside the Firestore service layer.
> Last updated: 2026-06-11

---

## Overview

This document describes the foundational Firestore layer implemented in Phase 2, Step 1:

- **TypeScript types** for all 4 Phase 2 collections plus input types
- **Service functions** for CRUD operations on each collection
- **Error handling** shared across all services
- **Firestore composite indexes** required by the query patterns

The authoritative data model reference is `docs/architecture/firestore-data-model.md`.

---

## Collections

| Collection       | Document ID | Primary Key Fields                  | Service File                    |
|------------------|-------------|-------------------------------------|---------------------------------|
| `organizations/` | Manual      | `ownerId`                           | `src/services/organizations.ts` |
| `venues/`        | Manual      | `organizationId`                    | `src/services/venues.ts`        |
| `tables/`        | Auto-ID     | `venueId`, `floorMapId`, `status`   | `src/services/tables.ts`        |
| `floorMaps/`    | Auto-ID     | `venueId`, `activeMap`, `updatedAt` | `src/services/floorMaps.ts`     |

### Key Fields

| Collection    | Key Fields                                                                                                                                                                                                          |
|---------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| organizations | See [the data model](../architecture/firestore-data-model.md#21--organization-as-top-level-tenant) |
| venues        | `id`, `organizationId`, `name`, `type` (VenueType), `address`, `ownerId`, `createdAt`, `updatedAt`                                                                                                                  |
| tables        | `id`, `venueId`, `floorMapId` (nullable), `label`, `capacity`, `shape` (TableShape), `status` (TableStatus), `currentReservationId` (nullable), `positionX/Y`, `width/height`, `rotation`, `createdAt`, `updatedAt` |
| floorMaps    | `id`, `venueId`, `organizationId`, `name`, `activeMap`, `canvasWidth`, `canvasHeight`, `gridStep`, `createdAt`, `updatedAt`                                                                                         |

---

## Service Functions

All service functions are in `src/services/` and share:

- `FirestoreServiceError` for typed error handling
- `mapToFirestoreServiceError()` for wrapping SDK errors
- `serverTimestamp()` for `createdAt`/`updatedAt` fields
- Path alias imports: `@/services/errors`, `@/types/firestore`, `@/firebase/firebase`

### `organizations.ts`

| Function                       | Returns                | Notes                            |
|--------------------------------|------------------------|----------------------------------|
| `getOrganization(id)`          | `Organization \| null` | Doc ID lookup                    |
| `updateOrganization(id, data)` | `void`                 | Partial update, auto `updatedAt` |
| `deleteOrganization(id)`       | `void`                 | `super_admin` only; pauses, then deletes [everything](administration.md#delete-a-customer) |
| `countOrganizationUsage(id)`   | `OrganizationUsage`    | Venues, users and floor plans    |
| `getOrganizations()` / `watchOrganizations` | `Organization[]` | `super_admin` only     |
| `startTrial(id)`               | `void`                 | Main owner only, once; called by `useStartTrial()` |
| `watchOrganization(orgId)`, `requestPlan(orgId, request)` | `Watch`, `void` | The live record behind `useOrganization`; the owner's request |
| `activatePlan`, `declinePlan`, `extendTrial`, `pauseOrganization`, `resumeOrganization` | `void` | Used by Administration |

### `venues.ts`

| Function                         | Returns         | Notes                            |
|----------------------------------|-----------------|----------------------------------|
| `getVenue(id)`                   | `Venue \| null` | Doc ID lookup                    |
| `getVenuesByOrganization(orgId)` | `Venue[]`       | Query by `organizationId`        |
| `createVenue(id, data)`          | `void`          | Manual ID via `setDoc`           |
| `updateVenue(id, data)`          | `void`          | Partial update, auto `updatedAt` |
| `deleteVenue(id)`                | `void`          | With everything in it            |

### `tables.ts`

| Function                        | Returns         | Notes                                |
|---------------------------------|-----------------|--------------------------------------|
| `getTable(id)`                  | `Table \| null` | Doc ID lookup                        |
| `getTablesByVenue(id, status?)` | `Table[]`       | Optional status filter               |
| `getTablesByFloorMap(mapId)`    | `Table[]`       | Query by `floorMapId`                |
| `createTable(data)`             | `string`        | Auto-ID via `addDoc`, returns new ID |
| `updateTable(id, data)`         | `void`          |                                      |
| `deleteTable(id)`               | `void`          |                                      |

### `floorMaps.ts`

| Function                            | Returns            | Notes                                              |
|-------------------------------------|--------------------|----------------------------------------------------|
| `getFloorMap(id)`                   | `FloorMap \| null` | Doc ID lookup                                      |
| `getFloorMapsByVenue(venueId)`      | `FloorMap[]`       | Ordered by `updatedAt` desc                        |
| `getActiveFloorMap(venueId)`        | `FloorMap \| null` | Query where `activeMap === true`                   |
| `createFloorMap(data)`              | `string`           | Auto-ID via `addDoc`, default `activeMap: false`   |
| `updateFloorMap(id, data)`          | `void`             |                                                    |
| `setActiveFloorMap(venueId, mapId, isActive)` | `void` | Transaction over all floors of the venue: sets the target, switches the others off |
| `deleteFloorMap(id)`                | `void`             | Guard: throws `floor-map-in-use` if referenced by any event (direct `events.floorMapSnapshotId` or snapshot `eventFloorMaps.originalFloorMapId`) |

---

## Error Handling

```typescript
// src/services/errors.ts
class FirestoreServiceError extends Error {
    code: string;
}

function isFirestoreServiceError(error: unknown): error is FirestoreServiceError;

function mapToFirestoreServiceError(error: unknown, context: string): FirestoreServiceError;
```

All service functions wrap SDK errors with `mapToFirestoreServiceError`. Unknown errors (non-Firebase) map to code `'firestore/unknown'`.

---

## Input Types

Defined in `src/types/firestore.ts`:

| Input Type                | For Collection | Key Fields                                                                                           |
|---------------------------|----------------|------------------------------------------------------------------------------------------------------|
| `UpdateOrganizationInput` | organizations  | `name?`, `status?`, `trialDays?`, `plan?`, `billingPeriod?`, `requestedPlan?`, clearing `pausedAt` / `planRequestedAt` |
| `CreateVenueInput`        | venues         | `organizationId`, `name`, `type`, `address`, `ownerId`                                               |
| `UpdateVenueInput`        | venues         | `name?`, `type?`, `address?`                                                                         |
| `CreateTableInput`        | tables         | `venueId`, `label`, `capacity`, `shape`, optional position/geometry                                  |
| `UpdateTableInput`        | tables         | All fields optional, includes `status`, `currentReservationId`                                       |
| `CreateFloorMapInput`     | floorMaps     | `venueId`, `organizationId`, `name`, `canvasWidth`, `canvasHeight`, `gridStep`, optional `activeMap` |
| `UpdateFloorMapInput`     | floorMaps     | All fields optional                                                                                  |

---

## Firestore Indexes

The source of truth is `.config/firebase/firestore.indexes.json` (32 composite indexes as of 2026-11-21). The
authoritative field-by-field table lives in
[Firestore Data Model — Part 6](../architecture/firestore-data-model.md#part-6-required-firestore-composite-indexes);
[Firestore Composite Indexes — Visual Map](../architecture/firestore-indexes-visual.md) is the relationship overview.
This page does not duplicate either table.

---

## File Map

```
src/
├── types/
│   └── firestore.ts                         # TypeScript interfaces + input types
├── services/
│   ├── errors.ts                            # FirestoreServiceError + helpers
│   ├── organizations.ts                     # CRUD for organizations/
│   ├── venues.ts                            # CRUD + query for venues/
│   ├── tables.ts                            # CRUD + queries for tables/
│   ├── floorMaps.ts                         # CRUD + batch for floorMaps/
│   └── __tests__/
│       ├── types.ts                         # Mock interfaces for tests
│       ├── errors.test.ts
│       ├── organizations.test.ts
│       ├── venues.test.ts
│       ├── tables.test.ts
│       └── floorMaps.test.ts
.config/firebase/firestore.indexes.json            # All 32 composite indexes
```

---

## Links

- [Firestore Data Model](../architecture/firestore-data-model.md) — authoritative schema reference
- [Progress Tracker](../archive/progress.md) — Phase 2 task status
