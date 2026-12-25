# Entity Relationships

## Purpose

This page maps the foreign-key relationships between Firestore documents. It is written for developers writing multi-document queries and for reviewers checking referential and tenant integrity.

## Overview

`organizationId` is the primary tenant key on nearly every document; `venueId` is the secondary scope on venue-scoped documents. A small set of explicit references links users to roles, events to snapshots, and reservations to guests and tables.

### Diagram D6 Firestore Data Relationships
```mermaid
flowchart LR
  O["Organizations"] --> U["Users"]
  O --> V["Venues"]
  O --> R["Roles"]
  O --> G["Guest Profiles"]
  U -->|"roleId"| R
  V --> F["Floor Maps"]
  V --> T["Tables"]
  V --> E["Events"]
  F -->|"snapshot"| S["Event Floor Maps"]
  E --> S
  E --> RS["Reservations"]
  G --> RS
  T --> RS
  O --> A["Activity Logs"]
  V --> A
```

## Architecture

References are stored as plain id fields, not Firestore `DocumentReference` values. Services resolve them with additional `getDoc` or `where` calls and enforce tenant scope in Firestore rules. There is no database-level referential integrity; consistency is maintained by service code and by delete guards such as `getFloorMapUsage`.

## Implementation Details

Verified references:

| From | Field | To | Constraint |
|---|---|---|---|
| `users` | `roleId` | `roles/{id}` | Must be same org (`roleIdIsOrgOwned` in rules) |
| `users` | `venueIds[]` | `venues/{id}` | Assigned venues for staff |
| `venues` | `organizationId`, `ownerId` | `organizations`, `users` | Org and owner scope |
| `tables` | `venueId`, `floorMapId` | `venues`, `floorMaps` | Structural placement |
| `events` | `venueId`, `organizationId` | `venues`, `organizations` | Event scope |
| `events` | `floorMapSnapshotId` | `floorMaps/{id}` | The live floor; older events point to `eventFloorMaps/{id}` |
| `eventFloorMaps` | `eventId`, `originalFloorMapId` | `events`, `floorMaps` | Immutable snapshot source |
| `reservations` | `eventId`, `guestId`, `tableId` | `events`, `guestProfiles`, `tables` | Booking links; `tableId` nullable |
| `activity_logs` | `organizationId`, `venueId`, `userId` | org, venue, auth uid | `venueId` may be null for org-level logs |

## Source Code References

- `src/types/firestore.ts` (`Event`, `EventFloorMap`, `Reservation`, `FloorMapUsageEvent`)
- `src/services/floorMaps.ts` (`getFloorMapUsage`)
- `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`)
- `.config/firebase/firestore.rules`

## Dependencies and Relationships

Relationship enforcement is detailed in [Data Ownership and Tenancy](../05-data-model/data-ownership-and-tenancy.md) and [Multi-Tenant Isolation](data-ownership-and-tenancy.md). Field inventories are in [Database Schema](../05-data-model/database-schema.md). The external reference is [Firestore Data Model](../../architecture/firestore-data-model.md).

## Important Considerations

- `eventFloorMaps` snapshots are immutable (`update: false` in rules). Only older events have one; the app makes no new ones.
- `EventFloorMap.originalFloorMapVersion` uses `Date.now()` rather than a Firestore version counter, so version semantics are weak.
- `getFloorMapUsage` distinguishes `direct` and `snapshot` references and flags orphans or unreadable snapshots before allowing floor-map deletion.
- No `collectionGroup()` queries exist; all lookups start from top-level collections with filters.

## Related Documentation

- [Data Ownership and Tenancy](../05-data-model/data-ownership-and-tenancy.md)
- [Firestore Data Model](../../architecture/firestore-data-model.md)
- [Backend Overview](../04-backend/backend-overview.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Stored references, tenant constraints, and delete-guard behaviour.
> **Verified against:** `src/types/firestore.ts` (`Reservation`, `EventFloorMap`), `src/services/floorMaps.ts` (`getFloorMapUsage`)
> **Not covered / gaps:** Runtime referential integrity under concurrent writes is UNKNOWN.
