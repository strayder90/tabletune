# Page: Roles & Permissions

> Last verified: 2026-12-24 (custom roles: the owner adds and deletes them; Scheduler permission added; venue create / update / delete can be granted; catalog 12 docs / 5 capabilities / 33 actions)
> 2026-11-29 additive check: Roles search and permission-catalog search now share the `Clear search` end adornment;
> no field/control count or filtering predicate changed.
> 2026-12-12 (`venues.switch` retired): the Venue group no longer exposes a Switch Venues toggle; `/venues` is gated on
> the `venues` READ bit only. Legacy role / permission documents may still carry an inert `venues.switch` capability
> until the operator runs `scripts/migrate-role-bitmasks.mjs --apply` (or an equivalent backfill) to prune it.

---

## Purpose

The Roles & Permissions page (`/admin/roles`) is the administrative hub for role-based access control. **Every role is
an organization-scoped document** (`roles/<orgId>:<kind>` for the three seeded defaults) with its own independent id,
permissions, and lifecycle. There are **no global/system roles**: Manager, Hostess, and Staff are seeded **per
organization** as independent copies, so editing one company's Manager can never touch another's.

The page owns the **idempotent seed** of the 12-document global permission catalog (7 CRUD resources + 5 capability
flags — see `src/modules/permissions/constants/roleCatalog.ts`) and the organization's default roles on the first authenticated render. Beside the three seeded defaults
(Manager / Hostess / Staff), which can be renamed and re-permissioned but not deleted, the **owner** can add
**custom roles**. Managers see and adjust custom roles, but don't add or delete them.

> **Definitions managed here; assignment and enforcement elsewhere.** The page manages role *definitions*.
> Assignment happens on the Staff page (`AppUser.roleId`). Enforcement shipped with **Phase 2 RBAC** and now lives in
> two places:
>
> - **Writes — Firestore rules.** Six write-gate families (`tables`, `events`, `reservations`, `floorMaps`, `venues`,
>   `users`/staff) ask `can(resource, action)` instead of a job-title allow-list. The bit is an *extra* `&&` on top of
>   the existing tenant/owner predicates, so it narrows writes but can never widen them across organizations.
>   `super_admin` and `venue_owner` bypass. Reads (`get`/`list`) stay org-scoped and are **not** bit-gated — that is a
>   deliberate Phase 2 decision, not an omission.
> - **Reads — the app.** `usePermissionGate()` (`src/hooks/permissions.hooks.ts`) resolves
>   `uid → users/<uid>.roleId → roles/<roleId> → bitmask` and feeds `PermissionGuard` (routes),
>   `Can` (controls), and the nav gates. Both are **fail-closed**: an unresolved role hides rather than grants.
>   `/admin/roles` is gated on the `roles.manage` capability, so a role without the flag never reaches this page.
>   The capability flag is an in-app gate only — the rules still authorize role writes by `users.role`
>   (`venue_owner | manager`); aligning the two is future work.
>
> The per-surface gating notes live in the individual page docs (`docs/pages/*.md`), and the full enforcement reality
> is summarised in [Phase 2 RBAC summary](../phase-2-rbac-summary.md),
> `.ai/architecture/permissions-matrix.md`, and `docs/security/roles-refactor.md`.

---

## Route

| Property   | Value                                                                                 |
|------------|---------------------------------------------------------------------------------------|
| **URL**    | `/admin/roles`; the edit dialog mounts at `/admin/roles/:roleId/edit` and the add dialog at `/admin/roles/add` (same page element — the route decides the dialog state). `/admin/roles/add` returns to the list for anyone but the owner |
| **Guard**  | `AuthorizationGuard` + `DashboardGuard` (venue-existence gate first: `hasVenues === null` → spinner, or ErrorState + retry on first-run query failure; then requires venue context; bounces to `/onboarding` when venue is missing and onboarding incomplete) |
| **Permission** | `PermissionGuard capability='roles.manage'` (Phase 2) — both URLs; a role without the flag gets the inline "No access" state. The drawer entry is hidden by the same flag |
| **Layout** | `DashboardLayout` (same as all authenticated routes)                                  |
| **Phase**  | 4 (admin permissions)                                                                 |
| **Nav**    | Dashboard drawer → Administration → **Roles & Permissions** |

### URL-driven dialogs

The role form dialog is **route-driven**, not local state: the active URL decides whether it is open.

- `/admin/roles` → base view, no dialog.
- `/admin/roles/:roleId/edit` → edit dialog pre-filled for a default or custom role. `:roleId` is the
  org-scoped document id, e.g. `/admin/roles/org-1:manager/edit` for organization 1's seeded Manager. **Default roles
  are fully editable** — the name field is open and the same Save flow applies (a `venue_owner` loading
  `/admin/roles/org-1:manager/edit` can rename and re-permission the org's Manager without touching any other org).
- Closing the dialog (close icon / Cancel / Escape) or succeeding (a successful save) navigates to `/admin/roles` **with
  `replace`** — browser Back restores the page rather than reopening the dialog. The widget Back arrow calls
  `navigate(-1)` (plain browser history).
- An unknown `:roleId` on the edit route redirects to `/admin/roles` (`replace`) as soon as roles load — no edit
  dialog, no create-form flash.

The dialog exit animation is preserved because the edit target survives while the route change tears the dialog down.

---

## Data Flow

```
Firestore (roles, permissions)
  ├─ getRolesByOrganization(orgId)  ← useRoles(orgId)         (single org-scoped query — no system merge)
  ├─ getPermissions()               ← usePermissions()         (whole catalog, client-sorted)
  ├─ getUsersByOrganization(orgId)  ← useUsersByOrganization() (assigned-user counts)
  └─ useRoleSeed()  →  ensurePermissions(DEFAULT_PERMISSIONS_CATALOG)
                   →  ensureOrgDefaultRoles(orgId)             (permissions BEFORE roles)
                   →  invalidate roleKeys.all + permissionKeys.all
```

- **`useRoles(orgId)`** — sorted: default roles first, then custom ones by name. It fetches the **only** role query shape in the app: a single-field `where` on
  `organizationId == orgId`. Default and custom roles come back in one list. No composite index required.
- **`usePermissions()`** — fetches the whole `permissions` collection (the 11-doc catalog) and sorts by id with
  `localeCompare` (client-side; no `orderBy`, so no composite index). It feeds the Permissions stat card; the
  Permissions tab itself renders from the shipped `DEFAULT_PERMISSIONS_CATALOG` constant.
- **`useRoleSeed()`** — mounted by the app-wide `RoleSeedBootstrap` (once nothing has been loading for 2 seconds; data that is refused again and again does not hold it up)
  and by this page (at once); runs after auth init for
  admin-role holders only (`venue_owner | manager | super_admin` — `SEEDABLE_ROLES`), once per authenticated uid
  (uid-keyed one-shot; retries on the next mount on failure). Seeding order is **permissions first, then the org's
  default roles** (roles reference permission ids). Both `ensure*` functions are **create-if-absent**: well-shaped
  existing documents are NEVER overwritten and no `merge` is used; a legacy role doc storing the old flat
  `permissions: string[]` (or missing `capabilities`) is upgraded **in place** to the canonical bitmask/capability
  maps. Default-role ids are deterministic — `defaultRoleDocId(orgId, kind)` = `` `${orgId}:${kind}` `` — with
  `organizationId: orgId` and a `kind` marker (`'manager' | 'hostess' | 'staff'`) used for badges/stats only (no
  authorization weight). The retired `venues.switch` capability is pruned from role/capability docs by
  `scripts/migrate-role-bitmasks.mjs` (see its `--apply` mode); until migration/backfill, a legacy doc may still carry
  the inert key harmlessly.
- **Mutations** — `useCreateRole`, `useUpdateRole` and `useDeleteRole` (each invalidates `roleKeys.all` on
  success; the page refetches automatically). `formToRoleUpdate` never emits `organizationId` (immutable both
  client-side and in rules). Both form mappers always write a `schedule` value, because a role without one would get its
  `reservations` value for the Scheduler (see below).
- **Assigned-user counts** — derived client-side from the org's users query via
  `user.roleId === role.id` (the **only** assignment predicate — see `roleStats.ts`). The legacy `AppUser.role` enum
  is no longer an assignment signal; it remains the coarse rules pivot (`venue_owner | manager | hostess | staff`)
  for authorization.

### Module Structure (Actual)

```
src/modules/permissions/
├── constants/roleCatalog.ts        # DEFAULT_ROLE_KINDS/LABELS/DESCRIPTIONS, defaultRoleDocId(),
│                                   # PERMISSION_GROUPS, CRUD_RESOURCE_DEFS (6), CAPABILITY_DEFS (5),
│                                   # DEFAULT_PERMISSIONS_CATALOG (11), DEFAULT_ROLE_MASK_BY_KIND,
│                                   # CATALOG_TOTAL_ACTIONS (29)
├── types.ts                        # Module prop/return types (re-exports RoleFormValues)
├── forms/roleFormSchema.ts         # Zod 4 schema (name/description/permissions/capabilities) + defaults
├── hooks/
│   ├── useRoleSeed.ts              # Seed orchestration (permissions → org defaults; admin-gated, uid-keyed)
│   ├── useRoleForm.ts              # RHF + zodResolver wiring for the edit dialog (mask/capability toggles)
│   └── usePermissionsCrud.ts       # Edit-dialog state + update-mutation orchestrator
├── utils/
│   ├── roleMapper.ts               # roleToFormValues / formToRoleUpdate
│   └── roleStats.ts                # countRoleAssignments / countRoleActions / deriveRoleStats / filter helpers
├── styles/PermissionsPage.styles.ts# StatCardTile, SectionCard, searchFieldSx
├── components/                     # PermissionsStatCards, PermissionsTabs, RolesSearch, RoleCard,
│                                   # PermissionGroupCard, RoleFormDialog, PermissionComparison, RoleAvatar, RoleSeedBootstrap
├── pages/PermissionsPage.tsx       # Page shell + wiring
└── index.ts                        # Barrel (exports PermissionsPage)
```

---

## Layout

Uses the shared shell described in [Shared Page Shell](../features/shared-page-shell.md); there is no per-page inline
shell. Page-specific header values:

- **Title:** "Roles & Permissions"; **helper:** "Manage user roles and permissions."
- **Header controls:** back arrow (`navigate(-1)`) and desktop-only burger (`toggleDrawer`).
- **Tools row:** `PermissionsStatCards` below the divider. Role search and **Add Role** live in the scroll area,
  not the header.
- **Scroll area:** `PageScrollArea` with the standard mobile-nav bottom reserve; [the layout draws the bottom bar](navigation-drawer.md#context).

---

## UI Sections

1. **Header** — back arrow (`navigate(-1)`), title **"Roles & Permissions"**, subtitle **"Manage user roles and
   permissions."**, burger (drawer toggle, desktop only).
2. **Stat cards** (4, non-interactive): **Total Roles** ("All roles in your venue"), **Default Roles** ("Manager ·
   Hostess · Staff"), **Custom Roles** ("Created by your team"), **Permissions** ("Across all roles"). Accent left bar +
   tinted icon chip, mirroring the dashboard stat card pattern. Default/custom split comes from `RoleStats`
   (`defaultRoles` = roles carrying a `kind` marker, `customRoles` = the rest).
3. **Tabs** — **Roles** | **Permissions** (scrollable, compact 36px, mirrors ReservationTabs).
4. **Roles tab**:
   - Role search over the full width. **Add Role** (owner only) sits beside the tabs; below 380px it shows only its icon.
   - `RolesSearch` (`src/modules/permissions/components/RolesSearch.tsx`) now uses `renderClearSearchAdornment` from
     `src/utils/mui/clearSearchAdornment.tsx`: one native `IconButton` named `Clear search` appears only for a strict
     `value !== ''` (whitespace is non-empty), calls the existing `onChange('')`, and disappears when empty. The
     44px mobile / ~24px `sm+` target sits inside the same field; `search-input`, `Search roles...`,
     `aria-label='Search roles'`, role filtering, and the responsive width rules are unchanged.
   - **Role cards** grid on the shared `CardFrame` — round icon and left edge in the role's accent colour, **DEFAULT**/CUSTOM badge (a `kind` marker on the
     document drives the DEFAULT badge + kind label "Manager/Hostess/Staff"; custom roles have no `kind` and show CUSTOM /
     "Custom Role"), name, full description,
     `N of M actions` (enabled permissions out of the catalog's 33 selectable actions), assigned-user count. Whole
     card opens the edit dialog.
5. **Permissions tab** (`PermissionComparison`) — who can do what: one card per `PERMISSION_GROUPS` entry, a row per
   action and a column per role, with a check in the role's colour or a dash. The rows (`utils/permissionRows.ts`) come
   from the shipped catalog and are worded like the role form. The values are read from the loaded role documents, so the tab always shows the current permissions.
   - **Only differences** hides every row that is the same for all roles.
   - Search (`permissions-search`, shared `SearchInput`) matches the group, the action and a capability's description.
   - A button per role, with its number of users from 600px, opens the same edit dialog as its card. The marks
     themselves are read-only. Venue owners have no column: they bypass every check.
   - With many roles a group scrolls sideways, while the names of the permissions stay in view.
   - The load error and the "No roles yet" state cover both tabs.
6. **RoleFormDialog** — adds a custom role ("Add Role") or edits any role ("Edit Role"): name, description, permission
   groups. A new role starts without any permission and needs at least one to be created.
   **The name field is editable** — there are no locked system roles anymore. Built from the shared `FormDialog`,
   `FormField` and `EntityFormActions`: a title with a live `N actions` counter chip (`aria-live='polite'`) in the
   header, then the fields and the permission groups in **one scrolling column**, and Cancel / Save fixed below (Save stays
   disabled until the form is dirty). A failed save or "Select at least one permission" shows an error banner under the
   header. The groups (`permission-groups` region) are collapsible cards (`PermissionGroupCard`): colored tinted icon
   containers, group-colored checkboxes, capability flag rows (label left, checkbox right), and a
   chevron that points right, or down when the group is open (`aria-expanded` / `aria-controls`). Groups **auto-expand** when the group has any selected
   permission. **Manage Roles & Permissions** is not offered for custom roles: only the owner and people with the Manager
   role can change roles, so there it would do nothing.

   **CRUD row layout (2026-12, UI-only):** the five full-width vertical CRUD rows apply to the resource groups
   (Venue, Floor Maps, Tables, Events, Reservations, Scheduler, Staff) in fixed order — **Can view** (READ/1), **Can create** (CREATE/2),
   **Can update** (UPDATE/4), **Can delete** (DELETE/8), **Can do all** (ALL/15 toggle; indeterminate when
   0 < mask < 15) — with the action label on the left and the checkbox on the right (`minHeight: 44px` touch target,
   same structure on desktop and mobile). Since the shipped groups have one CRUD resource each, rows render directly
   under the group header (no redundant resource heading); a multi-resource group would show a resource subheading before
   each five-row block. Capability-only groups (Dashboard, Administration) keep their label-left / checkbox-right rows.

   **Venue: only the owner hands out create, update and delete.** Someone who edits roles without being the owner sees
   these three checkboxes locked, with a short explanation, unless their own role holds that action; then they can pass
   on exactly that one. Locked actions keep their value when the group checkbox is used, and **Can do all** is hidden
   while something is locked. `mayChangeVenueBits()` in the rules enforces the same. So that nobody gets
   around it, a staff manager who is not the owner cannot make anybody a venue owner, change or delete
   an owner's account, or change their own role
   (`keepsOwnerPowersWithOwner()`); on the Staff page their own Role field is locked. They also can't give anybody a role
   with venue actions they lack (`mayAssignRole()`).
7. **Deleting** — the owner has a **Delete** button in the form of a custom role, followed by a confirmation. See
   [Delete flow](#delete-flow).
8. **Inline error text** — mutation failures render as an error `Typography` inside the dialog (`submitError`); seed
   failures render as an `AppBanner` banner under the tabs.

---

## Gate primitives

### The OR gate (`any` expression)

`PermissionGuard` and the navigation drawer's `NavItemGate` share one vocabulary, `PermissionExpression`
(`src/utils/permission.ts`): an element is either a **CRUD bit** (`{resource, action}`) or a **capability flag**
(`{capability, roles?}`). Both surfaces accept an **array** of expressions and pass when **any one** is satisfied.

| Surface              | Prop / shape                                              | Semantics                                                                 |
|----------------------|-----------------------------------------------------------|---------------------------------------------------------------------------|
| `PermissionGuard`    | `any?: PermissionExpression[]`                             | OR over the array; an empty array renders nothing                          |
| `PermissionGuard`    | `mainOwnerOnly`                                            | Only the owner who registered the organization (`isMainOwner`), not a second owner. Used for `/pricing` |
| `NavItemGate`        | `{kind:'any'; gates}` via the `anyGate()` helper          | OR over `gates`; `isNavGateSatisfied` mirrors the guard exactly            |

- **Why it exists:** one page can legitimately have two audiences whose access is expressed in different parts of the
  model. `/venues` used to be the motivating case (owner READ bit OR the retired `venues.switch` capability). As of
  2026-12-12 `venues.switch` is retired and `/venues` is gated on `venues` READ only, so there is **no current production
  consumer** of `any`.
- **Retained generic primitive:** `any` remains supported (route guard + nav + settings gate evaluation) for a future
  multi-audience destination. Route/nav parity still matters: build a future entry from the same expression as its route
  guard so they cannot drift.
- **Nesting is what keeps writes honest:** an OR gate would admit the page only; finer bits must still be re-asserted on
  nested guards and in-page controls.
- **Fail-closed:** an empty `any` array denies (an OR over nothing is not a grant); while the role is still resolving
  (`isReady === false`) the expression counts as unsatisfied; a capability element may additionally carry a `roles`
  allow-list, which is ANDed on top of the flag.
- **Mutually exclusive:** `any` cannot be combined with a single `resource` / `capability` prop — mixing the two is
  misuse and renders nothing.

### `venues.switch` retired (2026-12-12)

`venues.switch` was removed from the model: it no longer exists in `CapabilityKey` / the catalog / role defaults / route
or nav gates. `/venues` is now gated on the `venues` **READ** bit only (plus onboarding + auth), and active-venue
selection remains a client-side behavior on that page (`useSelectVenue` / `selectVenue` Redux action) — no capability
flag is required.

- **Access impact (intended):** hostess/staff no longer reach `/venues` by default because they hold `venues: 0` and the
  switch capability no longer exists. Manager still reaches `/venues` via `venues` READ. `venue_owner` bypass is unchanged.
- **Security boundary:** the capability was always app-level only; Firestore rules never tested capability flags and were
  not changed.
- **Legacy data:** existing deployed role docs / permission docs may still carry an inert `venues.switch` key until the
  operator runs `scripts/migrate-role-bitmasks.mjs --apply` (or the equivalent backfill). The migration prunes the retired
  key; carrying it is harmless but meaningless. The idempotent seed never overwrites an existing well-shaped role doc.

## Business Rules

### Organization-scoped roles (all roles)

| Rule | Enforcement |
|------|-------------|
| Every role has exactly one owning org | `organizationId` set on every document; reads/list queries filter on it; rules compare it to the caller's org |
| Same name may exist independently in many orgs | Default ids are org-namespaced (`<orgId>:<kind>`); custom ids are auto-generated; org-scoped queries never cross boundaries |
| `organizationId` immutable on update | `formToRoleUpdate` never emits it + rules require `request.resource.data.organizationId == resource.data.organizationId` |
| `kind` immutable on update | Rules; a custom role can't pose as a default one, and a default one can't become deletable |
| No `type` field | The legacy `type: 'system' \| 'custom'` field was removed with the bitmask refactor; the only role-kind marker is `kind` (display-only) |
| Defaults are org-owned, not global | Manager/Hostess/Staff seeded per org with `organizationId: orgId` and a `kind` marker for badges/stats only |
| `venue_owner` is not a role document | Stays on `users.role` (user-level `UserRole`) as the org-admin pivot — never a seedable role `kind`; rules give it full role admin in its own org |

### Who can do what (enforced by rules — see `scripts/rules-tests/roles-rules.test.mjs`)

| Capability | venue_owner (own org) | manager | hostess / staff |
|------------|:---:|:---:|:---:|
| Read / list roles (own org) | ✅ | ✅ | ✅ |
| Create a default role — seed path only (`kind` is one of the three, id is `<orgId>:<kind>`) | ✅ | ✅ | ❌ |
| Edit role (rename, re-permission) | ✅ | ✅ | ❌ |
| Change a role's venue create / update / delete | ✅ | only the actions their own role holds | ❌ |
| Add a custom role (no `kind`, id without a colon) | ✅ | ❌ | ❌ |
| Delete a custom role | ✅ | ❌ | ❌ |
| Delete a default role | ❌ | ❌ | ❌ |

- Role **reads** are open to any authenticated member of the org; **writes** are gated by the caller's `users.role`
  pivot. Cross-org reads/writes are denied everywhere, and assigning a `roleId` (Staff page) that is dangling or
  references another org is denied by `roleIdIsOrgOwned()`. **Super admin** bypasses every role rule.
- **Someone with a custom role** has `users.role: 'staff'` and `users.roleId` of the custom role. The masks of that role
  decide what they can do; `staff` only stands for "team member". See [Staff](staff.md).

### Delete flow

Only the owner deletes, and only custom roles that nobody has. While people have the role, the form says how many and
asks to give them another role on the Users page first; `deleteRole` counts them again before deleting. Rules can't count,
so they only check the owner, the organization and that the role is a custom one. If a role is deleted some other way,
whoever had it has no permissions any more until they get another role.

> `scripts/migrate-role-bitmasks.mjs --apply --purge-custom` deletes **every** role without a `kind`, so also the custom
> roles of owners. Don't use that option where custom roles exist.

### Validation (Zod 4, `roleFormSchema`)

| Field | Rule |
|-------|------|
| `name` | Required; trimmed; 1–50 chars; charset `^[A-Za-z0-9][A-Za-z0-9 _\-&'()]*$` (starts alphanumeric, then letters/digits/spaces/`_ - & ' ( )`) |
| `description` | Optional; trimmed; ≤ 200 chars |
| `permissions` | `Record<CrudResourceKey, number>` — per-resource mask, int 0–15 (0 = none, 15 = ALL) |
| `capabilities` | `Record<CapabilityKey, boolean>` — per-flag enabled state |
| at least one selection | Refinement: some CRUD mask > 0 or some capability `true`, else "Select at least one permission" (error lands on `permissions`) |

- **Name uniqueness** — case-insensitive duplicate check against the visible roles (the org's own roles only),
  **excluding the role being edited** (`role.id !== editTarget?.id`). Duplicate → submit is blocked with the dialog
  error "A role with this name already exists."
- Form uses **React Hook Form + `zodResolver`**, `noValidate` on the form (validate on submit only), server errors
  via inline error text (`submitError`).

---

## Default Role Definitions (authoritative catalog)

The Phase-1 permission model has two layers:

1. **Global permission catalog** — **12 deterministic documents** in the `permissions` collection: 7 CRUD resources
   (`venues`, `floors`, `tables`, `events`, `reservations`, `schedule`, `staff` — each exposing the 4 actions READ / CREATE /
   UPDATE / DELETE) + 5 capability flags (`dashboard.view`, `activityLogs.view`, `floorPreview.view`,
   `analytics.view`, `roles.manage`). That is **33 selectable actions total**
   (`CATALOG_TOTAL_ACTIONS`: 7 × 4 + 5).
   There is **no separate `reservations.cancel` permission** — cancelling a reservation is a status change covered by
   the `reservations` UPDATE bit. `venues.switch` was retired 2026-12-12 (pruned by migration; legacy docs may carry an
   inert key until then).
2. **Per-org default role docs** — seeded per organization at deterministic ids
   `roles/<orgId>:manager` / `roles/<orgId>:hostess` / `roles/<orgId>:staff` via
   `ensureOrgDefaultRoles(DEFAULT_ROLE_MASK_BY_KIND)`. Each doc stores
   `permissions: Record<CrudResourceKey, number>` (bitmask per resource — `READ=1 | CREATE=2 | UPDATE=4 | DELETE=8`,
   `ALL=15`; absent resource reads as 0) and `capabilities: Record<CapabilityKey, boolean>` (absent flag reads false).

Exact defaults — source of truth: `DEFAULT_ROLE_MASK_BY_KIND` in `src/modules/permissions/constants/roleCatalog.ts`:

| Default role | permissions (per-resource bitmask) | capabilities |
|--------------|------------------------------------|--------------|
| `manager` (Manager) | venues `READ`; floors `ALL`; tables `ALL`; events `READ\|CREATE\|UPDATE`; reservations `ALL`; schedule `ALL`; staff `READ\|CREATE\|UPDATE` | `dashboard.view` ✅ · `activityLogs.view` ✅ · `floorPreview.view` ✅ · `analytics.view` ✅ · `roles.manage` ✅ |
| `hostess` (Hostess) | venues `—` (0); floors `—` (0); tables `—` (0); events `READ`; reservations `READ\|CREATE\|UPDATE`; schedule `READ\|CREATE\|UPDATE`; staff `READ` | `dashboard.view` ✅ · `activityLogs.view` ✅ · `floorPreview.view` ✅ · `analytics.view` ✕ · `roles.manage` ✕ |
| `staff` (Staff) | venues `—` (0); floors `—` (0); tables `—` (0); events `READ`; reservations `READ\|CREATE\|UPDATE`; schedule `READ\|CREATE\|UPDATE`; staff `—` (0) | `dashboard.view` ✅ · `activityLogs.view` ✅ · `floorPreview.view` ✅ · `analytics.view` ✕ · `roles.manage` ✕ |

**Scheduler (`schedule`)** covers `/operations/schedule` and is separate from `reservations`, which covers the
Reservations page. Both change the same documents, so the rules accept either one. What each action allows is listed in
[Restaurant schedule](restaurant-schedule.md#permissions). A role saved before this permission existed has no `schedule`
key: the app (`withSchedulePermission`) and the rules (`storedMask`) then use its `reservations` value, so nobody loses
access and no migration is needed. A role with Can create but not Can update there can therefore also move bookings. The key is written the next time the role is saved.

`venue_owner` is deliberately **not** a row here: it is the user-level org-admin pivot stored on `users.role`, not a
seedable role `kind`.

> **Dashboard capabilities (current):** all three seeded kinds carry **all three** original dashboard capabilities —
> `dashboard.view`, `activityLogs.view` and `floorPreview.view` (`floorPreview.view` landed 2026-10-26; the earlier
> Phase 2 change flipped Staff's `activityLogs.view` from `✕` to `✅`). The newer **`analytics.view`** capability
> (2026-11-21) is **manager-only by default** and gates `/analytics`; it does not change the three dashboard flags.
> Organizations seeded by an **earlier** build may still lack the new key — `scripts/migrate-role-bitmasks.mjs`
> backfills it additively with the same manager-only default, or a role can be re-saved here. The historical Staff
> `activityLogs.view` flip is covered by `scripts/upgrade-staff-dashboard-caps.mjs` (dry-run by default, idempotent).
> Seeded documents are **create-if-absent** — an existing role is never overwritten by a new build.
>
> **`venues.switch` retired (2026-12-12):** removed from the catalog/defaults/gates. `/venues` requires `venues` READ;
> hostess/staff (no READ) no longer reach it by default. Existing role docs may keep an inert `venues.switch` key until
> migration/backfill prunes it.

These defaults, the 11-doc catalog, and the 29-action total are asserted in
`src/modules/permissions/__tests__/constants/roleCatalog.test.ts` (exact masks per kind; 6 CRUD + 5 capability keys;
catalog ids unique/deterministic). The pre-refactor 12/8/5 flat-string permission counts are no longer part of the
model and are no longer asserted anywhere.

---

## Collections Schema

### `roles` (collection name camelCase)

| Field | Type | Notes |
|-------|------|-------|
| document id | string | Deterministic `<orgId>:<kind>` for the three seeded defaults; custom roles have an auto-generated id |
| `name` | string | Display name — editable (defaults included) |
| `description` | string | Display description |
| `kind?` | `'manager' \| 'hostess' \| 'staff'` (`RoleKind`) | Marks a seeded default — badges/stats only, zero authorization weight |
| `permissions` | `Record<CrudResourceKey, number>` | Per-resource 4-bit mask: `READ=1 \| CREATE=2 \| UPDATE=4 \| DELETE=8`, `ALL=15`; absent resource reads as 0 |
| `capabilities` | `Record<CapabilityKey, boolean>` | Per-flag enabled state; absent flag reads as false |
| `organizationId` | string | Owning org — always present, immutable on update |
| `createdBy` / `updatedBy` | `string \| null` | Actor uid |
| `createdAt` / `updatedAt` | serverTimestamp | Converted to ISO strings by `formatDocumentDates` |

### `permissions` (collection name camelCase)

| Field | Type | Notes |
|-------|------|-------|
| document id | string | Deterministic — CRUD entries use the plain resource key (`venues`, `floors`, `tables`, `events`, `reservations`, `schedule`, `staff`); capability entries use the dotted key (`dashboard.view`, …) |
| `id` | string | Redundant id stored on the document |
| `name` | string | Display name |
| `description` | string | Display description |
| `groupId` | `PermissionGroupId` | One of nine groups: `dashboard`, `venue`, `floors`, `tables`, `operations`, `reservations`, `schedule`, `staff`, `administration` |
| `groupLabel` | string | Display label of the group |
| `type` | `'crud' \| 'capability'` | Whether the entry is a CRUD resource or a capability flag |
| `resource?` / `capability?` | `CrudResourceKey` / `CapabilityKey` | Present on the matching `type` |
| `actions?` | number[] | CRUD entries carry all four action bits (`[1, 2, 4, 8]`) |
| `createdAt` / `updatedAt` | serverTimestamp | Converted to ISO strings by `formatDocumentDates` |

**Index strategy** — zero composite indexes: role reads use a single-field `where` filter on `organizationId`;
permission reads are unfiltered collection scans (12-doc catalog) sorted client-side. The Permissions tab renders from
the shipped `DEFAULT_PERMISSIONS_CATALOG` constant, so it never depends on the collection's migration state.

**`AppUser.roleId?`** — optional additive field (`string`, `src/types/firestore.ts`) and the **only** assignment
signal: `user.roleId === role.id`. It must reference an existing role document in the user's own organization
(validated by Firestore rules via `roleIdIsOrgOwned`). The legacy `AppUser.role` enum is no longer an assignment
field — it remains the coarse authorization pivot on `users.role`.

---

## Organizations and account creation

- Nobody creates their own `users` doc, an organization, or a venue without a `users` doc.
- Only `super_admin` creates and deletes organizations, reads `registrationRequests`, and reads or writes `payments`.
  For [deleting a customer](administration.md#delete-a-customer) it may also delete reservations and table locks. `super_admin` uses only
  [Administration](administration.md).
- Everyone whose account is on may create a `supportMessages` document in their own name, also after the free trial and
  during a pause. Only `super_admin` reads, changes or deletes them.
- An owner may only rename their organization, start its trial once (`trialStartedAt == request.time`), request a
  plan, with a billing period (`monthly` or `annual`), an email address and a message of at most 2000 characters, or request
  the deletion (`deletionRequestedAt == request.time`, a reason of at most 500 characters) and take that back unless it is paused. The whole team can read the organization document.
- After the free trial and during a pause the rules refuse every write of the team (`isOrgOpen()`), whatever the role. See
  [Lock](administration.md#lock).
- `can()` includes that check. The reservation rules look the role up once (`rolePermissions()`) and check the lock
  separately, to stay within 1000 evaluated expressions.

## Seed Behavior

- Triggered by `useRoleSeed` (admin roles only: `venue_owner`/`manager`/`super_admin` — `SEEDABLE_ROLES`; uid-keyed
  one-shot, retry on next mount on failure; waits while the organization is locked) — mounted app-wide
  (`RoleSeedBootstrap`, once nothing has been loading for 2 seconds, never after a logout) and on this page, where it starts at once.
- Order: `ensurePermissions` **before** `ensureOrgDefaultRoles` (roles reference permission ids).
- The rules let only a `venue_owner`, a `manager` with an organization, or a `super_admin` add catalog docs.
- `ensurePermissions` iterates the 12-doc catalog: `getDoc` → if exists, **skip** (never overwrite, no `merge`) →
  else `setDoc`. Deprecated legacy catalog docs are NOT deleted from the app at seed time (in-app deletes are
  super_admin-only in the rules — the migration script owns that cleanup).
- `ensureOrgDefaultRoles` iterates the three kinds: missing doc → `setDoc` with the canonical
  `DEFAULT_ROLE_MASK_BY_KIND` shape; existing doc in the legacy shape (flat `permissions: string[]`, or missing
  `capabilities`) → upgraded **in place** to the canonical maps; otherwise skipped untouched.
- Returns `{created}` count; the mutation invalidates `roleKeys.all` + `permissionKeys.all` so fresh queries refetch.
- On failure, the page shows a non-blocking error banner: "The role wasn’t created".
  (The seed-hook swallows failures; the page-level seed retries on the next mount.)

---

## UI States

| State | Rendering |
|-------|-----------|
| Loading (roles/permissions/users) | Header + centered spinner (`LoadingSpinner`); stat values show `—` |
| Roles query error | Centered "Unable to load the roles" |
| Empty (no roles) | Shield icon + "No roles yet" + "Default roles are seeded automatically." |
| Search with no matches | "No roles match your search." |
| Permissions search with no matches | "No permissions match your search." |
| Seed failure | Error `AppBanner` banner under the tabs |
| Mutation failure | Inline error `Typography` inside the dialog (`submitError`) with the mapped service error |
| Form validation failure | Field `helperText` + the "Select at least one permission" refinement error |
| Submitting | `LinearProgress` across the dialog top; buttons disabled; Save shows "Saving…" |

---

## Responsive Behavior

| Section | < 600px (mobile) | ≥ 600px (sm) | ≥ 900px (md) |
|---------|------------------|--------------|--------------|
| Stat cards | 2 columns (`xs: 6`), icon floats right | 2 columns | 4 columns (`md: 3`) |
| Role cards | 1 column (`xs: 12`) | 1 column, 2 from 900px (`md: 6`) | 3 columns (`lg: 4`) |
| Search | Full width | Full width | Full width |
| Bottom nav | `MobileBottomNav` rendered (fixed bottom; content padded with `MOBILE_NAV_LIFT`) | Hidden | Hidden |
| Header burger | Hidden | Hidden | Inline (drawer toggle) |

- Mobile-first via MUI `{xs | sm | md}` breakpoint objects; no `max-width` media queries, no fixed heights,
  touch targets ≥ 44px on mobile actions.

---

## Edge Cases

| Case | Handling |
|------|----------|
| Duplicate role name | Case-insensitive check excludes the role being edited; submit blocked with the dialog error "A role with this name already exists." |
| Edit the org's default Manager route (`/admin/roles/org-1:manager/edit`) | Loads the org-scoped doc by id, saves with `formToRoleUpdate` (orgId untouched), refetches on success — a venue_owner can rename/re-permission it |
| Empty name / no selection | Zod blocks submit (name rules + "Select at least one permission" refinement); field and dialog errors |
| Legacy-shaped role doc (flat `permissions: string[]` / missing `capabilities`) | Normalized at read (`normalizeRoleDoc` → empty maps) so cards/stats never crash; reconciled to canonical masks by the next seed run or the migration script |
| Stale catalog docs in Firestore (pre-migration) | Permissions tab takes its rows from the shipped catalog constants — never blank, never polluted; pruning is owned by `migrate-role-bitmasks.mjs` |
| `orgId` missing | `useRoles` disabled; no writes initiated |
| Seeds already exist | `ensure*` skips well-shaped docs (idempotent, no overwrite); legacy-shaped role docs upgraded in place |
| Unknown `:roleId` on `/admin/roles/:roleId/edit` | Redirects to `/admin/roles` (`replace`) once roles load — no edit dialog flash |
| Dialog while roles still loading on an edit route | Dialog not opened until roles resolve; loading spinner covers the transition |