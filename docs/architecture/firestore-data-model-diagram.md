# Firestore Data Model — Diagram

> Visual reference for collection relationships, query patterns, indexes, and data flow.
>
> **Status note (2026-11-21 audit):** this diagram uses the original planning names (`floor_maps`, `guest_profiles`,
> `event_floor_maps`). The implemented service/config names are `floorMaps`, `guestProfiles`, and `eventFloorMaps`.
> Section 3 lists the original 11 planned indexes; the authoritative config now has 32 — see
> [Firestore Data Model — Part 6](firestore-data-model.md#part-6-required-firestore-composite-indexes).
> Event status values in this visual reference use the implemented enum (`draft`/`confirmed`/`completed`/`cancelled`),
> which supersedes the original planning names `scheduled`/`live`.
> Phone-related samples below predate the nullable rename: the current fields are `guestProfiles.phoneNumber` and
> `users.phoneNumber`; the canonical guest dedup index is `(organizationId, phoneNumber)`.

---

## 1. Collection Relationship Diagram

```
                        ┌─────────────────────────┐
                        │     organizations/       │
                        │     (top-level tenant)   │
                        └────────────┬────────────┘
                                      │ 1
                                      │ has
                                      ▼ N
                         ┌──────────────────────────────────────┐
                         │               venues/                │
                         │            (1–4 per owner)           │
                         └──┬───────────┬───────────┬──────────┘
                            │ 1         │ 1         │ 1
                            │ has       │ has       │ has
                            ▼ N         ▼ N         ▼ N
                    ┌────────────────┐  ┌────────────────┐  ┌────────────────┐
                    │    tables/     │  │  floor_maps/   │  │    events/     │
                    │ (has floorMapId│  │ (canvas        │  │ (named events, │
                    │  reservation-  │  │  metadata,     │  │  e.g. Balkan   │
                    │  driven status)│  │  activeMap,    │  │  Night)        │
                    └────────────────┘  │  venue-scoped) │  └───────┬────────┘
                                        └────────────────┘          │ 1
                                                                     │ has
                                                                     ▼ N
                                        ┌──────────────────────────────────────┐
                                        │            reservations/            │
                                        │  (links events + guests + tables)    │
                                        └───────┬──────┬──────┬───────────────┘
                                                 │      │      │
                                               │      │      └──────────────────┐
                                               │      │                         │
                                               │      │ 1                       │ 1
                                               │      ▼                         ▼
                                               │  ┌──────────────────────────────┐
                                               │  │        guest_profiles/       │
                                               │  │  (org-scoped, phone-based    │
                                               │  │          dedup)              │
                                               │  └──────────────────────────────┘
                                               │ 1
                                               ▼
                                     ┌──────────────────────────────┐
                                     │            users/            │
                                     │ (full profile + authorization)│
                                     └──────────────────────────────┘

    ════════════════════════════════════════════════════════════════
    Phase 5 Collections

    ┌────────────────────────────────────┐
    │          activity_logs/            │
    │  (append-only permanent audit)     │
    │  Rules: NO update, NO delete       │
    └────────────────────────────────────┘

    ┌────────────────────────────────────┐
    │         operations_feed/           │
    │  (ephemeral live dashboard feed)   │
    │  Items expire / can be dismissed   │
    └────────────────────────────────────┘

    ════════════════════════════════════════════════════════════════
    Phase 4 Collection

    ┌────────────────────────────────────┐
    │          event_staff/              │
    │  (staff-to-event assignments)      │
    │  Design: TBD — subcollection or    │
    │  top-level collection              │
    └────────────────────────────────────┘
```

---

## 2. Query Patterns Per Collection

| Collection         | Common Queries                      | TanStack Query Hook Pattern                                                                                                                                           | Composite Index Required                    |
|--------------------|-------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------|
| `organizations/`   | Get org by `ownerId`                | `useCollectionQuery(['organizations'], ref => where('ownerId', '==', uid))`                                                                                           | No (single collection scan)                 |
| `venues/`          | Get venues by `organizationId`      | `useCollectionQuery(['venues', orgId], ref => where('organizationId', '==', orgId))`                                                                                  | No (single collection scan)                 |
| `tables/`          | Get tables by venue + status        | `useCollectionQuery(['tables', venueId, status], ref => where('venueId', '==', venueId).where('status', '==', status))`                                               | #3: `venueId ASC, status ASC`               |
| `events/`          | Get events by venue, sorted by date | `useCollectionQuery(['events', venueId], ref => where('venueId', '==', venueId).orderBy('dateIso', 'desc'))`                                                          | #1: `venueId ASC, dateIso DESC`             |
| `events/`          | Get upcoming events by venue        | `useCollectionQuery(['events', venueId, 'upcoming'], ref => where('venueId', '==', venueId).where('status', 'in', ['draft', 'confirmed']).orderBy('dateIso', 'desc'))` | #2: `venueId ASC, status ASC, dateIso DESC` |
| `floor_maps/`      | Get active map for a venue          | `useCollectionQuery(['floorMaps', venueId], ref => where('venueId', '==', venueId).where('activeMap', '==', true))`                                                   | #5: `venueId ASC, activeMap ASC`            |
| `floor_maps/`      | List all maps for a venue           | `useCollectionQuery(['floorMaps', venueId], ref => where('venueId', '==', venueId).orderBy('updatedAt', 'desc'))`                                                     | #6: `venueId ASC, updatedAt DESC`           |
| `reservations/`    | Get reservations by venue + event   | `useCollectionQuery(['reservations', venueId, eventId], ref => where('venueId', '==', venueId).where('eventId', '==', eventId))`                                      | #7: `venueId ASC, eventId ASC`              |
| `reservations/`    | Get reservations by venue + status  | `useCollectionQuery(['reservations', venueId, status], ref => where('venueId', '==', venueId).where('status', '==', status))`                                         | #8: `venueId ASC, status ASC`               |
| `reservations/`    | Get reservations by event + status  | `useCollectionQuery(['reservations', eventId, status], ref => where('eventId', '==', eventId).where('status', '==', status))`                                         | #9: `eventId ASC, status ASC`               |
| `guest_profiles/`  | Find guest by phone number in org   | `useCollectionQuery(['guest_profiles', 'organization', orgId, 'phoneNumber', phoneNumber], ref => where('organizationId', '==', orgId).where('phoneNumber', '==', phoneNumber))` | #10: `organizationId ASC, phoneNumber ASC` |
| `activity_logs/`   | Get recent activity by venue        | `useCollectionQuery(['activity', venueId], ref => where('venueId', '==', venueId).orderBy('createdAt', 'desc').limit(50))`                                            | #11: `venueId ASC, createdAt DESC`          |
| `operations_feed/` | Get active feed items               | `useCollectionQuery(['feed', venueId], ref => where('venueId', '==', venueId).where('status', '==', 'active'))`                                                       | No (simple query)                           |
| `tables/`          | Get all tables in a floor map       | `useCollectionQuery(['tables', floorMapId], ref => where('floorMapId', '==', floorMapId))`                                                                            | #4: `floorMapId ASC`                        |

---

## 3. Required Composite Indexes

| #  | Collection       | Index Fields                                | Purpose                                              | Phase Needed |
|----|------------------|---------------------------------------------|------------------------------------------------------|--------------|
| 1  | `events`         | `venueId` ASC, `dateIso` DESC               | Dashboard event list sorted by date                  | Phase 3      |
| 2  | `events`         | `venueId` ASC, `status` ASC, `dateIso` DESC | Filtered upcoming/past events sorted by date         | Phase 3      |
| 3  | `tables`         | `venueId` ASC, `status` ASC                 | Tables filtered by status (free, occupied, etc.)     | Phase 2      |
| 4  | `tables`         | `floorMapId` ASC                            | By floor map                                         | Phase 2      |
| 5  | `floor_maps`     | `venueId` ASC, `activeMap` ASC              | Active map for a venue                               | Phase 2      |
| 6  | `floor_maps`     | `venueId` ASC, `updatedAt` DESC             | By venue, sorted by last updated                     | Phase 2      |
| 7  | `reservations`   | `venueId` ASC, `eventId` ASC                | Reservations for a specific event                    | Phase 3      |
| 8  | `reservations`   | `venueId` ASC, `status` ASC                 | Reservations filtered by status (pending, confirmed) | Phase 3      |
| 9  | `reservations`   | `eventId` ASC, `status` ASC                 | Reservations for an event filtered by status         | Phase 3      |
| 10 | `guest_profiles` | `organizationId` ASC, `phoneNumber` ASC     | Phone-number dedup lookup                            | Phase 3      |
| 11 | `activity_logs`  | `venueId` ASC, `createdAt` DESC             | Recent activity feed                                 | Phase 5      |

---

## 4. Data Flow Diagram

```
┌───────────────────────────────────────────────────────────────────┐
│                        FIREBASE BACKEND                          │
│                                                                   │
│  ┌────────────────┐   ┌────────────────┐   ┌──────────────────┐  │
│  │   Firestore DB  │   │ Firebase Auth  │   │ Security Rules   │  │
│  │  (collections)  │   │  (auth only)   │   │ (enforcement)    │  │
│  └───────┬────────┘   └────────────────┘   └──────────────────┘  │
│          │                                                       │
└──────────┼───────────────────────────────────────────────────────┘
           │
           │ @tanstack-query-firebase/react
           ▼
┌────────────────────────────────────────────────────────────────────┐
│                     TANSTACK QUERY LAYER                           │
│                                                                    │
│  useDocumentQuery(docRef)      useCollectionQuery(queryConstraint)│
│  useSetDocumentMutation(docRef) useDeleteDocumentMutation(docRef)  │
│                                                                    │
│  ┌──────────────────┐  ┌──────────────┐  ┌──────────────────────┐ │
│  │  Query Cache      │  │  Mutation    │  │  Cache Invalidation  │ │
│  │  (dedup, stale-   │  │  Queue       │  │  on mutation success │ │
│  │   while-revalidate)│  │              │  │                      │ │
│  └──────────────────┘  └──────────────┘  └──────────────────────┘ │
└────────────────────────┬───────────────────────────────────────────┘
                         │
                         ▼
┌────────────────────────────────────────────────────────────────────┐
│                    CUSTOM HOOKS (per module)                       │
│                                                                    │
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────────────┐  │
│  │  useEvents()   │  │ useTables()   │  │ useReservations()    │  │
│  │  useEvent()    │  │ useTable()    │  │ useReservation()     │  │
│  └───────┬───────┘  └───────┬───────┘  └───────────┬───────────┘  │
│          │                  │                       │              │
│  ┌───────┴───────┐  ┌──────┴───────┐  ┌────────────┴──────────┐  │
│  │ useGuests()   │  │ useActivity()│  │ useOperationsFeed()   │  │
│  │ useGuest()    │  │ useFloorMaps()│  │ useFloorMap()         │  │
│  └───────┬───────┘  └──────┬───────┘  └────────────┬──────────┘  │
│          │                 │                        │             │
│  Custom hooks encapsulate:                                        │
│   • Query key hierarchy: ['collection'] → ['collection', id]     │
│   • Firestore query constraints (where, orderBy, limit)          │
│   • Data transformation (e.g. Timestamp → Date)                  │
│   • Loading/error state handling                                  │
└────────────────────────┬───────────────────────────────────────────┘
                         │
                         ▼
┌────────────────────────────────────────────────────────────────────┐
│                     REACT COMPONENTS                               │
│                                                                    │
│  ┌────────────────┐    ┌──────────────────┐   ┌──────────────────┐ │
│  │ Dashboard       │    │  FloorCanvas    │   │   Operations    │ │
│  │ (event grid,    │    │ (interactive    │   │ (live feed,     │ │
│  │  metrics cards) │    │  floor plan,    │   │  capacity)      │ │
│  └────────────────┘    │  table positions,│   └──────────────────┘ │
│                        │  shapes, labels) │                        │
│  ┌────────────────┐    └──────────────────┘   ┌────────────────┐  │
│  │ Reservation    │    │ EventFloorPage   │   │ Staff          │  │
│  │ Management     │    │ (table grid,     │   │ Management     │  │
│  └────────────────┘    │  table status)   │   └────────────────┘  │
│                        └──────────────────┘                        │
│  ┌────────────────┐    ┌──────────────────┐                        │
│  │ Guest Lookup   │    │                  │                        │
│  │ (phone dedup)  │    │                  │                        │
│  └────────────────┘    └──────────────────┘                        │
└────────────────────────────────────────────────────────────────────┘
```

### Data Flow Steps

```
1. Component renders → calls custom hook (e.g. useEvents() or useFloorMaps())
2. Custom hook calls TanStack Query (useCollectionQuery / useDocumentQuery)
3. TanStack Query:
   a. Checks cache → if fresh data exists, returns immediately
   b. If stale/missing → calls Firebase SDK (Firestore)
   c. For events, floor maps, tables and reservations, useLiveQuery listens (onSnapshot) and writes the first answer
      and every change into the cache
4. Firebase SDK → Security Rules → Firestore → returns data
5. TanStack Query:
   a. Updates query cache
   b. Notifies all subscribers (reactivity)
6. Custom hook:
   a. Transforms data (Timestamp → Date, field mapping)
   b. Returns { data, isPending, isError, error } to component
7. Component re-renders with new data

Mutation flow:
1. Component calls mutation function from custom hook
2. Custom hook calls TanStack Query mutation (useSetDocumentMutation)
3. TanStack Query:
   a. Optionally applies optimistic update
   b. Calls Firebase SDK
4. Firebase → Security Rules → Firestore
5. On success → invalidates related queries → UI auto-updates
```

---

## 5. Lifecycle Diagrams

### Table Status Lifecycle (3 states)

```
              ┌──────────────────────────────────────────────┐
              │                                              │
              ▼                                              │
        ┌─────────┐                                          │
   ┌───→│  free   │◄─────────────────────────────────────────┘
   │    └────┬────┘
   │         │ reservation created with table assignment
   │         ▼
   │    ┌───────────┐
   │    │ reserved   │
   │    └─────┬──────┘
   │          │ guest arrives (check-in)
   │          ▼
   │    ┌───────────┐
   │    │ occupied   │
   │    └─────┬──────┘
   │          │ guests leave (checkout)
   │          │
   └──────────┘
```

**Status was simplified** from 4 values (`free | reserved | confirmed | occupied`) to 3 values (`free | reserved | occupied`). Legacy `confirmed` handled via `getTableStatusColors()` fallback to reserved.

**Color mapping:**
| Status | Stroke Color | Visual |
|---|---|---|
| `free` | `#9E9E9E` | Gray |
| `reserved` | `#3b82f6` | Blue |
| `occupied` | `#FF9800` | Orange |

All statuses share opaque neutral fill `#424242` with `#F9F9F9` text — stroke color is the differentiator.

### Reservation Status Lifecycle (6 states)

```
        ┌──────────┐
   ┌───→│ pending   │
   │    └─────┬─────┘
   │          │
   │     ┌────┴────┐
   │     │         │
   │     ▼         ▼
   │  ┌────────┐ ┌──────────┐
   │  │confirmed│ │cancelled │
   │  └───┬─────┘ └──────────┘
   │      │
   │      ▼
   │  ┌───────────┐
   │  │ checked_in│
   │  └─────┬─────┘
   │        │
   │   ┌────┴────┐
   │   │         │
   │   ▼         ▼
   │ ┌─────────┐ ┌──────────┐
   │ │completed│ │ no_show  │
   │ └─────────┘ └──────────┘
   │
   └── (new reservation)
```

### Event Status Lifecycle

```
       ┌─────────┐
       │  draft  │
       └────┬────┘
            │
      ┌─────┴─────┐
      │           │
      ▼           ▼
 ┌─────────┐ ┌─────────┐
 │confirmed│ │cancelled│
 └────┬────┘ └─────────┘
      │
      ▼
┌───────────┐
│ completed │
└───────────┘
```

---

## 6. Legend

| Symbol | Meaning                          |
|--------|----------------------------------|
| `───→` | One-to-many relationship (1 → N) |
| `═══`  | Phase separator line             |
| `{ }`  | Data/output                      |
| `[ ]`  | Query/filter                     |
| `┌──┐` | Collection collection            |
| `♦`    | Junction/join collection         |
| `1`    | "One" side of a relationship     |
| `N`    | "Many" side of a relationship    |

### Query Key Hierarchy Convention

```
['collection']           → All documents in a collection
['collection', id]       → Single document
['collection', field]    → Filtered query
['collection', id, 'subcollection']  → Subcollection documents

Examples:
['events']               → All events (super_admin only)
['events', venueId]      → Events for a venue
['events', venueId, 'upcoming']  → Upcoming events for a venue
['reservations', venueId, eventId]  → Reservations for a specific event+venue
['guest_profiles', 'organization', orgId, 'phoneNumber', phoneNumber] → Guest lookup by phone number in org
```

### Phase Legend

| Phase   | Collections Built                                     | Status          |
|---------|-------------------------------------------------------|-----------------|
| Phase 2 | `organizations/`, `venues/`, `floor_maps/`, `tables/` | ✅ Complete      |
| Phase 3 | `events/`, `guest_profiles/`, `reservations/`         | ✅ Complete      |
| Phase 4 | `users/`, `event_staff/`                              | ⏳ In Progress   |
| Phase 5 | `activity_logs/`, `operations_feed/`                  | ⏳ In Progress   |

---

## Appendix: Quick Reference — Key Collections at a Glance

| Collection         | Phase | Primary Key         | Parent Scope          | Critical Index |
|--------------------|-------|---------------------|-----------------------|----------------|
| `organizations/`   | 2     | `id`                | —                     | —              |
| `venues/`          | 2     | `id`                | `organizationId`      | —              |
| `floor_maps/`      | 2     | `id`                | `venueId` (per venue) | #5, #6         |
| `tables/`          | 2     | `id`                | `venueId`             | #3, #4         |
| `events/`          | 3     | `id`                | `venueId`             | #1, #2         |
| `guest_profiles/`  | 3     | `id`                | `organizationId`      | #10            |
| `reservations/`    | 3     | `id`                | `venueId`             | #7, #8, #9     |
| `users/`           | 4     | `id` (Firebase UID) | `organizationId`      | —              |
| `event_staff/`     | 4     | `id`                | `eventId`             | TBD            |
| `activity_logs/`   | 5     | `id`                | `venueId`             | #11            |
| `operations_feed/` | 5     | `id`                | `venueId`             | —              |
