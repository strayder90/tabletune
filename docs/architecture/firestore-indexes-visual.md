# Firestore Composite Indexes — Visual Map

> Last verified: 2026-11-27 against `.config/firebase/firestore.indexes.json` (guestProfiles dedup index renamed to `phoneNumber`).
> The JSON file is the source of truth (32 composite indexes). The complete field-by-field table lives in
> [Firestore Data Model — Part 6](firestore-data-model.md#part-6-required-firestore-composite-indexes).
> This page only provides the relationship overview; the former duplicated tables and appendix were removed.

---

## Index Count by Collection

| Collection         | Indexes | Purpose in brief                                                                 |
|--------------------|--------:|----------------------------------------------------------------------------------|
| `reservations`     | 9       | Event/venue/status/guest/table views, including org-scoped variants              |
| `events`           | 5       | Venue lists, org lists, snapshot lookup, start-date ordering                     |
| `floorMaps`        | 5       | Active map, created/updated ordering, org + venue variants                       |
| `eventFloorMaps`   | 4       | Event snapshots, org/event/venue/original-map lookups                            |
| `tables`           | 2       | Venue + status and venue + floor map                                             |
| `activity_logs`    | 2       | Venue and organization recent-activity views                                     |
| `operations_feed`  | 2       | Planned live feed (defined ahead of service code)                                |
| `roles`            | 1       | Org-scoped role lookup by type                                                   |
| `guestProfiles`    | 1       | `phoneNumber` dedup within an organization                                       |
| `users`            | 1       | Active staff within an organization                                              |
| **Total**          | **32**  |                                                                                  |

---

## Relationship Map

```
organizations/
  │
  ├── venues/
  │   ├── tables/           ← 2 indexes (venue+status, venue+floorMapId)
  │   ├── floorMaps/        ← 5 indexes (activeMap, createdAt, updatedAt, org+venue variants)
  │   ├── events/           ← 2 venue indexes (dateIso, status+dateIso)
  │   ├── eventFloorMaps/   ← 1 index (eventId + createdAt)
  │   ├── reservations/     ← 4 venue/event indexes (venue+event, venue+status, event+status,
  │   │                        guest+event)
  │   └── activity_logs/    ← 1 index (venue + createdAt)
  │
  ├── guestProfiles/        ← 1 index (organizationId + phoneNumber)
  ├── users/                ← 1 index (organizationId + isActive)
  ├── roles/                ← 1 index (type + organizationId)
  └── activity_logs/        ← 1 index (organizationId + createdAt)

Org-scoped extras:
  events (5 total)          ← + org+venue, org+floorMapSnapshotId, org+startDate
  reservations (9 total)    ← + org+event, org+event+status, org+venue, org+guest,
                               org+event+table+status
  eventFloorMaps (4 total)  ← + org+event, org+venue, org+originalFloorMapId
  floorMaps (5 total)       ← + org+venue+activeMap, org+venue+updatedAt

Planned (no service code yet):
  operations_feed/          ← 2 indexes (venue+createdAt, venue+status+createdAt)
```

The numbers above are counts per collection, not sequential index ids. See the canonical table for exact field order.

---

## Deployment

```bash
# Deploy all indexes to Firebase
firebase deploy --only firestore:indexes

# Deploy only if indexes changed (CI-friendly)
firebase deploy --only firestore:indexes --force
```

> **Note:** Indexes are created asynchronously by Firebase. Large collections may take minutes to index. Queries against
> unindexed fields fail with a clear error and a link to create the index in the Firebase Console.

---

## How Indexes Work (quick explanation)

Firestore needs a composite index when a query combines:

- **Filter + filter**: `WHERE venueId == X AND status == Y` → index on `(venueId, status)`
- **Filter + sort**: `WHERE venueId == X ORDER BY updatedAt DESC` → index on `(venueId, updatedAt DESC)`

Single-field queries (`WHERE venueId == X`) and document reads (`getDoc`) do not need composite indexes.

**See:** [Firestore Data Model](firestore-data-model.md) for schema and the authoritative index table.
**Config:** `.config/firebase/firestore.indexes.json`.
