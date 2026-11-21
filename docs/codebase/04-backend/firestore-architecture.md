# Firestore Architecture

## Purpose
Describes Firestore collections, tenant scoping, security rules, and indexes. Audience: developers and operators working with data access or database configuration.

## Overview
Firestore holds all persistent application data in top-level collections. The primary tenant key is `organizationId`, with `venueId` as a secondary scope. Security rules use a deny-all root with explicit per-collection permissions, and composite indexes are declared in `.config/firebase/firestore.indexes.json`.

| Collection | Purpose | Tenant scope |
|---|---|---|
| `organizations`, `users`, `venues` | Tenant roots, profiles, venues | Organization |
| `tables`, `floorMaps`, `events`, `eventFloorMaps` | Venue structure and event snapshots | Organization and venue |
| `guestProfiles`, `reservations` | Guests and bookings | Organization and venue |
| `roles`, `permissions`, `activity_logs` | RBAC catalog and audit trail | Organization or global |

## Architecture
`.config/firebase/firestore.rules` starts with `allow read, write: if false` and grants access per collection. Helper functions resolve the user's role, organization, venue membership, and bitmask permissions. CRUD writes are gated by `can(resource, action)`, which emulates numeric bitmasks through modulo arithmetic because rules lack bitwise operators; role resolution fails closed to zero. `eventFloorMaps` updates are denied and `activity_logs` updates are denied, making snapshots immutable and logs append-only. All queries use top-level `collection(db, ...)` with filters; no `collectionGroup()` queries were found.

## Implementation Details
The source references twelve implemented collections plus a planned `operations_feed` collection that has only two indexes and no type or service. The `floorMaps` collection is heterogeneous: production maps carry `organizationId` and canvas configuration, while legacy onboarding maps use `ownerId` and `hasBeenUpdated`; rules branch on the presence of `organizationId`. `.config/firebase/firestore.indexes.json` declares 32 composite indexes, including entries for fields not in the current model such as `events.dateIso` and `roles.type`, and for the planned `operations_feed`. Read access for view capabilities such as `dashboard.view` and `activityLogs.view` is not enforced in rules; rules enforce tenant scope and CRUD bits. No real-time `onSnapshot` listener exists; dashboard views poll every 30 seconds through `DASHBOARD_POLL_INTERVAL_MS`.

## Source Code References
- `.config/firebase/firestore.rules` — deny-all root, helpers, and collection rules.
- `.config/firebase/firestore.indexes.json` — 32 composite indexes.
- `src/types/firestore.ts` (`Reservation`) — Firestore data model types.
- `src/services/reservations.ts` (`getReservationsByEventWithStatus`) — representative collection access.
- `src/modules/dashboard/utils/dashboardOverview.ts` (`DASHBOARD_POLL_INTERVAL_MS`) — polling interval.

## Dependencies and Relationships
Firestore structure depends on Firebase initialization in [Firebase Services](firebase-services.md) and is consumed through [Service Layer](service-layer.md). Field-level definitions belong to the adjacent [Data Model Overview](../05-data-model/data-model-overview.md). Adjacent backend sibling: [Cloud Functions](cloud-functions.md).

## Important Considerations
Hardened rules are wired locally and emulator-tested but have no CI deploy step; confirm live state before relying on them. Do not describe polling as real time. The `operations_feed` collection and its indexes are Planned, not implemented. The `guestKeys.all` cache key uses `['guest_profiles']` while the collection is `guestProfiles`; this is cache-only drift. Backup rule files under `.config/firebase/` are historical and must not be deployed.

## Related Documentation
- [Section hub](backend-overview.md) and [Firestore data model](../../architecture/firestore-data-model.md).
- [Project documentation index](../../index.md) and [Firestore indexes visual guide](../../architecture/firestore-indexes-visual.md).
- [Security audit](../../security/security-audit.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Collections, rule model, indexes, tenancy, and refresh strategy.
> **Verified against:** `.config/firebase/firestore.rules`, `.config/firebase/firestore.indexes.json`, `src/types/firestore.ts`
> **Not covered / gaps:** `operations_feed` Planned; rules not deployed by CI; index/model field drift.
