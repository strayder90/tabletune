# Database Implementation Roadmap

> Complete Firestore entity architecture — types, services, hooks, security rules.
> Last updated: 2026-11-27
>
> **Status note (2026-11-21 audit):** phases A–E are implemented. Historical code samples still use the original
> planning names (`floor_maps`, `guest_profiles`, `event_floor_maps`); the implemented service/config names are
> `floorMaps`, `guestProfiles`, and `eventFloorMaps` (`activity_logs` remains snake_case). The active index config has
> 32 composite indexes, not the original 18. See [Firestore Data Model](../architecture/firestore-data-model.md) for
> current schema and index details.
>
> **Status note (2026-11-27):** phone-related samples below are historical planning notation. Current canonical fields
> are nullable `guestProfiles.phoneNumber` and `users.phoneNumber`; legacy `phone` is removed by the operator-run
> migration scripts described in [Firestore Data Model](../architecture/firestore-data-model.md).

---

## Dependency Flow

```
Phase A — Foundation Fixes (PREREQ)
   │
   ▼
Phase B — Event + Snapshot Architecture
   │
   ├──► Phase C — Guest Profiles
   │
   ├──► Phase D — Reservations
   │
   ├──► Phase E — Activity Log
   │
   └──► Phase F — Security Hardening (can start after Phase A)
```

**Critical path:** Phase A → Phase B → Phase D. Phases C and D can be built in parallel after B. Phase E is independent
after A. Phase F hardens everything but needs A done first.

---

## Current Implementation Status — 11 Entities

| #  | Entity             | Types | Service | Hooks | Indexes | Rules | Tests | Phase |
|----|--------------------|-------|---------|-------|---------|-------|-------|-------|
| 1  | `organizations`    | ✅     | ✅       | —     | —       | ✅     | ✅     | A     |
| 2  | `venues`           | ✅     | ✅       | ✅     | —       | ✅     | ✅     | A     |
| 3  | `tables`           | ✅     | ✅       | ✅     | ✅       | ✅     | ✅     | A     |
| 4  | `floor_maps`       | ✅     | ✅       | ✅     | ✅       | ✅     | ✅     | A     |
| 5  | `users`            | ✅     | ✅       | ✅     | ✅       | ✅     | ✅     | A     |
| 6  | `events`           | ✅     | ✅       | ✅     | ✅       | ✅     | ✅     | B     |
| 7  | `event_floor_maps` | ✅     | ✅       | ✅     | ✅       | ✅     | ✅     | B     |
| 8  | `guest_profiles`   | ✅     | ✅       | ✅     | ✅       | ✅     | ✅     | C     |
| 9  | `reservations`     | ✅     | ✅       | ✅     | ✅       | ✅     | ✅     | D     |
| 10 | `activity_logs`    | ✅     | ✅       | ✅     | ✅       | ✅     | ✅     | E     |
| 11 | `operations_feed`  | ❌     | ❌       | ❌     | ❌       | ❌     | ❌     | E     |

> ✅ = done, ❌ = not started. 10 of 11 production entities have types, services, hooks, tests, indexes, and security rules. `operations_feed` deferred.

---

## Phase A — Foundation Fixes (PREREQ)

> Fix existing types, add user profile infrastructure, create security rules, add missing indexes.

**Dependencies:** None (self-contained, builds on existing Phase 2 foundation)
**Risk level:** Medium — type changes affect existing code; security rules can lock out dev access if wrong
**Tests included:** Yes — existing tests must pass with updated types; new tests for `users` service + hooks

### A1 — Update `Organization` type — add slug, status, trialEndsAt, createdBy

Current `Organization` is missing subscription and lifecycle fields needed for multi-tenant billing.

**Files affected:**

- `src/types/firestore.ts` — Update `Organization` interface + `CreateOrganizationInput`/`UpdateOrganizationInput`

**Status:** ✅ Complete

**Details:**

```typescript
// Add to Organization interface:
slug: string;                                    // URL-safe org identifier
status: 'trial' | 'active' | 'suspended' | 'cancelled';  // Org lifecycle
trialEndsAt: Timestamp | null;                   // Trial expiration (future billing trigger)
createdBy: string;                               // References users/{userId}

// Add to CreateOrganizationInput:
slug: string;
createdBy: string;  // Add; status defaults to 'trial' in service

// Add to UpdateOrganizationInput:
status?: 'trial' | 'active' | 'suspended' | 'cancelled';
slug?: string;
```

**Service impact:** `createOrganization()` must set `status: 'trial'` and `trialEndsAt` as defaults when not provided.
`updateOrganization()` already supports partial updates — no structural change needed.

### A2 — Add `AppUser` interface + service + hooks — full user profile in Firestore

Current `authService.ts` writes a bare `{uid, email, createdAt}` doc to `users/{uid}` on register. This task creates a
proper `AppUser` type with role, organization scoping, and full CRUD service + hooks.

**Files created/affected:**

- `src/types/firestore.ts` — Add `AppUser` interface + input types
- `src/services/users.ts` — CREATE
- `src/hooks/users.hooks.ts` — CREATE
- `src/hooks/queryKeys.ts` — Add `userKeys`
- `src/modules/authorization/services/authService.ts` — Update register to write full `AppUser` doc
- `src/redux/authentication/types.ts` — Rename `User` to `AuthUser` (or keep as minimal auth model — current state)

**Status:** ✅ Complete

**Interface:**

```typescript
interface AppUser {
    id: string;              // Firebase Auth UID
    email: string;
    displayName: string;
    phone: string;
    avatarUrl: string;
    role: 'super_admin' | 'venue_owner' | 'manager' | 'hostess' | 'staff';
    organizationId: string | null;
    venueId: string | null;
    isActive: boolean;
    lastLoginAt: Timestamp | null;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    createdBy: string;       // Self on register, admin on invite
}

interface CreateAppUserInput {
    id: string;
    email: string;
    displayName: string;
    role: AppUser['role'];
    organizationId?: string | null;
    venueId?: string | null;
    createdBy: string;
}

interface UpdateAppUserInput {
    displayName?: string;
    phone?: string;
    avatarUrl?: string;
    role?: AppUser['role'];
    organizationId?: string | null;
    venueId?: string | null;
    isActive?: boolean;
    lastLoginAt?: Timestamp | null;
}
```

**Service functions** (`src/services/users.ts`):

| Function                        | Returns           | Notes                     |
|---------------------------------|-------------------|---------------------------|
| `getUser(id)`                   | `AppUser \| null` | Doc ID lookup             |
| `getUsersByOrganization(orgId)` | `AppUser[]`       | Query by `organizationId` |
| `createUser(id, data)`          | `void`            | Manual ID via `setDoc`    |
| `updateUser(id, data)`          | `void`            | Partial update            |
| `deactivateUser(id)`            | `void`            | Sets `isActive: false`    |

**Query keys** (`src/hooks/queryKeys.ts`):

```typescript
export const userKeys = {
    all: ['users'] as const,
    byOrganization: (orgId: string) => [...userKeys.all, 'organization', orgId] as const,
    detail: (userId: string) => [...userKeys.all, userId] as const,
};
```

**Hooks** (`src/hooks/users.hooks.ts`):

| Hook                     | Type     | Input                | Returns           |
|--------------------------|----------|----------------------|-------------------|
| `useUser`                | Query    | `userId`             | `AppUser \| null` |
| `useUsersByOrganization` | Query    | `orgId`              | `AppUser[]`       |
| `useCreateUser`          | Mutation | `CreateAppUserInput` | `void`            |
| `useUpdateUser`          | Mutation | `{userId, data}`     | `void`            |
| `useDeactivateUser`      | Mutation | `{userId}`           | `void`            |

**Auth service update:** The existing `registerUser` in `authService.ts` (line 42) writes a bare
`{uid, email, createdAt}` doc. Update to write a full `AppUser` doc with `role: 'venue_owner'` default,`isActive: true`,
and `createdBy: user.uid`. Also add `lastLoginAt` update on login.

### A3 — Create `firestore.rules` — security rules for ALL collections

**Critical:** No security rules exist. The entire Firestore database is currently publicly accessible through the web
SDK. This is a P0 security gap.

**Files created:**

- `.config/firebase/firestore.rules` — CREATE

**Status:** ✅ Complete

**Rules outline (detailed from `docs/architecture/firestore-data-model.md` §7):**

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // ── Helper functions ──
    function isAuthenticated() {
      return request.auth != null;
    }

    function hasRole(role) {
      return isAuthenticated()
        && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == role;
    }

    function hasAnyRole(roles) {
      return isAuthenticated()
        && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in roles;
    }

    function isOrgMember(orgId) {
      return isAuthenticated()
        && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.organizationId == orgId;
    }

    // ── organizations ──
    match /organizations/{orgId} {
      allow read: if isAuthenticated()
        && (resource.data.ownerId == request.auth.uid
          || hasRole('super_admin'));
      allow create: if request.auth.uid == request.resource.data.ownerId;
      allow update: if resource.data.ownerId == request.auth.uid
        || hasRole('super_admin');
      allow delete: if hasRole('super_admin');
    }

    // ── venues ──
    match /venues/{venueId} {
      allow read: if isAuthenticated()
        && isOrgMember(resource.data.organizationId);
      allow create: if hasAnyRole(['venue_owner', 'super_admin']);
      allow update: if hasAnyRole(['venue_owner', 'super_admin']);
      allow delete: if hasRole('super_admin');
    }

    // ── tables ──
    match /tables/{tableId} {
      allow read: if isAuthenticated()
        && isOrgMember(resource.data.organizationId);
      allow create: if hasAnyRole(['manager', 'venue_owner', 'super_admin']);
      allow update: if hasAnyRole(['manager', 'venue_owner', 'super_admin']);
      allow delete: if hasAnyRole(['venue_owner', 'super_admin']);
    }

    // ── floor_maps ──
    match /floor_maps/{mapId} {
      allow read: if isAuthenticated()
        && isOrgMember(resource.data.organizationId);
      allow create: if hasAnyRole(['manager', 'venue_owner', 'super_admin']);
      allow update: if hasAnyRole(['manager', 'venue_owner', 'super_admin']);
      allow delete: if hasAnyRole(['venue_owner', 'super_admin']);
    }

    // ── events ──
    match /events/{eventId} {
      allow read: if isAuthenticated()
        && isOrgMember(resource.data.organizationId);
      allow create: if hasAnyRole(['manager', 'venue_owner', 'super_admin']);
      allow update: if hasAnyRole(['manager', 'venue_owner', 'super_admin']);
      allow delete: if hasAnyRole(['venue_owner', 'super_admin']);
    }

    // ── event_floor_maps ──
    match /event_floor_maps/{snapshotId} {
      allow read: if isAuthenticated()
        && isOrgMember(resource.data.organizationId);
      allow create: if hasAnyRole(['manager', 'venue_owner', 'super_admin']);
      allow update: if hasAnyRole(['manager', 'venue_owner', 'super_admin']);
      allow delete: if hasAnyRole(['venue_owner', 'super_admin']);
    }

    // ── guest_profiles ──
    match /guest_profiles/{guestId} {
      allow read: if isAuthenticated()
        && isOrgMember(resource.data.organizationId);
      allow create: if hasAnyRole(['hostess', 'manager', 'venue_owner', 'super_admin']);
      allow update: if hasAnyRole(['hostess', 'manager', 'venue_owner', 'super_admin']);
      allow delete: if hasAnyRole(['venue_owner', 'super_admin']);
    }

    // ── reservations ──
    match /reservations/{reservationId} {
      allow read: if isAuthenticated()
        && isOrgMember(resource.data.organizationId);
      allow create: if hasAnyRole(['hostess', 'manager', 'venue_owner', 'super_admin']);
      allow update: if hasAnyRole(['hostess', 'manager', 'venue_owner', 'super_admin']);
      allow delete: if hasAnyRole(['venue_owner', 'super_admin']);
    }

    // ── users ──
    match /users/{userId} {
      allow read: if isAuthenticated()
        && (request.auth.uid == userId
          || isOrgMember(resource.data.organizationId));
      allow create: if request.auth.uid == userId
        || hasAnyRole(['manager', 'venue_owner', 'super_admin']);
      allow update: if request.auth.uid == userId
        || hasAnyRole(['manager', 'venue_owner', 'super_admin']);
      allow delete: if hasRole('super_admin');
    }

    // ── activity_logs — append-only ──
    match /activity_logs/{logId} {
      allow read: if isAuthenticated()
        && isOrgMember(resource.data.organizationId);
      allow create: if request.auth.uid == request.resource.data.userId;
      allow update: if false;
      allow delete: if false;
    }

    // ── operations_feed ──
    match /operations_feed/{feedItemId} {
      allow read: if isAuthenticated()
        && isOrgMember(resource.data.organizationId);
      allow create: if hasAnyRole(['manager', 'venue_owner', 'super_admin']);
      allow update: if request.resource.data.diff(resource.data).affectedKeys()
        .hasOnly(['status']);
      allow delete: if hasRole('super_admin');
    }
  }
}
```

> Note: The `isOrgMember` helper uses a Firestore `get()` lookup to read the user's profile on every request. This adds
> latency but is necessary until auth custom claims are implemented (Phase F).

### A4 — Add `eventFloorMapId` to `Table` type

Event floor maps are snapshots of table positions for a specific event. `eventFloorMapId` links a table back to the
snapshot it was part of during a given event.

**Files affected:**

- `src/types/firestore.ts` — Add `eventFloorMapId: string | null` to `Table`, `CreateTableInput`, `UpdateTableInput`
- `src/services/tables.ts` — No logic change; field passes through automatically
- `src/services/__tests__/tables.test.ts` — Update mock data fixtures

**Status:** ✅ Complete

**Field addition:**

```typescript
interface Table {
    // ... existing fields
    floorMapId: string | null;
    eventFloorMapId: string | null;  // NEW — references event_floor_maps/{snapshotId}
    // ...
}
```

### A5 — Update `queryKeys.ts` — add userKeys, eventKeys, guestKeys, reservationKeys

**Files affected:**

- `src/hooks/queryKeys.ts` — Add factory functions for new entities

**Status:** ✅ Complete

**Key factories to add:**

```typescript
export const userKeys = {
    all: ['users'] as const,
    byOrganization: (orgId: string) => [...userKeys.all, 'organization', orgId] as const,
    detail: (userId: string) => [...userKeys.all, userId] as const,
};

export const eventKeys = {
    all: ['events'] as const,
    byVenue: (venueId: string) => [...eventKeys.all, 'venue', venueId] as const,
    byVenueWithStatus: (venueId: string, status: string) =>
        [...eventKeys.byVenue(venueId), status] as const,
    detail: (eventId: string) => [...eventKeys.all, eventId] as const,
};

export const eventFloorMapKeys = {
    all: ['event_floor_maps'] as const,
    byEvent: (eventId: string) => [...eventFloorMapKeys.all, 'event', eventId] as const,
    detail: (snapshotId: string) => [...eventFloorMapKeys.all, snapshotId] as const,
};

export const guestKeys = {
    all: ['guest_profiles'] as const,
    byOrganization: (orgId: string) => [...guestKeys.all, 'organization', orgId] as const,
    byPhone: (orgId: string, phone: string) =>
        [...guestKeys.byOrganization(orgId), 'phone', phone] as const,
    detail: (guestId: string) => [...guestKeys.all, guestId] as const,
};

export const reservationKeys = {
    all: ['reservations'] as const,
    byVenue: (venueId: string) => [...reservationKeys.all, 'venue', venueId] as const,
    byVenueWithStatus: (venueId: string, status: string) =>
        [...reservationKeys.byVenue(venueId), status] as const,
    byEvent: (eventId: string) => [...reservationKeys.all, 'event', eventId] as const,
    byEventWithStatus: (eventId: string, status: string) =>
        [...reservationKeys.byEvent(eventId), status] as const,
    detail: (reservationId: string) => [...reservationKeys.all, reservationId] as const,
};

export const activityLogKeys = {
    all: ['activity_logs'] as const,
    byVenue: (venueId: string) => [...activityLogKeys.all, 'venue', venueId] as const,
    detail: (logId: string) => [...activityLogKeys.all, logId] as const,
};
```

### A6 — Update `firestore.indexes.json` — add eventFloorMaps + users indexes

**Files affected:**

- `.config/firebase/firestore.indexes.json` — Add indexes for `event_floor_maps` and `users`

**Status:** ✅ Complete

**New indexes:**

```json
[
  {
    "collectionGroup": "event_floor_maps",
    "queryScope": "COLLECTION",
    "fields": [
      {
        "fieldPath": "eventId",
        "order": "ASCENDING"
      }
    ]
  },
  {
    "collectionGroup": "users",
    "queryScope": "COLLECTION",
    "fields": [
      {"fieldPath": "organizationId", "order": "ASCENDING"}
    ]
  }
]
```

---

## Phase B — Event + Snapshot Architecture

> Create the Event entity and EventFloorMap snapshot system. Events are the primary organizational unit for
> reservations. EventFloorMaps capture table position snapshots per event.

**Dependencies:** Phase A (types, rules, query keys)
**Risk level:** Medium — snapshot creation involves batch writes; must handle edge cases (no floor map, concurrent
edits)
**Tests included:** Yes — service tests + hook tests

### B1 — Add `Event` interface + input types to `src/types/firestore.ts`

**Files affected:**

- `src/types/firestore.ts` — Add `Event`, `EventCreateInput`, `EventUpdateInput`, `EventStatus`

**Status:** ✅ Complete

**Interface:**

```typescript
export type EventStatus = 'draft' | 'confirmed' | 'completed' | 'cancelled';  // ADR-013 — implemented enum; 'draft' supersedes legacy 'scheduled'

export interface Event {
    id: string;
    venueId: string;
    organizationId: string;
    name: string;            // e.g. "Balkan Night", "Techno Saturday"
    category: string;        // Day-of-week or 'special' (e.g. 'friday', 'saturday', 'special')
    dateIso: string;         // ISO date string "YYYY-MM-DD"
    startTime: string;       // "HH:MM" 24h format
    endTime: string;         // "HH:MM" 24h format
    status: EventStatus;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export interface CreateEventInput {
    venueId: string;
    organizationId: string;
    name: string;
    category: string;
    dateIso: string;
    startTime: string;
    endTime: string;
    status?: EventStatus;  // Defaults to 'draft'
}

export interface UpdateEventInput {
    name?: string;
    category?: string;
    dateIso?: string;
    startTime?: string;
    endTime?: string;
    status?: EventStatus;
}
```

### B2 — Create `src/services/events.ts` — CRUD

**Files created/affected:**

- `src/services/events.ts` — CREATE
- `src/services/__tests__/events.test.ts` — CREATE

**Status:** ✅ Complete

**Service functions:**

| Function                                     | Returns         | Notes                     |
|----------------------------------------------|-----------------|---------------------------|
| `getEvent(id)`                               | `Event \| null` | Doc ID lookup             |
| `getEventsByVenue(venueId)`                  | `Event[]`       | Ordered by `dateIso` DESC |
| `getEventsByVenueAndStatus(venueId, status)` | `Event[]`       | Filtered + sorted         |
| `createEvent(data)`                          | `string`        | Auto-ID via `addDoc`      |
| `updateEvent(id, data)`                      | `void`          | Partial update            |
| `deleteEvent(id)`                            | `void`          |                           |

### B3 — Create `src/hooks/events.hooks.ts` — TanStack Query hooks

**Files created/affected:**

- `src/hooks/events.hooks.ts` — CREATE
- `src/hooks/__tests__/events.hooks.test.ts` — CREATE

**Status:** ✅ Complete

**Hooks:**

| Hook                        | Type     | Input              | Returns           | Invalidates                |
|-----------------------------|----------|--------------------|-------------------|----------------------------|
| `useEvent`                  | Query    | `eventId`          | `Event \| null`   | —                          |
| `useEventsByVenue`          | Query    | `venueId`          | `Event[]`         | —                          |
| `useEventsByVenueAndStatus` | Query    | `venueId, status`  | `Event[]`         | —                          |
| `useCreateEvent`            | Mutation | `CreateEventInput` | `string` (new ID) | `eventKeys.all`            |
| `useUpdateEvent`            | Mutation | `{eventId, data}`  | `void`            | `eventKeys.detail` + `all` |
| `useDeleteEvent`            | Mutation | `{eventId}`        | `void`            | `eventKeys.all`            |

### B4 — Add `EventFloorMap` interface to `src/types/firestore.ts`

EventFloorMap is a **snapshot** — a freeze of table positions for a specific event at a point in time. It stores:

- Reference to the source `FloorMap` that was published when the event was created
- Timestamp of when the snapshot was taken
- Note: Tables themselves get `eventFloorMapId` set (see A4), not stored in this collection

**Files affected:**

- `src/types/firestore.ts` — Add `EventFloorMap` + input types

**Status:** ✅ Complete

```typescript
export interface EventFloorMap {
    id: string;
    eventId: string;             // References events/{eventId}
    venueId: string;             // Denormalized for queries
    organizationId: string;      // Denormalized for security rules
    sourceFloorMapId: string;    // References floor_maps/{mapId} — the map that was active at snapshot time
    floorMapName: string;        // Denormalized from source floor map (preserved even if source is renamed)
    canvasWidth: number;         // Snapshot of canvas dimensions
    canvasHeight: number;
    gridStep: number;
    createdAt: Timestamp;        // When the snapshot was taken
    // No updatedAt — immutable after creation
}

export interface CreateEventFloorMapInput {
    eventId: string;
    venueId: string;
    organizationId: string;
    sourceFloorMapId: string;
    floorMapName: string;
    canvasWidth: number;
    canvasHeight: number;
    gridStep: number;
}
```

### B5 — Create `src/services/eventFloorMaps.ts` — snapshot creation (incl. hooks, combined with B6-B7)

**Files created/affected:**

- `src/services/eventFloorMaps.ts` — CREATE
- `src/hooks/eventFloorMaps.hooks.ts` — CREATE
- `src/services/__tests__/eventFloorMaps.test.ts` — CREATE
- `src/hooks/__tests__/eventFloorMaps.hooks.test.ts` — CREATE

**Status:** ✅ Complete

**Service functions:**

| Function                            | Returns                 | Notes                                                           |
|-------------------------------------|-------------------------|-----------------------------------------------------------------|
| `getEventFloorMap(id)`              | `EventFloorMap \| null` | Doc ID lookup                                                   |
| `getEventFloorMapsByEvent(eventId)` | `EventFloorMap[]`       | Each event created once; but re-publishing creates new snapshot |
| `createEventFloorMap(data)`         | `string`                | Auto-ID via `addDoc`                                            |

### B6 — Create `src/hooks/eventFloorMaps.hooks.ts` — TanStack Query hooks

**Combined into B5** — Snapshot service includes hooks in the same implementation.

**Status:** ✅ Complete (combined into B5)

### B7 — Create snapshot creation workflow

**Combined into B5** — `createEventWithSnapshot` batch write implemented in eventFloorMaps service.

**Status:** ✅ Complete (combined into B5)

---

## Phase C — Guest Profiles

> Guest profile management with phone-based auto-dedup (ADR-012). Staff-only tool — guests never self-register.

**Dependencies:** Phase A (types, rules, query keys)
**Risk level:** Low — well-understood CRUD pattern with one unique dedup query
**Tests included:** Yes — service tests including dedup logic + hook tests

### C1 — Add `GuestProfile` interface + input types to `src/types/firestore.ts`

**Files affected:**

- `src/types/firestore.ts` — Add `GuestProfile`, `CreateGuestInput`, `UpdateGuestInput`

**Status:** ✅ Complete

```typescript
export interface GuestProfile {
    id: string;
    organizationId: string;    // Organization-scoped (ADR-012)
    firstName: string;
    lastName: string;
    phone: string;             // Phone-based dedup
    email: string;
    notes: string;
    tags: GuestTag[];          // 'VIP' | 'Influencer' | 'Regular' | 'High Spender'
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export interface CreateGuestProfileInput {
    organizationId: string;
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    notes?: string;
    tags?: GuestTag[];
}

export interface UpdateGuestProfileInput {
    firstName?: string;
    lastName?: string;
    phone?: string;
    email?: string;
    notes?: string;
    tags?: GuestTag[];
}
```

> **Note:** Earlier drafts had `name`, `visitCount`, `lastVisitAt`, and `securityFlags` — none of these exist in the
> implemented type (`src/types/firestore.ts:238`).

### C2 — Create `src/services/guests.ts` — CRUD + phone-based dedup lookup

**Files created/affected:**

- `src/services/guests.ts` — CREATE
- `src/services/__tests__/guests.test.ts` — CREATE

**Status:** ✅ Complete

**Service functions:**

| Function                         | Returns                | Notes                                           |
|----------------------------------|------------------------|-------------------------------------------------|
| `getGuest(id)`                   | `GuestProfile \| null` | Doc ID lookup                                   |
| `getGuestsByOrganization(orgId)` | `GuestProfile[]`       | All guests for an org                           |
| `getGuestByPhone(orgId, phone)`  | `GuestProfile \| null` | Phone-based dedup lookup (uses composite index) |
| `createGuest(data)`              | `string`               | Auto-ID; sets `createdAt`/`updatedAt` (server timestamps) |
| `updateGuest(id, data)`          | `void`                 | Partial update                                  |
| `deleteGuest(id)`                | `void`                 |                                                 |

**Dedup workflow** (ADR-012):

```typescript
async function findOrCreateGuest(
    orgId: string,
    data: CreateGuestProfileInput
): Promise<string> {
    // 1. Try getGuestByPhone(orgId, data.phone)
    // 2. If found → update firstName/lastName if they differ → return existing id
    // 3. If not found → createGuest(data) → return new id
}
```

### C3 — Create `src/hooks/guests.hooks.ts` — TanStack Query hooks

**Files created/affected:**

- `src/hooks/guests.hooks.ts` — CREATE
- `src/hooks/__tests__/guests.hooks.test.ts` — CREATE

**Status:** ✅ Complete

| Hook                      | Type     | Input                             | Returns                | Invalidates                |
|---------------------------|----------|-----------------------------------|------------------------|----------------------------|
| `useGuest`                | Query    | `guestId`                         | `GuestProfile \| null` | —                          |
| `useGuestsByOrganization` | Query    | `orgId`                           | `GuestProfile[]`       | —                          |
| `useFindGuestByPhone`     | Query    | `{orgId, phone}`                  | `GuestProfile \| null` | —                          |
| `useCreateGuest`          | Mutation | `CreateGuestInput`                | `string` (new ID)      | `guestKeys.all`            |
| `useUpdateGuest`          | Mutation | `{guestId, data}`                 | `void`                 | `guestKeys.detail` + `all` |
| `useDeleteGuest`          | Mutation | `{guestId}`                       | `void`                 | `guestKeys.all`            |
| `useFindOrCreateGuest`    | Mutation | `{orgId, data: CreateGuestInput}` | `{guest, isNew}`       | `guestKeys.all`            |

---

## Phase D — Reservations

> Reservation management linking events, guests, and tables. Status-driven lifecycle with table status sync (ADR-009).

**Dependencies:** Phase A, Phase B, Phase C (reservations reference events + guests + tables)
**Risk level:** High — status transitions have side effects (table status sync, activity logging); concurrent
reservations on same table must be handled
**Tests included:** Yes — comprehensive service tests covering all status transitions + hook tests

### D1 — Add `Reservation` interface + input types to `src/types/firestore.ts`

**Files affected:**

- `src/types/firestore.ts` — Add `Reservation`, `ReservationStatus`, `CreateReservationInput`, `UpdateReservationInput`

**Status:** ✅ Complete

```typescript
export type ReservationStatus = 'pending' | 'confirmed' | 'arrived' | 'checked_in' | 'completed' | 'cancelled' | 'no_show';

export interface Reservation {
    id: string;
    venueId: string;
    organizationId: string;
    eventId: string;             // Single eventId (ADR-011)
    guestId: string;             // References guest_profiles/{guestId}
    tableId: string | null;      // References tables/{tableId}; null until assigned
    partySize: number;
    status: ReservationStatus;
    checkInTime: Timestamp | null;
    notes: string | null;
    createdBy: string;           // References users/{userId} — staff who created it
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export interface CreateReservationInput {
    venueId: string;
    organizationId: string;
    eventId: string;
    guestId: string;
    tableId?: string | null;
    partySize: number;
    status?: ReservationStatus;  // Defaults to 'pending'
    notes?: string | null;
    createdBy: string;
}

export interface UpdateReservationInput {
    tableId?: string | null;
    partySize?: number;
    status?: ReservationStatus;
    checkInTime?: Timestamp | null;
    notes?: string | null;
}
```

### D2 — Create `src/services/reservations.ts` — CRUD with status transitions

**Files created/affected:**

- `src/services/reservations.ts` — CREATE
- `src/services/__tests__/reservations.test.ts` — CREATE

**Status:** ✅ Complete

**Status transition rules (enforced in service):**

```
Valid transitions:
  pending    → confirmed, cancelled
  confirmed  → arrived, cancelled
  arrived    → checked_in, cancelled
  checked_in → completed
  pending    → no_show    (auto: end of event)
  confirmed  → no_show    (auto: end of event)
  cancelled  → —          (terminal)
  completed  → —          (terminal)
  no_show    → —          (terminal)
```

**Service functions:**

| Function                                           | Returns               | Notes                                        |
|----------------------------------------------------|-----------------------|----------------------------------------------|
| `getReservation(id)`                               | `Reservation \| null` | Doc ID lookup                                |
| `getReservationsByVenue(venueId)`                  | `Reservation[]`       | All reservations for venue                   |
| `getReservationsByVenueAndStatus(venueId, status)` | `Reservation[]`       | Filtered                                     |
| `getReservationsByEvent(eventId)`                  | `Reservation[]`       | All reservations for event                   |
| `getReservationsByEventAndStatus(eventId, status)` | `Reservation[]`       | Filtered                                     |
| `getReservationsByTable(tableId)`                  | `Reservation[]`       | Active/future reservations for a table       |
| `createReservation(data)`                          | `string`              | Auto-ID; default `status: 'pending'`         |
| `updateReservation(id, data)`                      | `void`                | Partial update; validates status transitions |
| `deleteReservation(id)`                            | `void`                |                                              |

### D3 — Create `src/hooks/reservations.hooks.ts` — TanStack Query hooks

**Files created/affected:**

- `src/hooks/reservations.hooks.ts` — CREATE
- `src/hooks/__tests__/reservations.hooks.test.ts` — CREATE

**Status:** ✅ Complete

| Hook                              | Type     | Input                    | Returns               | Invalidates                      |
|-----------------------------------|----------|--------------------------|-----------------------|----------------------------------|
| `useReservation`                  | Query    | `reservationId`          | `Reservation \| null` | —                                |
| `useReservationsByVenue`          | Query    | `venueId`                | `Reservation[]`       | —                                |
| `useReservationsByVenueAndStatus` | Query    | `venueId, status`        | `Reservation[]`       | —                                |
| `useReservationsByEvent`          | Query    | `eventId`                | `Reservation[]`       | —                                |
| `useReservationsByEventAndStatus` | Query    | `eventId, status`        | `Reservation[]`       | —                                |
| `useCreateReservation`            | Mutation | `CreateReservationInput` | `string` (new ID)     | `reservationKeys.all`            |
| `useUpdateReservation`            | Mutation | `{reservationId, data}`  | `void`                | `reservationKeys.detail` + `all` |
| `useDeleteReservation`            | Mutation | `{reservationId}`        | `void`                | `reservationKeys.all`            |

### D4 — Create table status sync logic

When a reservation status changes, the linked table's `status` and `currentReservationId` must stay in sync (ADR-009).
This is a **service-level concern**, not a frontend concern.

**Files affected:**

- `src/services/reservations.ts` — Add status transition side effects
- `src/services/tables.ts` — Add `syncTableStatus(reservationId, tableId, reservationStatus)` helper

**Status:** ✅ Complete

**Sync rules:**

| Reservation status → | Table status | currentReservationId  |
|----------------------|--------------|-----------------------|
| `pending`            | `reserved`   | Set to reservation ID |
| `confirmed`          | `reserved`   | Keep                  |
| `checked_in`         | `occupied`   | Keep                  |
| `completed`          | `free`       | Set to null           |
| `cancelled`          | `free`       | Set to null           |
| `no_show`            | `free`       | Set to null           |

**Implementation approach:** `updateReservation()` wraps the reservation update + table update in a batch write. If the
table update fails, the reservation update rolls back.

```typescript
async function updateReservation(
    id: string,
    data: UpdateReservationInput
): Promise<void> {
    // 1. Validate status transition (throws if invalid)
    // 2. Read current reservation to get tableId
    // 3. Batch write:
    //    a. Update reservation document
    //    b. Update table status + currentReservationId based on new status
    // 4. Commit batch
}
```

---

## Phase E — Activity Log

> Append-only audit trail for all meaningful actions. Write-only service — logs are never updated or deleted (enforced
> by service contract and by the active hardened rules in `.config/firebase/firestore.rules` (wired via `firebase.json`; live deployment still pending).

**Dependencies:** Phase A (types, rules, query keys)
**Risk level:** Low — simple write-only service with no read/update/delete complexity
**Tests included:** Yes — service tests + hook tests

### E1 — Add `ActivityLog` interface to `src/types/firestore.ts`

**Files affected:**

- `src/types/firestore.ts` — Add `ActivityLog`, `CreateActivityLogInput`

**Status:** ✅ Complete

```typescript
export type ActivityEntityType = 'organization' | 'venue' | 'floorMap' | 'event' | 'reservation' | 'guest';

export interface ActivityLog {
    id: string;
    organizationId: string;
    venueId: string | null;
    userId: string;              // References users/{userId} — actor
    entityType: ActivityEntityType;
    entityId: string;            // Document ID of the target
    action: string;              // e.g. 'created' | 'updated' | 'deleted'
    diff: Record<string, unknown> | null;  // Change snapshot
    createdAt: Timestamp;
    // No updatedAt — append-only
}

export interface CreateActivityLogInput {
    organizationId: string;
    venueId: string | null;
    userId: string;
    entityType: ActivityEntityType;
    entityId: string;
    action: string;
    diff?: Record<string, unknown> | null;
}
```

> **Note:** Earlier drafts had `actorId`, `actionType`, `targetType`, `targetId`, `details`, and `severity` — none of
> these exist in the implemented type (`src/types/firestore.ts:272`).

### E2 — Create `src/services/activityLogs.ts` — write-only service (incl. `logActivity` helper)

**Files created/affected:**

- `src/services/activityLogs.ts` — CREATE (includes `logActivity` helper)
- `src/services/__tests__/activityLogs.test.ts` — CREATE

**Status:** ✅ Complete

**Service functions:**

| Function                          | Returns               | Notes                          |
|-----------------------------------|-----------------------|--------------------------------|
| `getActivityLog(id)`              | `ActivityLog \| null` | Doc ID lookup (for audit view) |
| `getActivityLogsByVenue(venueId)` | `ActivityLog[]`       | Ordered by `createdAt` DESC    |
| `createActivityLog(data)`         | `string`              | Auto-ID via `addDoc`           |

> Note: `create` is the primary path. Read functions exist for the audit viewer UI but are secondary. No update/delete —
> enforced by service contract and by the active `.config/firebase/firestore.rules` (wired via `firebase.json`; live deployment still pending).

### E3 — Create activity log writing helper for key mutations

To ensure consistent activity logging across all mutation hooks, create a helper that wraps mutations with automatic log
creation.

**Files created/affected:**

- `src/services/activityLogs.ts` — `logActivity` helper added inline in service
- `src/hooks/activityLogs.hooks.ts` — TanStack Query hooks for activity logs

**Status:** ✅ Complete

**Pattern:**

```typescript
// Helper to log reservation actions
function logReservationAction(
    reservation: Reservation,
    action: string,
    diff?: Record<string, unknown>
): Promise<string> {
    return createActivityLog({
        organizationId: reservation.organizationId,
        venueId: reservation.venueId,
        userId: <actor uid>,
        entityType: 'reservation',
        entityId: reservation.id,
        action,
        diff,
    });
}
```

**Integration approach:** Each mutation hook's `onSuccess` callback creates a corresponding activity log entry. This is
done at the hook level, not inside the service, to keep services pure and composable.

---

## Phase F — Security Hardening ✅ Complete

> Deploy security rules, add auth custom claims, final review of all indexes, update documentation.

**Dependencies:** Phase A (rules created but not deployed), Phase B–E (all collections exist)
**Risk level:** High — deploying security rules can lock out users if wrong; custom claims affect auth flow across the
entire app

### F1 — Deploy `firestore.rules` to Firebase project

**Files affected:**

- `.config/firebase/firestore.rules` — Deploy via Firebase CLI

**Status:** ⏸ **Local ruleset complete; live deployment pending.** The hardened multi-tenant rules are in the **active**
`.config/firebase/firestore.rules`, wired through `firebase.json` and emulator-verified via `npm run test:rules`.
`.backup` / `.backup.2` are superseded historical files (`.backup.2` is marked `DO NOT DEPLOY`), not the active rules.
The old "permissive auth-only stub" and the `guestProfiles` vs `guest_profiles` blocker are **resolved**: both the
rules and `.config/firebase/firestore.indexes.json` use `guestProfiles`. Remaining work is the staged live deploy and a
rollback plan (see "Phase F" in [Progress Tracker](progress.md)).

**Pre-deployment checklist:**

- [x] All collection names match the rules file exactly
- [x] Rules tested locally with `@firebase/rules-unit-testing`
- [ ] Staged deployment to a test Firebase project first
- [ ] Rollback plan documented

**Deployment command:**

```bash
firebase deploy --only firestore:rules
```

### F2 — Add auth custom claims via Cloud Function

Current auth flow has no custom claims — `organizationId` and `role` are read from Firestore on every security rule
evaluation. This adds latency. A Cloud Function on user create/update syncs these fields to the Firebase Auth token.

**Files created/affected:**

- `.config/firebase/functions/` — Cloud Function code
- `.config/firebase/functions/package.json` — Dependencies
- `.config/firebase/functions/src/index.ts` — `onDocumentWritten` trigger on `users/{userId}`
- `.config/firebase/functions/tsconfig.json` — TypeScript config
- `.config/firebase/functions/.gitignore` — Ignore rules

**Status:** ✅ Ready for deploy

**Deployment:**

```bash
cd .config/firebase/functions && npm install && cd ../../..
firebase deploy --only functions
```

**Impact:** Reduces Firestore reads in security rules — the `isOrgMember()` helper can check
`request.auth.token.organizationId` instead of doing a `get()` lookup.

### F3 — Final review of all indexes

**Files affected:**

- `.config/firebase/firestore.indexes.json` — Review and finalize

**Status:** ✅ Verified

**Review result:**

- [x] All 10 implemented production collections indexed (`operations_feed` deferred)
- [x] Zero missing composite indexes — every query pattern in service files is covered
- [x] 32 composite indexes total, all deploy-ready
- [x] No duplicate or conflicting indexes
- [x] `operations_feed` indexes deferred (no service code yet)

### F4 — Documentation updated

**Files affected:**

- `docs/progress.md` — Mark all Phase 2–5 tasks as complete, add dates

**Status:** ✅ Complete

- [x] `docs/database-implementation-roadmap.md` — Updated Phase F status
- [x] `docs/progress.md` — Phase F added with completion tracking
- [x] `docs/index.md` — Status tables updated
- [x] `docs/architecture/firestore-data-model.md` — Verified against final types

---

## Entity Implementation Pattern (Reference)

Every entity follows this exact pattern. New implementations must match:

```
src/
├── types/
│   └── firestore.ts          → Interface + CreateInput + UpdateInput + Union types
├── services/
│   ├── <entity>.ts           → CRUD functions (get, create, update, delete, listBy*)
│   └── __tests__/
│       └── <entity>.test.ts  → Service tests (≥90% coverage)
├── hooks/
│   ├── <entity>.hooks.ts     → TanStack Query useQuery + useMutation hooks
│   ├── __tests__/
│   │   └── <entity>.hooks.test.ts  → Hook tests (≥90% coverage)
│   └── queryKeys.ts          → Query key factory {all, byVenue, detail, ...}
```

## Risk Summary

| Phase | Risk Level | Key Risks                                                                     |
|-------|------------|-------------------------------------------------------------------------------|
| A     | Medium     | Type changes cascade to existing code; security rules can lock out dev access |
| B     | Medium     | Batch write complexity; snapshot edge cases (no floor map, concurrent edits)  |
| C     | Low        | Straightforward CRUD; dedup query is indexed                                  |
| D     | High       | Status transitions with side effects; concurrent reservation race conditions  |
| E     | Low        | Write-only; no complex logic                                                  |
| F     | High       | Rules deployment can break the app; custom claims affect entire auth flow     |

## Summary — All 11 Entities

> See Current Implementation Status table above (§ "Current Implementation Status — 11 Entities").
> `operations_feed` is deferred — not in current MVP scope.

---

## Quick Reference

### File Count Per Phase

| Phase     | Files Created | Files Modified |
|-----------|---------------|----------------|
| A         | 5             | 5              |
| B         | 8             | 2              |
| C         | 4             | 1              |
| D         | 4             | 3              |
| E         | 4             | 1              |
| F         | 3             | 4              |
| **Total** | **28**        | **16**         |

### Total New Collections

6 new collections created across all phases:

- `users/` (Phase A)
- `events/` (Phase B)
- `eventFloorMaps/` (Phase B)
- `guestProfiles/` (Phase C)
- `reservations/` (Phase D)
- `activity_logs/` (Phase E)

### Existing Collections (Phase 2 Foundation)

4 collections already created:

- `organizations/`
- `venues/`
- `tables/`
- `floor_maps/`

**Total after all phases: 10 collections** (operations_feed deferred)

> Later additions (Phase 4, Roles & Permissions) bring the live total to **12**: `roles` + `permissions` (camelCase).

---

## Links

- [Firestore Data Model](../architecture/firestore-data-model.md) — authoritative schema reference
- [Firestore Data Model Diagram](../architecture/firestore-data-model-diagram.md) — visual diagram
- [Firestore Foundation (Phase 2)](../pages/firestore-foundation.md) — existing foundation docs
- [TanStack Query Hooks](../pages/tanstack-query-hooks.md) — hook patterns reference
- [Progress Tracker](progress.md) — current task status
- [Firestore Indexes Visual](../architecture/firestore-indexes-visual.md) — index reference
