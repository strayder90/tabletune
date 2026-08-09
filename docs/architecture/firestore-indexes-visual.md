# Firestore Composite Indexes — Visual Map

> All 18 composite indexes required by Tabletune.
> Each index enables a specific Firestore query pattern.
> Deploy with: `firebase deploy --only firestore:indexes`
>
> The per-phase sections below describe the original 11 planned indexes. The full 18 (including Phase 4/5 additions:
> `floorMaps` createdAt, `eventFloorMaps`, `users`, `events` by organization, `reservations` by guest, `activity_logs`
> by organization, `operations_feed` ×2) are in the QUICK REFERENCE table and the APPENDIX.

---

## PHASE 2 INDEXES (active now)

### #3 — tables by venue + status
```
tables/  ──  venueId ↑  ──  status ↑
```
Enables: `getTablesByVenue(venueId, 'free')` — filter tables by status within a venue

### #4 — tables by floor map
```
tables/  ──  floorMapId ↑
```
Enables: `getTablesByFloorMap(mapId)` — get all tables placed on a specific floor plan

### #5 — floor_maps by venue, active first
```
floor_maps/  ──  venueId ↑  ──  activeMap ↑
```
Enables: `getActiveFloorMap(venueId)` — find the currently published layout

### #6 — floor_maps by venue, most recent first
```
floor_maps/  ──  venueId ↑  ──  updatedAt ↓
```
Enables: `getFloorMapsByVenue(venueId)` — list all saved layouts, newest first

---

## PHASE 3 INDEXES (defined now, used in Phase 3)

### #1 — events by venue, sorted by date
```
events/  ──  venueId ↑  ──  dateIso ↓
```
Enables: Get all events for a venue, ordered by date (dashboard)

### #2 — events by venue + status, sorted by date
```
events/  ──  venueId ↑  ──  status ↑  ──  dateIso ↓
```
Enables: Filter events by status (e.g. upcoming `scheduled`) within a venue

### #7 — reservations by venue + event
```
reservations/  ──  venueId ↑  ──  eventId ↑
```
Enables: Get all reservations for a specific event at a venue

### #8 — reservations by venue + status
```
reservations/  ──  venueId ↑  ──  status ↑
```
Enables: Filter reservations by status (e.g. `pending`, `checked_in`) within a venue

### #9 — reservations by event + status
```
reservations/  ──  eventId ↑  ──  status ↑
```
Enables: Filter reservations by status within a specific event

### #10 — guest_profiles by organization + phone
```
guest_profiles/  ──  organizationId ↑  ──  phone ↑
```
Enables: Phone-based dedup lookup — search guest by phone within an organization

---

## PHASE 5 INDEXES (defined now, used in Phase 5)

### #11 — activity_logs by venue, most recent first
```
activity_logs/  ──  venueId ↑  ──  createdAt ↓
```
Enables: Audit trail — get recent activity for a venue

---

## QUICK REFERENCE (sorted by collection)

| Collection         | Index # | Fields                          | For query                                  |
|--------------------|---------|---------------------------------|--------------------------------------------|
| `events`           | 1       | venueId ↑, dateIso ↓            | Events by venue, sorted by date            |
| `events`           | 2       | venueId ↑, status ↑, dateIso ↓  | Events by venue + status, sorted by date   |
| `tables`           | 3       | venueId ↑, status ↑             | Tables filtered by status                  |
| `floorMaps`        | 4       | venueId ↑, activeMap ↑          | Active map for a venue                     |
| `floorMaps`        | 5       | venueId ↑, createdAt ↓          | All maps, oldest-first view                |
| `floorMaps`        | 6       | venueId ↑, updatedAt ↓          | All maps, newest first                     |
| `reservations`     | 7       | venueId ↑, eventId ↑            | Reservations for an event                  |
| `reservations`     | 8       | venueId ↑, status ↑             | Reservations by status                     |
| `reservations`     | 9       | eventId ↑, status ↑             | Reservations by event + status             |
| `guest_profiles`   | 10      | organizationId ↑, phone ↑       | Phone dedup lookup                         |
| `activity_logs`    | 11      | venueId ↑, createdAt ↓          | Recent activity                            |
| `eventFloorMaps`   | 12      | eventId ↑, createdAt ↓          | Floor maps assigned to an event            |
| `users`            | 13      | organizationId ↑, isActive ↑    | Active staff in an org                     |
| `events`           | 14      | organizationId ↑, startDate ↓   | Events by org, sorted by start date        |
| `reservations`     | 15      | guestId ↑, eventId ↑            | All reservations for a guest in an event   |
| `activity_logs`    | 16      | organizationId ↑, createdAt ↓   | Recent activity across an org              |
| `operations_feed`  | 17      | venueId ↑, createdAt ↓          | Live feed, newest first (deferred)         |
| `operations_feed`  | 18      | venueId ↑, status ↑, createdAt ↓| Live feed by status (deferred)             |

---

## DEPLOYMENT

```bash
# Deploy all indexes to Firebase
firebase deploy --only firestore:indexes

# Deploy only if indexes changed (CI-friendly)
firebase deploy --only firestore:indexes --force
```

> **Note:** Indexes are created asynchronously by Firebase. Large collections may take minutes to index. Queries against unindexed fields will fail with a clear error message and a link to create the index in the Firebase Console.

## RELATIONSHIP MAP

```
organizations/
  │
  ├── venues/
  │   │
  │   ├── tables/           ← Index #3 (venueId↑, status↑)
  │   │
  │   ├── floor_maps/       ← Index #4 (venueId↑, activeMap↑)
  │   │                     ← Index #5 (venueId↑, createdAt↓)
  │   │                     ← Index #6 (venueId↑, updatedAt↓)
  │   │
  │   ├── events/           ← Index #1 (venueId↑, dateIso↓)
  │   │                     ← Index #2 (venueId↑, status↑, dateIso↓)
  │   │
  │   ├── event_floor_maps/ ← Index #12 (eventId↑, createdAt↓)
  │   │
  │   ├── reservations/     ← Index #7 (venueId↑, eventId↑)
  │   │                     ← Index #8 (venueId↑, status↑)
  │   │                     ← Index #9 (eventId↑, status↑)
  │   │                     ← Index #15 (guestId↑, eventId↑)
  │   │
  │   ├── guest_profiles/   ← Index #10 (organizationId↑, phone↑)
  │   │
  │   └── activity_logs/    ← Index #11 (venueId↑, createdAt↓)
  │                         ← Index #16 (organizationId↑, createdAt↓)

users/                     ← Index #13 (organizationId↑, isActive↑)
events (org-scoped)        ← Index #14 (organizationId↑, startDate↓)
operations_feed/           ← Index #17 (venueId↑, createdAt↓)
                           ← Index #18 (venueId↑, status↑, createdAt↓)
```

---

## HOW INDEXES WORK (quick explanation)

Firestore needs composite indexes when a query combines:
- **Filter + filter**: `WHERE venueId == X AND status == Y` → needs index on (venueId, status)
- **Filter + sort**: `WHERE venueId == X ORDER BY updatedAt DESC` → needs index on (venueId, updatedAt DESC)

Without the index, Firestore throws: *"The query requires an index."*

Single-field queries (`WHERE venueId == X`) and document reads (`getDoc`) do NOT need composite indexes — those work automatically.

**See:** `docs/architecture/firestore-data-model.md` §6 for the authoritative index table.
**Config:** `.config/firebase/firestore.indexes.json`.

---

## APPENDIX: Index Definitions (from firestore.indexes.json)

```json
{
  "indexes": [
    {"collectionGroup": "events",         "fields": [{"venueId": "ASC"},  {"dateIso": "DESC"}]},
    {"collectionGroup": "events",         "fields": [{"venueId": "ASC"},  {"status": "ASC"},   {"dateIso": "DESC"}]},
    {"collectionGroup": "tables",         "fields": [{"venueId": "ASC"},  {"status": "ASC"}]},
    {"collectionGroup": "floorMaps",      "fields": [{"venueId": "ASC"},  {"activeMap": "ASC"}]},
    {"collectionGroup": "floorMaps",      "fields": [{"venueId": "ASC"},  {"createdAt": "DESC"}]},
    {"collectionGroup": "floorMaps",      "fields": [{"venueId": "ASC"},  {"updatedAt": "DESC"}]},
    {"collectionGroup": "reservations",   "fields": [{"venueId": "ASC"},  {"eventId": "ASC"}]},
    {"collectionGroup": "reservations",   "fields": [{"venueId": "ASC"},  {"status": "ASC"}]},
    {"collectionGroup": "reservations",   "fields": [{"eventId": "ASC"},  {"status": "ASC"}]},
    {"collectionGroup": "guest_profiles", "fields": [{"organizationId": "ASC"}, {"phone": "ASC"}]},
    {"collectionGroup": "activity_logs",  "fields": [{"venueId": "ASC"},  {"createdAt": "DESC"}]},
    {"collectionGroup": "eventFloorMaps", "fields": [{"eventId": "ASC"},  {"createdAt": "DESC"}]},
    {"collectionGroup": "users",          "fields": [{"organizationId": "ASC"}, {"isActive": "ASC"}]},
    {"collectionGroup": "events",         "fields": [{"organizationId": "ASC"}, {"startDate": "DESC"}]},
    {"collectionGroup": "reservations",   "fields": [{"guestId": "ASC"},  {"eventId": "ASC"}]},
    {"collectionGroup": "activity_logs",  "fields": [{"organizationId": "ASC"}, {"createdAt": "DESC"}]},
    {"collectionGroup": "operations_feed","fields": [{"venueId": "ASC"},  {"createdAt": "DESC"}]},
    {"collectionGroup": "operations_feed","fields": [{"venueId": "ASC"},  {"status": "ASC"},   {"createdAt": "DESC"}]}
  ]
}
```
