# Page: Roles & Permissions

> Last verified: 2026-09-20 (organization-scoped roles refactor)

---

## Purpose

The Roles & Permissions page (`/admin/roles`) is the administrative hub for role-based access control. **Every role is
an organization-scoped document** (`roles/<orgId>:<kind>` for the seeded defaults, auto-ids for custom roles) with its
own independent id, permissions, and lifecycle. There are **no global/system roles**: Manager, Hostess, and Staff are
seeded **per organization** as independent copies, so editing one company's Manager can never touch another's.

The page owns the **idempotent seed** of the global 15-permission catalog and the organization's default roles on the
first authenticated render, and provides full CRUD for the organization's roles (create / edit / delete) — including
**renaming and re-permissioning the seeded defaults**.

> **Definitions managed here; assignment and enforcement elsewhere.** The page manages role *definitions*.
> Assignment happens on the Staff page (`AppUser.roleId`), and **Firestore security rules enforce the org boundary +
> venue_owner/manager capabilities server-side** (see `.ai/architecture/permissions-matrix.md` and
> `docs/security/roles-refactor.md`). In-app UI gating by individual permission ids is still future work.

---

## Route

| Property   | Value                                                                                 |
|------------|---------------------------------------------------------------------------------------|
| **URL**    | `/admin/roles`; dialogs also mount at `/admin/roles/add` and `/admin/roles/:roleId/edit` (same page element — the route decides the dialog state) |
| **Guard**  | `AuthorizationGuard` + `DashboardGuard` (venue-existence gate first: `hasVenues === null` → spinner, or ErrorState + retry on first-run query failure; then requires venue context; bounces to `/onboarding` when venue is missing and onboarding incomplete) |
| **Layout** | `DashboardLayout` (same as all authenticated routes)                                  |
| **Phase**  | 4 (admin permissions)                                                                 |
| **Nav**    | Dashboard drawer → Administration → **Roles & Permissions** |

### URL-driven dialogs

The role form dialog is **route-driven**, not local state: the active URL decides whether it opens and in which mode.

- `/admin/roles` → base view, no dialog.
- `/admin/roles/add` → create-role dialog (`Create Custom Role`, blank form).
- `/admin/roles/:roleId/edit` → edit dialog pre-filled for that role. `:roleId` is the org-scoped document id, e.g.
  `/admin/roles/org-1:manager/edit` for organization 1's seeded Manager. **Default roles are fully editable** — the
  name field is open in every mode and the same Save flow applies (a `venue_owner` loading `/admin/roles/manager/edit`
  can rename and re-permission the org's Manager without touching any other org).
- Closing the dialog (close icon / Cancel / Escape) or succeeding (save / delete) navigates to `/admin/roles` **with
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

- **`useRoles(orgId)`** — fetches the **only** role query shape in the app: a single-field `where` on
  `organizationId == orgId`. Default and custom roles come back in one list. No composite index required.
- **`usePermissions()`** — fetches the whole `permissions` collection and sorts by id with `localeCompare`
  (client-side; no `orderBy`, so no composite index).
- **`useRoleSeed()`** — runs **once per mount** (ref guard) after auth init. Seeding order is **permissions first,
  then the org's default roles** (they reference permission ids). Both `ensure*` functions are **create-if-absent**:
  existing documents are NEVER overwritten and no `merge` is used, so re-runs are no-ops.
  Default-role ids are deterministic — `defaultRoleDocId(orgId, kind)` = `` `${orgId}:${kind}` `` — with
  `type: 'custom'`, `organizationId: orgId` and a `kind` marker (`'manager' | 'hostess' | 'staff'`) used for
  badges/stats only (no authorization weight). The same seeding also runs from the onboarding flow
  (`createOwnerUser` success path) and `useEnsureOwnerDoc`, so a fresh organization always converges on its own
  Manager / Hostess / Staff copies.
- **Mutations** — `useCreateRole` / `useUpdateRole` / `useDeleteRole` invalidate `roleKeys.all` (and the org-scoped
  list) on success; the page refetches automatically. `useUpdateRole` never mutates `organizationId` (immutable both
  client-side and in rules).
- **Assigned-user counts** — derived client-side from the org's users query via
  `user.roleId === role.id` (the **only** assignment predicate — see `roleStats.ts`). The legacy `AppUser.role` enum
  is no longer an assignment signal; it remains the coarse rules pivot (`venue_owner | manager | hostess | staff`)
  for authorization.

### Module Structure (Actual)

```
src/modules/permissions/
├── constants/roleCatalog.ts        # DEFAULT_ROLE_KINDS, DEFAULT_ROLE_KIND_LABELS, defaultRoleDocId(),
│                                   # PERMISSION_GROUPS, DEFAULT_PERMISSIONS_CATALOG (15),
│                                   # DEFAULT_ORG_ROLE_DEFINITIONS (manager=12, hostess=8, staff=5)
├── types.ts                        # Module prop/return types (re-exports RoleFormValues)
├── forms/roleFormSchema.ts         # Zod 4 schema + DEFAULT_ROLE_FORM_VALUES
├── hooks/
│   ├── useRoleSeed.ts              # Seed orchestration (permissions → org defaults, once)
│   ├── useRoleForm.ts              # RHF + zodResolver wiring for the role dialog
│   └── usePermissionsCrud.ts       # Dialog state + create/update/delete orchestrator
├── utils/
│   ├── roleMapper.ts               # roleToFormValues / formToRoleInput / formToRoleUpdate
│   └── roleStats.ts                # countRoleAssignments / deriveRoleStats / filter helpers
├── styles/PermissionsPage.styles.ts# StatCardTile, SectionCard, searchFieldSx
├── components/                     # StatCards, Tabs, RolesSearch, RoleCard, PermissionGroupCard,
│                                   # RoleFormDialog, DeleteRoleDialog, PermissionCatalogTab
├── pages/PermissionsPage.tsx       # Page shell + wiring
└── index.ts                        # Barrel (exports PermissionsPage)
```

---

## Layout

Shared page shell components from `@modules/app/components` (no per-page inline shell):

```
PageShell (flex column, height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}, overflow hidden)
├── PageHeader (flexShrink:0, Container maxWidth='lg' pt fallback pair)
│   └── title row (back arrow + "Roles & Permissions" + burger xs-hidden/md-inline) → helper → Divider → tools
├── PageScrollArea (flex:1, overflowY:auto) — pb {xs: MOBILE_NAV_LIFT, md: 0}, fallback 80px
└── MobileBottomNav (sibling, rendered only when isMobile)
```

- **Title:** "Roles & Permissions" (`h4`, `fontWeight=700`, `fontSize: {xs: '1.35rem', md: '1.75rem'}`)
- **Back arrow:** left of title, `navigate(-1)` (`onBack` prop)
- **Helper text:** "Manage user roles and permissions." — `body1`, `rgba(255, 255, 255, 0.25)` (`helper` prop)
- **Header rhythm (from PageHeader):** title mb 5px → helper mb 5px → divider mb 10px (canonical list-page pattern)
- **Burger icon** (`MenuOutlined`): visible on desktop only (`display: {xs: 'none', md: 'inline-flex'}`),
  `onToggleDrawer` prop triggers the drawer toggle
- **Header container:** `Container maxWidth='lg'` with pt fallback pair
  `[{pt: {xs: 2, md: 3}}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]`; no bottom padding
- **Tools row (`tools` prop):** rendered below the divider, inside the same Container — `PermissionsStatCards`
  (4 stat cards). Role search + Add Role button live in the scroll area below, not the header
- **Scroll area:** `PageScrollArea` (`flex: 1`, `overflowY: 'auto'`) with bottom reserve
  `pb: {xs: MOBILE_NAV_LIFT, md: 0}` (plain `80px` fallback declaration emitted first) so content clears the
  `MobileBottomNav` sibling on mobile
- **Bottom nav reserve:** `MOBILE_NAV_LIFT` from `@utils/layout/constants` =
  `max(80px, calc(64px + env(safe-area-inset-bottom)))`, fallback `80px`
- **Bottom nav:** `MobileBottomNav` rendered as a sibling only when `isMobile`; "menu" entry wired to `toggleDrawer`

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
   - Toolbar: role search (dual-field: full width mobile / 300px desktop) + **Add Role** button.
   - **Role cards** grid — icon chip (per-role accent + icon), **DEFAULT**/CUSTOM badge (a `kind` marker on the
     document drives the DEFAULT badge + kind label "Manager/Hostess/Staff"; roles without `kind` show CUSTOM /
     "Custom Role"), name, description (2-line clamp), `N of M permissions`, assigned-user count. Whole card opens
     the edit dialog.
5. **Permissions tab** — read-only catalog grouped by `PERMISSION_GROUPS` (Dashboard, Venue, Reservations, Staff);
   each row shows name, description, monospace permission id. Falls back to the shipped
   `DEFAULT_PERMISSIONS_CATALOG` when Firestore has not seeded yet (never blank).
6. **RoleFormDialog** — create/edit role: name, description, permission group checkboxes (master checkbox with
   indeterminate state per group, `N / M` counter per group, live `N selected` header counter). **The name field is
   editable in EVERY mode** — there are no locked system roles anymore. Edit mode shows the same **Save** flow for
   defaults and customs. v3 dialog design (2026-09-13): glass 20px-radius paper that is near-full-width on mobile
   with 16px viewport-capped margins instead of `fullScreen`; fields styled with the shared `dialogFieldSx` token set
   with name placeholder "Enter role name" and description `minRows={3}`, placeholder "Describe this role...".
   Header = circular tinted icon tile (`GroupsRounded`, 48px) + live blue `N selected` counter chip
   (`aria-live='polite'`). The dedicated scroll region (`permissions-scroll`) — the only scrolling area — holds a
   **single-column** `Stack` of collapsible group cards (`PermissionGroupCard`): colored tinted icon containers,
   group-colored checkboxes, and an `ExpandMoreRounded` chevron that rotates on expand (`aria-expanded` /
   `aria-controls`), with `overflowX: 'hidden'` on the scroll region so cards never overflow horizontally. Groups
   default **collapsed** in create mode and **auto-expand** in edit mode when the group has any selected permission.
   Footer follows the house action-row pattern: one `Box` row with `size='small'` `fullWidth` buttons and **no
   icons**, ordered Cancel → Delete (edit mode only) → submit. Edit submit label is **Save**;
   create submit label is **Create Role**. (The old system-role **Reset** affordance and `ResetRoleDialog` were
   removed with the system-role model.)
7. **DeleteRoleDialog** — four computation modes (see business rules): `checking`, `unavailable`, `assigned`,
   `self`, then `confirm`. Delete is available for edit-mode roles (defaults included — a venue_owner can delete
   even the seeded Manager); **managers cannot delete — the Firestore rules reject the write** (see matrix).
8. **ErrorDialog** — surfaces mutation failures (create/update/delete, including manager delete denials).

---

## Business Rules

### Organization-scoped roles (all roles)

| Rule | Enforcement |
|------|-------------|
| Every role has exactly one owning org | `organizationId` set on every document; reads/list queries filter on it; rules compare it to the caller's org |
| Same name may exist independently in many orgs | Default ids are org-namespaced (`<orgId>:<kind>`); custom ids are auto-generated; org-scoped queries never cross boundaries |
| `organizationId` immutable on update | `formToRoleUpdate` never emits it + rules require `request.resource.data.organizationId == resource.data.organizationId` |
| `type` immutable on update | Rules require `request.resource.data.type == resource.data.type` (`'custom'` is the only type) |
| Defaults are org-owned, not global | Manager/Hostess/Staff seeded per org with `type: 'custom'`, `organizationId: orgId`, `kind` marker for badges/stats only |
| `venue_owner` is not a role document | Stays on `users.role` as the org-admin pivot; rules give it full role admin in its own org |

### Who can do what (enforced by rules — see `scripts/rules-tests/roles-rules.test.mjs`)

| Capability | venue_owner (own org) | manager | hostess / staff |
|------------|:---:|:---:|:---:|
| Read / list roles (own org) | ✅ | ✅ | ✅ |
| Create role (own org, type custom) | ✅ | ✅ | ❌ |
| Edit role (rename, re-permission) | ✅ | ✅ | ❌ |
| Delete any role (incl. seed defaults) | ✅ | ❌ | ❌ |

- Role **reads** are open to any authenticated member of the org; **writes** are gated by the caller's `users.role`
  pivot. Cross-org reads/writes are denied everywhere, and assigning a `roleId` (Staff page) that is dangling or
  references another org is denied by `roleIdIsOrgOwned()`.

### Delete dialog states

| State | Condition |
|-------|-----------|
| `checking` | Assigned-users query still pending — confirm disabled (TOCTOU guard) |
| `unavailable` | Assigned-users query failed — confirm disabled |
| `self` | The current user holds the role — "You are currently assigned to this role. Switch to another role before deleting it." |
| `assigned` | `countRoleAssignments(users, role) > 0` — `"<name>" is assigned to N users.` |
| `confirm` | Unassigned + not self → `useDeleteRole` → `deleteDoc` |

### Validation (Zod 4, `roleFormSchema`)

| Field | Rule |
|-------|------|
| `name` | Required; trimmed; 1–50 chars; charset `^[A-Za-z0-9][A-Za-z0-9 _\-&'()]*$` (starts alphanumeric, then letters/digits/spaces/`_ - & ' ( )`) |
| `description` | Optional; trimmed; ≤ 200 chars |
| `permissionIds` | Non-empty array (min 1) |

- **Name uniqueness** — case-insensitive duplicate check against the visible roles (the org's own roles only),
  **excluding the role being edited** (`role.id !== editTarget?.id`). Duplicate → inline form error "A role with this
  name already exists."
- Form uses **React Hook Form + `zodResolver`**, `noValidate` on the form (validate on submit only), server errors
  via inline error text (`submitError`).

---

## Default Role Definitions (authoritative catalog)

Seeded per organization via `ensureOrgDefaultRoles(DEFAULT_ORG_ROLE_DEFINITIONS)` at deterministic ids
`<orgId>:manager`, `<orgId>:hostess`, `<orgId>:staff` — 15 permissions total in the global catalog (all ids below are
stable Firestore permission ids from `DEFAULT_PERMISSIONS_CATALOG`):

| Default role | Permission count | Permission ids |
|--------------|------------------|----------------|
| `manager` (Manager) | **12** | `dashboard.view`, `activityLogs.view`, `guests.securityNotes.view`, `tables.manage`, `reservations.view`, `reservations.create`, `reservations.edit`, `reservations.cancel`, `staff.view`, `staff.create`, `staff.update`, `staff.delete` (all 15 minus `venues.manage`, `venues.switch`, `floors.manage`) |
| `hostess` (Hostess) | **8** | `dashboard.view`, `activityLogs.view`, `guests.securityNotes.view`, `staff.view`, `reservations.view`, `reservations.create`, `reservations.edit`, `reservations.cancel` |
| `staff` (Staff) | **5** | `dashboard.view`, `reservations.view`, `reservations.create`, `reservations.edit`, `reservations.cancel` |

These counts (12/8/5) are asserted in `src/modules/permissions/__tests__/constants/roleCatalog.test.ts`.

---

## Collections Schema

### `roles` (collection name camelCase)

| Field | Type | Notes |
|-------|------|-------|
| document id | string | Default roles: deterministic `<orgId>:<kind>`; custom roles: auto-generated (no `id` field stored) |
| `name` | string | Display name — editable for any role (defaults included) |
| `description` | string | Display description |
| `type` | `'custom'` | The only valid type (system roles removed). Immutable on update |
| `kind?` | `'manager' \| 'hostess' \| 'staff'` (`RoleKind`) | Marks a seeded default — badges/stats only, zero authorization weight |
| `permissions` | string[] | Permission ids from the global catalog |
| `organizationId` | string | Owning org — always present, immutable on update |
| `createdBy` / `updatedBy` | `string \| null` | Actor uid |
| `createdAt` / `updatedAt` | serverTimestamp | Converted to ISO strings by `formatDocumentDates` |

### `permissions` (collection name camelCase)

| Field | Type | Notes |
|-------|------|-------|
| document id | string | Deterministic id (`dashboard.view`, …) |
| `id` | string | Redundant id stored on the document |
| `name` | string | Display name |
| `description` | string | Display description |
| `groupId` | `'dashboard' \| 'venue' \| 'reservations' \| 'staff'` | `PermissionGroupId` |
| `groupLabel` | string | Display label of the group |
| `createdAt` / `updatedAt` | serverTimestamp | Converted to ISO strings by `formatDocumentDates` |

**Index strategy** — zero composite indexes: role reads use a single-field `where` filter on `organizationId`;
permission reads are unfiltered collection scans (15 docs) sorted client-side.

**`AppUser.roleId?`** — optional additive field (`string`, `src/types/firestore.ts`) and the **only** assignment
signal: `user.roleId === role.id`. It must reference an existing role document in the user's own organization
(validated by Firestore rules via `roleIdIsOrgOwned`). The legacy `AppUser.role` enum is no longer an assignment
field — it remains the coarse authorization pivot on `users.role`.

---

## Seed Behavior

- Triggered by `useRoleSeed` on the first authenticated render (once per mount), and by the onboarding flow:
  `createOwnerUser` seeds the org's default roles on success, and `useEnsureOwnerDoc` seeds them after the owner
  identity doc is created — so a fresh org always has its Manager/Hostess/Staff before `/admin/roles` is reachable.
- Order: `ensurePermissions` **before** `ensureOrgDefaultRoles` (roles reference permission ids).
- Each `ensure*` iterates the catalog: `getDoc` → if exists, **skip** (never overwrite, no merge) → else `setDoc`.
- Returns `{created}` count; the mutation invalidates `roleKeys.all` + `permissionKeys.all` so fresh queries refetch.
- On failure, the page shows a non-blocking error banner: "Failed to seed default roles and permissions: …".
  (The seed-hook swallows failures; the page-level seed retries on the next visit.)

---

## UI States

| State | Rendering |
|-------|-----------|
| Loading (roles/permissions/users) | `CircularProgress` (40px) centered under the tabs; stat values show `—`; Add Role disabled |
| Roles query error | Centered "Failed to load roles and permissions. Please try again later." |
| Empty (no roles) | Shield icon + "No roles yet" + "Create your first role to manage venue access." |
| Search with no matches | "No roles match your search." |
| Permissions search with no matches | "No permissions match your search." |
| Seed failure | Error `Alert` banner under the tabs |
| Mutation failure (create/update/delete) | Shared `ErrorDialog` with the mapped service error |
| Form validation failure | Field `helperText` + permission min-1 inline error |
| Submitting / deleting | `LinearProgress` across the dialog top; buttons disabled; Save shows "Creating…"/"Saving…", Delete shows "Deleting…" |

---

## Responsive Behavior

| Section | < 600px (mobile) | ≥ 600px (sm) | ≥ 900px (md) |
|---------|------------------|--------------|--------------|
| Stat cards | 2 columns (`xs: 6`), icon floats right | 2 columns | 4 columns (`md: 3`) |
| Role cards | 1 column (`xs: 12`) | 2 columns (`sm: 6`) | 3 columns (`lg: 4`) |
| Search | Full width | Fixed 300px | Fixed 300px |
| Add Role | Full-width stretch, 44px min-height | Auto, 42px | Auto |
| Bottom nav | `MobileBottomNav` rendered (fixed bottom; content padded with `MOBILE_NAV_LIFT`) | Hidden | Hidden |
| Header burger | Hidden | Hidden | Inline (drawer toggle) |

- Mobile-first via MUI `{xs | sm | md}` breakpoint objects; no `max-width` media queries, no fixed heights,
  touch targets ≥ 44px on mobile actions.

---

## Edge Cases

| Case | Handling |
|------|----------|
| Duplicate role name | Case-insensitive check excludes the role being edited; inline error, no mutation |
| Delete a role assigned to users | Dialog shows `assigned` mode with count; confirm disabled |
| Delete own role | Dialog shows `self` mode; confirm disabled |
| Manager tries to delete | Rules deny the write regardless of UI state — surfaced via `ErrorDialog` |
| Edit the org's default Manager route (`/admin/roles/org-1:manager/edit`) | Loads the org-scoped doc by id, saves with `formToRoleUpdate` (orgId untouched), refetches on success — a venue_owner can rename/re-permission it |
| Empty name / no permissions | Zod blocks submit; inline errors |
| Permissions not seeded yet | Catalog tab falls back to `DEFAULT_PERMISSIONS_CATALOG` |
| `orgId` missing | `useRoles` disabled; create submit bails silently (no org) — UI button still disabled while loading |
| Seeds already exist | `ensure*` skips existing docs (idempotent, no overwrite) |
| Unknown `:roleId` on `/admin/roles/:roleId/edit` | Redirects to `/admin/roles` (`replace`) once roles load — no edit dialog, no create-form flash |
| Dialog while roles still loading on an edit route | Dialog not opened until roles resolve; loading spinner covers the transition |