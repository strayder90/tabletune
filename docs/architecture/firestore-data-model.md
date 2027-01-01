# Firestore Data Model

> Authoritative Firestore collection schemas, relationships, and migration plan.
>
> **Update 2026-12-19:** Restaurant service and event bookings share `reservations`. Per-table `reservationTableLocks` coordinate booking writes in transactions. Venue timezone and service hours support the schedule. See the [database schema](../codebase/05-data-model/database-schema.md) for current fields.
> All decisions resolved — no open items.
>
> **Update 2026-06-20:** Collections for Phases 2-5 (organizations, venues, tables, floor_maps, events, guest_profiles,
> reservations, users, activity_logs, event_floor_maps) are all implemented in `src/services/` and `src/hooks/` with full
> test coverage. Part 4.1's "must expand" notes are now superseded — `users/` Firestore collection with `AppUser` exists.
> The migration path in Part 3 is reference material for remaining UI work, not data layer work.
>
> **Update 2026-11-27:** the shared reservation dialog collects an optional `guestProfiles.email` with Phone Number.
> New profiles store it (blank as `''`); phone matches write only a non-empty trimmed email and preserve a stored address
> on blank input. That email change itself needed no Firestore index or security-rule change.
>
> **Update 2026-11-27 (phone-number rename):** `guestProfiles.phone` is now `guestProfiles.phoneNumber: string | null`,
> and `users.phoneNumber: string | null` is the sole canonical user contact field. Blank guest input stores `null` and
> never dedups; blank/format-invalid account input silently stores `null`. The dedup composite index is renamed to
> `(organizationId, phoneNumber)`. Two operator-run Admin SDK scripts backfill the legacy fields (dry-run by default);
> no client-side startup migration and no security-rule change were introduced.

---

## PART 1: What Aligns Perfectly

### Role Hierarchy

**Schema:** `super_admin → venue_owner → manager → hostess → staff`

**Codebase:** Same 5 roles in `src/types/firestore.ts:150` (`UserRole`) and `.ai/architecture/permissions-matrix.md` ✅
(`staff` is the generic operational role — covers waiters, security, etc.; there is no separate `waiter`/`security`
role)

**Status: No changes needed** — the existing permissions matrix is already the source of truth. The same hierarchy is
also documented in `docs/index.md`.

### Multi-tenant via organizationId

**Schema:** Every document scoped by `organizationId` + `venueId`

**Codebase:** Already established in permissions-matrix.md — "All business data is scoped by `venueId`" and the data
model section shows `venueId` on every business document. The `docs/index.md` "Business Model" table also states "Every
business data document scoped by `venueId`". ✅

**Status: Aligns** — the organization concept is fully implemented. `Organization` interface exists at
`src/types/firestore.ts:13`; every business document carries `organizationId` alongside `venueId` (venues, tables,
floor_maps, events, guest_profiles, reservations, users, activity_logs).

**Where the org id comes from:** `useActiveVenue().organizationId` — the organization of the currently active venue,
which is always the venue **OWNER's** uid, for an owner *and* for an org-assigned team member (manager / hostess /
staff, resolved from their user doc `venueIds`). For a team member the signed-in uid is a *member* of the org, never the
org id; a read scoped by it is a cross-tenant query the rules deny. An owner's `users` doc is written when TableTune approves
their request, with `organizationId` equal to their uid. Org-scoped list hooks therefore take both `venueId` and `organizationId`
and are `enabled: !!venueId && !!organizationId`, so they wait for the org instead of guessing it. See
[Floor Maps](../pages/floor-maps.md) and [Events](../pages/events.md) for the page-level states this produces, and
[Reservations](../pages/reservations.md) for the same rule on the reservations page.

### Users as Firestore Collection

**Schema:** `users/{userId}` collection with role, organizationId, venueId

**Codebase:** Implemented — `AppUser` in `src/types/firestore.ts` (id, organizationId, firstName, lastName, email,
canonical `phoneNumber: string | null`, role, venueIds, isActive, timestamps, createdBy/updatedBy). The Account form
writes only plausible trimmed numbers to `phoneNumber`; blank/whitespace/format-invalid input silently stores `null`.
There is no legacy `phone` field in the canonical model and the form never reads, writes or deletes one. Redux auth
`User` remains minimal (`{uid, email, name | null}` from Firebase Auth only — see
`src/redux/authentication/types.ts`).

**Status: Implemented** — the Firestore `users/` collection stores profile + authorization data (`AppUser`); Firebase
Auth handles passwords only. See also Part 4.1 — superseded.

### Venue-scoped tables, reservations, logs

**Schema:** tables, reservations, activity_logs all scoped by `venueId`

**Codebase:** Already anticipated — permissions matrix uses `venueId` as the primary scope ✅

**Status: Aligns** — the permissions architecture is ready.

---

## PART 2: Collection Schemas

### 2.1 — Organization as Top-Level Tenant

`organizations/{ownerUid}` is the tenant record. TableTune writes it when it approves a registration request (see
[Administration](../pages/administration.md)). Organizations from before that may have no record; they keep working.

```typescript
// organizations/{orgId}
{
    id: string;
    name: string;
    slug: string;                        // unique, checked in the app on approval
    status: 'trial' | 'active';          // 'ended' and 'paused' are derived: getOrganizationAccess()
    ownerId: string;
    trialDays: number;                   // 30; extending adds days
    trialStartedAt: Timestamp | null;    // written once, at the first login of the owner
    pausedAt: Timestamp | null;
    plan: 'basic' | 'pro' | 'enterprise' | null;
    requestedPlan: 'basic' | 'pro' | 'enterprise' | null;
    billingPeriod?: 'monthly' | 'annual' | null; // of the requested plan while a request waits, else of `plan`; missing = monthly
    planRequestedAt: Timestamp | null;   // both written by the owner, cleared by activating or declining
    planContact?: string | null;         // email for the payment details, sent with the last request
    planMessage?: string | null;         // up to 2000 characters, sent with the last request
    deletionRequestedAt?: Timestamp | null; // set while the owner wants the organization deleted; `super_admin` deletes it by hand
    deletionReason?: string | null;      // up to 500 characters; cancelling clears both
    requestedAt: Timestamp | null;       // when the website form was sent
    welcomeSentAt?: Timestamp | null;    // when the admin marked the welcome message as sent; only the admin writes it
    createdBy: string;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
```

After the trial and during a pause every write of the organization is refused:
[Lock](../pages/administration.md#lock).

What a customer paid is kept apart, because the team can read its organization. Only `super_admin` reads and writes it, and it
stays when the customer is deleted:

```typescript
// payments/{orgId}
{
    organizationName: string;
    firstName?: string;                  // the owner at the last payment; missing in older documents until the next one
    lastName?: string;
    email?: string;
    entries: {
        id: string;
        plan: 'basic' | 'pro' | 'enterprise' | null;
        amount: number;                  // euros
        months: number;                  // 1 or 12
        paidAt: Timestamp;
        paidUntil: Timestamp;
        note: string | null;
    }[];
    updatedAt: Timestamp;
}

// payments/~summary: what all of them come to, updated with every payment
{
    paidUntilByCustomer: {[orgId: string]: Timestamp};
    centsByQuarter: {[quarterHoursSince1970: string]: number};
    updatedAt: Timestamp;                // the same as that of the payment it was saved with
}
```

Why it can be trusted, and what happens without it: [What the Overview reads](../pages/administration.md#what-it-reads).

---

### 2.2 — Events as a Firestore Collection

Events ARE a real Firestore collection (ADR-008 — Option A). Venue owners and managers create named events (e.g. "Balkan
Night", "Techno Saturday"). Events are the primary organizational unit for the dashboard, reservations, and (future)
staff assignment.

**Firestore schema:**

```typescript
// events/{eventId}
{
    id: string;            // Document ID
    venueId: string;       // References venues/{venueId}
    organizationId: string;// References organizations/{orgId}
    name: string;          // Event name (e.g. "Balkan Night")
    category: string;      // Day-of-week or 'special' (e.g. 'friday', 'saturday', 'special')
    dateIso: string;       // ISO date string "YYYY-MM-DD"
    startTime: string;     // "HH:MM" 24h format
    endTime: string;       // "HH:MM" 24h format
    status: 'draft' | 'confirmed' | 'completed' | 'cancelled';  // ADR-013 — 'draft' replaced legacy 'scheduled', 'confirmed' replaced 'live'
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
```

**Key design decisions:**

| Decision               | Value                                                                                                  |
|------------------------|--------------------------------------------------------------------------------------------------------|
| Event status (ADR-013) | `draft \| confirmed \| completed \| cancelled` (4 states; `draft` replaced legacy `scheduled`, `confirmed` replaced legacy `live`; see `src/types/firestore.ts`) |
| Derived display fields | NOT stored on the event doc — computed by querying `reservations/` for the event's date                |
| Staff assignment       | Events will have staff assigned (Phase 4 design) — via `event_staff/` subcollection or cross-reference |
| Reservations link      | Reservations reference events via single `eventId` field (see §2.7)                                    |

**Implications for existing code (status as of the dashboard real-data wiring):**

- **(RESOLVED)** The 6 dummy events in `DB/events/upcomingEvents.ts` — events now come from Firestore via
  `useActiveVenue` → `useCurrentEvents(venueId, organizationId)`
- **(RESOLVED)** The dashboard event utility functions (`dashboardEvents.ts`) — the mock data/aggregation functions were
  removed; only greeting/date/weekday formatters remain. Real aggregation lives in
  `src/modules/dashboard/utils/dashboardOverview.ts` (`computeDashboardMetrics`, `buildActivityFeed`,
  `selectActiveEvent`, `countFloorStatuses`), fed by TanStack Query hooks via `useDashboardOverview`
- The `/operations/events/:eventId/floors/:floorId` route remains and references a real Firestore event
- **(RESOLVED)** The `DashboardEvent` type with derived display fields (`reservations`, `expectedGuests`,
  `occupancyPercentage`, `vipTablesReserved`) was removed from `src/modules/dashboard/types.ts` — those values are now
  computed live from reservations and tables

---

### 2.3 — Table Status and Lifecycle

Table status is **derived from reservation documents per event** — NEVER written to the table doc. See ADR-009 (updated
2026-07-10).

When rendering tables in an event context (floor canvas, table cards, filters), the application:

1. Loads tables belonging to the floor map (layout only)
2. Loads reservations where `eventId == currentEventId`
3. Derives table status via `deriveTableStatusMap()`:

EventFloorPage and EventAllTablesPage use the shared `useTableStatusMap()` hook from `src/hooks/useTableStatusMap.ts`.

| Derived Table Status | Description                         | Reservation Status Trigger |
|----------------------|-------------------------------------|----------------------------|
| `free`               | Table is available                  | No active reservation      |
| `reserved`           | A reservation exists for this table | `pending` or `confirmed`   |
| `occupied`           | Guests are physically seated        | `arrived` or `checked_in`  |

Cancelled/no-show/completed reservations → treated as `free` (no active status).

**Firestore schema:**

```typescript
// tables/{tableId}
{
    id: string;            // Document ID
    venueId: string;       // References venues/{venueId}
    floorMapId: string | null;  // References floorMaps/{mapId}
    level?: 1 | 2;         // Missing means Floor 1
    label: string;         // e.g. "T1", "VIP-01"
    capacity: number;      // Number of seats
    shape: 'round' | 'square' | 'rectangle' | 'vip_booth';  // Visual shape on the floor plan
    positionX: number | null;  // Floor plan X coordinate in pixels
    positionY: number | null;  // Floor plan Y coordinate in pixels
    width: number | null;      // Visual width in pixels (for rect shapes)
    height: number | null;     // Visual height in pixels (for rect shapes)
    rotation: number | null;   // Rotation in degrees (future use)
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
```

**Note on `status` and `currentReservationId`:** These fields have been removed from the Table document schema
per ADR-009/ADR-017. Table operational state for an event is derived solely from reservation documents.

**Status color mapping:**

| Status     | Fill      | Stroke    | Text      | Visual |
|------------|-----------|-----------|-----------|--------|
| `free`     | `#424242` | `#9E9E9E` | `#F9F9F9` | Gray   |
| `reserved` | `#424242` | `#3b82f6` | `#F9F9F9` | Blue   |
| `occupied` | `#424242` | `#FF9800` | `#F9F9F9` | Orange |

All statuses share an opaque neutral fill with white text — differences are communicated via stroke color only.

---

### 2.4 — Floor Maps for Saved Layouts

Floor maps are saved layout configurations for a venue. Each venue can have multiple floor maps (e.g. "Friday Setup", "
Saturday VIP", "New Year's Eve"), but only one can be active at a time. Tables reference their parent map via
`floorMapId`.

Each map has one or two canvases. Floor 1 uses the existing top-level geometry fields. An optional
`secondLevel` stores Floor 2 dimensions, grid step, background, structures, decorations and stacking order.
The map ID, name and activation state are shared. The venue's optional `defaultFloorCount` (1 or 2) applies to new maps.
Existing maps and tables need no migration. Both levels share the venue and map query, with tables filtered by
`level` for display. Zones are stored within each level's `decorElements` and reference tables on that level.
Their optional `zone` data holds table IDs, color, visibility, label position and drawn-bounds mode.
Table membership is exclusive across zones. Boundaries can be drawn or derived from assigned tables, and
reservations continue to reference individual tables.

**Firestore schema:**

```typescript
// floorMaps/{mapId}
{
    id: string;            // Document ID
    venueId: string;       // References venues/{venueId}
    organizationId: string;// References organizations/{orgId}
    name: string;          // Human-readable name: "Friday Setup", "New Year's Eve"
    activeMap: boolean;    // Only one per venue can be active at a time
    canvasWidth: number;   // Saved viewport width in pixels
    canvasHeight: number;  // Saved viewport height in pixels
    gridStep: number;      // Grid snap size in pixels (e.g. 24)
    structureElements?: StructureElement[]; // Walls, doors, etc. See src/types/firestore.ts
    decorElements?: DecorElement[]; // Furniture, venue features, shapes and zones; optional zone membership and appearance
    objectOrder?: string[]; // Stacking of tables, structures and decorations, back to front
    objectGroups?: { id: string; keys: string[] }[]; // Objects selected and moved together, by objectOrder key
    lockedTableIds?: string[]; // Tables that cannot be edited on the canvas
    secondLevel?: FloorLevelLayout;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
```

**Usage flow:**

1. Staff creates a new floor map for the venue (e.g. "Friday Setup")
2. Staff places tables on the canvas → tables get `floorMapId` set
3. Staff saves the layout → the editor persists staged table and map changes across both levels
4. Staff can publish the map → `activeMap: true` on this map, `false` on others
5. The active map is loaded by default when viewing the venue floor plan

**Security rules:**

```
Read:  user.venueId == resource.data.venueId
Create: role in ['manager', 'venue_owner', 'super_admin']
Update: role in ['manager', 'venue_owner', 'super_admin']
Delete: role in ['venue_owner', 'super_admin']
```

---

### 2.5 — Guest Profiles

Guest profiles are **organization-scoped** and use **`phoneNumber`-based auto-dedup** (ADR-012). Tabletune is a
staff-only internal tool — guests never make reservations themselves.

**Dedup logic (ADR-012):**

1. Staff enters a phone number → the system searches `guestProfiles` by `phoneNumber` within the organization only when
   the trimmed value is non-blank
2. If a profile exists → updates the name if it differs, writes a non-empty trimmed email, and updates `phoneNumber` when
   the trimmed value differs; blank email input is omitted so a stored address survives
3. If no profile exists → creates a new profile with `phoneNumber: null` for blank input, including the email collected
   on the reservation form (`''` when blank). Blank numbers never dedup, so every no-phone guest gets a fresh profile.

Email is optional guest data, never a dedup key (ADR-012). Through the reservation dialog, blank/whitespace input is
normalized to `''` on create, and a `phoneNumber` match writes a non-empty trimmed email only — blank input preserves a
stored address, while edit can deliberately clear it to `''`. An explicit blank phone number on edit clears the stored
`phoneNumber` to `null`. The email collection change itself required no schema type, migration, index, or security-rule
change; the separate phone-number rename is described below.

> **Note:** Earlier drafts mentioned `visitCount`, `lastVisitAt`, and a "Returning Guest" badge — none of these exist in
> the implemented type (`src/types/firestore.ts:238`). Dedup reuses the existing profile; it does not count visits.

**Firestore schema:**

```typescript
interface GuestProfile {
    id: string;            // Document ID
    organizationId: string;// References organizations/{orgId}
    firstName: string;     // Guest first name
    lastName: string;      // Guest last name
    phoneNumber: string | null;  // Trimmed phone number — non-blank values are dedup lookup keys
    email: string;         // Optional email
    notes: string;         // Internal notes
    tags: GuestTag[];      // 'VIP' | 'Influencer' | 'Regular' | 'High Spender'
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
```

**Composite index required:** `organizationId ASC, phoneNumber ASC` — for the non-blank `phoneNumber` dedup lookup.

**Phone-number rename migration (operator-run):**

- `scripts/migrate-guest-profiles-phone-number.mjs` preserves non-blank canonical `guestProfiles.phoneNumber` values,
  backfills missing/null/blank values from non-blank legacy `phone`, normalizes blanks to `null`, and removes the legacy
  key.
- `scripts/migrate-users-phone-number.mjs` preserves non-blank canonical `users.phoneNumber` values, backfills
  missing/null/blank values only from a plausible legacy `phone`, writes `null` for blank/format-invalid values, and
  removes the legacy key.
- Take an export/backup of both collections before applying. Both scripts use the Admin SDK, default to dry-run,
  require `GOOGLE_APPLICATION_CREDENTIALS` and `--apply` for writes, accept optional `--project <id>`, batch at 400
  documents with a 250 ms pause, are idempotent, log per-document decisions and counts, and verify the result. There is
  no app-startup migration and no live write from tests.
- Rollout order: export/backup → deploy the renamed index → dry-run both scripts → apply both scripts → re-run both
  dry-runs to confirm zero pending writes and zero legacy `phone` fields → deploy app code → verify → remove the old
  `phone` index. Rollback is restore-from-export; there is no automatic inverse.

---

### 2.6 — Activity Log and Operations Feed

These are **two separate collections** (ADR-010), each purpose-built for its own use case:

#### `activity_logs/` — Permanent Audit Trail

Append-only. Records every meaningful action for compliance, troubleshooting, and historical analysis. Never deleted or
updated — enforced by the active hardened ruleset at `.config/firebase/firestore.rules` (wired via `firebase.json`); live deployment is still pending.

```typescript
// activity_logs/{logId}
{
    id: string;            // Document ID
    organizationId: string;
    venueId: string | null;
    userId: string;        // References users/{userId} — actor
    entityType: ActivityEntityType;  // 'organization' | 'venue' | 'floorMap' | 'event' | 'reservation' | 'guest'
    entityId: string;      // Document ID of the target
    action: string;        // e.g. 'created' | 'updated' | 'deleted'
    diff: Record<string, unknown> | null;  // Change snapshot
    createdAt: Timestamp;
    // No updatedAt — append-only
}
```

> **Note:** The live `ActivityLog` type (`src/types/firestore.ts:272`) has no `severity`, `actionType`, `targetType`, or
> `details` fields — those existed in earlier drafts and were dropped during implementation.

**Security rule:** `allow update, delete: if false;`

#### `operations_feed/` — Live Operational Feed

> ⚠️ **Planned — NOT implemented.** No `operations_feed` type exists in `src/types/firestore.ts`; this collection is a
> Phase 5 concern and the schema below is speculative (including the `severity` field).

Temporary items for the dashboard feed. Items have a lifespan: they can be dismissed, auto-expire, or be marked as
resolved. Phase 5 concern.

```typescript
// operations_feed/{feedItemId}
{
    id: string;            // Document ID
    venueId: string;
    type: 'capacity_alert' | 'pending_reservations' | 'staff_gap';
    message: string;       // Human-readable message
    severity: 'high' | 'medium' | 'low';
    status: 'active' | 'dismissed' | 'resolved';
    expiresAt: Timestamp | null;  // Auto-expiry time
    createdAt: Timestamp;
}
```

---

### 2.7 — Reservation Model

Reservations link events, guests, and tables. Each reservation belongs to exactly **one** event via a single `eventId`
field (ADR-011 — single field, not array).

**Firestore schema:**

```typescript
// reservations/{reservationId}
{
    id: string;            // Document ID
    venueId: string;       // References venues/{venueId}
    organizationId: string;// References organizations/{orgId}
    eventId: string;       // References events/{eventId} — single field (ADR-011)
    guestId: string;       // References guest_profiles/{guestId}
    guestName?: {firstName: string; lastName: string}; // Copy for lists; missing on bookings from before 29 December 2026
    tableId: string | null;// References tables/{tableId} — set at creation/assignment; null for waiting-list reservations
    guestsCount: number;   // Number of guests
    deposit: number;       // Deposit amount
    depositCurrency: string;
    status: ReservationStatus;  // 'pending' | 'confirmed' | 'arrived' | 'checked_in' | 'cancelled' | 'no_show' | 'completed' | 'waiting'
    date: string;          // Reservation date
    time: string;          // Reservation time
    notes: string;         // Special requests, internal notes
    tag: ReservationTag | null;  // 'Birthday' | 'VIP' | 'Walk-in' | ...
    reservedBy: string;    // References users/{userId} — reservation owner ("Reserved by" dropdown); Analytics attributes by this field
    createdBy: string;     // References users/{userId} — immutable creation audit UID, shown in the reservations table's Creator column
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
```

Phone number, email and tags live only on the linked `guestProfiles` document; a reservation carries nothing of the guest but the
name. The rules accept `guestName` only with exactly these two texts, up to 200 characters each.

**Status transitions:**

```
pending → confirmed → arrived → checked_in → completed
  ↓           ↓
cancelled   cancelled
  ↓
no_show (if not checked in by end of event)
```

`waiting` is a parallel track (walk-ins / waitlist) — `waiting` reservations are not part of the
`pending → confirmed → ...` chain.

**Multi-event bookings (ADR-011):** If a guest books the same table for multiple events (e.g. Balkan Night on Friday AND
Techno Saturday on Saturday), the system creates separate reservation records — one per event. They are linked
implicitly by having the same `guestId` and `tableId`, not by a shared reservation document.

---

## PART 3: Migration Path (from Dummy Data to Firestore)

Current state: All data is in `DB/` directory — dummy events, timeline, content. The `docs/index.md` explicitly
states: "All event and operations data currently flows from `DB/` → dashboard utils → components (Firestore integration
for event data is not yet built)."

### Phase 2 — Tables (current next phase)

```
1. Create organizations collection + seed user's org
2. Create venues collection + seed user's venue
3. Create tables collection + seed tables
4. Create floor_maps collection + seed default map per venue
5. Build floor plan editor with react-konva (full feature scope)
6. Build table management UI
7. Dashboard event data STILL comes from DB/ (events not migrated yet)
```

### Phase 3 — Reservations

```
1. Create guest_profiles collection (phone-based dedup)
2. Create events collection (migrate DB/events/upcomingEvents.ts → Firestore)
3. Create reservations collection
4. Build reservation management UI
5. Refactor dashboard event utilities to use TanStack Query instead of DB/
6. Connect reservations to tables (table assignment)
7. Start migrating dashboard to use real data
```

### Phase 4 — Staff

```
1. Create users/ Firestore collection
2. Expand Redux User type (src/redux/authentication/types.ts) to include role, organizationId, venueId
3. Build role-based UI (hide/show actions based on permissions matrix)
4. Create event_staff/ collection for staff-to-event assignments
```

### Phase 5 — Activity

```
1. Create activity_logs collection (append-only audit trail)
2. Create operations_feed collection (ephemeral live feed)
3. Wire activity_logs and operations_feed into existing dashboard operations feed UI
4. Replace remaining DB/ dummy data with real data
5. Sunset DB/ directory entirely
```

---

## PART 4: Existing Types That Must Change

### 4.1 — Redux User → AuthUser

```typescript
// CURRENT (src/redux/authentication/types.ts — lines 1-5)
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

// IMPLEMENTED — Firestore users/ collection holds the full profile (supersedes the "FUTURE" block below)
interface AppUser {
    id: string;
    organizationId: string;
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string | null; // canonical contact number (written by the Account form)
    role: 'super_admin' | 'venue_owner' | 'manager' | 'hostess' | 'staff';
    venueIds: string[];
    isActive: boolean;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    createdBy: string | null;
    updatedBy: string | null;
}
```

The Redux store will continue to hold a minimal auth User object (from Firebase Auth).
The Firestore `users/` collection holds the full profile + authorization data.
**This separation is intentional** — Firebase Auth handles authentication; Firestore handles authorization.

### 4.2 — DashboardEvent → Event (migration complete)

The old `DashboardEvent` type — derived display fields that were not persisted, plus `DashboardEventCategory` and
`DashboardEventStatus` — was **removed** from `src/modules/dashboard/types.ts` during the dashboard real-data wiring.
The `Event` type in `src/types/firestore.ts` is the live model; display fields are computed from reservations:

```typescript
// REMOVED (previously src/modules/dashboard/types.ts)
interface DashboardEvent {
    id: string;
    name: string;
    category: DashboardEventCategory;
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

// LIVE — Firestore event type (src/types/firestore.ts)
interface Event {
    id: string;
    organizationId: string;
    venueId: string;
    name: string;
    description: string;
    startDate: string;
    endDate: string;
    floorMapSnapshotId: string | null;
    floorMapName?: string;
    status: EventStatus;  // 'draft' | 'confirmed' | 'completed' | 'cancelled'
    isActive?: boolean;   // left over from hand-activated events, no longer used
    createdAt: string;
    updatedAt: string;
    // + optional display fields (category, visibility, entryPrice, tags, ...)
}
```

**Old dashboard utilities removed from `dashboardEvents.ts`:**

- `getDashboardMetrics()` — replaced by `computeDashboardMetrics()` in `dashboardOverview.ts`, aggregating real
  reservation data (active-status counts, guest sums, occupancy from table statuses, VIP booth counts)
- `getCuratedUpcomingEvents()` — removed; the dashboard no longer lists upcoming events (it is metrics / floor preview /
  activity feed only)
- `sortEventsByPriority()`, `getEventTier()`, `getStatusLabel()`, `getStatusTone()` — removed
- `getTodaysEvents()` — removed; the current event is chosen by its times, with `selectCurrentEvent()` in
  `src/utils/operations.ts`

### 4.3 — Dashboard Metric Cards (derived data)

```typescript
// CURRENT (src/modules/dashboard/types.ts — lines 5-11)
interface DashboardMetricCard {
    id: string;
    label: string;
    value: string;
    description: string;
    tone: DashboardMetricTone;
}
```

This type is a display model and is unchanged. The computation moved from `dashboardEvents.ts` (dummy data aggregation)
to `computeDashboardMetrics()` in `src/modules/dashboard/utils/dashboardOverview.ts`, fed by TanStack Query hooks via
`useDashboardOverview` — resolved as part of the dashboard real-data wiring.

### 4.4 — Live Operations Feed (redesigned, data source changed)

The two-panel feed (Club Capacity Timeline + Staff Focus panel) was **dropped** during the dashboard real-data wiring.
`CapacityPoint` and `StaffFocusItem` types were removed from `src/modules/dashboard/types.ts`:

```typescript
// REMOVED (previously src/modules/dashboard/types.ts)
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

The feed is now a single "Recent Activity" panel (`RecentActivityCard`) rendering `DashboardActivityItem` entries
derived from real reservation documents via `buildActivityFeed()` in `dashboardOverview.ts` — sorted newest-first
by the status-derived activity time (state-change → `updatedAt`, created → `createdAt`), tie-broken by `updatedAt`,
capped at 50 items, tone-classified (`checkedIn`/`confirmed`/`waiting`/`muted`) with guest names via
`guestLookup`, and paginated 6 per page. The panel sits below the LIVE STATUS card at `lg+`; the static
`LiveOperationsFeedHeader` renders in the dashboard header row. No dependency on a future `operations_feed/`
collection. See [Recent Activity Card](../features/recent-activity-card.md) for the classification matrix and
limitations.

---

## PART 5: Summary of Firestore Collections

| Collection         | Phase   | Schema Section | Notes                                                        |
|--------------------|---------|----------------|--------------------------------------------------------------|
| `organizations/`   | Phase 2 | §2.1           | Top-level tenant, made on approval                           |
| `venues/`          | Phase 2 | §2.1           | Scoped under org, 1–4 per owner                              |
| `tables/`          | Phase 2 | §2.3           | Reservation-driven status lifecycle                          |
| `floor_maps/`      | Phase 2 | §2.4           | Saved layout per venue; multiple maps, one active            |
| `events/`          | Phase 3 | §2.2           | Named events (e.g. "Balkan Night")                           |
| `guest_profiles/`  | Phase 3 | §2.5           | Phone-based auto-dedup                                       |
| `reservations/`    | Phase 3 | §2.7           | Links events + guests + tables                               |
| `users/`           | Phase 4 | §4.1           | Full profile + authorization                                 |
| `event_staff/`     | Phase 4 | —              | Staff-to-event assignments (TBD: subcollection or cross-ref) |
| `activity_logs/`   | Phase 5 | §2.6           | Append-only permanent audit trail                            |
| `operations_feed/` | Phase 5 | §2.6           | Ephemeral live operational feed                              |

> **Collection naming note:** Implemented collection constants are camelCase (`floorMaps`, `guestProfiles`, `eventFloorMaps`); `activity_logs` is the implemented snake_case exception. `operations_feed` is a planned snake_case collection. The table above uses the conventional snake_case spelling for readability. `.config/firebase/firestore.indexes.json` and the active rules use the actual service-layer names (`guestProfiles`, not `guest_profiles`).

---

## PART 6: Required Firestore Composite Indexes

| #  | Collection         | Query Pattern                              | Index Fields                                                      |
|----|--------------------|--------------------------------------------|-------------------------------------------------------------------|
| 1  | `events`           | By venue, sorted by date                   | `venueId` ASC, `dateIso` DESC                                     |
| 2  | `events`           | By venue + status, sorted by date          | `venueId` ASC, `status` ASC, `dateIso` DESC                       |
| 3  | `events`           | By org + venue                             | `organizationId` ASC, `venueId` ASC                               |
| 4  | `events`           | By org + floor-map snapshot                | `organizationId` ASC, `floorMapSnapshotId` ASC                    |
| 5  | `events`           | By org, sorted by start date               | `organizationId` ASC, `startDate` DESC                            |
| 6  | `tables`           | By venue + status                          | `venueId` ASC, `status` ASC                                       |
| 7  | `tables`           | By venue + floor map                       | `venueId` ASC, `floorMapId` ASC                                   |
| 8  | `floorMaps`        | By venue, active map first                 | `venueId` ASC, `activeMap` ASC                                    |
| 9  | `floorMaps`        | By venue, sorted by created                | `venueId` ASC, `createdAt` DESC                                   |
| 10 | `floorMaps`        | By venue, sorted by updated                | `venueId` ASC, `updatedAt` DESC                                   |
| 11 | `floorMaps`        | By org + venue, active map first           | `organizationId` ASC, `venueId` ASC, `activeMap` ASC              |
| 12 | `floorMaps`        | By org + venue, sorted by updated          | `organizationId` ASC, `venueId` ASC, `updatedAt` DESC             |
| 13 | `roles`            | By type + org                              | `type` ASC, `organizationId` ASC                                  |
| 14 | `reservations`     | By venue + event                           | `venueId` ASC, `eventId` ASC                                      |
| 15 | `reservations`     | By venue + status                          | `venueId` ASC, `status` ASC                                       |
| 16 | `reservations`     | By event + status                          | `eventId` ASC, `status` ASC                                       |
| 17 | `reservations`     | By org + event                             | `organizationId` ASC, `eventId` ASC                               |
| 18 | `reservations`     | By org + event + status                    | `organizationId` ASC, `eventId` ASC, `status` ASC                 |
| 19 | `reservations`     | By org + venue                             | `organizationId` ASC, `venueId` ASC                               |
| 20 | `reservations`     | By org + guest                             | `organizationId` ASC, `guestId` ASC                               |
| 21 | `reservations`     | By org + event + table + status            | `organizationId` ASC, `eventId` ASC, `tableId` ASC, `status` ASC  |
| 22 | `guestProfiles`    | By organization, look up by phone number   | `organizationId` ASC, `phoneNumber` ASC                            |
| 23 | `activity_logs`    | By venue, most recent first                | `venueId` ASC, `createdAt` DESC                                   |
| 24 | `eventFloorMaps`   | By event, most recent first                | `eventId` ASC, `createdAt` DESC                                   |
| 25 | `eventFloorMaps`   | By org + event                             | `organizationId` ASC, `eventId` ASC                               |
| 26 | `eventFloorMaps`   | By org + venue                             | `organizationId` ASC, `venueId` ASC                               |
| 27 | `eventFloorMaps`   | By org + original floor map                | `organizationId` ASC, `originalFloorMapId` ASC                    |
| 28 | `users`            | By organization + active status            | `organizationId` ASC, `isActive` ASC                              |
| 29 | `reservations`     | By guest within event                      | `guestId` ASC, `eventId` ASC                                      |
| 30 | `activity_logs`    | By organization, most recent               | `organizationId` ASC, `createdAt` DESC                            |
| 31 | `operations_feed`  | By venue, most recent first                | `venueId` ASC, `createdAt` DESC                                   |
| 32 | `operations_feed`  | By venue + status, recent first            | `venueId` ASC, `status` ASC, `createdAt` DESC                     |
| 33 | `reservations`     | By venue and time of creation (Reports)    | `organizationId` ASC, `venueId` ASC, `createdAt` ASC              |
| 34 | `supportMessages`  | By topic, new first, then most recent      | `topic` ASC, `status` DESC, `createdAt` DESC                      |
| 35 | `reservations`     | The same, event bookings only (Reports)    | `organizationId` ASC, `venueId` ASC, `createdAt` ASC, `eventId` ASC |

The list also has the two service-date indexes described in
[Indexes and Queries](../codebase/05-data-model/indexes-and-queries.md). The JSON file is the source of truth; deploy with
`firebase deploy --only firestore:indexes`.

### Large floor plans

A floor map keeps its walls, decorations, zones, groups and layer order in its own document. Each table is a separate document,
because reservations refer to it.

| Firestore limit                  | How the app stays within it                                                                         |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1 MiB per document               | 300 structures and 300 decorations per floor. Save, import and duplicate refuse layouts over 900 kB |
| 500 writes per commit            | 200 tables per map, so a map with all its tables fits in one atomic commit                          |
| 40,000 index entries per document | `fieldOverrides` in `firestore.indexes.json` switch off indexing for the layout fields, which no query uses. This also makes saving faster |

The exemptions take effect after the indexes are deployed. Saving works the same without them.

---

## PART 7: Security Rules Outline

Below is a high-level outline of Firestore security rules per collection, referencing
the [Permissions Matrix](../../.ai/architecture/permissions-matrix.md). Detailed rules should be finalized during
implementation of each phase.

> **Implementation status (2026-11-21):** these rules are implemented in the **active**
> `.config/firebase/firestore.rules`, wired through `firebase.json` and emulator-verified with `npm run test:rules`.
> `firestore.rules.backup.2` / `firestore.rules.backup` are superseded historical files — **do not deploy them**
> (the `.backup.2` file itself carries a `DO NOT DEPLOY` header). The rules have not yet been deployed to the live
> Firebase project, so the outline below describes local enforcement, not what is live. See
> [Security Audit](../security/security-audit.md) §2.

### Principles

1. **Least privilege** — Users only see what they need and edit what they are allowed to.
2. **Venue-scoped** — Most reads/writes are filtered by `venueId` and `organizationId`.
3. **Server-side enforcement** — Security rules are the authoritative enforcement layer. Frontend UI hiding/showing
   actions is a UX convenience, not a security measure.
4. **Append-only enforcement** — `activity_logs/` explicitly denies updates and deletes.

Every write below also needs an organization that is not locked (`isOrgOpen()`).

### `organizations/`

```
Read:   super_admin || the organization's own members
Create: super_admin
Update: super_admin || the owner, only to rename, start the trial once, or request a plan
Delete: super_admin only
```

### `venues/`

```
Read:  user.organizationId == resource.data.organizationId
Create: venue_owner, or a role with the venues CREATE bit, in their own organization || super_admin
Update: venue_owner who owns the venue || super_admin
Delete: super_admin only
```

### `tables/`

```
Read:  user.venueId == resource.data.venueId || user.role == 'venue_owner' (venue in owned org)
Create: role in ['manager', 'venue_owner', 'super_admin']
Update: role in ['manager', 'venue_owner', 'super_admin']
Delete: role in ['venue_owner', 'super_admin']
```

### `floor_maps/`

```
Read:  user.venueId == resource.data.venueId
Create: role in ['manager', 'venue_owner', 'super_admin']
Update: role in ['manager', 'venue_owner', 'super_admin']
       (validate only one activeMap per venue via app logic, not security rules)
Delete: role in ['venue_owner', 'super_admin']
```

### `events/`

```
Read:  user.organizationId == resource.data.organizationId
Create: role in ['manager', 'venue_owner', 'super_admin']
Update: role in ['manager', 'venue_owner', 'super_admin']
       (no status-transition clause in the rules; status values are the app-level EventStatus union — 'draft' → 'confirmed' → 'completed', or 'cancelled')
Delete: role in ['venue_owner', 'super_admin']
```

### `guest_profiles/`

```
Read:  user.organizationId == resource.data.organizationId
Create: role in ['hostess', 'manager', 'venue_owner', 'super_admin']
       (validate phone-based dedup is handled by application logic)
Update: role in ['hostess', 'manager', 'venue_owner', 'super_admin']
Delete: role in ['venue_owner', 'super_admin']
```

### `reservations/`

```
Read:  user.venueId == resource.data.venueId
Create: role in ['hostess', 'manager', 'venue_owner', 'super_admin']
Update: role in ['hostess', 'manager', 'venue_owner', 'super_admin']
       (status transitions validated: e.g. only allow valid transitions per lifecycle)
Delete: role in ['venue_owner', 'super_admin']
```

### `users/` (staff profiles)

```
Read:  user.organizationId == resource.data.organizationId
Create: role in ['manager', 'venue_owner', 'super_admin']
       (manager can create within own venue; venue_owner within org)
Update: resource.data.id == request.auth.uid (self) || role in ['manager', 'venue_owner', 'super_admin']
Delete: role in ['venue_owner', 'super_admin']
```

### `activity_logs/`

```
Read:  user.venueId == resource.data.venueId
Create: request.auth.uid == resource.data.userId
       (any authenticated user can write their own actions)
Update: if false  // append-only — no edits
Delete: if false  // append-only — no deletions
```

### `operations_feed/`

```
Read:  user.venueId == resource.data.venueId
Create: role in ['manager', 'venue_owner', 'super_admin']
Update: status change only ('active' → 'dismissed' or 'resolved')
Delete: system only (Cloud Functions TTL) or super_admin
```

---

## Appendix A: Key Files Referenced

| File                                             | Role                       | What changes                                                                  |
|--------------------------------------------------|----------------------------|-------------------------------------------------------------------------------|
| `src/redux/authentication/types.ts`              | Redux User type            | Currently minimal (`uid`/`email`/`name`); expansion to `AuthUser` + `AppUser` still open (Phase 4) |
| `src/modules/dashboard/types.ts`                 | Dashboard type definitions | `DashboardEvent`/`CapacityPoint`/`StaffFocusItem` removed; display-model types remain (`DashboardMetricCard`, `DashboardActivityItem`, `FloorStatusCounts`) |
| `src/modules/dashboard/utils/dashboardEvents.ts` | Event utility functions    | **(RESOLVED)** Mock data/aggregation functions removed; only greeting/date/weekday formatters remain (real aggregation in `dashboardOverview.ts`) |
| `DB/events/upcomingEvents.ts`                    | Dummy event data           | **(RESOLVED)** Replaced by Firestore `events/` collection via `useEventsByVenue` |
| `DB/dashboard/content.ts`                        | Dummy content data         | Migrate to Firestore `venues/` collection                                     |
| `.ai/architecture/permissions-matrix.md`         | Source of truth for roles  | Already aligned — no changes                                                  |
| `.ai/context/decisions.md`                       | ADR records                | Contains all design decisions (ADR-007 through ADR-013)                       |
| `docs/index.md`                                  | Project overview           | Update after migration phases complete                                        |

## Appendix B: Current Codebase Data Flow (before migration)

```
DB/events/upcomingEvents.ts  ──→  dashboard/utils/dashboardEvents.ts  ──→  Dashboard components
DB/dashboard/content.ts      ──→  Dashboard pages/header                     (static text)
DB/                          ──→  (future: Firestore via TanStack Query)
```

## Appendix C: Future Data Flow (after migration)

```
Firestore collections  ──→  TanStack Query hooks  ──→  Custom hooks  ──→  Components
                              (useDocumentQuery,       (useEvents,
                               useCollectionQuery)      useReservations,
                                                         useTables, ...)
```

The TanStack Query integration pattern is already established in the codebase (see `src/utils/react-query/`). The
migration is about replacing `DB/` imports with Firestore query hooks, not introducing a new data fetching paradigm.

## Appendix D: Decisions Record

All design decisions for the data model are recorded as ADRs in `.ai/context/decisions.md`:

| ADR     | Topic                        | Summary                                       |
|---------|------------------------------|-----------------------------------------------|
| ADR-007 | Organization creation flow   | TableTune approves a registration request     |
| ADR-008 | Events as a collection       | Events are a real Firestore collection        |
| ADR-009 | Table status source of truth | Derived from reservations per event           |
| ADR-010 | Activity feed vs audit log   | Separate `activity_logs` + `operations_feed`  |
| ADR-011 | Reservation `eventId` field  | Single `eventId`, not an array                |
| ADR-012 | Guest profile dedup          | Phone-based auto-dedup, staff-only            |
| ADR-013 | Event status values          | `draft \| confirmed \| completed \| cancelled` (`draft` replaced legacy `scheduled`) |
| ADR-015 | Floor map persistence model  | `floor_maps/` collection saves named layouts  | `.ai/context/decisions.md` |
