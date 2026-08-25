# Permissions Matrix (MVP)

> Defines the **intended** role-based access control for Tabletune. This is the aspirational target — **NOT enforced in-app and NOT deployed as Firestore rules** (see "Enforcement Reality" below).

## Enforcement Reality (verified 2026-08-24)

- **The `roles` + `permissions` Firestore collections now exist (camelCase)** and are **seeded** on first authenticated
  render by `useRoleSeed` (`src/modules/permissions/hooks/useRoleSeed.ts`) via `ensurePermissions` + `ensureSystemRoles`
  — create-if-absent, existing docs are never overwritten. System roles are **data-driven** from
  `SYSTEM_ROLE_CATALOG` (`src/modules/permissions/constants/roleCatalog.ts`): `venue_owner`=15, `manager`=12,
  `hostess`=8, `staff`=5 permissions out of the global **15-permission catalog** (`DEFAULT_PERMISSIONS_CATALOG`).
  Custom roles are org-scoped (`organizationId` = auth uid); `AppUser` gained an optional additive `roleId` field for
  custom-role assignment (system roles still use the legacy `AppUser.role` field).
- **`/admin/permissions` manages definitions only** — the Roles & Permissions page (custom role CRUD, system role
  reset, read-only permission catalog, assigned-user delete guards). It performs **NO in-app permission enforcement**.
- **Roles are still not enforced anywhere**: `UserRole = 'super_admin' | 'venue_owner' | 'manager' | 'hostess' | 'staff'`
  (`src/types/firestore.ts`); `StaffRole = 'venue_owner' | 'manager' | 'hostess' | 'staff'`
  (`src/modules/staff/types.ts` — excludes `super_admin`).
- **NO role-based route guards exist** in the app. Route protection is `AuthorizationGuard` (authenticated) +
  `OnboardingGuard` (completed onboarding, wraps `/venues`) + `DashboardGuard` (venue selected) only. No UI
  hides/shows actions by role. Note: `OnboardingGuard` is a client-side UX guard (redux-persisted step state);
  Firestore rules remain the enforcement boundary.
- **Firestore rules deployment UNVERIFIED**: the active `.config/firebase/firestore.rules` is a 177-byte permissive
  stub (`allow read, write: if request.auth != null`) — any authenticated user can read/write any document, including
  the new `roles`/`permissions` collections. The granular role-based ruleset exists only in
  `.config/firebase/firestore.rules.backup.2` (unused). See `.ai/rules/firebase-rules.md`.
- **Label this matrix as aspirational** — the permission catalog above is the operational definition of *what*
  permissions exist; this matrix remains the target for *who* gets them enforced.

### ⚠️ CRITICAL RISK — collection name mismatch

Code services use camelCase collection names (`floorMaps`, `guestProfiles`, `eventFloorMaps` — `src/services/*`), but the backup rules + indexes use snake_case (`floor_maps`, `guest_profiles`, `event_floor_maps` — `.config/firebase/firestore.rules.backup.2`, `firestore.indexes.json`). If the backup ruleset were deployed, reads/writes against the real camelCase collections would be **denied** (no matching `match` clause) and the app would break. Reconcile collection names before any hardening work.

## Terminology

- **Venue** — The general operational unit. A venue can be a nightclub, restaurant, catering event space, bar, lounge, or any hospitality venue.
- **Club** — One specific type of venue. The codebase may still use `clubId` in some places, but conceptually it represents a `venueId`.

## Role Hierarchy

```
venue_owner         — Owns 1-4 venues, full access within their venues
└── manager         — Manages daily operations for one specific venue
    ├── hostess     — Manages guest seating and table assignments (per venue)
    └── staff       — General staff (waiters, security, warehouse, etc.)
```

### Key concept: venue ownership

- A `venue_owner` authenticates once and can access all their venues
- Staff (manager, hostess, waiter, security) are assigned to exactly **one** venue
- The `venue_owner` sees a venue switcher on login and selects which venue to manage
- All data (tables, reservations, staff, activity logs) is scoped by `venueId`
- `super_admin` sees all venues across all owners

## Permission Matrix

| Action                    | super_admin | venue_owner | manager | hostess | staff |
|---------------------------|-------------|-------------|---------|---------|-------|
| Manage venues (platform)  | ✅           | ❌           | ❌       | ❌       | ❌     |
| Switch venue              | ✅           | ✅           | ❌       | ❌       | ❌     |
| Manage staff              | ✅           | ✅           | ✅       | ❌       | ❌     |
| Configure tables          | ✅           | ✅           | ✅       | ❌       | ❌     |
| Create reservations       | ✅           | ✅           | ✅       | ✅       | ✅     |
| Edit reservations         | ✅           | ✅           | ✅       | ✅       | ✅     |
| Cancel reservations       | ✅           | ✅           | ✅       | ✅       | ✅     |
| Check in guests           | ✅           | ✅           | ✅       | ✅       | ✅     |
| View assigned tables      | ✅           | ✅           | ✅       | ✅       | ✅     |
| View all tables           | ✅           | ✅           | ✅       | ✅       | ✅     |
| View activity logs        | ✅           | ✅           | ✅       | ✅       | ❌     |
| View guest security notes | ✅           | ✅           | ✅       | ✅       | ❌     |

### Notes on the matrix

- **"Switch venue"** — Only super_admin and venue_owner can change which venue they are managing. Staff (manager, hostess, staff) are bound to a single venue.
- **"Manage staff"** — manager can manage staff (hostess, staff) within their own venue only. venue_owner manages managers across their venues.
- **"Manage venues"** — super_admin can create/delete venues and venue_owners. venue_owner can create/edit/delete their own venues and profile.

## Data Model Implications

```
User
  ├── role: super_admin | venue_owner | manager | hostess | staff
  ├── (if venue_owner) ownedVenues: [venueId, venueId, ...]
  └── (if staff) venueId: assigned venue

Venue
  ├── venueId
  ├── name
  ├── type: "nightclub" | "restaurant" | "catering" | "bar" | "lounge" | "other"
  ├── ownerId (references venue_owner)
  ├── address
  ├── createdAt, updatedAt

Every business document (tables, reservations, activity logs)
  └── venueId — scopes all data to the venue
```

## Rules

1. **Least privilege** — Users must only see what they need and edit what they are allowed to. Permission leakage is a CRITICAL issue.
2. **Multi-venue isolation** — All business data is scoped by `venueId`. super_admin operates globally (bypasses all org checks via firestore.rules `isOrgAccess()`). venue_owner operates across their owned venues. Staff (manager, hostess, staff) operate within their assigned venue only.
3. **Permission checks happen server-side** — Frontend UI hides/show actions based on role, but the backend (Firestore rules / Cloud Functions) is the authoritative enforcement layer.
4. **When implementing a feature** — Check this matrix first. Every action in the matrix corresponds to a UI element, API endpoint, or route. If a role has ❌, the action must be hidden or disabled for that role.
