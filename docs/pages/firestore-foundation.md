# Firestore Foundation — Types, Services, Indexes

> Last verified: 2026-09-01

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
| `floor_maps/`    | Auto-ID     | `venueId`, `activeMap`, `updatedAt` | `src/services/floorMaps.ts`     |

### Key Fields

| Collection    | Key Fields                                                                                                                                                                                                          |
|---------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| organizations | `id`, `name`, `type` (VenueType), `ownerId`, `createdAt`, `updatedAt`                                                                                                                                               |
| venues        | `id`, `organizationId`, `name`, `type` (VenueType), `address`, `ownerId`, `createdAt`, `updatedAt`                                                                                                                  |
| tables        | `id`, `venueId`, `floorMapId` (nullable), `label`, `capacity`, `shape` (TableShape), `status` (TableStatus), `currentReservationId` (nullable), `positionX/Y`, `width/height`, `rotation`, `createdAt`, `updatedAt` |
| floor_maps    | `id`, `venueId`, `organizationId`, `name`, `activeMap`, `canvasWidth`, `canvasHeight`, `gridStep`, `createdAt`, `updatedAt`                                                                                         |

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
| `createOrganization(id, data)` | `void`                 | Manual ID via `setDoc`           |
| `updateOrganization(id, data)` | `void`                 | Partial update, auto `updatedAt` |
| `deleteOrganization(id)`       | `void`                 |                                  |

### `venues.ts`

| Function                         | Returns         | Notes                            |
|----------------------------------|-----------------|----------------------------------|
| `getVenue(id)`                   | `Venue \| null` | Doc ID lookup                    |
| `getVenuesByOrganization(orgId)` | `Venue[]`       | Query by `organizationId`        |
| `createVenue(id, data)`          | `void`          | Manual ID via `setDoc`           |
| `updateVenue(id, data)`          | `void`          | Partial update, auto `updatedAt` |
| `deleteVenue(id)`                | `void`          |                                  |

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
| `setActiveFloorMap(venueId, mapId)` | `void`             | Batch write — deactivates others, activates target |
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
| `CreateOrganizationInput` | organizations  | `name`, `type`, `ownerId`                                                                            |
| `UpdateOrganizationInput` | organizations  | `name?`, `type?`                                                                                     |
| `CreateVenueInput`        | venues         | `organizationId`, `name`, `type`, `address`, `ownerId`                                               |
| `UpdateVenueInput`        | venues         | `name?`, `type?`, `address?`                                                                         |
| `CreateTableInput`        | tables         | `venueId`, `label`, `capacity`, `shape`, optional position/geometry                                  |
| `UpdateTableInput`        | tables         | All fields optional, includes `status`, `currentReservationId`                                       |
| `CreateFloorMapInput`     | floor_maps     | `venueId`, `organizationId`, `name`, `canvasWidth`, `canvasHeight`, `gridStep`, optional `activeMap` |
| `UpdateFloorMapInput`     | floor_maps     | All fields optional                                                                                  |

---

## Firestore Indexes

All 18 composite indexes are defined in `.config/firebase/firestore.indexes.json`:

| #  | Collection         | Fields                                      |
|----|--------------------|---------------------------------------------|
| 1  | `events`           | `venueId` ASC, `dateIso` DESC               |
| 2  | `events`           | `venueId` ASC, `status` ASC, `dateIso` DESC |
| 3  | `tables`           | `venueId` ASC, `status` ASC                 |
| 4  | `floorMaps`        | `venueId` ASC, `activeMap` ASC              |
| 5  | `floorMaps`        | `venueId` ASC, `createdAt` DESC             |
| 6  | `floorMaps`        | `venueId` ASC, `updatedAt` DESC             |
| 7  | `reservations`     | `venueId` ASC, `eventId` ASC                |
| 8  | `reservations`     | `venueId` ASC, `status` ASC                 |
| 9  | `reservations`     | `eventId` ASC, `status` ASC                 |
| 10 | `guest_profiles`   | `organizationId` ASC, `phone` ASC           |
| 11 | `activity_logs`    | `venueId` ASC, `createdAt` DESC             |
| 12 | `eventFloorMaps`   | `eventId` ASC, `createdAt` DESC             |
| 13 | `users`            | `organizationId` ASC, `isActive` ASC        |
| 14 | `events`           | `organizationId` ASC, `startDate` DESC      |
| 15 | `reservations`     | `guestId` ASC, `eventId` ASC                |
| 16 | `activity_logs`    | `organizationId` ASC, `createdAt` DESC      |
| 17 | `operations_feed`  | `venueId` ASC, `createdAt` DESC             |
| 18 | `operations_feed`  | `venueId` ASC, `status` ASC, `createdAt` DESC |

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
│   ├── floorMaps.ts                         # CRUD + batch for floor_maps/
│   └── __tests__/
│       ├── types.ts                         # Mock interfaces for tests
│       ├── errors.test.ts
│       ├── organizations.test.ts
│       ├── venues.test.ts
│       ├── tables.test.ts
│       └── floorMaps.test.ts
.config/firebase/firestore.indexes.json            # All 18 composite indexes
```

---

## Links

- [Firestore Data Model](/docs/architecture/firestore-data-model.md) — authoritative schema reference
- [Progress Tracker](/docs/progress.md) — Phase 2 task status
