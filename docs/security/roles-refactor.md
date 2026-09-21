# Organization-Scoped Roles — Refactor & Deploy Runbook

> **Status**: code + tests + rules emulator verification complete (2026-09-20). Migration script ready,
> **not yet executed against production data**. Deployment to the live Firebase project pending.
>
> Supersedes the global role model: `roles/<id>` with `type:'system'`, `organizationId: null`, seeded once
> app-wide. **That model no longer exists in code or rules.**

---

## 1. What changed (the org-scoped model)

| Aspect | Before (removed) | After |
|--------|-------------------|-------|
| Manager / Hostess / Staff | Global `roles` docs — `type:'system'`, `organizationId: null`, same id for every org | **Per-organization documents** — `roles/<orgId>:manager`, `roles/<orgId>:hostess`, `roles/<orgId>:staff` (`defaultRoleDocId`), `type:'custom'`, `organizationId: <orgId>`, `kind?: RoleKind` marker (badges/stats only) |
| Custom roles | Org-scoped but mixed with system roles in one query | Org-scoped, same as before, returned with defaults in a single org query |
| `venue_owner` | A global role doc (`organizationId: null`) | **Not a role document** — the org-admin level on `users.role`; rules give it full role admin in its own org |
| Assignment | `user.role === role.id` for system roles, `user.roleId` for custom | **`user.roleId === role.id` only** — `roleId` must reference an existing role doc in the SAME org (`roleIdIsOrgOwned`) |
| Edit protections | System names locked + "Reset to defaults" | Every role fully editable (name, permissions); no Reset; `organizationId`/`type` immutable |
| Delete rights | System roles undeletable | venue_owner can delete ANY role in own org (defaults included); manager cannot delete |

**Isolation guarantee**: same role *name* may exist in many orgs with completely independent ids, permissions, and
lifecycles. Editing org A's Manager never touches org B's. Authorization keys on **org ownership** (`organizationId`
== `getUserOrgId()`), never on role names.

## 2. Rules summary (`.config/firebase/firestore.rules`)

`roles` match block (+ `users` roleId gates), all emulator-verified in `scripts/rules-tests/roles-rules.test.mjs` and
`users-rules.test.mjs` (`npm run test:rules`):

| Operation | Rule |
|-----------|------|
| `read` get/list | `organizationId == getUserOrgId()` (any org member can read) |
| `create` | `roleIn(['venue_owner','manager'])` + `organizationId == getUserOrgId()` + `type == 'custom'` |
| `update` | org role + `request...organizationId == resource...organizationId` (immutable) + `type` immutable; venue_owner or manager |
| `delete` | `roleIn(['venue_owner'])` + org match |
| `users` org-admin create/update | `roleIdIsOrgOwned(request.resource.data)` — `roleId` absent/null OR `exists(roles/<roleId>)` AND its `organizationId == getUserOrgId()`; dangling/cross-org → denied |
| `users` self-update | `roleId` strictly immutable (neither added, changed, nor removed) — mirrors `role`/`organizationId`/`venueIds` |

Emulator notes: a cross-doc `get()/exists()` on a missing (or, emulator-side, unreadable) doc evaluates to an
"evaluation error" but **denies** — same verdict production produces (production `get()/exists()` bypass the target's
read rules and return null for missing docs). Never gate on the error text; assert the allow/deny verdicts.

## 3. Migration — `scripts/migrate-org-roles.mjs`

Migrates existing production data from the global model to per-org docs. **DRY-RUN by default**; privileged operator
tool (firebase-admin, bypasses rules).

```
GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
  node scripts/migrate-org-roles.mjs [--project <id>] [--apply] [--delete-global]
```

| Flag | Effect |
|------|--------|
| *(none)* | **Dry run** — prints every planned write, writes nothing |
| `--apply` | Executes the writes |
| `--apply --delete-global` | ALSO deletes the legacy global system-role docs **after** a reference-safety check (aborts if any user's `roleId` still points at a global doc) |
| `--project <id>` | Target project (overrides the credentials' project) |

### What it does (+ safety steps)

1. **Phase 0** — reads all `users` + `roles` docs.
2. **Per-org default roles** — for each org, creates `<orgId>:manager|hostess|staff`:
   copies the permission set from the matching legacy global doc **if it exists** (preserves existing
   configuration), otherwise falls back to the shipped catalog defaults (manager 12 / hostess 8 / staff 5).
3. **Role rebinding** — for each user whose `role` pivot is `manager|hostess|staff`, sets
   `user.roleId = <orgId>:<role>` (only when the org default doc was created/matched; users with no rebindable role,
   e.g. `venue_owner`, are untouched). Writes go through a **batch pipeline** with rollback on failure.
4. **Idempotent** — existing org docs and correct `roleId` bindings are left untouched; safe to re-run.
5. **Global cleanup (`--delete-global`)** — verifies **no user (any org) references a global role id** via `roleId`
   before deleting; otherwise aborts so you can fix bindings first.

### Service account

Requires `GOOGLE_APPLICATION_CREDENTIALS` + the Cloud Datastore / Firestore Admin role for the target project. Run
from the repo root.

## 4. Deploy runbook (order matters)

> Deploy rules and the matching app build TOGETHER — rules were refactored in lockstep with the service layer; a
> rules-only deploy against an old app build (or vice versa) breaks the roles UI.

1. **Verification gate (repo)** — all green before shipping:
   ```
   npm run lint                          # zero warnings
   npm run typecheck:prod                # tsc --noEmit
   npm test                              # unit suite (roles/permissions/staff coverage ≥90%)
   npm run test:rules                    # Firestore rules emulator (Java 21 — see below)
   ```
   Rules tests need Java ≥21; on a Java-less host run the docker recipe in
   `scripts/rules-tests/users-rules.test.mjs` (npx): throwaway `node:22` container + Temurin 21 JRE tarball.
2. **Backup current data posture** — export `users` + `roles` collections (Firebase Console → export, or
   `firebase firestore:export`), noting apps currently on the old model.
3. **Dry-run the migration** against a COPY of production (or the emulator) first; inspect the printed plan:
   per-org defaults to create, users to rebind, and (if requested) global docs pending deletion. Watch for
   `organizationId: null` legacy docs and custom org roles the script must NOT touch.
4. **Apply**: `--apply` → verify users now carry `roleId` and each org has its own defaults. Re-run dry-run — it
   must report zero pending writes (idempotency check).
5. **Cleanup (still stuck to rules checks)**: `--apply --delete-global` AFTER confirming no dangling references.
6. **Deploy rules + rebuild app** together:
   ```
   firebase deploy --only firestore:rules        # ships .config/firebase/firestore.rules
   npm run build && <deploy the static bundle>   # Vite build
   ```
   (No CI deploy step exists in the repo — verify live posture in Firebase Console → Firestore → Rules tab.
   Note: `firebase rules:list` / `firestore:rules:list` do NOT exist in firebase-tools v15.)
7. **Post-deploy smoke** — venue_owner loads `/admin/roles`, sees DEFAULT Manager/Hostess/Staff badges, edits
   `/admin/roles/<orgId>:manager/edit` end-to-end (save → reload persists); Staff page resolves and saves `roleId`;
   manager login confirms `delete` writes are rejected; a second org's roles are never visible/editable.

## 5. Verification evidence (already in repo)

| Evidence | Location |
|----------|----------|
| Unit suite — 2,938 tests, 0 failures | `npm test` |
| Roles rules suite (org isolation, CRUD matrix, immutability, roleId assignment, self-update) | `scripts/rules-tests/roles-rules.test.mjs` |
| Users rules suite (pivots, P0/P1) | `scripts/rules-tests/users-rules.test.mjs` |
| Migration script (dry-run default, batch pipeline, reference-safe cleanup) | `scripts/migrate-org-roles.mjs` |
| Catalog defaults (12/8/5) asserted | `src/modules/permissions/__tests__/constants/roleCatalog.test.ts` |
| Page/UI semantics | `docs/pages/permissions.md` |
| Authz matrix (enforced + aspirational) | `.ai/architecture/permissions-matrix.md` |
| Rules guidance | `.ai/rules/firebase-rules.md`; lessons: `.ai/memory/lessons-learned.md` |