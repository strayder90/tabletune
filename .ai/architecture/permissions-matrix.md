# Permissions Matrix (MVP)

> Defines the **intended** role-based access control for Tabletune. Phase 2 shipped the in-app and rules enforcement,
> so the "aspirational target" table below is now largely implemented — the residual gaps are named in
> "Enforcement Reality" below.

## Enforcement Reality (re-verified 2026-09-28 — Phase 2 RBAC enforcement)

- **The `roles` + `permissions` Firestore collections exist (camelCase)** and are **seeded** on first authenticated
  render by `useRoleSeed` (`src/modules/permissions/hooks/useRoleSeed.ts`) via `ensurePermissions` +
  `ensureOrgDefaultRoles` — create-if-absent, existing docs are never overwritten.
- **All roles are ORGANIZATION-scoped documents** — there are **no global/system roles anymore**. Manager / Hostess /
  Staff are seeded per organization as independent documents at deterministic ids `<orgId>:manager`,
  `<orgId>:hostess`, `<orgId>:staff` (`defaultRoleDocId(orgId, kind)`) with `organizationId: orgId` and a `kind`
  marker (`RoleKind`). The legacy `type` field is **gone**. `venue_owner` is deliberately NOT a role document — it
  stays on `users.role` as the org-admin pivot.
- **Permissions are bitmasks**: `Role.permissions: Record<CrudResourceKey, number>` (READ=1 / CREATE=2 / UPDATE=4 /
  DELETE=8 / ALL=15 over seven resources: venues, floors, tables, events, reservations, schedule, staff) + `Role.capabilities:
  Record<CapabilityKey, boolean>` (dashboard.view, activityLogs.view, floorPreview.view, analytics.view,
  roles.manage). The catalog is the **12-doc** `DEFAULT_PERMISSIONS_CATALOG`
  (`src/modules/permissions/constants/roleCatalog.ts`); the old 15 string permissions (`reservations.cancel`,
  `venues.manage`, …) no longer exist. `hasPermission`/`hasCapability`/`actionCount`/`maskHasAny`
  (`src/utils/permission.ts`) are the single centralized check utilities. `venues.switch` was **retired 2026-12-12**
  (removed from type/catalog/defaults/gates; `/venues` is `venues` READ-only; migration prunes legacy docs).
- **Assignment is `AppUser.roleId` only**: the predicate is `user.roleId === role.id` (`roleStats.ts`). The legacy
  `AppUser.role` enum is no longer an assignment signal for role documents — it remains the coarse authorization
  pivot (`venue_owner | manager | hostess | staff`). `roleId` must reference an **existing role document in the
  user's own organization** (Firestore rules enforce via `roleIdIsOrgOwned`; dangling/cross-org/self-set are denied).
- **`/admin/roles` manages definitions only**: rename/re-permission of every role; the **owner** also adds custom roles
  (`/admin/roles/add`) and deletes those that nobody has. The page itself performs no permission enforcement; it is *gated* by
  `PermissionGuard capability='roles.manage'`.
- **The `roles` match block IS enforced by Firestore rules** (deny-all root, org-scoped): reads = org match; create =
  the **seed** (`venue_owner`/`manager` + org match + `request.resource.data.kind in ['manager','hostess','staff']` + id `<orgId>:<kind>`) or a
  **custom role by the owner** (`isOwnCustomRole`: org match, no `kind`, no colon in the id); update = org match +
  `organizationId` and `kind` immutable; delete = the owner, custom roles only. `users` create/update branches require
  `roleIdIsOrgOwned`; self-update keeps `roleId` pivot-immutable. **Verified with the Firestore rules emulator:
  users suite + roles suite pass** (`npm run test:rules`). See `.ai/rules/firebase-rules.md` +
  `docs/security/roles-refactor.md`.
- **Phase 2 — per-resource WRITE gates are enforced in Firestore rules (SHIPPED).** Three helpers in
  `.config/firebase/firestore.rules` — `getUserRoleId()`, `roleMask(resourceName)`, `can(resourceName, action)` —
  resolve `users/<uid>.roleId → roles/<roleId> (own org) → permissions[resource]` and test the single action bit
  (rules have no bitwise operator, so single bits are tested with `mask % (action * 2) >= action`). Six write-gate
  families now call `can(...)`: **`users`/staff-resource, `venues`, `tables`, `events`, `floorMaps`
  (organization-document branch only), `reservations`**. Every pre-existing tenant/owner predicate is preserved and
  ANDed on top, so a wide mask can never widen access across organizations. `super_admin` and `venue_owner` bypass.
  Legacy branches are deliberately unchanged: `floorMaps` `ownerId`-only documents, `users`
  self-update, `guestProfiles/*`, `roles/*`, `permissions/*`,
  `activity_logs/*` — these remain gated on the coarse `users.role` allow-list, a
  documented scope decision, not an oversight. `eventFloorMaps` create needs `events` CREATE, like the event it is saved
  with. **Deleting with contents (2026-12-25):** only the owner may delete `eventFloorMaps`, `reservationTableLocks`, and
  reservations without updating their table lock (`ownsOrganization`); team members keep the stricter rules.
  New emulator suite:
  `scripts/rules-tests/resource-permissions-rules.test.mjs` (appended to `npm run test:rules`).
- **Scheduler and venue permissions (2026-12-24).** `schedule` is its own resource; reservation writes accept
  `reservations` **or** `schedule`, a role without the key falls back to `reservations`, and `schedule` CREATE also moves
  bookings (`movesReservationOnly`: table, date, time, waiting → confirmed). Venue update/delete work for the owner and
  for team members **assigned** to the venue; a member creates venues for the owner and is assigned in the same commit
  (`addsOnlyVenueCreatedNow`). On `roles/*`, a non-owner may change only the venue write bits their own role holds
  (`mayChangeVenueBits`). Suite: `scripts/rules-tests/venue-schedule-rules.test.mjs`.
- **Turned-off accounts and records that stay in place (2026-12-25).** `users.isActive == false` makes `getUserOrgId()` return
  `''`, which matches no organization: only the own user document stays readable. Nobody changes their own `isActive`, and
  the owner an organization is named after is exempt. In the app `isAccountOff()` closes the gate and `VenueAccessGate`
  shows `AccountOffScreen`. Updates of `tables`, `events`, `floorMaps` and `guestProfiles` can't change `organizationId` or
  `venueId` (`staysInPlace`), and a venue can't be created without a `users` doc.
- **Accounts and organizations.** Nobody creates their own `users` doc or an organization; only `super_admin` creates or
  deletes organizations, and reads or writes `payments`. An owner may only rename, start the trial once, request a plan, or request its deletion and take that back. `super_admin` uses only
  `/administration` (`AdministrationGuard`). Suite: `scripts/rules-tests/organizations-rules.test.mjs`.
- **Phase 2 — in-app role-based UI gating is implemented (SHIPPED).** `usePermissionGate()`
  (`src/hooks/permissions.hooks.ts`) resolves the chain `selectUser(uid) → useUser(uid) → useRole(profile.roleId)` and
  exposes `{isReady, isBypass, isMainOwner, can, hasCapability}`; the role document is server state cached under `['roles',
  roleId]`, never Redux. `PermissionGuard` gates routes (`src/modules/authorization/components/PermissionGuard.tsx`)
  and `Can` gates controls (`…/Can.tsx`); both are **fail-closed** (unresolved role → spinner / hidden, never granted)
  and treat `super_admin` + `venue_owner` as bypass. Route coverage: venues (READ / CREATE / UPDATE), floors
  (READ / CREATE / UPDATE, both editor routes), events, tables, reservations, staff (READ, plus CREATE / UPDATE on the
  dialog URLs), `roles.manage` on `/admin/roles`, `dashboard.view` on `/dashboard`, `analytics.view` on `/analytics`
  (also mirrored by the drawer entry; no fifth mobile bottom tab); `/admin/settings`
  is an **ungated hub** whose per-card destinations are gated on the page (`usePermissionGate`, fail-closed), and the
  legacy `/admin/venue` URL is a replace-redirect to it. `/onboarding` stays ungated so no account can be locked out of setup. Nav gating lives in
  `NavigationDrawer` + `MobileBottomNav` (`src/modules/dashboard/utils/navGating.ts`), the dashboard's Recent Activity
  card follows `activityLogs.view`, and per-module create/edit/delete affordances are gated in venues, floors,
  floorEditor, events, reservations and staff. The floor editor has a **read-only mode** for roles with no `tables`
  write bit (info banner, no table templates, read-only properties panel). `/venues` is a **single-gate** READ route
  (`venues.switch` retired 2026-12-12; generic `any` OR primitive retained but no current production consumer).
- **Reads are enforced in the app only (by decision).** Rules keep `get`/`list` org-scoped and never bit-gated; the
  UI decides what a role may *see*. A determined operator could still query their own organization's data from a
  console — row-level read gating is the natural next hardening step.
- **`roles.manage` model split (known, deliberate):** the capability flag is an **in-app gate only** — the
  `/admin/roles` route and drawer entry. The rules continue to authorize role writes by the caller's `users.role`
  (`venue_owner | manager` / `super_admin`). Aligning the two is future work.
- **Default-role capability flip (Phase 2):** all three seeded kinds now carry **both** dashboard capabilities
  (`dashboard.view` + `activityLogs.view`); Staff previously shipped `activityLogs.view: false`. Organizations seeded
  by an earlier build are upgraded with `scripts/upgrade-staff-dashboard-caps.mjs` (dry-run default, idempotent).
  `analytics.view` (2026-11-21) is **manager-only by default** and backfilled additively by
  `scripts/migrate-role-bitmasks.mjs`; it does not alter the dashboard flags.
  `ensureOrgDefaultRoles` is create-if-absent, so a new build never overwrites an existing role doc.
- **The security boundary is Firestore Rules, never the frontend.** Org isolation is enforced server-side; the client
  selectors mirror the same pivot doc.

## Role Administration (`roles` collection) — enforced

| Capability | super_admin | venue_owner (own org) | manager | hostess / staff |
|------------|:---:|:---:|:---:|:---:|
| Read / list org roles | ✅ | ✅ | ✅ | ✅ |
| Create a seeded default role (`kind in manager\|hostess\|staff`) | ✅ | ✅ | ✅ | ❌ |
| Create a custom role (`kind` absent) | ✅ | ✅ | ❌ | ❌ |
| Edit role (rename, re-permission, masks/caps) | ✅ | ✅ | ✅ | ❌ |
| Delete a custom role | ✅ | ✅ | ❌ | ❌ |
| Delete a seeded default role | ✅ | ❌ | ❌ | ❌ |
| Assign `roleId` (own org, existing doc) via user create/update | ✅ | ✅ | ✅, unless it holds venue write bits they lack (`mayAssignRole`) | only with `staff` CREATE / UPDATE, same limit, never the Manager role |
| Change a role's `organizationId` on update | ❌ | ❌ | ❌ | ❌ |

- The `kind` marker says nothing about what a person may do. The rules use it only to tell the seeded defaults from
  custom roles.
- Someone with a custom role has `users.role: 'staff'`; only `users.roleId` decides their permissions.
- Deleting a role does not cascade to `users.roleId`; dangling `roleId`s are denied on the *next* user write by
  `roleIdIsOrgOwned`, and grant nothing. The app refuses to delete a role that somebody still has (`deleteRole`); rules
  can't count users.

## Terminology

- **Venue** — The general operational unit. A venue can be a nightclub, restaurant, catering event space, bar, lounge, or any hospitality venue.
- **Club** — One specific type of venue. No `clubId` remains in `src/`; the code uses `venueId` / `venueIds`.

## Role Hierarchy

```
super_admin             — Platform operator, sees all orgs/venues
└── venue_owner         — Organizes ownership; full role admin in their org
    └── manager         — Manages daily operations for assigned venues
        ├── hostess     — Manages guest seating and table assignments
        └── staff       — General venue/floor staff
```

### Key concept: venue ownership

- A `venue_owner` authenticates once and can access all their venues
- Staff carry `venueIds: string[]` on `AppUser` (one or more venues); the vocabulary is `venue_owner | manager | hostess | staff`
- The `venue_owner` sees a venue switcher on login and selects which venue to manage
- Business data is org-scoped (`organizationId`); venue-scoped documents additionally carry `venueId`
- `super_admin` sees all venues across all owners

## Permission Matrix (intent — now largely implemented by Phase 2)

The ✅/❌ cells below express the *intent* of each role. They are **not** the shipped defaults: the authoritative
shipped values are `DEFAULT_ROLE_MASK_BY_KIND` in
`src/modules/permissions/constants/roleCatalog.ts` (documented in `docs/pages/permissions.md`) and are per
**organization** — an owner can re-permission any role. Read a cell as "the default posture for this role kind",
enforced by `usePermissionGate()` in-app (reads + UI) and by `can(...)` in the rules (writes).

| Action                    | super_admin | venue_owner | manager | hostess | staff |
|---------------------------|-------------|-------------|---------|---------|-------|
| Manage venues (platform)  | ✅          | ❌          | ❌      | ❌      | ❌    |
| Switch venue              | ✅          | ✅          | ❌      | ❌      | ❌    |
| Manage staff              | ✅          | ✅          | ✅      | ❌      | ❌    |
| Configure tables          | ✅          | ✅          | ✅      | ❌      | ❌    |
| Manage roles & permissions | ✅         | ✅          | ✅      | ❌      | ❌    |
| Create / update / delete venues | ✅    | ✅          | if the owner allows it, assigned venues only | same | same |
| Create reservations       | ✅          | ✅          | ✅      | ✅      | ✅    |
| Edit reservations         | ✅          | ✅          | ✅      | ✅      | ✅    |
| Cancel reservations       | ✅          | ✅          | ✅      | ✅      | ✅    |
| Check in guests           | ✅          | ✅          | ✅      | ✅      | ✅    |
| View assigned tables      | ✅          | ✅          | ✅      | ✅      | ✅    |
| View all tables           | ✅          | ✅          | ✅      | ✅      | ✅    |
| View activity logs        | ✅          | ✅          | ✅      | ✅      | ✅    |
| ~~View guest security notes~~ | ❌      | ❌          | ❌      | ❌      | ❌    |

### Notes on the matrix

- **"Switch venue"** — Only super_admin and venue_owner can change which venue they are managing. Staff (manager, hostess, staff) are bound to a single venue.
- **"Switch venue" capability retired (2026-12-12; supersedes the 2026-10-02 note).** `venues.switch` no longer exists
  in the catalog/defaults/gates. `/venues` is gated on `venues` READ only. The shipped Hostess/Staff defaults keep
  `venues: 0`, so they no longer reach `/venues` (intended). Manager reaches `/venues` via READ. Active-venue switching
  is a client-side selection on `/venues` and needs no capability flag. Existing role/permission docs may carry an inert
  `venues.switch` key until migration/backfill prunes it (`scripts/migrate-role-bitmasks.mjs --apply`).
- **"Manage staff"** — manager can manage staff (hostess, staff) within their own venue only. venue_owner manages managers across their venues.
- **"Manage venues"** — super_admin can create/delete venues and venue_owners. venue_owner can create/edit/delete their own venues and profile.
- **"Manage roles & permissions"** — edit for venue_owner + manager; adding and deleting custom roles is for the owner
  (per the enforced matrix above). In the app the page is reached through the `roles.manage`
  capability; in the rules the write itself is still authorized by the caller's `users.role` — see the
  `roles.manage` model split in "Enforcement Reality".
- **"View activity logs" — staff row corrected (Phase 2).** The old ❌ is gone: all three seeded kinds now carry
  `activityLogs.view: true` (`DEFAULT_ROLE_MASK_BY_KIND`), because the dashboard is a team member's landing surface.
  A hostess/staff operator sees the Recent Activity feed; the flip travels to existing organizations via
  `scripts/upgrade-staff-dashboard-caps.mjs` or a manual re-save on `/admin/roles`.
- **"View guest security notes" — STALE, ignored.** The capability (`guests.securityNotes.view`) was **deleted** from
  the permission model during the bitmask refactor and has no rename target; the catalog is 6 CRUD + 6 capabilities
  and the migration prunes the legacy permission doc. The row is struck through rather than deleted to preserve the
  history — do not reintroduce it. `guestProfiles` remains `roleIn([...])`-gated in the rules, untouched by Phase 2.

## Data Model Implications

```
User
  ├── role: super_admin | venue_owner | manager | hostess | staff   (authorization pivot)
  ├── roleId?: <orgId>:<kind> | <customId>                          (organization-owned role assignment)
  ├── (if venue_owner) ownedVenues: [venueId, venueId, ...]
  └── (if staff) venueId: assigned venue

Role (per-organization document)
  ├── id: <orgId>:<kind> (defaults) | auto-generated (legacy custom, kept until purged)
  ├── name, description
  ├── kind?: 'manager' | 'hostess' | 'staff'   (seeded-default marker; create-gate + stats only)
  ├── permissions: { venues: 0-15, floors: 0-15, tables: 0-15, events: 0-15,
  │                   reservations: 0-15, schedule: 0-15, staff: 0-15 }   (bitmask: READ=1 CREATE=2 UPDATE=4 DELETE=8)
  ├── capabilities: { 'dashboard.view': bool, 'activityLogs.view': bool,
  │                    'floorPreview.view': bool, 'analytics.view': bool,
  │                    'roles.manage': bool }
  │                    (7 CRUD + 5 flags = 12 catalog docs / 33 actions; `venues.switch` retired 2026-12-12)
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
5. **New gated surfaces (Phase 2 pattern).** A new page is gated by wrapping its route in `PermissionGuard`
   (`resource` + `action`, or `capability`); a new mutating control is wrapped in `Can`; a new nav entry carries a
   `gate` (`crudReadGate(resource)` or `{kind:'capability', …}`) in `NAV_SECTIONS` / `MOBILE_SECTION_GATES`; a new
   write family in the rules ANDs `can(resource, bit)` onto its existing tenant predicates. Unauthorized controls are
   **hidden, not disabled**, and every gate fails closed.