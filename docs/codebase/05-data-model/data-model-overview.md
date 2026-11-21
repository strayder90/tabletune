# Data Model Overview

## Purpose

This section describes the Firestore collections, document shapes, relationships, and lifecycle rules behind Table Tune. It is written for developers and reviewers who need a source-accurate map of persisted state.

## Overview

Firestore is the only store for server data. Redux holds authentication state and the selected venue; every other document is read and written through TanStack Query hooks backed by service functions. The model is organized around `organizationId` as the primary tenant key and `venueId` as the secondary scope.

| Concern | Documented in |
|---|---|
| Collection paths and fields | [Database Schema](../05-data-model/database-schema.md) |
| Foreign keys and references | [Entity Relationships](../05-data-model/entity-relationships.md) |
| Org and venue scoping | [Data Ownership and Tenancy](../05-data-model/data-ownership-and-tenancy.md) |

## Architecture

Data access follows one direction: components call TanStack Query hooks, hooks call service functions in `src/services/`, and services reach Firestore through `db` from `src/firebase/firebase.ts`. No component imports the Firebase SDK directly. Queries use hierarchical keys so a mutation invalidates only the affected cache slice.

## Implementation Details

The model is detailed in the child documents:

- [Database Schema](../05-data-model/database-schema.md) — collection paths and full field lists.
- [Collections and Documents](../05-data-model/collections-and-documents.md) — per-collection purpose and tenant scope.
- [Entity Relationships](../05-data-model/entity-relationships.md) — foreign keys and diagram D6.
- [Data Ownership and Tenancy](../05-data-model/data-ownership-and-tenancy.md) — org and venue scoping.
- [Indexes and Queries](../05-data-model/indexes-and-queries.md) — composite indexes and query patterns.
- [Data Lifecycle](../05-data-model/data-lifecycle.md) — status transitions and immutability.
- [Migrations and Seeding](../05-data-model/migrations-and-seeding.md) — operator scripts and default-role seeding.

## Source Code References

- [Database Schema](../05-data-model/database-schema.md)
- [Collections and Documents](../05-data-model/collections-and-documents.md)
- [Entity Relationships](../05-data-model/entity-relationships.md)

## Dependencies and Relationships

The data model is consumed by [Backend Overview](../04-backend/backend-overview.md) and enforced by [Security Architecture](../06-auth-and-security/security-architecture.md). Its tenant keys mirror the role bitmasks described in [Roles and Permissions](../06-auth-and-security/roles-and-permissions.md). An external orientation reference is [Firestore Data Model](../../architecture/firestore-data-model.md).

## Important Considerations

- Twelve collections are actively referenced in source; `operations_feed` exists only as two indexes and is Planned.
- `guestKeys.all` uses `['guest_profiles']`, while the real collection is `guestProfiles`; the key is cache-only, not a data path.
- The `floorMaps` collection holds two shapes: production canvas maps and legacy onboarding maps.
- Thirty-two composite indexes are configured; several reference fields absent from the current model (`events.dateIso`, `roles.type`). Treat these as drift.

## Related Documentation

- [Codebase README](../README.md)
- [Documentation Maintenance](../DOCUMENTATION-MAINTENANCE.md)
- [Documentation Index](../../index.md)
- [Security Architecture](../06-auth-and-security/security-architecture.md)
- [Firestore Data Model](../../architecture/firestore-data-model.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Firestore collection inventory, shapes, tenancy, indexes, lifecycle, and seeding.
> **Verified against:** `src/types/firestore.ts` (`Organization`, `Venue`, `Reservation`)
> **Not covered / gaps:** Live deployment state of rules and indexes is not verified.
