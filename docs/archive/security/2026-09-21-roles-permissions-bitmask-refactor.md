# Roles & Permissions — Bitmask CRUD Refactor — Implementation Plan (Phase 1: The CRUD System)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline, subagent dispatch unavailable in this session) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Status (2026-11-21 audit):** this plan is historical. Tasks 1–10 shipped in `064964d` / `1f56997` / `f7a0ddb`
> and Phase 2 enforcement shipped later; the checkboxes below are now a completion record, not a to-do list. See
> [Roles Refactor](../../security/roles-refactor.md#6-phase-boundary--phase-1-done-and-phase-2-shipped) for the current summary.
> Task 11 retains explicit caveats where the original gate is no longer exactly true.
>
> **Update 2026-12-12 (clarification):** `venues.switch` was retired after this plan. The catalog is now 11 docs / 5 capabilities / 29 actions, and `/venues` is gated on `venues` READ only. The generic OR-gate mechanism remains as a primitive. Historical `venues.switch` references below describe the pre-retirement state.

**Goal (Phase 1):** Replace the flat string-permission role model with a real bitmask CRUD + capability-flag permission system: `hasPermission` core, reworked catalog, org role docs storing CRUD masks + capability flags, a role-administration UI (edit-only, exactly 3 fixed roles), safe minimal rules changes, and a migration path. The role permission VALUES are the deliverable; permission-ENFORCEMENT (who can see/do what) is a later phase.

**Architecture (Phase 1):** `Global catalog (permissions/*, 11 docs)` → `Org role docs (roles/<orgId>:<kind> — permissions: {resource: bitmask}, capabilities: {flag: bool})` → populated/seeded/migrated, editable by org admins via the Roles & Permissions page. No nav/route/action gating yet — those consume `hasPermission` in Phase 2.

**Tech Stack:** React 19 + TS strict, MUI 9 dark theme, Redux Toolkit (auth only), TanStack Query 5, React Router 7, Firebase 12 + Firestore rules, Zod 4, Vitest 4 + RTL, Firestore emulator rules tests.

## Global Constraints

- Numeric CRUD bitmasks only: `READ = 1, CREATE = 2, UPDATE = 4, DELETE = 8, ALL = 15`. Never expose raw numbers as a required input (derived value may appear as an informational caption, styled `text.disabled`).
- ONE centralized bitwise `hasPermission`; no duplicated bit math.
- Mixed model: CRUD bitmask per resource + individual capability flags (never force capabilities into CRUD).
- `reservations.cancel` removed everywhere in Phase 1: catalog, role defaults, migration, tests, docs, rules. Verified: no cancel UI exists; a real **Delete** reservation action exists → the `DELETE` bit is legitimate.
- Exactly 3 org roles (Manager/Hostess/Staff), org-scoped (`roles/<orgId>:<kind>`), auto-seeded at org creation. **No custom/create/delete/duplicate for org users — permission-edit only.** `super_admin`/`venue_owner` remain `users.role` pivots, not role docs.
- MUI dark design + current component/SectionCard conventions preserved; no unrelated redesign.
- Tests ≥90% per touched file; zero lint warnings; `npm run lint && npm run typecheck:prod` before each commit; `npm run docs:drift` stays 0.
- Rules: org isolation untouched; Phase 1 touches ONLY the `roles` block (drop `type` field enforcement, super_admin-only role create/delete). Resource write-gates (`roleIn([...])`) are NOT changed in Phase 1 (enforcement phase later).

---

## ⛔ Phase boundary — what we are NOT doing in Phase 1 (deferred to "later")

The user has explicitly scoped Phase 1 to the CRUD roles system itself. **Deferred to a later phase:**

1. `useCan`/`useCapability`/`useCurrentRole` hooks and any `can(resource, action)` UI wiring.
2. Sidebar / mobile-nav filtering by READ (NavigationDrawer, MobileBottomNav stay static).
3. Route protection (`RequirePermission`, route wraps, `/admin/roles/add` removal is Phase 1 but no READ guards).
4. Page/button/action gating (e.g. hiding "Add Event" for roles lacking CREATE — explicitly a later requirement).
5. Firestore resource-gate mirroring (`roleIn([...])` → `can(resource, bit)` for venues/floors/tables/events/reservations/staff/guestProfiles/activity_logs) and capability enforcement (e.g. `guestSecurityNotes.view`).
6. Owner-delete decision (events/users DELETE bit) — masks are just data in Phase 1; enforce later.

Phase 1 still sets **real default masks** on roles (data foundation) so Phase 2 needs no data migration.

---

## Phase 0 — Decisions to confirm before Task 1

- **D1 — Default masks (seed + migration values; enforcement later).** Proposed for each org role at seed time:
  | Resource / capability | Manager | Hostess | Staff |
  |---|---|---|---|
  | `venues` (CRUD) | 1 (READ) | 0 | 0 |
  | `floors` (CRUD) | 15 | 0 | 0 |
  | `tables` (CRUD) | 15 | 0 | 0 |
  | `events` (CRUD) | 7 (R C U) | 1 (READ) | 1 (READ) |
  | `reservations` (CRUD) | 15 | 7 (R C U) | 7 (R C U) |
  | `staff` (CRUD) | 7 (R C U) | 1 (READ) | 0 |
  | `dashboard.view` | ✓ | ✓ | ✓ |
  | `activityLogs.view` | ✓ | ✓ | ✗ |
  | `guestSecurityNotes.view` | ✓ | ✓ | ✗ |
  | `venues.switch` | ✗ | ✗ | ✗ |
  | `roles.manage` | ✓ | ✗ | ✗ |
  These mirror today's *effective* (rules-enforced) access so Phase 2 is behavior-preserving. Easy to adjust in one constant now.
- **D2 — `Role.type` field dropped** from writes/edits (no longer meaningful); tolerant reads.
- **D3 — Catalog doc count**: 6 CRUD resources (venues, floors, tables, events, reservations, staff) + 5 capabilities (dashboard.view, activityLogs.view, guestSecurityNotes.view, venues.switch, roles.manage) = 11 `permissions/` docs (down from 15).

---

## A. Current Architecture (verified in repo)

- Org role docs `roles/<orgId>:<kind>` via `defaultRoleDocId` (`src/modules/permissions/constants/roleCatalog.ts`), seeded by `ensureOrgDefaultRoles` (`src/services/roles.ts:148`) through `useRoleSeed` (`src/modules/permissions/hooks/useRoleSeed.ts`) and `useEnsureOwnerDoc` (`src/modules/venues/hooks/useEnsureOwnerDoc.ts`).
- `Role.permissions` is a flat `string[]` (`src/types/firestore.ts`); catalog = 15 docs in `DEFAULT_PERMISSIONS_CATALOG` incl. `reservations.cancel`.
- Catalog is decorative (nothing consumes it; no `hasPermission` exists). Real authz = Firestore rules via `users.role` enum (`roleIn([...])`).
- Roles UI supports create/delete/custom ("Add Role", `DeleteRoleDialog`, `usePermissionsCrud` delete flow) — the Phase 1 UI removes these.

## B. Current Firestore Data Model

`permissions/{id}` (15 global defs) · `roles/{id}` (`{organizationId (immutable), type:'custom', kind?, name, description, permissions: string[]}`) · `users/{uid}` (`role`, `organizationId`, `roleId`, `venueIds`, profile; pivot-immutable self-update) · `organizations/{orgId}` (owner bootstrap) · resource collections org/venue-scoped.

## C. Current Authorization

Frontend: none. Rules: `isSuperAdmin()` bypass + `roleIn([...])` enum gates + org-scoped reads; `getUserRole()/getUserOrgId()` from `users/{uid}`. Roles block: read/list org-scoped; create requires `type=='custom'` + venue_owner/manager; update org-scoped with `organizationId`/`type` immutable; delete venue_owner-only. Catalog-vs-rules drift exists (e.g. Manager lacks `floors.manage` in catalog yet rules let manager write floors) — resolved architecturally in Phase 2; Phase 1 just makes the model consistent.

## D. Problems / Inconsistencies (Phase 1 scope)

1. Flat ids can't express per-resource Read-but-not-Create; forced artificial ids like `reservations.cancel`.
2. `reservations.cancel` is dead weight (no UI action).
3. Custom-role create/delete/duplicate UI + rules contradict the fixed-3-roles requirement.
4. `events` has pages+routes+collection but no catalog permission at all.
5. No centralized bitmask utility exists (foundation missing for Phase 2).
6. Existing role docs store `string[]`; existing catalog is the old 15 → migration needed.

## E. Target Architecture (Phase 1 = data layer complete, enforcement later)

```
Global Permission Catalog (permissions/* — 11 defs, super_admin-managed)
        ▼ defines 6 CRUD resources + 5 capability flags
Org role docs roles/<orgId>:<kind> — permissions: {resource: bitmask}, capabilities: {flag: bool}
        ▼ users/{uid}.roleId (org-owned)
Phase 2 (later): centralized hasPermission → nav/routes/actions + rules mirroring
```

## F. Permission Matrix (real resources, verified)

| Resource/capability | Collections | Today's perms | Phase 1 target |
|---|---|---|---|
| `venues` (CRUD) | `venues` | `venues.manage` | bitmask |
| `floors` (CRUD) | `floorMaps`, `eventFloorMaps` | `floors.manage` | bitmask |
| `tables` (CRUD) | `tables` | `tables.manage` | bitmask |
| `events` (CRUD) | `events` | **none** | new bitmask |
| `reservations` (CRUD) | `reservations`, `guestProfiles`(writes) | `reservations.view/create/edit/cancel` | bitmask; `.cancel` removed, `.edit`→UPDATE, delete→DELETE |
| `staff` (CRUD) | `users` | `staff.view/create/update/delete` | bitmask |
| `dashboard.view` | — | `dashboard.view` | flag ✓ |
| `activityLogs.view` | `activity_logs` | `activityLogs.view` | flag ✓ |
| `guestSecurityNotes.view` | `guestProfiles` | `guests.securityNotes.view` | flag ✓ |
| `venues.switch` | venues resolution | `venues.switch` | flag ✓ |
| `roles.manage` | `roles` (update) | implied by enum | flag ✓ |

---

## Implementation Tasks (Phase 1)

### Task 1: Permission core — enum, types, `hasPermission` util

**Files:**
- Modify: `src/types/firestore.ts`
- Create: `src/utils/permission.ts`
- Test: `src/utils/__tests__/permission.test.ts`

**Interfaces:**
- Consumes: existing `Role` type.
- Produces:
  - `PermissionAction = {READ:1, CREATE:2, UPDATE:4, DELETE:8, ALL:15}` + `PermissionActionValue`.
  - `CrudResourceKey = 'venues'|'floors'|'tables'|'events'|'reservations'|'staff'`.
  - `CapabilityKey = 'dashboard.view'|'activityLogs.view'|'guestSecurityNotes.view'|'venues.switch'|'roles.manage'`.
  - `Role.permissions: Partial<Record<CrudResourceKey, number>>` + `Role.capabilities: Partial<Record<CapabilityKey, boolean>>` (replaces `string[]`); `Role.type` removed.
  - `hasPermission(userMask, required): boolean`, `actionCount(mask): number`, `maskHasAny(mask): boolean`.
  - `PermissionDefinition` reworked: `{id, name, description, groupId, type: 'crud'|'capability', resource?: CrudResourceKey, actions?: PermissionActionValue[]}`.

- [x] **Step 1: failing tests** — all `(mask, bit)` pairs for masks 0–15 × 4 bits, `ALL` semantics, `actionCount` popcounts, `maskHasAny`.
- [x] **Step 2:** `npx vitest run src/utils/__tests__/permission.test.ts` → FAIL (missing module).
- [x] **Step 3: implement** `src/utils/permission.ts`:
  ```ts
  export const PermissionAction = {READ: 1, CREATE: 2, UPDATE: 4, DELETE: 8, ALL: 15} as const;
  export type PermissionActionValue = (typeof PermissionAction)[keyof typeof PermissionAction];

  export function hasPermission(userMask: number, required: PermissionActionValue): boolean {
      if (required === PermissionAction.ALL) return userMask === PermissionAction.ALL;
      return (userMask & required) === required;
  }

  export function actionCount(mask: number): number {
      let count = 0;
      for (const bit of [PermissionAction.READ, PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE]) {
          if ((mask & bit) === bit) count += 1;
      }
      return count;
  }

  export function maskHasAny(mask: number): boolean { return mask !== 0; }
  ```
- [x] **Step 4:** update `src/types/firestore.ts` (Role map + capabilities, drop `type`, reworked PermissionDefinition, new key types); fix compile errors across `src/modules/permissions/**` surfaced now (delete/`createRole` shapes) minimally — full rewires in Tasks 2–6.
- [x] **Step 5:** tests PASS; **Step 6:** `npm run lint && npm run typecheck:prod`; **Step 7: commit** `feat(permissions): bitmask core (enum, hasPermission, types)`.

### Task 2: Global catalog, groups, default role masks

**Files:**
- Modify: `src/modules/permissions/constants/roleCatalog.ts`
- Test: `src/modules/permissions/__tests__/constants/roleCatalog.test.ts`

**Interfaces (produces):**
- `CRUD_RESOURCES` (6), `CAPABILITIES` (5), `DEFAULT_PERMISSIONS_CATALOG` (11 defs), `PERMISSION_GROUPS` = `dashboard, venue, operations, reservations, staff, administration`.
- `DEFAULT_ROLE_MASK_BY_KIND: Record<RoleKind, {permissions: Record<CrudResourceKey, number>; capabilities: Record<CapabilityKey, boolean>}>` — D1 table verbatim.
- Keep `defaultRoleDocId`, `DEFAULT_ROLE_KINDS`, `DEFAULT_ROLE_KIND_LABELS`, `permissionGroupMeta`. Remove `VENUE_MANAGE_PERMISSIONS`/`RESERVATION_PERMISSIONS`/`reservations.cancel`.

- [x] **Step 1: failing tests** — 6 resources, 5 capabilities, no `reservations.cancel`, exact D1 masks per kind. **Step 2:** fail; **Step 3:** implement; **Step 4:** pass; **Step 5:** lint+typecheck; **Step 6: commit** `feat(permissions): bitmask catalog + default role masks`.

### Task 3: Services — permissions & roles

**Files:**
- Modify: `src/services/permissions.ts`
- Modify: `src/services/roles.ts` (drop `createRole`/`deleteRole` service + `useCreateRole`/`useDeleteRole` hooks in `src/hooks/roles.hooks.ts` — no consumers after Task 7; keep `getRole(s)`, `updateRole`, `ensureOrgDefaultRoles`, `findDefaultRoleByKind`)
- Test: extend `src/services/__tests__/roles.test.ts`, `src/services/__tests__/permissions.test.ts`

**Interfaces (produces):**
- `ensurePermissions(catalog, createdBy)` — upsert 11 docs; prune legacy ids not in new catalog (incl. `reservations.cancel`) via `deleteDoc`.
- `ensureOrgDefaultRoles(orgId, createdBy)` — write `roles/<orgId>:<kind>` with D1 masks + capabilities; idempotent; **upgrade legacy `string[]` shape in place** (map old ids → D1 masks for the given kind).
- `updateRole(roleId, data)` — new shape, keeps `organizationId` untouched.
- `findDefaultRoleByKind` unchanged.

- [x] **Steps 1–6 (TDD):** seed writes exact D1 masks for 3 kinds; idempotent re-run; legacy upgrade; catalog 11 created + `reservations.cancel` pruned + existing docs never overwritten; `updateRole` org-isolated + shape. Commit `feat(services): bitmask role/permission seeding`.

### Task 4: Roles module internals — schema, mapper, stats, crud hook

**Files:**
- Modify: `src/modules/permissions/types.ts` (`RoleFormValues`)
- Modify: `src/modules/permissions/forms/roleFormSchema.ts`
- Modify: `src/modules/permissions/utils/roleMapper.ts` (`maskToChecked`/`checkedToMask`, `formToRoleUpdate`)
- Modify: `src/modules/permissions/utils/roleStats.ts` (use `actionCount`; `countRoleActions(role)` = Σ actionCount + enabled capabilities)
- Modify: `src/modules/permissions/hooks/useRoleForm.ts` (mask group state + All toggle)
- Modify: `src/modules/permissions/hooks/usePermissionsCrud.ts` (remove delete + reset; edit-only)
- Test: rewrite `src/modules/permissions/__tests__/{utils,hooks,forms}/**`

**Interfaces (produces):**
- `RoleFormValues = {name; description; permissions: Record<CrudResourceKey, number>; capabilities: Record<CapabilityKey, boolean>}`.
- `maskToChecked(mask): {read; create; update; delete}` / `checkedToMask(...): number` round-trip.
- `formToRoleUpdate(values): UpdateRoleInput`.

- [x] **Steps 1–6 (TDD):** mapper round-trip (7 ↔ read✓create✓update✓delete✗), schema validation, stats counts, All-toggle transitions, crud hook has no delete/reset. Commit `feat(permissions): role form model for bitmasks`.

### Task 5: RoleFormDialog — CRUD checkbox UI + capabilities, edit-only

**Files:**
- Modify: `src/modules/permissions/components/RoleFormDialog.tsx`
- Delete (completed): `src/modules/permissions/components/DeleteRoleDialog.tsx` — file removed with Task 5
- Test: rewrite `src/modules/permissions/__tests__/components/RoleFormDialog.test.tsx`

UI (MUI dark theme, existing `SectionCard` pattern from `src/modules/permissions/styles/PermissionsPage.styles.ts`):
- CRUD resource rows: `[Read] [Create] [Update] [Delete]` checkboxes + `[All]` toggle (indeterminate at 1–3 checked → toggles between current and 15/0) + informational mono count caption (e.g. `= 7`, `text.disabled`).
- Capability flags: single checkboxes in their group cards.
- Groups: Dashboard, Venue, Operations, Reservations, Staff, Administration.
- **No Create / Delete / Reset affordances** — edit-only (name, description, permissions, capabilities, Save/Cancel).

- [x] **Steps 1–6 (TDD):** checkbox↔mask round-trip; All toggle states; capability toggles; no delete/reset buttons; save submits masks. Commit `feat(permissions): CRUD+All role edit UI (edit-only)`.

### Task 6: PermissionsPage, catalog tab, stat cards — fixed roles only

**Files:**
- Modify: `src/modules/permissions/pages/PermissionsPage.tsx` — remove "Add Role" button + `/admin/roles/add` handling + `DeleteRoleDialog` wiring (keep `ErrorDialog`); users fetch kept for assignment counts; `useRoleSeed` unchanged.
- Modify: `src/modules/permissions/components/PermissionCatalogTab.tsx` — group cards render CRUD **operation chips** `[R][C][U][D]` (from `PermissionDefinition.actions`) or `[flag]` for capabilities; drop mono `permission.id` rows; search unchanged.
- Modify: `src/modules/permissions/components/RoleCard.tsx` — footer "X of Y actions" (Σ `actionCount` + caps); DEFAULT badge preserved.
- Modify: `src/modules/permissions/components/PermissionsStatCards.tsx` — totals from 11-doc catalog (6 resources + 5 capabilities).
- Modify: `src/modules/routes.tsx` — remove `admin/roles/add` route (keep `admin/roles` + `admin/roles/:roleId/edit`).
- Test: rewrite `PermissionsPage.test.tsx`, `PermissionCatalogTab.test.tsx`, `RoleCard.test.tsx`, `PermissionsStatCards.test.tsx`.

- [x] **Steps 1–6 (TDD):** no Add button; no Delete dialog; chips per resource; empty-search state; stats = 11. Commit `feat(permissions): fixed three-role page, chip catalog, action counts`.

### Task 7: Firestore rules — minimal Phase 1 change (roles block only)

**Files:**
- Modify: `.config/firebase/firestore.rules`

Phase 1 rule changes ONLY:
- **roles block**: create → `isSuperAdmin()` only (no org role create); delete → `isSuperAdmin()` only (no org role delete); update → `isSuperAdmin() || (roleIn(['venue_owner','manager']) && resource.data.organizationId == getUserOrgId() && request.resource.data.organizationId == resource.data.organizationId)` — **remove the `type` immutability clause** (field no longer written). Verdict must allow a role doc WITHOUT `type` to be updated (regression: today's `request.resource.data.type == resource.data.type` against absent keys can evaluate to error/deny).
- Keep `roleIdIsOrgOwned`, `isOrgScope`, `getUserRole`, `getUserOrgId`, all resource collection gates (`roleIn([...])`) and `permissions` block **exactly as-is** (deferred).

- [x] **Step 1:** failing emulator test — org admin (manager) updating a kind role without `type` → ALLOW (roles-rules suite), and venue_owner/manager CREATE/DELETE role → DENY; **Step 2:** fail; **Step 3:** implement rule edit; **Step 4:** `npm run test:rules` green; **Step 5: commit** `feat(rules): roles block — super_admin-only create/delete, drop type field`.

### Task 8: Rules emulator suites

**Files:**
- Modify: `scripts/rules-tests/roles-rules.test.mjs` — new assertions per Task 7
- Keep: `scripts/rules-tests/users-rules.test.mjs` untouched (verify still green)
- Create: `scripts/rules-tests/permissions-rules.test.mjs` — `permissions` collection: read authed, create idempotent (`!exists`), update/delete super_admin; assert `reservations.cancel` doc not seeded/created by ensure flow (seed-path D3; no rule references to it).

- [x] **Steps 1–4:** tests green via `npm run test:rules` (needs Java ≥21; docker node:22 + adoptium JRE precedent). Assert verdicts (allow/deny), never error text. Commit `test(rules): roles + permissions emulator suites`.

### Task 9: Migration script

**Files:**
- Create: `scripts/migrate-role-bitmasks.mjs` (mirrors `scripts/migrate-org-roles.mjs`: `--dry-run` default, `--apply`; `--purge-custom` defensive)
- Test: dry-run fixture (temp emulator project or mocks) + re-run idempotency

Behavior (idempotent, every change logged with before/after):
- Per org, per kind (manager/hostess/staff): legacy `permissions: string[]` → canonical `DEFAULT_ROLE_MASK_BY_KIND` masks + capabilities. If doc already new-shape → no-op.
- Legacy role docs without a `kind`: reassign `users.roleId === doc.id` → org's `staff` default id, then delete doc (only with `--apply`; `--purge-custom` explicit for the delete).
- Global catalog: upsert 11 new defs; `--apply` prunes legacy ids not in new catalog (incl. `reservations.cancel`).

- [x] **Steps 1–4:** dry-run fixture, implement script, no-op on applied state. Commit `feat(scripts): bitmask role migration with dry-run`.

### Task 10: Documentation

**Files:**
- Modify: `docs/security/roles-refactor.md` — new model, migration runbook, deploy ordering (rules + app together), Phase 1/Phase 2 boundary.
- Modify: `.ai/context/` permission/authorization notes; `.ai/memory/lessons-learned.md` (rules roles-block `type` absence gotcha, Phase-boundary notes).
- Run `npm run docs:drift` → 0.

- [x] **Steps 1–3; commit** `docs(permissions): bitmask model, migration runbook, phase boundary`.

### Task 11: Full verification gate

- [ ] `npm run lint` → 0 errors, but **2 warnings remain** in `src/services/permissions.ts`
      (`padding-line-between-statements`). The docs-only audit did not change source; see [Documentation Audit](../documentation-audit.md).
- [x] `npm run typecheck:prod` → clean (re-verified 2026-11-21).
- [x] `npx vitest run` → full suite green (historical evidence: 2,954 tests / 0 failures in
      [Roles Refactor](../../security/roles-refactor.md#7-verification-evidence-already-in-repo)).
- [x] `npm run test:rules` → roles + users + permissions suites green (historical evidence in
      [Roles Refactor](../../security/roles-refactor.md#7-verification-evidence-already-in-repo)).
- [ ] `npm run test:coverage` → every touched file ≥90%; no global baseline regression (HEAD funcs 89.26% pre-existing —
      not re-run during the docs-only audit).
- [x] `npm run docs:drift` → 0 (re-verified 2026-11-21: 5 checks, 20 files).
- [ ] Manual smoke (optional): open `/admin/roles` → exactly 3 role cards (DEFAULT badges), Permissions tab shows chips, edit Manager → toggle CRUD checkboxes + All + capabilities, Save persists masks in Firestore.

---

## K. Testing Plan (Phase 1 consolidated)

- Bitmask unit tests (Task 1): 16 masks × 4 bits + ALL + popcount.
- Catalog/default tests (Task 2): counts, no `reservations.cancel`, D1 masks exact.
- Service tests (Task 3): seeding idempotent, legacy upgrade, catalog prune (11 created / `reservations.cancel` gone).
- Roles-module tests (Task 4–6): mapper/schema/stats round-trips, dialog checkbox↔mask + All + capabilities + no delete/reset/create, chip catalog, action-count cards, stats totals, routes have no `/add`.
- Rules tests (Task 8): roles create/delete denied for org users; kind-role update allowed sans `type`; org isolation; permissions collection gates; no `reservations.cancel`.
- Migration tests (Task 9): dry-run/apply/purge-custom, idempotency.
- Regression (Task 11): full suite + rules + typecheck + lint + docs drift.

## L. Risks / Open Questions

- **R1 — Rules `type`-less updates**: dropping `type` from role docs could break today's `request.resource.data.type == resource.data.type` update clause (absent-key evaluation). Mitigated in Task 7 (remove clause) + Task 8 emulator proof. Fail-closed otherwise.
- **R2 — Custom-role purge**: legacy non-kind docs get users reassigned to `staff` and deleted only with explicit `--apply`/`--purge-custom`. Confirm current deployed Firestore has none (spec §27 says none) — migration is defensive only.
- **R3 — No enforcement yet**: Phase 1 ships masks without gating — a user's permissions don't change what they see/do until Phase 2. This is intentional (user decision). The masks are authoritative data for Phase 2.
- **R4 — Coverage baseline**: keep pre-existing global funcs 89.26% story unchanged; every touched file ≥90% via targeted tests.
- **R5 — Deploy ordering (end of Phase 1)**: app + rules deploy together; without Phase-2 gates the app behavior is unchanged for users except the roles-edit UI, so a Phase-1 deploy is safe.
- **Open question**: confirm D1 mask values (esp. Manager `events 7` vs `15`, and whether Manager keeps `staff` DELETE bit off = 7). Defaults assume no widening (values are seed data only in Phase 1; enforcement of delete levels happens in Phase 2).

---

## Execution handoff

Switch out of Plan mode and say "implement the plan" (or "go"). I will execute inline, task-by-task in order, running each task's verification before committing, then run the full Task 11 gate.