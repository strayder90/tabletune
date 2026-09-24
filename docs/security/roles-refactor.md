# Roles & Permissions — Refactor & Deploy Runbook

> **Status (2026-09-21)**: org-scoped roles + bitmask CRUD permissions refactor is complete in code — model,
> catalog, services, edit-only UI, rules, and emulator tests all green. Migrations are **ready, not yet executed
> against production data**. Deployment to the live Firebase project pending.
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
| Permission catalog | 15 string permission docs (`reservations.view`, `venues.manage`, `reservations.cancel`, …) | **10 deterministic docs** — 6 CRUD resources (`venues`, `floors`, `tables`, `events`, `reservations`, `staff`) + 4 capability flags (`dashboard.view`, `activityLogs.view`, `venues.switch`, `roles.manage`). `reservations.cancel` no longer exists (cancelling is a status change covered by `UPDATE`); `guests.securityNotes.view` is **removed/pruned** — the capability was deleted from the model (no rename target) |
| Permission check | ad-hoc `includes()` per feature | Bitmask helpers in `src/utils/permission.ts` — `hasPermission(mask, requiredBit \| ALL)`, `actionCount(mask)`, `maskHasAny(mask)` — plus `countRoleActions(role)` in `src/modules/permissions/utils/roleStats.ts`; capability reads are direct `capabilities[key] === true` checks (execution/enforcement is **Phase 2** — see §6) |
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

## 3. Migration 1 — `scripts/migrate-org-roles.mjs`

Migrated production from the global model to per-org docs. **DRY-RUN by default**; privileged operator tool
(firebase-admin, bypasses rules). Already executed in production during the org-scoped refactor (2026-09-20).

```
GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
  node scripts/migrate-org-roles.mjs [--project <id>] [--apply] [--delete-global]
```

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
3. Capability flags are derived from strings: `dashboard.view`, `activityLogs.view`, `venues.switch`.
   `guests.securityNotes.view` (**pruned** — capability no longer exists, nothing to rename to).
   `roles.manage` (new-model, no legacy counterpart) defaults to `true` **only** on docs with `kind: 'manager'`;
   `false` elsewhere.
4. Unknown legacy strings are **reported and dropped — never guessed**. The legacy `type` field is removed.
5. Mid-state docs (mask-object `permissions` but no `capabilities`) keep their masks and gain capabilities —
   nothing is zeroed.

### What it does per permission catalog doc

- **Upgrades** the canonical 10 ids to the full shape (`type: crud|capability`, `resource`/`capability`,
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
> with the service layer; a rules-only deploy against an old app build (or vice versa) breaks the roles UI.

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
2. **Backup current data posture** — export `users` + `roles` + `permissions` collections (Firebase Console →
   export, or `firebase firestore:export`).
3. **Dry-run `migrate-role-bitmasks.mjs`** against a COPY of production (or the emulator) first; inspect the
   printed plan: role docs to upgrade (string counts → mask/cap maps), permission docs to prune/create, and any
   `⚠ dropped unknown string` lines.
4. **Apply**: `--apply` → verify a sample org's role docs now carry mask maps + capabilities and the stale
   permission docs are gone. Re-run dry-run — it must report zero pending writes (idempotency check).
5. **Purge custom roles (optional, destructive)**: `--apply --purge-custom` AFTER confirming no org relies on a
   custom role (the UI/edit is 3-defaults-only now).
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
   Permissions tab shows the 10-doc catalog chips; edit Manager → toggle CRUD checkboxes + All + capabilities,
   save, reload → persisted; staff assignment resolves `roleId`; a second org's roles are never visible/editable.

## 6. Phase boundary — Phase 1 (done) vs Phase 2 (deferred)

| | Phase 1 (this refactor) | Phase 2 (deferred, NOT in scope) |
|---|---|---|
| Model | Bitmask role docs, 10-doc catalog, fixed 3 defaults | — |
| Rules | Rule-layer gates: create=seeded kinds, delete=super_admin; org scoping (already) | Mirrored *resource* gates on every collection (per-resource `hasPermission`-style rules) |
| UI | Read/edit role definitions (`/admin/roles`), mask captions | **Enforcement**: `useCan()`/`hasPermission` gating of nav items, routes, and action buttons per permission; hiding add/delete affordances based on masks |
| Data | Migration scripts + runtime legacy upgrade | migration of any further model changes |
| Tests | ≥90% on touched files; rules emulator suites | whatever Phase 2 adds |

The Phase-1 bitmask helpers (`hasPermission`, `actionCount`, `maskHasAny` in `src/utils/permission.ts`;
`countRoleActions` in `src/modules/permissions/utils/roleStats.ts`) are ready for Phase 2 to consume — nothing in the
UI enforces them yet by design.

## 7. Verification evidence (already in repo)

| Evidence | Location |
|----------|----------|
| Unit suite — 2,954 tests, 0 failures | `npm test` |
| Bitmask utils — 34 tests (masks, ANY, popcount) | `src/utils/permission.test.ts` |
| Roles rules suite (org isolation, seed-only create, super_admin-only delete, roleId assignment) | `scripts/rules-tests/roles-rules.test.mjs` |
| Users rules suite (pivots, P0/P1) | `scripts/rules-tests/users-rules.test.mjs` |
| Migration 2 script (dry-run default, config-preserving conversion, purge-custom) | `scripts/migrate-role-bitmasks.mjs` |
| Catalog/defaults assertions (10 docs, D1 masks, no `reservations.cancel`) | `src/modules/permissions/__tests__/constants/roleCatalog.test.ts` |
| Page/UI semantics | `docs/pages/permissions.md` |
| Authz matrix (enforced + aspirational) | `.ai/architecture/permissions-matrix.md` |
| Rules guidance | `.ai/rules/firebase-rules.md`; lessons: `.ai/memory/lessons-learned.md` |