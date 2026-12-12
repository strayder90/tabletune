# Feature: ADD ROLE — Custom Role Creation (Roles & Permissions)

> ⛔ **STATUS: REMOVED — blueprint only. Do NOT re-implement unless the user explicitly asks.**
>
> The "Add Role" button and its create-role dialog were **removed from the codebase** on 2026-09-21 (commit
> `064964d`, "feat(permissions): bitmask CRUD roles refactor (model, catalog, services, UI)", Task 7). The roles
> model is intentionally **fixed at three per-organization defaults (Manager / Hostess / Staff) with
> permission-edit only**, and arbitrary custom-role creation is deliberately blocked at the Firestore rules layer.
> This document exists to **preserve the removed feature's full design** so a future "re-implement it" request can
> be executed instantly — and correctly against the CURRENT bitmask model. **Nothing in the code needs to be
> reverted; this blueprint is architectural reference only.**

> Last verified: 2026-09-23

## Purpose

Custom role creation on the Roles & Permissions page: a venue admin clicks **"Add Role"**, a **Create New Role**
dialog opens with a blank form, and submitting writes a new **organization-owned custom role document** (no `kind`
marker, distinct from the three seeded defaults) with a custom permission set.

Why this doc exists:

- The user previously asked an agent to **remove** the Add Role button + create dialog. That removal shipped as part
  the bitmask CRUD refactor (`064964d`, 2026-09-21) — specifically Task 7 of
  `docs/security/2026-09-21-roles-permissions-bitmask-refactor.md` ("No custom/create/delete/duplicate for org
  users — permission-edit only").
- The removal is **permanent by design** — the current model fixes role *definitions* to the three org-scoped
  defaults with edit-only permissions. Custom-role creation now exists **only as a documented blueprint** (this
  file). There is no dangling UI, no orphaned code, and nothing to revert.
- If the user later says "re-implement Add Role", this document is the single source of truth: what it looked like
  at its last good state (`ff4af30`), the service/hook/UI wiring that was removed, the **bitmask-model
  adaptation required** (the old code does NOT match the current model — see the CRITICAL pitfall below), the
  security-rules relaxation required, the deploy steps, and the test requirements.

## Route

- **URL (removed):** `/admin/roles/add` — same `PermissionsPage` element as the base route; the route decides the
  dialog state (create dialog with a blank form). `/admin/roles/:roleId/edit` opens the pre-filled edit dialog.
- **Current routes** (`src/modules/routes.tsx`, lines 109–110) — the `/add` entry was removed:
  ```
  {path: 'admin/roles', element: <PermissionsPage />},
  {path: 'admin/roles/:roleId/edit', element: <PermissionsPage />},
  ```
- **URL-driven behavior (as it existed):** closing the dialog (close icon / Cancel / Escape) or succeeding
  navigates to `/admin/roles` **with `replace`** — browser Back restores the page instead of reopening the dialog.
  An unknown edit `:roleId` redirects to `/admin/roles` (`replace`) once roles load, so no create-form flash is
  possible on a bad edit route. The Add button was also wired to `crud.openCreateForm()` so the create dialog
  could be opened both URL-drive and via direct local-state call.

## User

Organization administrators — `venue_owner` and `manager` — operating **inside their own organization** (the
org boundary is enforced server-side by Firestore rules). Hostess/staff members never saw functional entry points:
the button was present in the UI but the rules rejected their writes.

## Gate

- **Rules gate (old, `ff4af30`):** create allowed when
  `request.resource.data.type == 'custom' && request.resource.data.organizationId == getUserOrgId() &&
  roleIn(['venue_owner', 'manager'])` — i.e. org admins could create custom roles inside their own org.
- **Current rules gate (2026-09-23):** create is the org-default **seed path only** —
  `request.resource.data.kind in ['manager','hostess','staff'] && organizationId == getUserOrgId() &&
  roleIn(['venue_owner','manager'])`. Arbitrary custom-role creation is blocked at the rule layer. Delete is
  `isSuperAdmin()` only. See [Security Rules Implications](#security-rules-implications-critical) below.
- **UI gate:** the Add Role button was **disabled while roles / permissions / users are loading** (permissions
  page UI-states table), preventing a create attempt before the org-scoped role list (and its duplicate-name
  basis) resolves.

## Data Flow

### OLD flow (as built at `ff4af30` — flat-permission model, removed unmodified)

```
PermissionsPage toolbar: [Add Role] click
  → navigate('/admin/roles/add')                    (route decides dialog state)
  → crud.openCreateForm()                           (setFormError null, setEditTarget null, setIsFormOpen true)
  → RoleFormDialog (create mode, blank form)
  → usePermissionsCrud.handleSubmit(create branch)
  → formToRoleInput(values, orgId, userId)          (trims name/description; permissions: [...values.permissionIds])
  → useCreateRole().mutate(input)
  → services/roles.createRole(data)                 (auto doc id; setDoc { ...data, type:'custom',
                                                     createdBy: data.createdBy ?? null, createdAt/updatedAt: serverTimestamp })
  → onSuccess: invalidate roleKeys.byOrganization(orgId) + roleKeys.all → close dialog → navigate('/admin/roles')
```

### NEW flow required by a re-implementation (bitmask model — see CRITICAL pitfall)

```
PermissionsPage toolbar: [Add Role] click
  → navigate('/admin/roles/add')
  → crud.openCreateForm()
  → RoleFormDialog create mode (blank form; group checkboxes → masks)
  → usePermissionsCrud.createBranch(values)
  → formToRoleCreate(values, orgId, userId)         (checkedToMask per CRUD resource; capabilities as booleans)
  → useCreateRole().mutate(input)
  → services/roles.createRole(data)                 (auto doc id; NO `type` field; permissions: CrudPermissionMap,
                                                     capabilities: CapabilityMap)
  → onSuccess: invalidate roleKeys.byOrganization(orgId) + roleKeys.all → close dialog → navigate('/admin/roles')
```

In both flows the created document is **org-owned** (`organizationId`), carries **no `kind`** (that is what makes
it a "custom" role — `roleStats` counts `customRoles` = roles without `kind`), and its name must be unique
case-insensitively against the org's other roles (duplicate check in `handleSubmit`, same rule as edit mode).

## What the Feature Looked Like (last good state — `ff4af30`)

### The "Add Role" button

- **Location:** Roles tab toolbar, next to the role search, **in the scroll area below the page header** (per
  `docs/pages/permissions.md` line 133 — not in the header tools row).
- **Responsive sizing (`docs/pages/permissions.md` line 326):** mobile (<600px) — **full-width stretch, 44px
  min-height touch target**; ≥600px / ≥900px — `auto`, 42px.
- **State:** disabled while roles / permissions / users are loading.
- **Action:** `onClick={handleAddClick}` → `navigate('/admin/roles/add')`.
- **Visual:** `variant='contained'`, `startIcon={<AddRounded />}`, blue→purple gradient background with soft glow
  shadow (matching the page's accent treatment).

### The create-mode dialog (`RoleFormDialog`)

- **Title:** "Create New Role" (edit mode: "Edit Role").
- **Subtitle in create mode:** "Define a new role with a custom set of permissions."
- **Permission group checkboxes** with a master checkbox per group (via `PermissionGroupCard`, indeterminate
  state, `N / M` counter) — identical to edit mode, starting from an all-clear form.
- **Create button** disabled when the name is empty **or** no permission is selected (`isCreateDisabled =
  !isEditMode && (name.trim().length === 0 || permissionIds.length === 0)`).
- **While submitting:** `LinearProgress` across the dialog top; submit button text "Creating…".
- **Close icon** `aria-label='Close dialog'`.
- **Dialog chrome:** `dialogPaperSx` + `dialogSlotProps` from `@constants` (same tokens the edit dialog uses).

### Route-driven dialog state

The page read the active route to decide dialog mode: `/admin/roles/add` → create (blank form), 
`/admin/roles/:roleId/edit` → edit (pre-filled). Close/success navigated to `/admin/roles` with `replace`.

## Service Layer (OLD — at `ff4af30`; must be adapted, see pitfall)

| Piece | Old export (at `ff4af30`) |
|-------|---------------------------|
| Service | `createRole(data: CreateRoleInput): Promise<string>` — `doc(collection(db,'roles'))` auto ID, `setDoc` with `{...data, type:'custom', createdBy: data.createdBy ?? null, createdAt: serverTimestamp(), updatedAt: serverTimestamp()}`, returns the new roleId; errors wrapped via `mapToFirestoreServiceError` (`src/services/roles.ts`, formerly line 77). Alongside `deleteRole` (line 125) — both removed |
| Hook | `useCreateRole(): UseMutationResult<string, FirestoreServiceError, CreateRoleInput>` — invalidates `roleKeys.byOrganization(variables.organizationId)` + `roleKeys.all` on success (`src/hooks/roles.hooks.ts`, formerly line 41). Alongside `useDeleteRole` (line 75) — both removed |
| Type | `CreateRoleInput = { name, description, permissions: string[], organizationId, createdBy? }` — flat permission **doc IDs** (`src/types/firestore.ts`, formerly line 230). `Role` carried `type: RoleType` + `permissions: string[]` |
| Mapper | `formToRoleInput(values, organizationId, userId)` in `src/modules/permissions/utils/roleMapper.ts` — trims name/description, `permissions: [...values.permissionIds]`, `createdBy: userId ?? undefined` |
| Crud hook | `usePermissionsCrud(orgId, roles, users, usersLoading, usersError)` — `createMutation = useCreateRole()`, `openCreateForm()` (setFormError null, setEditTarget null, setIsFormOpen true), and a **create branch** in `handleSubmit` using `createMutation.mutate(formToRoleInput(...))` |
| Dialog props | `RoleFormDialogProps = { open, role, permissions, isSubmitting, isDeleting, submitError, onClose, onSubmit, onDelete }` — `role: null` = create mode; `onDelete` for edit-mode delete |

### Current state (post-`064964d`) — what a re-implementation must add back around

- **`src/services/roles.ts`** exports only `getRole`, `getRolesByOrganization`, `updateRole`,
  `ensureOrgDefaultRoles`, `findDefaultRoleByKind` — no `createRole`.
- **`src/hooks/roles.hooks.ts`** exports only `useRoles`, `useRole`, `useUpdateRole` — no `useCreateRole`.
- **`src/modules/permissions/hooks/usePermissionsCrud.ts`** signature is now `usePermissionsCrud(roles)` and
  returns **only the edit flow** (`PermissionsCrudReturn` = `isFormOpen`, `editTarget`, `formError`,
  `isSubmitting`, `openEditForm`, `closeForm`, `handleSubmit`). The create flow (`openCreateForm` + create branch)
  must be re-added.
- **`RoleFormDialogProps`** is now `{ open, role, isSubmitting, submitError, onClose, onSubmit }` — edit-only, no
  create mode, no `onDelete`.
- **`src/modules/routes.tsx`** has no `admin/roles/add` entry; **`PermissionsPage`** toolbar renders only
  `RolesSearch` (no Add Role button).
- **`src/types/firestore.ts`**: `CrudPermissionMap = Partial<Record<CrudResourceKey, number>>`, `CapabilityMap =
  Partial<Record<CapabilityKey, boolean>>`; `Role` has no `type` field, and `kind?: RoleKind` is optional.

## CRITICAL Pitfall: Old Code Does NOT Match the Current Bitmask Model

**Do NOT copy the old flat-permissions code verbatim.** The old model and the current model are incompatible:

| Concern | OLD model (pre-`064964d`) | CURRENT model (since `064964d`) |
|---------|---------------------------|----------------------------------|
| Permissions | `permissions: string[]` — flat permission **doc IDs** (e.g. `['reservations.view', 'tables.manage']`) | `Role.permissions: CrudPermissionMap` — CRUD resource → 4-bit mask (e.g. `{venues: 1, floors: 15, ...}`) |
| Capabilities | (did not exist as a field) | `Role.capabilities: CapabilityMap` — boolean flags (`dashboard.view`, `activityLogs.view`, `roles.manage`). (Update 2026-12-12: `venues.switch` was later retired; current model has 5 capabilities / 11 catalog docs / 29 actions and `/venues` is READ-only.) |
| `type` field | `type: 'custom'` written on every role doc; rules pivoted on it | **`Role.type` removed entirely** — a re-implemented `createRole` must NOT write `type` (and the rules must not reference it) |
| Kind semantics | `kind?: RoleKind` marked seeded defaults; custom roles had no `kind` | Unchanged: `RoleKind = 'manager' | 'hostess' | 'staff'` marks only the seeded defaults; custom roles have **no `kind`** |
| Custom-role identity | `type: 'custom'` | **Absence of `kind`** — `roleStats` counts `customRoles` = roles without `kind`; `DEFAULT_ROLE_KINDS = ['manager','hostess','staff']` |

Consequences for any re-implementation:

1. **New `CreateRoleInput` shape** — something like
   `{ name, description, permissions: CrudPermissionMap, capabilities: CapabilityMap, organizationId, createdBy? }`.
2. **`createRole` must not write `type`** — the current rules match block has no `type` branch for create.
3. **New create-form mapper** (e.g. `formToRoleCreate`) must convert checked states to masks via **`checkedToMask`
   (already exported in the current `src/modules/permissions/utils/roleMapper.ts`)** — `read/create/update/delete`
   booleans → 4-bit mask per CRUD resource — and collect capability flags as booleans. Reference
   **`DEFAULT_ROLE_MASK_BY_KIND`** in `src/modules/permissions/constants/roleCatalog.ts` for the mask shape
   (`Record<RoleKind, {permissions: Record<CrudResourceKey, number>; capabilities: Record<CapabilityKey, boolean>}>`).
4. **Bit constants:** `PermissionAction = {READ: 1, CREATE: 2, UPDATE: 4, DELETE: 8, ALL: 15}` in
   `src/utils/permission.ts` (`CRUD_ACTION_BITS` = the four bits, ascending).

## Security Rules Implications (CRITICAL)

**Current repo + LIVE rules** (`.config/firebase/firestore.rules`, verified live 2026-09-23) — the
`match /roles/{roleId}` create branch is:

```
allow create: if isSuperAdmin()
  || (
    request.resource.data.kind in ['manager', 'hostess', 'staff']
    && request.resource.data.organizationId == getUserOrgId()
    && roleIn(['venue_owner', 'manager'])
  );
```

That is the **org-default SEED path only** (`ensureOrgDefaultRoles` writes kind-role docs). Arbitrary custom-role
creation is deliberately blocked at the rule layer. Delete is `isSuperAdmin()` only.

**OLD rule at `ff4af30`** — allowed custom-role create:

```
request.resource.data.type == 'custom'
&& request.resource.data.organizationId == getUserOrgId()
&& roleIn(['venue_owner', 'manager'])
```

**Re-implementing Add Role REQUIRES:**

1. **Relaxing the create rule** in `.config/firebase/firestore.rules` to allow org admins to create custom roles
   inside their own org — e.g. drop the `kind in [...]` restriction, keep
   `organizationId == getUserOrgId() && roleIn(['venue_owner','manager'])` (and keep the `isSuperAdmin()` bypass).
   Do NOT reintroduce a `type` clause — the field no longer exists.
2. **Updating the emulator assertion suite** `scripts/rules-tests/roles-rules.test.mjs` (project rule: it asserts
   venue_owner/manager create → DENY under the current rules; flip the relevant cases to ALLOW and add a
   hostess/staff create → DENY case) and running `npm run test:rules`.
3. **Deploying the rules:** `firebase deploy --only firestore:rules --project tabletuneio`.
4. **Deploying the app to hosting** for the UI change to take effect — **note: current hosting is stale, last
   release 2026-05-17**, so a regular hosting deploy is part of shipping any re-implementation.
5. **Delete stays `super_admin`-only** unless the user ALSO asks for the `DeleteRoleDialog` restore — do not
   widen delete as part of Add Role.

## How to Re-implement (Checklist)

When the user explicitly asks to restore Add Role, execute in this order (TDD throughout — failing tests first):

- [ ] `git show ff4af30:...` the recovery files listed in [Git Recovery Pointers](#git-recovery-pointers) below —
      read them as design reference only, **never as drop-in code** (bitmask mismatch, see pitfall).
- [ ] **Types** (`src/types/firestore.ts`): add new `CreateRoleInput` with bitmask shape
      (`name`, `description`, `permissions: CrudPermissionMap`, `capabilities: CapabilityMap`, `organizationId`,
      `createdBy?`). No `type` field.
- [ ] **Service** (`src/services/roles.ts`): re-add `createRole(data: CreateRoleInput): Promise<string>` — auto
      doc id, `setDoc` with `{...data, createdBy: data.createdBy ?? null, createdAt/updatedAt: serverTimestamp()}`;
      **no `type` write**; errors via `mapToFirestoreServiceError`.
- [ ] **Hook** (`src/hooks/roles.hooks.ts`): re-add `useCreateRole()` with bitmask input; invalidate
      `roleKeys.byOrganization(variables.organizationId)` + `roleKeys.all` on success.
- [ ] **Mapper** (`src/modules/permissions/utils/roleMapper.ts`): add `formToRoleCreate(values, organizationId,
      userId)` using `checkedToMask` for each CRUD resource + capability booleans.
- [ ] **Crud hook** (`src/modules/permissions/hooks/usePermissionsCrud.ts`): re-add create flow — `openCreateForm()`
      (setFormError null, setEditTarget null, setIsFormOpen true), duplicate-name check against org roles, create
      branch in `handleSubmit` via `formToRoleCreate` + `useCreateRole`. Extend `PermissionsCrudReturn`.
- [ ] **Dialog** (`RoleFormDialog.tsx` + `PermissionGroupCard`): restore create mode — title "Create New Role",
      subtitle "Define a new role with a custom set of permissions.", create button disabled when name empty or no
      permission selected, "Creating…" + `LinearProgress` while submitting, `aria-label='Close dialog'` close
      icon, `dialogPaperSx` + `dialogSlotProps` from `@constants`.
- [ ] **Page** (`src/modules/permissions/pages/PermissionsPage.tsx`): re-add Add Role button to the Roles-tab
      toolbar next to `RolesSearch` — mobile full-width stretch / 44px min-height, desktop auto / 42px, disabled
      while roles/permissions/users load — `navigate('/admin/roles/add')` plus `crud.openCreateForm()` wiring.
- [ ] **Routes** (`src/modules/routes.tsx`): re-add `{path: 'admin/roles/add', element: <PermissionsPage />}` next
      to lines 109–110 (route decides dialog state; close/success → `/admin/roles` with `replace`; unknown edit
      `:roleId` → redirect to `/admin/roles`).
- [ ] **Rules** (`.config/firebase/firestore.rules`): relax create per [Security Rules Implications](#security-rules-implications-critical) —
      drop `kind in [...]`, keep org boundary + `roleIn(['venue_owner','manager'])`. Update
      `scripts/rules-tests/roles-rules.test.mjs` and run `npm run test:rules`.
- [ ] **Tests for every touched piece** — see [Testing Requirements](#testing-requirements-project-rule).
- [ ] **Verify:** `npm test && npm run lint && npm run typecheck:prod && npm run test:rules && npm run docs:drift`
      (docs drift must stay 0 — see stale-doc note in [Related Docs](#related-docs)).
- [ ] **Deploy:** `firebase deploy --only firestore:rules --project tabletuneio` **and** a hosting deploy (current
      hosting is stale — last release 2026-05-17) so the UI change takes effect.

## Testing Requirements (project rule)

Every re-implemented piece needs a test file with **≥90% coverage**:

- `createRole` service (`src/services/__tests__/roles.test.ts` — extend existing)
- `useCreateRole` hook (`src/hooks/__tests__/roles.hooks.test.ts` — re-add)
- create-mode `RoleFormDialog` (rewrite `src/modules/permissions/__tests__/components/RoleFormDialog.test.tsx`)
- `usePermissionsCrud` create flow (rewrite `usePermissionsCrud.test.tsx`)
- `formToRoleCreate` mapper (extend roleMapper test)
- Add Role button wiring in `PermissionsPage`

**Old removed tests (recoverable via git):**

- `DeleteRoleDialog.test.tsx` — deleted in `064964d` (only needed if DeleteRoleDialog is also restored)
- old `RoleFormDialog.test.tsx` create-mode cases — heavily rewritten by the refactor
- old `usePermissionsCrud.test.tsx` — covered the create/delete branches
- old `roles.hooks.test.ts` — covered `useCreateRole` / `useDeleteRole`

Recover them with the `git show` commands below and adapt to the bitmask model.

## Git Recovery Pointers

- **Last good state:** `ff4af30` — "Working on Roles and permissions" (2026-09-21).
- **Removal commit:** `064964d` — "feat(permissions): bitmask CRUD roles refactor (model, catalog, services, UI)"
  (2026-09-21). Removed `createRole`/`deleteRole` services + `useCreateRole`/`useDeleteRole` hooks, the Add Role
  button, the `/admin/roles/add` route, and `DeleteRoleDialog`. Task 7 of
  `docs/security/2026-09-21-roles-permissions-bitmask-refactor.md` documents the removal.

```bash
git show ff4af30:src/services/roles.ts
git show ff4af30:src/hooks/roles.hooks.ts
git show ff4af30:src/modules/permissions/components/RoleFormDialog.tsx
git show ff4af30:src/modules/permissions/pages/PermissionsPage.tsx
git show ff4af30:src/modules/permissions/hooks/usePermissionsCrud.ts
git show ff4af30:src/modules/permissions/utils/roleMapper.ts
git show ff4af30:src/modules/permissions/types.ts
git show ff4af30:src/types/firestore.ts
git show ff4af30:src/modules/routes.tsx
git show ff4af30:.config/firebase/firestore.rules
git show ff4af30:docs/pages/permissions.md
```

And the removed tests:

```bash
git show 064964d^:src/modules/permissions/components/DeleteRoleDialog.tsx   # + its test (deleted in 064964d)
git log --diff-filter=D --name-only --oneline -- 'src/modules/permissions/**/*.test.tsx' 'src/hooks/*.test.ts'
```

## Related Docs

| Doc / file | Relation |
|------------|----------|
| `docs/pages/permissions.md` | **⚠️ STALE — flagged, do NOT edit as part of this blueprint.** It still describes the Add Role feature as present (lines 29, 40, 133, 153, 307, 326) even though the code removed it. A future re-implementation should refresh it; until then treat those lines as the removed-feature spec. This divergence is known and intentional (the page doc predates the refactor doc update). |
| `docs/index.md` | Route table (`/admin/roles` entry) and module map for `permissions/`; the `/admin/roles/add` row was removed from the route table. |
| `docs/security/2026-09-21-roles-permissions-bitmask-refactor.md` | The refactor plan whose Task 7 removed this feature and Task 8 owns the rules emulator suites. |
| `src/modules/permissions/constants/roleCatalog.ts` | `DEFAULT_ROLE_MASK_BY_KIND` (mask shape reference), `DEFAULT_ROLE_KINDS`, `defaultRoleDocId`, `CRUD_RESOURCE_DEFS`, `CAPABILITY_DEFS`. |
| `src/utils/permission.ts` | `PermissionAction` bits (READ=1 / CREATE=2 / UPDATE=4 / DELETE=8 / ALL=15), `CRUD_ACTION_BITS`, `hasPermission`, `actionCount`, `maskHasAny`. |

## Assumptions

- The fixed-three-role model stays authoritative; Add Role exists only as a blueprint unless the user explicitly
  requests re-implementation.
- A re-implemented custom role is identified by **absent `kind`** (rules/`roleStats`), never by a `type` field.
- A re-implementation restores ONLY create — delete remains `super_admin`-only (no `DeleteRoleDialog` restore
  unless separately requested).
- The re-implemented create path must pass the same duplicate-name + validation rules as edit mode
  (Zod `roleFormSchema`, case-insensitive uniqueness against org roles).
- Rules relaxation is org-bounded: an org admin can create custom roles **only inside their own org**; cross-org
  writes stay denied.