# Roles & Permissions — Refactor & Deploy Runbook

> **Update 2026-12-24:** owners can add custom roles again, and delete those that nobody has. Statements below that
> custom roles can't be created, that only `super_admin` deletes roles, or that owners create their own account or
> organization, describe the refactor and no longer apply; see
> [Roles & Permissions](../pages/permissions.md). `--purge-custom` now deletes roles that owners use.

> **Status (2026-09-28)**: org-scoped roles + bitmask CRUD permissions refactor is complete in code — model,
> catalog, services, edit-only UI, rules, and emulator tests all green. Migrations are **ready, not yet executed
> against production data**. Deployment to the live Firebase project pending.
>
> **Phase 2 RBAC enforcement has since shipped** (see §6): the six resource write-gate families are now mask-gated in
> the rules, and `usePermissionGate()` + `PermissionGuard` / `Can` gate routes, nav entries and controls in-app.
> Rules and app must still be deployed **together** (§5).
>
> Supersedes the legacy global role model (`roles/<id>` with `type:'system'`, `organizationId: null`, flat
> `permissions: string[]`) and then the intermediate org-scoped string model. **Neither of those models exists in
> code or rules anymore.**

---

## 1. The current model (bitmask CRUD, org-scoped)

| Aspect | Legacy (removed) | Current |
|--------|-------------------|---------|
| Role permission shape | `permissions: string[]` (e.g. `['reservations.view', 'reservations.cancel']`) | `permissions: Record<CrudResourceKey, number>` — a **bitmask** per CRUD resource (`READ=1 / CREATE=2 / UPDATE=4 / DELETE=8`, `ANY=15`) plus `capabilities: Record<CapabilityKey, boolean>` |
| Role identity | `type: 'system' \| 'custom'` + global/system docs | **No `type` field**. Every role is an organization-owned document — seeded defaults at deterministic ids `roles/<orgId>:<kind>` with a `kind: 'manager'\|'hostess'\|'staff'` marker; custom role docs carry no `kind` |
| Role count | Arbitrary custom roles | **Fixed three seeded defaults per org** (Manager / Hostess / Staff). Custom roles created before this refactor still render, but are no longer creatable — the rules gate create to the three default `kind`s and the UI is edit-only |
| Permission catalog | 15 string permission docs (`reservations.view`, `venues.manage`, `reservations.cancel`, …) | **11 deterministic docs** — 6 CRUD resources (`venues`, `floors`, `tables`, `events`, `reservations`, `staff`) + 5 capability flags (`dashboard.view`, `activityLogs.view`, `floorPreview.view`, `analytics.view`, `roles.manage`; canonical source: `src/modules/permissions/constants/roleCatalog.ts`). `reservations.cancel` no longer exists (cancelling is a status change covered by `UPDATE`); `guests.securityNotes.view` is **removed/pruned** — the capability was deleted from the model (no rename target). **Update 2026-12-12:** `venues.switch` was retired (catalog now 11 docs / 29 actions); `/venues` is gated on `venues` READ only. |
| Permission check | ad-hoc `includes()` per feature | Bitmask helpers in `src/utils/permission.ts` — `hasPermission(mask, requiredBit \| ALL)`, `actionCount(mask)`, `maskHasAny(mask)`, `hasCapability(caps, key)` — plus `countRoleActions(role)` in `src/modules/permissions/utils/roleStats.ts`. Consumed by `usePermissionGate()` for the app gates and by `getUserRoleId()` / `roleMask()` / `can()` in the rules for the write gates (see §6) |
| Assignment | `user.role` for system roles, `user.roleId` for custom | `user.roleId === role.id` only — must reference an existing role doc in the user's own org (`roleIdIsOrgOwned` in rules); `user.role` remains the coarse authz pivot |
| Edit protections | System names locked + "Reset to defaults" | Every doc fully editable (name, description, masks, caps); `organizationId` immutable on update |
| Delete rights | venue_owner could delete any org role | **super_admin only** — roles are never user-deletable (a delete would orphan assigned `roleId`s) |

**Isolation guarantee**: same role *name* may exist in many orgs with completely independent ids, masks, and
lifecycles. Editing org A's Manager never touches org B's. Authorization keys on **org ownership**
(`organizationId == getUserOrgId()`), never on role names.

## 2. Rules summary (`.config/firebase/firestore.rules`)

`roles` match block (+ `users` roleId gates), all emulator-verified in `scripts/rules-tests/roles-rules.test.mjs`
and `users-rules.test.mjs` (`npm run test:rules`):

| Operation | Rule |
|-----------|------|
| `read` get/list | `organizationId == getUserOrgId()` (any org member can read) |
| `create` | **Seeding only**: org admin (`venue_owner`/`manager`) + `organizationId == getUserOrgId()` **+ `request.resource.data.kind in ['manager','hostess','staff']`** (or `isSuperAdmin()`). Arbitrary custom-role create is denied |
| `update` | org role + `request...organizationId == resource...organizationId` (immutable); venue_owner or manager, `isSuperAdmin()` bypass |
| `delete` | `isSuperAdmin()` only |
| `users` org-admin create/update | `roleIdIsOrgOwned(request.resource.data)` — `roleId` absent/null OR `exists(roles/<roleId>)` AND its `organizationId == getUserOrgId()`; dangling/cross-org → denied |
| `users` self-update | `roleId` strictly immutable (neither added, changed, nor removed) — mirrors `role`/`organizationId`/`venueIds` |

**Deviation note (deliberate)**: the plan's literal "create → `isSuperAdmin()` only" was relaxed so org admins may
still create the three seeded default docs — the client's `useRoleSeed` bootstrap calls `ensureOrgDefaultRoles`
which creates them on first load for a new org. Blocking that would leave new orgs with no roles. gating create to
`kind in [...]` keeps client seeding working while closing arbitrary custom-role creation.

Emulator notes: a cross-doc `get()/exists()` on a missing (or, emulator-side, unreadable) doc evaluates to an
"evaluation error" but **denies** — same verdict production produces (production `get()/exists()` bypass the target's
read rules and return null for missing docs). Never gate on the error text; assert the allow/deny verdicts.

### 2b. Phase 2 resource-permission write gates (`.config/firebase/firestore.rules`)

Three helpers resolve the caller's CRUD bitmasks, and **six** write-gate families now call them. Emulator-verified by
`scripts/rules-tests/resource-permissions-rules.test.mjs` (appended to `npm run test:rules`):

| Helper | Behavior |
|--------|----------|
| `getUserRoleId()` | `users/<uid>.roleId` (default `null`) |
| `roleMask(resourceName)` | the caller's mask for one resource; `0` (deny) when no role, a missing role doc, or a role from another organization |
| `can(resourceName, action)` | `isSuperAdmin()` **or** `venue_owner` **or** the resource's action bit. Rules have **no bitwise operator**, so a single bit is tested as `mask % (action * 2) >= action` (exact for every mask 0–15). The action MUST be a numeric literal (`2` / `4` / `8`) — `can('tables', CREATE)` compiles clean but evaluates to `null` and denies every write |

| Family | CREATE | UPDATE | DELETE |
|--------|:---:|:---:|:---:|
| `tables` | `can('tables', 2)` | `can('tables', 4)` | `can('tables', 8)` |
| `events` | `can('events', 2)` | `can('events', 4)` | `can('events', 8)` |
| `reservations` | `can('reservations', 2)` | `can('reservations', 4)` | `can('reservations', 8)` |
| `floorMaps` (organization docs) | `can('floors', 2)` | `can('floors', 4)` | `can('floors', 8)` |
| `venues` | `can('venues', 2)` (org branch; the owner-bootstrap branch is untouched) | `can('venues', 4)` | `can('venues', 8)` (still `ownerId`-scoped) |
| `users` (staff records) | `can('staff', 2)` | `can('staff', 4)` | `can('staff', 8)` |

- **Narrowing only.** `can(...)` is always an *additional* `&&` on top of the pre-existing tenant/owner predicates —
  never a replacement — so a wide mask can never widen a write beyond the caller's organization or venue.
- **Reads are untouched.** `get` / `list` stay organization-scoped and are not bit-gated (deliberate Phase 2 decision).
- **Deliberately unchanged branches:** `floorMaps` `ownerId`-only documents, `users` self-register / owner-bootstrap
  / self-update, `guestProfiles/*`, `eventFloorMaps/*`, `roles/*`, `permissions/*`, `organizations/*`,
  `activity_logs/*` (the last four still use the coarse `roleIn([...])` allow-list).
- The venue **owner-bootstrap** exception stayed its own `OR` branch on purpose: the owner of a brand-new org has no
  `users` document yet, so `can()` (which reads `users/<uid>.role`) would raise an evaluation error and deny the very
  first venue of every new organization.

## 3. Migration 1 — `scripts/migrate-org-roles.mjs`

Migrated production from the global model to per-org docs. **DRY-RUN by default**; privileged operator tool
(firebase-admin, bypasses rules). Already executed in production during the org-scoped refactor (2026-09-20).

```
GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
  node scripts/migrate-org-roles.mjs [--project <id>] [--apply] [--delete-global]
```

People whose `roleId` already names a role of their own organization are skipped, so a re-run keeps custom roles.

## 4. Migration 2 — `scripts/migrate-role-bitmasks.mjs` (bitmask CRUD)

Converts role + permission documents from the legacy string model to the bitmask model. **DRY-RUN by default**;
privileged operator tool (firebase-admin, bypasses rules).

```
GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
  node scripts/migrate-role-bitmasks.mjs [--project <id>] [--apply] [--purge-custom]
```

| Flag | Effect |
|------|--------|
| *(none)* | **Dry run** — prints every planned write, writes nothing |
| `--apply` | Executes the writes (batched) |
| `--apply --purge-custom` | ALSO **deletes** role docs without `kind` (the model is the fixed three defaults; custom roles are no longer creatable). Without the flag, custom docs are upgraded in place and kept |
| `--project <id>` | Target project (overrides the credentials' project) |

### What it does per role doc

1. Detects legacy docs — `permissions` is a `string[]` (or `capabilities` is missing) → converts.
2. `X.manage` → full CRUD mask `15` on resource `X`; `X.view|create|edit|delete` → the matching bit
   (`1|2|4|8`). **`reservations.cancel` is pruned as its own key and its grant is preserved by OR-ing in the
   `UPDATE` (4) bit** — cancelling is a status change covered by edit.
3. Capability flags are derived from strings: `dashboard.view`, `activityLogs.view` (historical migration mapping). **Update 2026-12-12:** `venues.switch` was retired and is pruned by migration; it is no longer a catalog/default capability.
   `guests.securityNotes.view` (**pruned** — capability no longer exists, nothing to rename to).
   `roles.manage` (new-model, no legacy counterpart) defaults to `true` **only** on docs with `kind: 'manager'`;
   `false` elsewhere. `analytics.view` (added 2026-11-21, also with no legacy counterpart) follows the same manager-only
   default; it is backfilled additively and never overwrites an explicit value.
4. Unknown legacy strings are **reported and dropped — never guessed**. The legacy `type` field is removed.
5. Mid-state docs (mask-object `permissions` but no `capabilities`) keep their masks and gain capabilities —
   nothing is zeroed.

### What it does per permission catalog doc

- **Upgrades** the canonical 12 ids to the full shape (`type: crud|capability`, `resource`/`capability`,
  `actions`, canonical metadata) when they exist in the legacy shape.
- **Prunes** the stale ids (`reservations.cancel`, `guests.securityNotes.view`, `venues.manage`, `floors.manage`,
  `tables.manage`, `reservations.view|create|edit`, `staff.view|create|update|delete`). `guests.securityNotes.view`
  is pruned outright — the capability was deleted from the model, so there is **no rename target** and role docs
  carrying the legacy string get it stripped. In-app pruning would be
  denied by the rules (`permissions/*` deletes are super_admin-only); the migration owns the cleanup.
- **Creates** any missing canonical ids (`events`, `roles.manage`, the CRUD resources…).

### Idempotency & safety

Already-canonical docs (object `permissions` + object `capabilities`) are skipped untouched; re-running after
`--apply` reports "nothing to do". Conversion is **config-preserving** — it transforms what each org configured,
it does not reset orgs to shipped defaults (new orgs get the defaults via `useRoleSeed` at runtime).

## 5. Deploy runbook (order matters)

> Deploy rules and the matching app build TOGETHER — **never a rules-only deploy**. Rules were refactored in lockstep
> with the service layer, and **Phase 2 tightened the write rules on top of the app gates**: a rules-only deploy
> against an old app build denies writes the old UI still offers, and an app-only deploy offers controls the new rules
> refuse. Both halves are one release.

> **Preflight ordering (Phase 2):** run `migrate-role-bitmasks.mjs --apply` **before** deploying the rules. The new
> `can(...)` helpers read `permissions[resource]` off the role document; a legacy `permissions: string[]` doc resolves
> to mask `0` and every mask-gated write is denied until the migration converts it. A NEW app build also upgrades
> legacy role docs on first load (`ensureOrgDefaultRoles` upgrades `permissions: string[]` in place), but only for
> orgs whose admins actually sign in — run the migration so every org is converted at once.

1. **Verification gate (repo)** — all green before shipping:
   ```
   npm run lint                          # zero warnings
   npm run typecheck:prod                # tsc --noEmit
   npm test                              # unit suite (permissions/roles coverage ≥90%)
   npm run test:rules                    # Firestore rules emulator (Java 21 — see below)
   npm run test:coverage                 # touched files ≥90%, no regression
   npm run docs:drift                    # 0 discrepancies
   ```
   Rules tests need Java ≥21; on a Java-less host run the docker recipe in
   `scripts/rules-tests/users-rules.test.mjs` (npx): throwaway `node:22` container + Temurin 21 JRE tarball.
   `npm run test:rules` now runs **four** suites in order: `users-rules` → `roles-rules` → `permissions-rules` →
   **`resource-permissions-rules`** (the Phase 2 write-gate suite added in step 4 of the migration chain).
2. **Backup current data posture** — export `users` + `roles` + `permissions` collections (Firebase Console →
   export, or `firebase firestore:export`).
3. **Dry-run `migrate-role-bitmasks.mjs`** against a COPY of production (or the emulator) first; inspect the
   printed plan: role docs to upgrade (string counts → mask/cap maps), permission docs to prune/create, and any
   `⚠ dropped unknown string` lines.
4. **Apply**: `--apply` → verify a sample org's role docs now carry mask maps + capabilities and the stale
   permission docs are gone. Re-run dry-run — it must report zero pending writes (idempotency check).
5. **Purge custom roles (optional, destructive)**: `--apply --purge-custom` AFTER confirming no org relies on a
   custom role (the UI/edit is 3-defaults-only now).
5b. **Upgrade the Staff `activityLogs.view` capability (Phase 2, one-off)** — every org seeded by an earlier build has
   Staff with `activityLogs.view: false`, which now hides the dashboard's Recent Activity feed from Staff operators.
   Run `scripts/upgrade-staff-dashboard-caps.mjs` (dry-run by default, idempotent, writes only that one key) with
   `GOOGLE_APPLICATION_CREDENTIALS` pointing at a service-account JSON with Firestore admin rights, **or** re-save
   each org's Staff role on `/admin/roles`. New orgs need neither (`backfill-org-default-roles.mjs` /
   `ensureOrgDefaultRoles` already seed `activityLogs.view: true`).
6. **Deploy rules + rebuild app** together:
   ```
   firebase deploy --only firestore:rules        # ships .config/firebase/firestore.rules
   npm run build && <deploy the static bundle>   # Vite build
   ```
   (No CI deploy step exists in the repo — verify live posture in Firebase Console → Firestore → Rules tab.)
   Note: a NEW app build auto-upgrades legacy role docs on first load (`ensureOrgDefaultRoles` upgrades
   `permissions: string[]` in place) — the migration script is still required for the permission-doc pruning and
   custom-role purge, which the rules deny in-app.
7. **Post-deploy smoke** — venue_owner loads `/admin/roles`: exactly the three DEFAULT cards with mask captions;
   Permissions tab shows the 12-doc catalog chips; edit Manager → toggle CRUD checkboxes + All + capabilities,
   save, reload → persisted; staff assignment resolves `roleId`; a second org's roles are never visible/editable.
   **Phase 2 additions:** a Hostess/Staff operator sees the dashboard + activity feed but the drawer offers no
   Venues / Floors / Tables / Staff / Roles entries, and a direct URL into one of those routes renders "No access";
   Manager still sees the admin entries; a role with no `tables` write bit opening the floor editor gets the
   read-only banner; a write attempted outside the role's bits is refused by the rules.

## 6. Phase boundary — Phase 1 (done) and Phase 2 (SHIPPED)

> **Phase 2 is shipped, not deferred.** This section previously said "Phase 2 (deferred, NOT in scope)" while the code
> had already landed it (audit finding **AUD-006**); the table below is the corrected statement.

| | Phase 1 (the refactor) — done | Phase 2 (enforcement) — **SHIPPED 2026-09-28** |
|---|---|---|
| Model | Bitmask role docs, 12-doc catalog, fixed 3 defaults | unchanged shape; `analytics.view` added 2026-11-21 as a capability flag (manager-only), no new CRUD resource |
| Rules | Role-layer gates: create = seeded kinds, delete = super_admin; org scoping | **Resource write gates**: `getUserRoleId()` / `roleMask()` / `can()` drive six write-gate families (`users`/staff, `venues`, `tables`, `events`, `floorMaps` org branch, `reservations`). Reads stay org-scoped by decision |
| UI | Read/edit role definitions (`/admin/roles`), mask captions | **Enforcement**: `usePermissionGate()` + `PermissionGuard` (routes) + `Can` (controls) + nav gates; hidden-not-disabled affordances; floor-editor read-only mode |
| App surface | — | `/venues` READ/CREATE/UPDATE · `/floor-maps` READ/CREATE/UPDATE (both editor routes) · `/dashboard` `dashboard.view` · `/analytics` `analytics.view` · `/admin/roles` `roles.manage` · `/admin/settings` ungated hub (per-card gates: `venues` READ, `staff` READ) · events/tables/reservations/staff READ (+ CREATE/UPDATE on dialog URLs). `/onboarding` stays ungated. **Update 2026-12-12:** `venues.switch` retired; `/venues` is READ-only. |
| Data | Migration scripts + runtime legacy upgrade | `scripts/upgrade-staff-dashboard-caps.mjs` (Staff `activityLogs.view` → `true`; dry-run default, idempotent) + `backfill-org-default-roles.mjs` template flip for new orgs |
| Tests | ≥90% on touched files; users/roles/permissions rules suites | `resource-permissions-rules.test.mjs` (7 groups) appended to `npm run test:rules`; unit suites for the hook, both gate components, nav gating and every gated surface |

### Enforcement reality after Phase 2

- **Writes are enforced twice** — hidden in the UI, refused by the rules. Both halves resolve the same chain
  (`roleId` → own-org role document → bitmask), both bypass for `super_admin` / `venue_owner`, both fail closed
  (an unresolved role yields `0` / "no permission" rather than an error or a grant).
- **Reads are enforced in the app only.** `get` / `list` remain organization-scoped and are not bit-gated; the UI
  decides what a role may see. Row-level read gating is the natural next hardening step.
- **`roles.manage` is an in-app gate only** — the `/admin/roles` route + drawer entry. The rules still authorize
  role writes by the caller's `users.role` (`venue_owner | manager`, `super_admin` for delete). Aligning the two is
  future work.
- **`guestProfiles/*` and `eventFloorMaps/*` were intentionally left on the coarse `roleIn([...])` allow-list** — they
  have no CRUD resource in the 6-resource catalog, so there is no bit to test. Same for `roles/*`, `permissions/*`,
  `organizations/*`, `activity_logs/*`.

Product-facing summary: [Phase 2 RBAC summary](../phase-2-rbac-summary.md).

## 7. Verification evidence (already in repo)

| Evidence | Location |
|----------|----------|
| Unit suite — 2,954 tests, 0 failures | `npm test` |
| Bitmask utils — 34 tests (masks, ANY, popcount) | `src/utils/__tests__/permission.test.ts` |
| Roles rules suite (org isolation, seed-only create, super_admin-only delete, roleId assignment) | `scripts/rules-tests/roles-rules.test.mjs` |
| Users rules suite (pivots, P0/P1) | `scripts/rules-tests/users-rules.test.mjs` |
| Migration 2 script (dry-run default, config-preserving conversion, purge-custom) | `scripts/migrate-role-bitmasks.mjs` |
| Phase 2 — resource write-gate suite (7 groups: tables, floors, events, reservations, venues, users/staff, role resolution) | `scripts/rules-tests/resource-permissions-rules.test.mjs` |
| Phase 2 — permission gate hook, `PermissionGuard`, `Can`, nav gating | `src/hooks/__tests__/permissions.hooks.test.ts`, `src/modules/authorization/__tests__/components/{PermissionGuard,Can}.test.tsx`, `src/modules/dashboard/__tests__/utils/navGating.test.ts` |
| Phase 2 — Staff capability upgrade script (dry-run default, idempotent, single-key merge) | `scripts/upgrade-staff-dashboard-caps.mjs` |
| Catalog/defaults assertions (12 docs, D1 masks, no `reservations.cancel`) | `src/modules/permissions/__tests__/constants/roleCatalog.test.ts` |
| Page/UI semantics | `docs/pages/permissions.md` |
| Product-facing Phase 2 summary | `docs/phase-2-rbac-summary.md` |
| Authz matrix (enforced + intent) | `.ai/architecture/permissions-matrix.md` |
| Rules guidance | `.ai/rules/firebase-rules.md`; lessons: `.ai/memory/lessons-learned.md` |