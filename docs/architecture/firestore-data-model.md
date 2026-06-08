# Firestore Data Model — Draft

> Bridging the user's vision with the existing codebase.
> DRAFT — decisions marked with `[REVIEW]` need your approval.

---

## PART 1: What Aligns Perfectly

### Role Hierarchy

**User's vision:** `super_admin → club_owner → manager → hostess → waiter → security`

**Codebase:** Same 6 roles in `.ai/architecture/permissions-matrix.md` ✅

**Status: No changes needed** — the existing permissions matrix is already the source of truth. The same hierarchy is also documented in `docs/index.md`.

### Multi-tenant via organizationId

**User's vision:** Every document scoped by `organizationId` + `venueId`

**Codebase:** Already established in permissions-matrix.md — "All business data is scoped by `venueId`" and the data model section shows `venueId` on every business document. The `docs/index.md` "Business Model" table also states "Every business data document scoped by `venueId`". ✅

**Status: Minor update** — add `organizationId` alongside existing `venueId` scoping. The current codebase does not have an organization concept, but the scoping pattern is ready for it.

### Users as Firestore Collection

**User's vision:** `users/{userId}` collection with role, organizationId, venueId

**Codebase:** Current Redux `User` is `{uid, email, name | null}` from Firebase Auth only (see `src/redux/types.ts` lines 1-5)

**Status: Expansion needed** — the Redux `User` type must grow to match `AppUser`. A new Firestore `users/` collection stores profile + authorization data. Firebase Auth handles passwords only.

### Venue-scoped tables, reservations, logs

**User's vision:** tables, reservations, activity_logs all scoped by `venueId`

**Codebase:** Already anticipated — permissions matrix uses `venueId` as the primary scope ✅

**Status: Aligns** — the permissions architecture is ready.

---

## PART 2: What Needs Bridging

### 2.1 — Organization as top-level tenant `[REVIEW]`

| Aspect             | User's vision                     | Current codebase                                                                              |
|--------------------|-----------------------------------|-----------------------------------------------------------------------------------------------|
| Tenant entity      | `organizations/{orgId}`           | No organization concept                                                                       |
| Owner binding      | `club_owner` has `organizationId` | `club_owner` assumed to own clubs directly                                                    |
| Current dummy data | N/A                               | `DB/dashboard/content.ts` — `clubName: 'Club Exclusive'` is a flat string, no org association |

**Bridging proposal:**

- Create `organizations/` as a Firestore collection
- `club_owner` links to org via `organizationId`
- Current `DashboardContent.clubName` ('Club Exclusive') becomes the venue name, not the org name
- Add `organizationId` to the current `User` Redux type as `string | null`
- For MVP Phase 2, the user creates their org during onboarding

**Decision needed:** Does every `club_owner` auto-get an org on signup, or is there a registration flow? This affects MVP Phase 2 scope.

### 2.2 — Events entity vs implicit date grouping `[REVIEW]`

| Aspect          | User's vision                                    | Current codebase                                                                                                            |
|-----------------|--------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------|
| Events          | No `events` collection — reservations have dates | `DashboardEvent` with name, category, time, status — this is the **CORE dashboard entity**                                  |
| Event data      | N/A                                              | `DB/events/upcomingEvents.ts` — 6 dummy events (Balkan Night, Techno Saturday, etc.)                                        |
| Event utilities | N/A                                              | `src/modules/dashboard/utils/dashboardEvents.ts` — 18 exported functions for filtering, sorting, tiering, formatting events |
| Event routing   | N/A                                              | `/events/:eventId/floor` route exists and is documented in `docs/index.md`                                                  |

**This is the BIGGEST gap.**

The entire current dashboard is built around `DashboardEvent`:
- Event cards in `DashboardEventsGrid`
- Timeline sorting via `sortEventsByPriority`, `getEventTier`
- Metrics derived from events (`getDashboardMetrics`)
- Event floor routing (`/events/:eventId/floor`) — referenced in `DashboardEvent` prop types as `onSelectEvent(eventIdentifier: string)`
- Curated upcoming events via `getCuratedUpcomingEvents`, `getFilteredUpcomingEvents`
- Next event countdown via `getNextEventCountdown`
- Search by event name via `filterEventsByName`
- Status labels and tones via `getStatusLabel`, `getStatusTone`

The user's vision has reservations with dates+times but no event entity. If events don't exist as a collection:

- The dashboard loses its primary data unit
- `/events/:eventId/floor` route has no event to reference
- "Upcoming events" curation becomes "upcoming reservation dates" — a completely different concept
- The 6 dummy events in `DB/events/upcomingEvents.ts` have no Firestore destination
- All 18 event utility functions (`dashboardEvents.ts`) would need significant refactoring or removal
- The current `DashboardEvent` type has derived display fields (`reservations`, `expectedGuests`, `occupancyPercentage`, `vipTablesReserved`, `walkInExpected`) that imply an events-as-business-entity model

**Bridging proposal — 3 options:**

**Option A (Keep events):** Add `events` as a lightweight Firestore collection. An event = a scheduled night at a venue (name, date, start/end time, venueId, organizationId, status). Reservations link to events via `eventId`. The dashboard keeps its current data model. **Recommended if events are real business entities** (e.g., "Balkan Night" is a ticketed/promoted event).

Firestore schema for Option A:
```
events/{eventId}
  ├── venueId: string
  ├── organizationId: string
  ├── name: string
  ├── dateIso: string
  ├── startTime: string
  ├── endTime: string
  ├── status: 'scheduled' | 'live' | 'cancelled'   // same as current DashboardEventStatus
  ├── category: string                               // day-of-week or 'special' — same as current DashboardEventCategory
  ├── createdAt: Timestamp
  └── updatedAt: Timestamp
```

Derived display fields (reservations count, occupancy, VIP count) come from querying the `reservations` collection for the event's date, not from the event doc itself. The current `DashboardEvent` type has these as flat fields — they'd become computed/aggregated.

**Option B (Events as venue schedule):** Events are auto-generated time slots per venue ("Friday Night Service", "Saturday Night Service"). Reservations are made against these slots. Simpler data model, but loses event branding (no "Balkan Night" or "VIP Sunday").

**Option C (Drop events):** Remove the events concept entirely. Dashboard shows "reservations for tonight" instead of "upcoming events". Requires:
- Full dashboard rewrite (removing event grid, event cards, event metrics, event filtering/sorting/curation)
- Route change for `/events/:eventId/floor` (becomes `/floor` or `/operations/floor`)
- Deletion or complete redesign of all 18 utility functions
- The `DashboardEvent` type and all component props (`DashboardEventsGridProps`, `UpcomingEventCardProps`, `EventMiniStatProps`) become obsolete

**Decision needed:** Which option? (Your vision document doesn't mention an `events` collection — is that intentional?)

### 2.3 — Table status and lifecycle `[REVIEW]`

| Aspect     | User's vision                     | Current codebase         |
|------------|-----------------------------------|--------------------------|
| Statuses   | `free                             | reserved                 | occupied | cleaning` | No table management exists (Phase 2 is next) |
| Sections   | `venue_sections` with `sortOrder` | No sections concept      |
| Table data | No structure defined in vision    | No table types exist yet |

**Bridging proposal:**

- Table model is clean — matches Phase 2 scope ✅
- Add `venue_sections` collection before tables (tables depend on sections)
- Table status transitions: `free → reserved → occupied → cleaning → free`
- Reservation created → table status = `reserved`
- Guest arrives (check-in) → status = `occupied`
- Guest leaves → status = `cleaning`
- Cleaning confirmed → status = `free`

Proposed Firestore schema for review:

```
venue_sections/{sectionId}
  ├── venueId: string
  ├── name: string                // e.g., "VIP Lounge", "Main Floor", "Garden"
  ├── sortOrder: number
  ├── description: string | null
  ├── createdAt: Timestamp
  └── updatedAt: Timestamp

tables/{tableId}
  ├── venueId: string
  ├── sectionId: string
  ├── label: string               // e.g., "T1", "VIP-01"
  ├── capacity: number            // seats
  ├── status: 'free' | 'reserved' | 'occupied' | 'cleaning'
  ├── currentReservationId: string | null
  ├── positionX: number | null    // for floor plan (future)
  ├── positionY: number | null    // for floor plan (future)
  ├── createdAt: Timestamp
  └── updatedAt: Timestamp
```

**Decision needed:** Is `currentReservationId` on table the single source of truth for status, or can status change independently of a reservation? For example: can a table be marked `cleaning` without a prior reservation being checked out?

### 2.4 — Guest profiles scope

**User's vision:** Guests are `organizationId`-scoped (recognized across all venues of the same owner)

This is a solid decision — repeat guests are org-wide. The permissions matrix supports this since `club_owner` manages all venues under their org. ✅

Proposed schema:

```
guest_profiles/{guestId}
  ├── organizationId: string
  ├── name: string
  ├── phone: string
  ├── email: string
  ├── visitCount: number
  ├── lastVisitAt: Timestamp
  ├── notes: string | null
  ├── securityFlags: string[]     // for security role
  ├── createdAt: Timestamp
  └── updatedAt: Timestamp
```

**No decision needed** — this is clear and doesn't conflict with existing code.

### 2.5 — Activity log structure `[REVIEW]`

**User's vision:** Comprehensive action types. Append-only collection.

Proposed schema:

```
activity_logs/{logId}
  ├── organizationId: string
  ├── venueId: string
  ├── actorId: string             // reference to users/
  ├── actionType: string          // e.g., 'reservation.created', 'table.assigned', 'guest.checked_in'
  ├── targetType: string          // 'reservation' | 'table' | 'guest' | 'user' | 'venue'
  ├── targetId: string
  ├── details: map<string, any>   // arbitrary context data
  ├── severity: 'info' | 'warning' | 'error'
  ├── createdAt: Timestamp
  └── (no update, no delete — append only)
```

The append-only pattern (`allow update, delete: if false` in security rules) is correct. ✅

**One question:** The activity log as designed logs individual actions at the collection level. Is a broader "activity feed for the dashboard" needed separately, or does the `activity_logs` collection serve both:
- The **audit trail** (permanent record of who did what, when)
- The **live operations feed** (current `CapacityPoint` + `StaffFocusItem` in the dashboard)

The current dashboard has `LiveOperationsFeedProps` with `capacityPoints` and `staffFocusItems` — these are real-time operational data, not historical audit logs. If `activity_logs` needs to serve both, it needs a `displayInFeed: boolean` flag or a separate query for recent items.

**Decision needed:** Single `activity_logs` for both audit and live feed, or separate collections?

### 2.6 — Reservation model and guest linking `[REVIEW]`

**User's vision:** Reservations link to guest profiles. Each reservation has party size, check-in time, table assignment.

**Current codebase:** No reservation types exist yet (Phase 3). The `DashboardEvent` has aggregate reservation counts (`reservations: 34`) but no individual reservation model.

Proposed schema:

```
reservations/{reservationId}
  ├── venueId: string
  ├── organizationId: string
  ├── eventId: string | null      // depends on decision D2
  ├── guestId: string             // reference to guest_profiles/
  ├── partySize: number
  ├── tableId: string | null      // assigned during check-in
  ├── status: 'pending' | 'confirmed' | 'checked_in' | 'completed' | 'cancelled' | 'no_show'
  ├── checkInTime: Timestamp | null
  ├── notes: string | null
  ├── createdBy: string           // reference to users/
  ├── createdAt: Timestamp
  └── updatedAt: Timestamp
```

Status transitions:
```
pending → confirmed → checked_in → completed
  ↓           ↓
cancelled   cancelled
  ↓
no_show (if not checked in by end of event)
```

**Decision needed:** Does the `eventId` field exist on reservations? (Depends on D2 — the Events decision.)

---

## PART 3: Migration Path (from Dummy Data to Firestore)

Current state: All data is in `DB/` directory — dummy events, timeline, content. The `docs/index.md` explicitly states: "All event and operations data currently flows from `DB/` → dashboard utils → components (Firestore integration for event data is not yet built)."

### Phase 2 — Tables (current next phase)

```
1. Create venues collection + seed user's venue
2. Create venue_sections collection + seed sections
3. Create tables collection + seed tables
4. Build table management UI (already planned as Phase 2)
5. Dashboard event data STILL comes from DB/ (events not migrated yet)
```

Note: Phase 2 scope in `docs/index.md` says "Table CRUD, table statuses, table overview grid". This aligns ✅. The migration to Firestore for events is NOT in Phase 2 scope.

### Phase 3 — Reservations

```
1. Create guest_profiles collection
2. Create reservations collection
3. Build reservation management UI
4. [DECISION NEEDED] Create events collection or derive from reservation dates
5. [IF Option A] Migrate DB/events/upcomingEvents.ts → Firestore events/ collection
6. [IF Option A] Refactor dashboard event utilities to use TanStack Query instead of DB/
7. Connect reservations to tables (table assignment)
8. Start migrating dashboard to use real data
```

### Phase 4 — Staff

```
1. Create users/ Firestore collection
2. Expand Redux User type (src/redux/types.ts) to include role, organizationId, venueId
3. Build role-based UI (hide/show actions based on permissions matrix)
4. Create activity_logs collection
```

### Phase 5 — Activity

```
1. Wire activity_logs into existing operations feed
2. Replace remaining DB/ dummy data with real data
3. Sunset DB/ directory entirely
```

---

## PART 4: Open Decisions Summary

| #  | Decision                     | Options                                                               | Impact                                                                               |
|----|------------------------------|-----------------------------------------------------------------------|--------------------------------------------------------------------------------------|
| D1 | Organization creation flow   | Auto-create on signup / Manual onboarding                             | Affects MVP Phase 2 scope                                                            |
| D2 | Events collection?           | **A:** Keep events / **B:** Auto-generated slots / **C:** Drop events | Affects dashboard architecture, route design, Phase 2-3 scope, ~18 utility functions |
| D3 | Table status source of truth | `currentReservationId` drives status / Independent status             | Affects table management logic                                                       |
| D4 | Activity feed vs audit log   | Single `activity_logs` / Separate feed + audit                        | Affects dashboard live ops implementation                                            |
| D5 | Event status values          | Current: `scheduled \| live \| cancelled` — Vision: no event entity   | Affects types and dashboard components                                               |
| D6 | Reservation `eventId` field  | Yes (links to events collection) / No (date-based only)               | Depends on D2                                                                        |
| D7 | Guest profile uniqueness     | Phone-based dedup / Email-based / Manual merge                        | Affects guest creation flow                                                          |

---

## PART 5: Existing Types That Must Change

### 5.1 — Redux User → AppUser

```typescript
// CURRENT (src/redux/types.ts — lines 1-5)
interface User {
    uid: string;
    email: string | null;
    name: string | null;
}

// FUTURE — Redux store keeps a minimal auth user (Firebase Auth data only)
interface AuthUser {
    uid: string;
    email: string;
    displayName: string | null;
}

// FUTURE — Firestore users/ collection holds the full profile
interface AppUser {
    id: string;
    email: string;
    displayName: string;
    phone: string;
    avatarUrl: string;
    role: 'super_admin' | 'club_owner' | 'manager' | 'hostess' | 'waiter' | 'security';
    organizationId: string | null;
    venueId: string | null;
    isActive: boolean;
    lastLoginAt: Timestamp;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    createdBy: string;
}
```

The Redux store will continue to hold a minimal auth User object (from Firebase Auth).
The Firestore `users/` collection holds the full profile + authorization data.
**This separation is intentional** — Firebase Auth handles authentication; Firestore handles authorization.

### 5.2 — DashboardEvent (if events are kept — Option A)

```typescript
// CURRENT (src/modules/dashboard/types.ts — lines 5-18)
interface DashboardEvent {
    id: string;
    name: string;
    category: DashboardEventCategory;  // day-based
    dateIso: string;
    startTime: string;
    endTime: string;
    reservations: number;
    expectedGuests: number;
    occupancyPercentage: number;
    status: DashboardEventStatus;  // 'scheduled' | 'live' | 'cancelled'
    vipTablesReserved: number;
    walkInExpected: number;
}

// FUTURE — if events are kept as a Firestore collection (Option A)
interface Event {
    id: string;
    venueId: string;
    organizationId: string;
    name: string;
    category: DashboardEventCategory;
    dateIso: string;
    startTime: string;
    endTime: string;
    status: EventStatus;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
```

Derived display fields (`reservations`, `expectedGuests`, `occupancyPercentage`, `vipTablesReserved`, `walkInExpected`) would come from querying the `reservations` collection for the event's date, not from the event doc itself. This means:

- `getDashboardMetrics()` (lines 8-46 in `dashboardEvents.ts`) would aggregate from real reservation data
- `getCuratedUpcomingEvents()` (lines 104-147) would need to compute occupancy from reservations instead of reading `occupancyPercentage` directly
- `sortEventsByPriority()` and `getEventTier()` (lines 62-93) would still work since they use `dateIso` and `status` — fields preserved in the new model

### 5.3 — Dashboard Metric Cards (derived data)

```typescript
// CURRENT (src/modules/dashboard/types.ts — lines 20-28)
interface DashboardMetricCard {
    id: string;
    label: string;
    value: string;
    description: string;
    tone: DashboardMetricTone;
}
```

This type is fine as-is — it's a display model. The computation moves from `dashboardEvents.ts` (dummy data aggregation) to TanStack Query hooks (real reservation aggregation). No type changes needed here.

### 5.4 — Live Operations Feed (data source change)

```typescript
// CURRENT (src/modules/dashboard/types.ts — lines 30-46)
interface CapacityPoint {
    id: string;
    time: string;
    occupancyPercentage: number;
    label?: string;
    tone: CapacityTone;
}

interface StaffFocusItem {
    id: string;
    label: string;
    severity: StaffFocusSeverity;
}
```

These types are display models. The data source shifts from `DB/` to:
- `CapacityPoint` → derived from real-time reservation check-in data + table capacity
- `StaffFocusItem` → derived from `activity_logs` or a dedicated operations collection

No type changes needed, but the computation logic needs to be built (Phase 5).

---

## PART 6: Summary of Firestore Collections

Based on the analysis above, the full Firestore collection plan (pending decisions):

| Collection        | Phase   | Depends on Decision | Notes                            |
|-------------------|---------|---------------------|----------------------------------|
| `organizations/`  | Phase 2 | D1                  | Top-level tenant                 |
| `venues/`         | Phase 2 | None                | Scoped under org                 |
| `venue_sections/` | Phase 2 | None                | Section groupings for floor plan |
| `tables/`         | Phase 2 | D3                  | Table CRUD + status              |
| `events/`         | Phase 3 | **D2**              | **If Option A is chosen**        |
| `guest_profiles/` | Phase 3 | D7                  | Org-scoped guest data            |
| `reservations/`   | Phase 3 | D6                  | Links events + guests + tables   |
| `users/`          | Phase 4 | None                | Full profile + authorization     |
| `activity_logs/`  | Phase 5 | D4                  | Audit trail + operations feed    |

---

## Appendix A: Key Files Referenced

| File                                             | Role                       | What changes                                                              |
|--------------------------------------------------|----------------------------|---------------------------------------------------------------------------|
| `src/redux/types.ts`                             | Redux User type            | Must split into `AuthUser` (Redux) + `AppUser` (Firestore)                |
| `src/modules/dashboard/types.ts`                 | Dashboard type definitions | `DashboardEvent` changes if D2=Option A; metrics/ops types stay           |
| `src/modules/dashboard/utils/dashboardEvents.ts` | Event utility functions    | Data source changes from `DB/` to Firestore; aggregation logic refactored |
| `DB/events/upcomingEvents.ts`                    | Dummy event data           | Migrate to Firestore `events/` if D2=Option A                             |
| `DB/dashboard/content.ts`                        | Dummy content data         | Migrate to Firestore `venues/` collection                                 |
| `.ai/architecture/permissions-matrix.md`         | Source of truth for roles  | Already aligned — no changes                                              |
| `docs/index.md`                                  | Project overview           | Update after decisions are finalized                                      |

## Appendix B: Current Codebase Data Flow (before migration)

```
DB/events/upcomingEvents.ts  ──→  dashboard/utils/dashboardEvents.ts  ──→  Dashboard components
DB/dashboard/content.ts      ──→  Dashboard pages/header                     (static text)
DB/                          ──→  (future: Firestore via TanStack Query)
```

## Appendix C: Future Data Flow (after migration)

```
Firestore collections  ──→  TanStack Query hooks  ──→  Custom hooks  ──→  Components
                              (useDocumentQuery,       (useEvents,         (Dashboard,
                               useCollectionQuery)      useReservations,    EventFloorView,
                                                         useTables)         Operations pages)
```

The TanStack Query integration pattern is already established in the codebase (see `src/utils/react-query/`). The migration is about replacing `DB/` imports with Firestore query hooks, not introducing a new data fetching paradigm.
