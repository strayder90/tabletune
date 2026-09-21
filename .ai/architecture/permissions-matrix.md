# Permissions Matrix (MVP)

> Defines the **intended** role-based access control for Tabletune. The operational perimeter (what Firestore rules
> enforce today) is described under "Enforcement Reality"; the table below remains the aspirational target for
> **in-app** UI gating, which is still future work.

## Enforcement Reality (verified 2026-09-20 — organization-scoped roles refactor)

- **The `roles` + `permissions` Firestore collections now exist (camelCase)** and are **seeded** on first authenticated
  render by `useRoleSeed` (`src/modules/permissions/hooks/useRoleSeed.ts`) via `ensurePermissions` +
  `ensureOrgDefaultRoles` — create-if-absent, existing docs are never overwritten.
- **All roles are ORGANIZATION-scoped documents** — there are **no global/system roles anymore**. Manager / Hostess /
  Staff are seeded per organization as independent documents at deterministic ids `<orgId>:manager`,
  `<orgId>:hostess`, `<orgId>:staff` (`defaultRoleDocId(orgId, kind)`), with `type: 'custom'`, `organizationId: orgId`
  and a `kind` marker (`RoleKind`) used for badges/stats only. `venue_owner` is deliberately NOT a role document — it
  stays on `users.role` as the org-admin pivot. Definitions are data-driven from `DEFAULT_ORG_ROLE_DEFINITIONS`
  (`src/modules/permissions/constants/roleCatalog.ts`): manager=12, hostess=8, staff=5 permissions out of the global
  **15-permission catalog** (`DEFAULT_PERMISSIONS_CATALOG`).
- **Assignment is `AppUser.roleId` only**: the predicate is `user.roleId === role.id` (`roleStats.ts`). The legacy
  `AppUser.role` enum is no longer an assignment signal for role documents — it remains the coarse authorization
  pivot (`venue_owner | manager | hostess | staff`). `roleId` must reference an **existing role document in the
  user's own organization** (Firestore rules enforce via `roleIdIsOrgOwned`; dangling/cross-org/self-set are denied).
- **`/admin/roles` manages definitions only** — full CRUD on the org's roles, including rename + re-permission of the
  seeded defaults (e.g. `/admin/roles/org-1:manager/edit`). It performs **NO in-app permission enforcement**.
- **The `roles` match block IS enforced by Firestore rules** (deny-all root, org-scoped): reads = org match; create =
  `venue_owner`/`manager` + `type:'custom'` + org match; update = org match + `organizationId`/`type` immutable;
  delete = `venue_owner` + org match. `users` create/update branches require `roleIdIsOrgOwned`; self-update keeps
  `roleId` pivot-immutable. **Verified with the Firestore rules emulator: users suite + roles suite pass**
  (`npm run test:rules`). See `.ai/rules/firebase-rules.md` + `docs/security/roles-refactor.md`.
- **In-app role-based UI gating is still future work**: `UserRole = 'super_admin' | 'venue_owner' | 'manager' |
  'hostess' | 'staff'` (`src/types/firestore.ts`); `StaffRole = 'venue_owner' | 'manager' | 'hostess' | 'staff'`
  (`src/modules/staff/types.ts` — excludes `super_admin`). Route protection is `AuthorizationGuard` (authenticated) +
  `OnboardingGuard` (completed onboarding, wraps `/venues`) + `DashboardGuard` (venue selected) only; the frontend
  does not yet hide/show every action by role.
- **The security boundary is Firestore Rules, never the frontend.** Org isolation is enforced server-side; the client
  selectors mirror the same pivot doc.

## Role Administration (`roles` collection) — enforced

| Capability | super_admin | venue_owner (own org) | manager | hostess / staff |
|------------|:---:|:---:|:---:|:---:|
| Read / list org roles | ✅ | ✅ | ✅ | ✅ |
| Create role in org (`type:'custom'`) | ✅ | ✅ | ✅ | ❌ |
| Edit role (rename, re-permission) | ✅ | ✅ | ✅ | ❌ |
| Delete role (incl. seed defaults) | ✅ | ✅ | ❌ | ❌ |
| Assign `roleId` (own org, existing doc) via user create/update | ✅ | ✅ | ✅ | ❌ |
| Change a role's `organizationId` or `type` on update | ❌ | ❌ | ❌ | ❌ |

- Default roles behave exactly like custom roles for CRUD — the `kind` marker carries **no** authorization weight.
- Deleting a role does not cascade to `users.roleId`; dangling `roleId`s are denied on the *next* user write by
  `roleIdIsOrgOwned` (deletion itself is allowed when the role is unassigned — see the delete guards on `/admin/roles`).

## Terminology

- **Venue** — The general operational unit. A venue can be a nightclub, restaurant, catering event space, bar, lounge, or any hospitality venue.
- **Club** — One specific type of venue. The codebase may still use `clubId` in some places, but conceptually it represents a `venueId`.

## Role Hierarchy

```
super_admin             — Platform operator, sees all orgs/venues
└── venue_owner         — Organizes ownership; full role admin in their org
    └── manager         — Manages daily operations for one venue
        ├── hostess     — Manages guest seating and table assignments (per venue)
        └── staff       — General staff (waiters, security, warehouse, etc.)
```

### Key concept: venue ownership

- A `venue_owner` authenticates once and can access all their venues
- Staff (manager, hostess, waiter, security) are assigned to exactly **one** venue
- The `venue_owner` sees a venue switcher on login and selects which venue to manage
- All data (tables, reservations, staff, activity logs) is scoped by `venueId`
- `super_admin` sees all venues across all owners

## Permission Matrix (aspirational — in-app enforcement future)

| Action                    | super_admin | venue_owner | manager | hostess | staff |
|---------------------------|-------------|-------------|---------|---------|-------|
| Manage venues (platform)  | ✅          | ❌          | ❌      | ❌      | ❌    |
| Switch venue              | ✅          | ✅          | ❌      | ❌      | ❌    |
| Manage staff              | ✅          | ✅          | ✅      | ❌      | ❌    |
| Configure tables          | ✅          | ✅          | ✅      | ❌      | ❌    |
| Manage roles & permissions | ✅         | ✅          | ✅      | ❌      | ❌    |
| Create reservations       | ✅          | ✅          | ✅      | ✅      | ✅    |
| Edit reservations         | ✅          | ✅          | ✅      | ✅      | ✅    |
| Cancel reservations       | ✅          | ✅          | ✅      | ✅      | ✅    |
| Check in guests           | ✅          | ✅          | ✅      | ✅      | ✅    |
| View assigned tables      | ✅          | ✅          | ✅      | ✅      | ✅    |
| View all tables           | ✅          | ✅          | ✅      | ✅      | ✅    |
| View activity logs        | ✅          | ✅          | ✅      | ✅      | ❌    |
| View guest security notes | ✅          | ✅          | ✅      | ✅      | ❌    |

### Notes on the matrix

- **"Switch venue"** — Only super_admin and venue_owner can change which venue they are managing. Staff (manager, hostess, staff) are bound to a single venue.
- **"Manage staff"** — manager can manage staff (hostess, staff) within their own venue only. venue_owner manages managers across their venues.
- **"Manage venues"** — super_admin can create/delete venues and venue_owners. venue_owner can create/edit/delete their own venues and profile.
- **"Manage roles & permissions"** — create/edit for venue_owner + manager; **delete is venue_owner-only** (per the
  enforced matrix above). This is today the only role-management capability actually enforced (Firestore rules).

## Data Model Implications

```
User
  ├── role: super_admin | venue_owner | manager | hostess | staff   (authorization pivot)
  ├── roleId?: <orgId>:<kind> | <customId>                          (organization-owned role assignment)
  ├── (if venue_owner) ownedVenues: [venueId, venueId, ...]
  └── (if staff) venueId: assigned venue

Role (per-organization document)
  ├── id: <orgId>:<kind> (defaults) | auto-generated (custom)
  ├── name, description
  ├── type: 'custom' (only valid value)
  ├── kind?: 'manager' | 'hostess' | 'staff'   (marker only — no authz weight)
  ├── permissions: [permissionId, ...]
  └── organizationId                          (owning org; immutable)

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
2. **Multi-org/venue isolation** — All business data is scoped by `venueId` and every role by `organizationId`. super_admin operates globally (bypasses all org checks via firestore.rules `isSuperAdmin()`). venue_owner operates within their own org; staff (manager, hostess, staff) within their assigned venue only. Authz keys on **org ownership**, never on role names.
3. **Permission checks happen server-side** — Frontend UI hides/shows actions based on role, but the backend (Firestore rules / Cloud Functions) is the authoritative enforcement layer.
4. **When implementing a feature** — Check this matrix first. Every action in the matrix corresponds to a UI element, API endpoint, or route. If a role has ❌, the action must be hidden or disabled for that role.