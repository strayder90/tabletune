# Page: Roles & Permissions

> Last verified: 2026-09-13

---

## Purpose

The Roles & Permissions page (`/admin/roles`) is the administrative hub for role-based access control. It lets
venue admins view and manage the **system role catalog** (4 fixed roles seeded by Tabletune) and create, edit, and
delete **custom roles** scoped to their organization. It also shows the read-only **global permission catalog**
(15 permissions) that roles reference.

The page owns the **seed** of the two global catalogs (`roles` + `permissions` collections) on first authenticated
render, so every client converges on the same default data idempotently.

> **Definitions only — no enforcement.** The page seeds and manages the role/permission catalogs, but nothing here
> gates routes, UI actions, or Firestore reads. In-app permission enforcement (and Firestore-rule enforcement) is
> still future work — see `.ai/architecture/permissions-matrix.md`.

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
- `/admin/roles/:roleId/edit` → edit dialog pre-filled for that role (`Edit Role`; system roles lock the name, show Reset; custom roles show Delete).
- Closing the dialog (close icon / Cancel / Escape) or succeeding (save / delete / reset) navigates to `/admin/roles` **with `replace`** — browser Back restores the page rather than reopening the dialog. The widget Back arrow calls `navigate(-1)` (plain browser history).
- An unknown `:roleId` on the edit route redirects to `/admin/roles` (`replace`) as soon as roles load — no edit dialog, no create-form flash.

The dialog exit animation is preserved because the edit target survives while the route change tears the dialog down.

---

## Data Flow

```
Firestore (roles, permissions)
  ├─ getRolesByOrganization(orgId)  ← useRoles(orgId)          (system first, then custom)
  ├─ getPermissions()               ← usePermissions()          (whole catalog, client-sorted)
  ├─ getUsersByOrganization(orgId)  ← useUsersByOrganization()  (assigned-user counts)
  └─ useRoleSeed()  →  ensurePermissions(DEFAULT_PERMISSIONS_CATALOG)
                   →  ensureSystemRoles(SYSTEM_ROLE_CATALOG)   (permissions BEFORE roles)
                   →  invalidate roleKeys.all + permissionKeys.all
```

- **`useRoles(orgId)`** — merges the system catalog and the org's custom roles via `getRolesByOrganization`: two
  **single-field `where` queries** (`type == 'system'`, `organizationId == orgId`). No composite index required.
- **`usePermissions()`** — fetches the whole `permissions` collection and sorts by id with `localeCompare`
  (client-side; no `orderBy`, so no composite index).
- **`useRoleSeed()`** — runs **once per mount** (ref guard) after auth init. Seeding order is
  **permissions first, then system roles** (system roles reference permission ids). Both `ensure*` functions are
  **create-if-absent**: existing documents are NEVER overwritten and no `merge` is used, so re-runs are no-ops.
- **Mutations** — `useCreateRole` / `useUpdateRole` / `useDeleteRole` invalidate `roleKeys.all` (+ org list on
  create) on success; the page refetches automatically.
- **Assigned-user counts** — derived client-side from the users query:
  - system role → `user.role === role.id`
  - custom role → `user.roleId === role.id` (additive `AppUser.roleId` field)

### Module Structure (Actual)

```
src/modules/permissions/
├── constants/roleCatalog.ts        # SYSTEM_ROLE_IDS, PERMISSION_GROUPS, DEFAULT_PERMISSIONS_CATALOG (15), SYSTEM_ROLE_CATALOG (4)
├── types.ts                        # Module prop/return types (re-exports RoleFormValues)
├── forms/roleFormSchema.ts         # Zod 4 schema + DEFAULT_ROLE_FORM_VALUES
├── hooks/
│   ├── useRoleSeed.ts              # Seed orchestration (permissions → roles, once)
│   ├── useRoleForm.ts              # RHF + zodResolver wiring for the role dialog
│   └── usePermissionsCrud.ts       # Dialog state + create/update/delete/reset orchestrator
├── utils/
│   ├── roleMapper.ts               # roleToFormValues / formToRoleInput / formToRoleUpdate
│   └── roleStats.ts                # countRoleAssignments / deriveRoleStats / filter helpers
├── styles/PermissionsPage.styles.ts# StatCardTile, SectionCard, searchFieldSx
├── components/                     # StatCards, Tabs, RolesSearch, RoleCard, PermissionGroupCard,
│                                   # RoleFormDialog, DeleteRoleDialog, ResetRoleDialog, PermissionCatalogTab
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
2. **Stat cards** (4, non-interactive): **Total Roles**, **System Roles**, **Custom Roles**, **Permissions**.
   Accent left bar + tinted icon chip, mirroring the dashboard stat card pattern.
3. **Tabs** — **Roles** | **Permissions** (scrollable, compact 36px, mirrors ReservationTabs).
4. **Roles tab**:
   - Toolbar: role search (dual-field: full width mobile / 300px desktop) + **Add Role** button.
   - **Role cards** grid — icon chip (per-role accent + icon), SYSTEM/CUSTOM badge, name, description
     (2-line clamp), `N of M permissions`, assigned-user count. Whole card opens the edit dialog.
5. **Permissions tab** — read-only catalog grouped by `PERMISSION_GROUPS` (Dashboard, Venue, Reservations, Staff);
   each row shows name, description, monospace permission id. Falls back to the shipped
   `DEFAULT_PERMISSIONS_CATALOG` when Firestore has not seeded yet (never blank).
6. **RoleFormDialog** — create/edit role: name, description, permission group checkboxes (master checkbox with
   indeterminate state per group, `N / M` counter per group, live `N selected` header counter). Edit of a **system**
   role locks the name field and shows **Reset**; edit of a **custom** role shows **Delete**. Save is
   disabled until dirty in edit mode. v3 dialog design (2026-09-13): glass 20px-radius paper that is near-full-width
   on mobile with 16px viewport-capped margins instead of `fullScreen`; fields styled with the shared `dialogFieldSx`
   token set with name placeholder "Enter role name" and description `minRows={3}`, placeholder "Describe this role...".
   Header = circular tinted icon tile (`GroupsRounded`, 48px) + live blue `N selected` counter chip
   (`aria-live='polite'`). The dedicated scroll region (`permissions-scroll`) — the only scrolling area — holds a
   **single-column** `Stack` of collapsible group cards (`PermissionGroupCard`): colored tinted icon containers,
   group-colored checkboxes, and an `ExpandMoreRounded` chevron that rotates on expand (`aria-expanded` /
   `aria-controls`), with `overflowX: 'hidden'` on the scroll region so cards never overflow horizontally. Groups
   default **collapsed** in create mode and **auto-expand** in edit mode when the group has any selected permission.
   Footer follows the house action-row pattern: one `Box` row with `size='small'` `fullWidth` buttons and **no
   icons**, ordered Cancel → Delete (custom) / Reset (system) → submit. Edit submit label is **Save**;
   create submit label is **Create Role**.
7. **DeleteRoleDialog** — three modes (see business rules): `confirm`, `assigned`, `self`.
8. **ResetRoleDialog** — confirmation for restoring a system role's catalog-default permissions.
9. **ErrorDialog** — surfaces mutation failures (delete/reset).

---

## Business Rules

### System roles (protected)

| Rule | Enforcement |
|------|-------------|
| System roles cannot be deleted | No delete affordance anywhere in the UI for `type === 'system'` |
| System role names are locked | Name field disabled when editing a system role; `formToRoleUpdate(..., {includeName: false})` never persists a name for system roles |
| System roles can be reset | **Reset** rewrites `permissions` from `SYSTEM_ROLE_CATALOG` for that role id |
| System roles are global | `organizationId: null`, seeded with deterministic ids (`venue_owner`, `manager`, `hostess`, `staff`) |

### Custom roles

| Rule | Enforcement |
|------|-------------|
| Create | `type: 'custom'`, `organizationId` = current user's org, auto-generated Firestore doc id |
| Delete allowed only when unassigned | Blocked when `countRoleAssignments(users, role) > 0` → dialog mode `assigned` (confirm disabled) |
| Delete blocked for own role | Blocked when the current user holds the role → dialog mode `self` (confirm disabled) |
| Delete confirm | `confirm` mode → `useDeleteRole` → `deleteDoc` |

### Validation (Zod 4, `roleFormSchema`)

| Field | Rule |
|-------|------|
| `name` | Required; trimmed; 1–50 chars; charset `^[A-Za-z0-9][A-Za-z0-9 _\-&'()]*$` (starts alphanumeric, then letters/digits/spaces/`_ - & ' ( )`) |
| `description` | Optional; trimmed; ≤ 200 chars |
| `permissionIds` | Non-empty array (min 1) |

- **Name uniqueness** — case-insensitive duplicate check against the visible roles, **excluding the role being
  edited** (`role.id !== editTarget?.id`). Duplicate → inline form error "A role with this name already exists."
- Form uses **React Hook Form + `zodResolver`**, `noValidate` on the form (validate on submit only), server errors
  via inline error text (`submitError`).

---

## System Role Defaults (authoritative catalog)

Seeded via `ensureSystemRoles(SYSTEM_ROLE_CATALOG)` — 15 permissions total (all ids below are stable Firestore
permission ids from `DEFAULT_PERMISSIONS_CATALOG`):

| System role | Permission count | Permission ids |
|-------------|------------------|----------------|
| `venue_owner` (Venue Owner) | **15** | `dashboard.view`, `activityLogs.view`, `guests.securityNotes.view`, `venues.manage`, `venues.switch`, `floors.manage`, `tables.manage`, `reservations.view`, `reservations.create`, `reservations.edit`, `reservations.cancel`, `staff.view`, `staff.create`, `staff.update`, `staff.delete` |
| `manager` (Manager) | **12** | All 15 minus `venues.manage`, `venues.switch`, `floors.manage` → `dashboard.view`, `activityLogs.view`, `guests.securityNotes.view`, `tables.manage`, `reservations.view`, `reservations.create`, `reservations.edit`, `reservations.cancel`, `staff.view`, `staff.create`, `staff.update`, `staff.delete` |
| `hostess` (Hostess) | **8** | `dashboard.view`, `activityLogs.view`, `guests.securityNotes.view`, `staff.view`, `reservations.view`, `reservations.create`, `reservations.edit`, `reservations.cancel` |
| `staff` (Staff) | **5** | `dashboard.view`, `reservations.view`, `reservations.create`, `reservations.edit`, `reservations.cancel` |

These counts (15/12/8/5) are asserted in `src/modules/permissions/__tests__/constants/roleCatalog.test.ts`.

---

## Collections Schema

### `roles` (collection name camelCase)

| Field | Type | Notes |
|-------|------|-------|
| document id | string | System: deterministic id (`venue_owner`, …). Custom: auto-generated |
| `id` | string | Redundant id stored on seeded system-role docs; custom roles use the doc id only |
| `name` | string | Display name |
| `description` | string | Display description |
| `type` | `'system' \| 'custom'` | Drives protections + assignment predicate |
| `permissions` | string[] | Permission ids |
| `organizationId` | `string \| null` | `null` for system roles |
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

**Index strategy** — zero composite indexes: role reads use single-field `where` filters; permission reads are
unfiltered collection scans (15 docs) sorted client-side.

**`AppUser.roleId?`** — optional additive field (`string`, `src/types/firestore.ts`) that assigns a user to a **custom**
role. System roles keep using the legacy `AppUser.role` field; the assignment predicate treats the two as mutually
exclusive (`role.type === 'system' ? user.role === role.id : user.roleId === role.id`).

---

## Seed Behavior

- Triggered by `useRoleSeed` on the first authenticated render (once per mount).
- Order: `ensurePermissions` **before** `ensureSystemRoles`.
- Each `ensure*` iterates the catalog: `getDoc` → if exists, **skip** (never overwrite, no merge) → else `setDoc`.
- Returns `{created}` count; the mutation invalidates `roleKeys.all` + `permissionKeys.all` so fresh queries refetch.
- On failure, the page shows a non-blocking error banner: "Failed to seed default roles and permissions: …".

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
| Mutation failure (delete/reset) | Shared `ErrorDialog` with the mapped service error |
| Form validation failure | Field `helperText` + permission min-1 inline error |
| Submitting / deleting | `LinearProgress` across the dialog top; buttons disabled; Save shows "Creating…"/"Saving…", Delete shows "Deleting…", Reset shows "Resetting…" |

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
| Edit system role | Name disabled; Reset present; Save disabled until dirty |
| Empty name / no permissions | Zod blocks submit; inline errors |
| Permissions not seeded yet | Catalog tab falls back to `DEFAULT_PERMISSIONS_CATALOG` |
| `orgId` missing | `useRoles` disabled; create submit bails silently (no org) — UI button still disabled while loading |
| Seeds already exist | `ensure*` skips existing docs (idempotent, no overwrite) |
| Unknown `:roleId` on `/admin/roles/:roleId/edit` | Redirects to `/admin/roles` (`replace`) once roles load — no edit dialog, no create-form flash |
| Dialog while roles still loading on an edit route | Dialog not opened until roles resolve; loading spinner covers the transition |
