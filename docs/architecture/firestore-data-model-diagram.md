# Firestore Data Model — Diagram

> Visual reference for collection relationships, query patterns, indexes, and data flow.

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
                        ┌─────────────────────────┐
                        │        venues/           │
                        │     (1–4 per owner)      │
                        └──┬───────────┬──────────┘
                           │ 1         │ 1
                           │ has       │ has
                           ▼ N         ▼ N
                  ┌────────────────┐  ┌────────────────┐
                  │ venue_sections/ │  │    events/     │
                  │ (floor plan    │  │ (named events, │
                  │  groupings)    │  │  e.g. Balkan   │
                  └───────┬────────┘  │  Night)        │
                          │ 1         └───────┬────────┘
                          │ has               │ 1
                          ▼ N                 │ has
                  ┌────────────────┐          ▼ N
                  │    tables/     │  ┌────────────────────┐
                  │ (reservation-  │  │   reservations/    │
                  │  driven status)│  │ (links events +    │
                  └────────────────┘  │  guests + tables)  │
                                      └───┬────┬────┬─────┘
                                          │    │    │
                                          │    │    └──────────┐
                                          │    │               │
                                          │    │ 1             │ 1
                                          │    ▼               ▼
                                          │  ┌────────────────────┐
                                          │  │  guest_profiles/   │
                                          │  │ (org-scoped,       │
                                          │  │  phone-based dedup)│
                                          │  └────────────────────┘
                                          │ 1
                                          ▼
                                 ┌────────────────────┐
                                 │       users/       │
                                 │ (full profile +    │
                                 │  authorization)    │
                                 └────────────────────┘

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

| Collection | Common Queries | TanStack Query Hook Pattern | Composite Index Required |
|------------|---------------|-----------------------------|--------------------------|
| `organizations/` | Get org by `ownerId` | `useCollectionQuery(['organizations'], ref => where('ownerId', '==', uid))` | No (single collection scan) |
| `venues/` | Get venues by `organizationId` | `useCollectionQuery(['venues', orgId], ref => where('organizationId', '==', orgId))` | No (single collection scan) |
| `venue_sections/` | Get sections by `venueId` | `useCollectionQuery(['sections', venueId], ref => where('venueId', '==', venueId).orderBy('sortOrder'))` | No (single collection scan) |
| `tables/` | Get tables by venue + section | `useCollectionQuery(['tables', venueId], ref => where('venueId', '==', venueId).where('sectionId', '==', sectionId))` | #3: `venueId ASC, sectionId ASC` |
| `tables/` | Get tables by venue + status | `useCollectionQuery(['tables', venueId, status], ref => where('venueId', '==', venueId).where('status', '==', status))` | #4: `venueId ASC, status ASC` |
| `events/` | Get events by venue, sorted by date | `useCollectionQuery(['events', venueId], ref => where('venueId', '==', venueId).orderBy('dateIso', 'desc'))` | #1: `venueId ASC, dateIso DESC` |
| `events/` | Get upcoming events by venue | `useCollectionQuery(['events', venueId, 'upcoming'], ref => where('venueId', '==', venueId).where('status', 'in', ['scheduled', 'live']).orderBy('dateIso', 'desc'))` | #2: `venueId ASC, status ASC, dateIso DESC` |
| `reservations/` | Get reservations by venue + event | `useCollectionQuery(['reservations', venueId, eventId], ref => where('venueId', '==', venueId).where('eventId', '==', eventId))` | #5: `venueId ASC, eventId ASC` |
| `reservations/` | Get reservations by venue + status | `useCollectionQuery(['reservations', venueId, status], ref => where('venueId', '==', venueId).where('status', '==', status))` | #6: `venueId ASC, status ASC` |
| `reservations/` | Get reservations by event + status | `useCollectionQuery(['reservations', eventId, status], ref => where('eventId', '==', eventId).where('status', '==', status))` | #7: `eventId ASC, status ASC` |
| `guest_profiles/` | Find guest by phone in org | `useCollectionQuery(['guests', orgId, phone], ref => where('organizationId', '==', orgId).where('phone', '==', phone))` | #8: `organizationId ASC, phone ASC` |
| `activity_logs/` | Get recent activity by venue | `useCollectionQuery(['activity', venueId], ref => where('venueId', '==', venueId).orderBy('createdAt', 'desc').limit(50))` | #9: `venueId ASC, createdAt DESC` |
| `operations_feed/` | Get active feed items | `useCollectionQuery(['feed', venueId], ref => where('venueId', '==', venueId).where('status', '==', 'active'))` | No (simple query) |

---

## 3. Required Composite Indexes

| # | Collection | Index Fields | Purpose | Phase Needed |
|---|------------|--------------|---------|-------------|
| 1 | `events` | `venueId` ASC, `dateIso` DESC | Dashboard event list sorted by date | Phase 3 |
| 2 | `events` | `venueId` ASC, `status` ASC, `dateIso` DESC | Filtered upcoming/past events sorted by date | Phase 3 |
| 3 | `tables` | `venueId` ASC, `sectionId` ASC | Tables grouped by section | Phase 2 |
| 4 | `tables` | `venueId` ASC, `status` ASC | Tables filtered by status (free, occupied, etc.) | Phase 2 |
| 5 | `reservations` | `venueId` ASC, `eventId` ASC | Reservations for a specific event | Phase 3 |
| 6 | `reservations` | `venueId` ASC, `status` ASC | Reservations filtered by status (pending, confirmed) | Phase 3 |
| 7 | `reservations` | `eventId` ASC, `status` ASC | Reservations for an event filtered by status | Phase 3 |
| 8 | `guest_profiles` | `organizationId` ASC, `phone` ASC | Phone-based dedup lookup | Phase 3 |
| 9 | `activity_logs` | `venueId` ASC, `createdAt` DESC | Recent activity feed | Phase 5 |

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
│  │ useGuest()    │  │              │  │                       │  │
│  └───────┬───────┘  └──────────────┘  └───────────────────────┘  │
│          │                                                        │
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
│  ┌────────────────┐    ┌──────────────────┐   ┌────────────────┐  │
│  │ Dashboard       │    │ EventFloorView   │   │ Operations    │  │
│  │ (event grid,    │    │ (table grid,     │   │ (live feed,   │  │
│  │  metrics cards) │    │  table status)   │   │  capacity)    │  │
│  └────────────────┘    └──────────────────┘   └────────────────┘  │
│                                                                    │
│  ┌────────────────┐    ┌──────────────────┐   ┌────────────────┐  │
│  │ Reservation    │    │ Guest Lookup     │   │ Staff          │  │
│  │ Management     │    │ (phone dedup)    │   │ Management     │  │
│  └────────────────┘    └──────────────────┘   └────────────────┘  │
└────────────────────────────────────────────────────────────────────┘
```

### Data Flow Steps

```
1. Component renders → calls custom hook (e.g. useEvents())
2. Custom hook calls TanStack Query (useCollectionQuery / useDocumentQuery)
3. TanStack Query:
   a. Checks cache → if fresh data exists, returns immediately
   b. If stale/missing → calls Firebase SDK (Firestore)
   c. Sets up onSnapshot listener for real-time updates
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

### Table Status Lifecycle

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
   │          │ guest confirms
   │          ▼
   │    ┌───────────┐
   │    │ confirmed  │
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

### Reservation Status Lifecycle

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
  ┌──────────┐
  │ scheduled│
  └────┬─────┘
       │
   ┌───┴───┐
   │       │
   ▼       ▼
 ┌────┐ ┌──────────┐
 │live│ │cancelled │
 └─┬──┘ └──────────┘
   │
   ▼
 ┌───────────┐
 │ completed │
 └───────────┘
```

---

## 6. Legend

| Symbol | Meaning |
|--------|---------|
| `───→` | One-to-many relationship (1 → N) |
| `═══` | Phase separator line |
| `{ }` | Data/output |
| `[ ]` | Query/filter |
| `┌──┐` | Collection collection |
| `♦` | Junction/join collection |
| `1` | "One" side of a relationship |
| `N` | "Many" side of a relationship |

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
['guest_profiles', orgId, phone]    → Guest lookup by phone in org
```

### Phase Legend

| Phase | Collections Built |
|-------|-------------------|
| Phase 2 | `organizations/`, `venues/`, `venue_sections/`, `tables/` |
| Phase 3 | `events/`, `guest_profiles/`, `reservations/` |
| Phase 4 | `users/`, `event_staff/` |
| Phase 5 | `activity_logs/`, `operations_feed/` |

---

## Appendix: Quick Reference — Key Collections at a Glance

| Collection | Phase | Primary Key | Parent Scope | Critical Index |
|------------|-------|-------------|--------------|----------------|
| `organizations/` | 2 | `id` | — | — |
| `venues/` | 2 | `id` | `organizationId` | — |
| `venue_sections/` | 2 | `id` | `venueId` | — |
| `tables/` | 2 | `id` | `venueId` | #3, #4 |
| `events/` | 3 | `id` | `venueId` | #1, #2 |
| `guest_profiles/` | 3 | `id` | `organizationId` | #8 |
| `reservations/` | 3 | `id` | `venueId` | #5, #6, #7 |
| `users/` | 4 | `id` (Firebase UID) | `organizationId` | — |
| `event_staff/` | 4 | `id` | `eventId` | TBD |
| `activity_logs/` | 5 | `id` | `venueId` | #9 |
| `operations_feed/` | 5 | `id` | `venueId` | — |
