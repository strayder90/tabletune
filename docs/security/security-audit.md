# TableTune Security Audit

> Historical where it describes `users` or organization self-create and `registerUser`: all three are removed. Current
> behavior: [Permissions](../pages/permissions.md#organizations-and-account-creation).

> **Status**: ✅ **AUDIT + REMEDIATION COMPLETE** — original read-only audit below; P0/P1 fixes implemented and
> emulator-verified on 2026-09-20 (see [§12 Remediation](#12-remediation--2026-09-20--fixed--emulator-verified)). Only
> remaining manual action: **deploy the rules** (`firebase deploy --only firestore:rules`).
> **Audit date**: 2026-09-20 · **Auditor**: orchestration pipeline (read-only audit) + inline execution (fix phase —
> orchestrator subagent unavailable in-session, see §12 notes)
> **Scope**: Authentication, authorization, roles/permissions, organization isolation, Firestore Security Rules,
> Firestore data model, onboarding/registration compatibility with the future landing-page flow.
> **Follow-up**: fix order → `docs/security/fix-plan.md` (all items now ✅ or documented).

---

## 1. Executive Summary

**Verdict: `GAPS FOUND` — multi-tenant isolation is largely sound, but there are privilege-escalation holes in the
identity pivot that must be closed before production.**

The Firestore ruleset wired to the Firebase deployment (`firebase.json` → `.config/firebase/firestore.rules`, ~19.4K,
camelCase) is **no longer the permissive 177-byte stub** that some stale `.ai` knowledge files describe. It is a
**hardened, role-based, deny-all-root, org-scoped camelCase ruleset** (469 lines) covering 12+ tenant collections.

That is the good news. The bad news: the hardened ruleset has a **critical asymmetry between the `users` create and
`users` update/delete paths**. The update path is pivot-constrained (add-only on `role` / `organizationId` /
`venueIds`), but the **create path is NOT** — and since `getUserRole()` / `getUserOrgId()` / `isSuperAdmin()` all derive
from `users/{uid}` (the doc the attacker controls at register), a normal user can escalate to `super_admin` at
registration timeasiay.

The security boundary is **Firestore Security Rules, never the frontend**. Frontend Redux/localStorage/route-guards are
UX only and are correctly **not** the boundary — but the current rules trust the users-doc pivot, and the users-doc
create rule lets a user mint that pivot however they like.

---

## 2. Scope & Method

- Inspected `.config/firebase/firestore.rules` (active, camelCase, 469 lines) fully and verbatim.
- Inspected `firebase.json` rules wiring + `.config/firebase/firestore.indexes.json` (camelCase indexes).
- Inspected collection helpers: `src/services/*.ts` (camelCase COLLECTION_NAME constants), `src/services/roles.ts`
  (getUserRole), `src/services/users.ts` (getUser/getUserByOrgId + pivot write functions), `src/types/firestore.ts`,
  `src/modules/authorization/*` (guards, authService, register/user-create flow), `src/modules/venues/*` (onboarding,
  owner-profile sync, useActiveVenue), `src/modules/permissions/*` (role catalog, permission groups).
- Cross-checked collection names used by services against rules `match` clauses and the indexes file.
- **No code, rules, or data were modified** (per audit instruction #16).

> ⚠️ **NOTE ON STALE KNOWLEDGE**: `.ai/rules/firebase-rules.md` currently states the active rules are a 177-byte
> permissive stub and that the hardened rules live only in a snake_case `.backup.2`. **That is outdated.** On disk
> today, `firebase.json` wires `.config/firebase/firestore.rules` — the hardened **camelCase** ruleset — and the
> indexes file uses the same camelCase names. The snake_case `.backup.2` and 186-byte `.backup` are historical
> artifacts (`.backup.2` is explicitly marked `DO NOT DEPLOY`). The byte-level source of truth is `firebase.json`
> (`firestore.rules` → `.config/firebase/firestore.rules`) plus the active rules file itself. This doc records the
> currently-wired deployment reality so agents do not "fix" by deploying a stale backup.

---

## 3. Architecture & Collection Model

### Tenant chain

```
organizations/{orgId} (ownerId, single-owner orgs: ownerId == uid)
    └── venues/{venueId}.organizationId (+ .ownerId)
         ├── tables/{tableId}.venueId (+ .organizationId)
         ├── events/{eventId}.organizationId (+ .venueId)
         ├── eventFloorMaps/{id}.organizationId (immutable)
         ├── floorMaps/{mapId}.organizationId (+ .venueId)
         ├── guestProfiles/{id}.organizationId
         ├── reservations/{id}.organizationId (+ .venueId)
         ├── roles/{roleId}.organizationId (custom roles) | null (system)
         ├── permissions/{id}.organizationId = null (system catalog)
         └── activity_logs/{id}.organizationId
    └── users/{uid}.role + .organizationId + .venueIds (identity pivot — see #6)
```

### Collection-name consistency (camelCase)

All service COVERAGE constants, Firestore rules `match` paths, and the index file use **camelCase**
(`floorMaps`, `guestProfiles`, `eventFloorMaps`, `eventFloorMaps`, `reservations`, `eventFloorMaps`, `activityLogs` →
`activity_logs` only). The one snake_case collection by design is `activity_logs` (used by
`src/services/activityLogs.ts`), which has a matching `match /activity_logs/{logId}` clause. ✅ consistent.

**Key reality check**: the baggage "snake_case vs camelCase mismatch" from older memory is **resolved** — the wired
ruleset + indexes are camelCase and match the code. Do not re-introduce snake_case.

---

## 4. Roles

| Role            | Vocabulary id                       | Where stored              | How assigned                                                        |
|-----------------|-------------------------------------|---------------------------|---------------------------------------------------------------------|
| `super_admin`   | system (not in `roles` catalog)     | `users/{uid}.role`        | onboarding owner-profile typically `venue_owner`; **must never be self-assignable** |
| `venue_owner`   | system page role + user role        | `users/{uid}.role`        | owner-profile sync via `useEnsureOwnerDoc` / `useEnsureOwnerUserDoc` + `createUserIfAbsent` |
| `manager`       | system page role + user role        | `users/{uid}.role`        | org admins create org-mates with a real org |
| `hostess`       | system page role + user role        | `users/{uid}.role`        | org admins create org-mates with a real org |
| `staff`         | system page role + user role        | `users/{uid}.role`        | org admins create org-mates with a real org |

- `UserRole` (authoritative in `src/types/firestore.ts`): `super_admin | venue_owner | manager | hostess | staff`.
- `StaffRole` (in `src/modules/staff/types.ts`): `venue_owner | manager | hostess | staff` (no `super_admin`).
- **Role is the single source of truth on the backend via `getUserRole()`** reading `users/{request.auth.uid}`; the
  frontend mirrors it in Redux from the same users doc (hydration on login) — see §6.

### Escalation-relevant gaps

1. **Create (register) path not pivot-guarded** — the big one (see §6 P0).
2. **UI route guards are role-blind**: route protection = `AuthorizationGuard` (auth) + `DashboardGuard`/`OnboardingGuard`
   (venue presence). There is **no role-based route/UI gating** (`isSuperAdmin()`/`roleIn()` are derived client-side but
   not enforced as guards). This is not itself a leak — Firestore rules are the boundary — but it means the **UI does
   not hide actions by role**, so any role-gated UI feature must be verified against rules, not assumed gated.

---

## 5. Permissions

- Roles = catalog of named roles; Permissions = individual capabilities; a role grants a set of permissions.
- `roles` collection: system catalog (`organizationId: null`) + org-custom roles (`organizationId` set).
- `permissions` collection: system catalog (readable by any authenticated user; per org-custom custom catalog).
- The client permission matrix lives in `.ai/architecture/permissions-matrix.md` (aspirational); the **Firestore rules
  are the enforcement boundary**, keyed on `roleIn([...])` + `getUserRole()`.

### Frontend vs backend enforcement

| Layer          | What enforces roles?                                                     | Valid? |
|----------------|--------------------------------------------------------------------------|--------|
| Routes / UI    | Guards gate only on **auth + venue presence**; role-blind                | ⚠️ Not a security boundary (fine as UX) |
| Redux / selectors | `selectUserRole`/`roleIn`/`isSuperAdmin` mirrors from users doc       | ⚠️ Client mirror only — never trust for authz |
| Service layer  | `src/services/roles.ts` `getUserRole`, `src/services/users.ts` pivot | ✅ Uses rules-reading doc |
| **Firestore Rules** | `getUserRole()`/`isSuperAdmin()`/`roleIn()` gates every collection | ✅ **The boundary** |

**Conclusion**: the boundary layer is correctly at the rules, and the client mirrors role/org from the identical users
doc (no separate client-authoritative store). The weak link is **that same users doc is controllable at create**.

---

## 6. The Critical Hole: `users` create pivot

### Rules (verbatim, create branch of `match /users/{userId}`)

```
allow create: if isSuperAdmin()
  || (
    isAuthenticated()
    && userId == request.auth.uid
    && request.resource.data.uid == userId
  )
  || (
    roleIn(['venue_owner', 'manager'])
    && request.resource.data.organizationId == getUserOrgId()
  );
```

- The **self-create branch** (`userId == request.auth.uid && uid == userId`) is the **register flow** and is the only
  clause a brand-new user controls. It **does not constrain `role`, `organizationId`, or `venueIds`**.
- **Consequence**: a registering user can create their own `users/{uid}` with `role: 'super_admin'` (and any
  `organizationId`). Since `getUserRole()` reads `users/{uid}.role`, `getUserOrgId()` reads
  `users/{uid}.organizationId`, and **every** collection gate calls `isSuperAdmin()`/`getUserOrgId()` — the attacker now
  has:
  - `role: 'super_admin'` → `isSuperAdmin()` true → bypasses **all** read/write/update/delete org checks everywhere.
  - Any `organizationId` → `getUserOrgId()` arbitrary → cross-tenant list scope on `venues`/`tables`/`events`/
    `reservations`/`guestProfiles`/`roles`(custom)/`activity_logs`.
- **This is the P0**. It defeats the entire architecture: organizations/venues/events/reservations are all org-scoped
  server-side, but the identity pivot that defines "your org" is mintable by the user.

### Contrast — why the UPDATE path is protected (thus the asymmetry)

```
allow update: if isSuperAdmin()
  || (
    roleIn(['venue_owner', 'manager'])
    && resource.data.organizationId == getUserOrgId()
  )
  || (
    userId == request.auth.uid
    && (
      !resource.data.keys().hasAny(['role'])
      || request.resource.data.role == resource.data.role
    )
    && (
      !resource.data.keys().hasAny(['organizationId'])
      || request.resource.data.organizationId == resource.data.organizationId
    )
    && (
      !resource.data.keys().hasAny(['venueIds'])
      || request.resource.data.venueIds == resource.data.venueIds
    )
  );
```

Self-update is **add-only on the pivot** — role/org/venueIds cannot be changed once set. So the update path is safe
from reassignment. **But the create path has no such protection**, and create is the registration entry → P0.

### Attack scenario walkthrough

| Scenario | Attacker capability | Blocked? | Why/Where |
|----------|---------------------|----------|-----------|
| Self-create `role: 'super_admin'` | become global super admin | ❌ **NOT blocked** | users create self-branch (above) |
| Self-create arbitrary `organizationId` | target another tenant | ❌ **NOT blocked** | same create branch |
| Update own role to `super_admin` after register | — | ✅ blocked | update add-only pivot guard |
| Register with `role: 'super_admin'` written at create | — | ❌ allowed by rules; the app's own `registerUser` writes only `{uid,email,createdAt}` but rules don't force that | create branch |
| Org-mate created by `venue_owner`/`manager` with any role | — | ⚠️ branch allows `roleIn(['venue_owner','manager'])` to create org-mates | org-wise this is intended; see fix-plan P1 |

---

## 7. Organizations

### storage + lifecycle

- Collection `organizations/{orgId}` with `ownerId` (and legacy guid-derived ids). Single-owner orgs use
  `ownerId == request.auth.uid` and the owner's `users` doc carries `organizationId == <org>`.
- **Create**: a signed-in user, only with `orgId == request.auth.uid` and `ownerId == request.auth.uid`, or a super admin.
  Nobody can create the missing record of somebody else's organization
  — the **onboarding/owner-registration path** (intended; this is how a new owner bootstraps their own org).
- **Update**: org-scoped to owner `ownerId == uid` + `isOrgScope(orgId)`.
- **Delete**: `isSuperAdmin()` only.

> ⚠️ The organizations self-create branch + the users self-create branch together form the onboarding bootstrap.
> Because the users self-create permits arbitrary `role`/`organizationId`, an attacker who can self-create an org they
> "own" can then **also** self-create a `users` doc with `role: 'super_admin'` — so the org-create path is not BY
> ITSELF the hole, but it amplifies the P0 (a self-owned org + a forged super_admin user = full scope). The fix must
> constrain the **users** create pivot; the org create/update rules are otherwise sound.

---

## 8. Firestore Rules — Collection Matrix

Legend — ✅ enforced / ⚠️ partial (gap) / ❌ gap. All rules deny-by-default at root; every collection whitelisted.

| Collection      | Read scope                         | Create                      | Update                        | Delete              | Org isolation | Notes |
|-----------------|------------------------------------|-----------------------------|-------------------------------|---------------------|---------------|-------|
| `users`         | self / org-mates / super ✅         | ⚠️ **self-branch NOT pivot-guarded (P0)** | ✅ self pivot add-only, org-mates org-scoped, super | ✅ owner/super | ⚠️ create gap | register flow |
| `organizations` | owner (uid) / super ✅              | ✅ owner self-create (onboarding) | ✅ owner+scope / super | super ✅ | ✅ | onboarding bootstrap |
| `venues`        | orgScope / owner / super ✅         | ✅ owner+org / super            | ✅ owner+org / super          | super/owner ✅ | ✅ | |
| `tables`        | venue-in-org / super ✅             | ✅ owner+manager+venue-in-org    | ✅ owner+manager+venue-in-org  | owner/manager/super ✅ | ✅ | org via venue |
| `events`        | orgScope / super ✅                 | ✅ owner+manager+org             | ✅ owner+manager+org           | owner/super ✅ | ✅ | |
| `eventFloorMaps`| orgScope / super ✅                 | ✅ owner+manager+org             | **immutable (no update)** ✅    | super ✅          | ✅ | snapshot semantics |
| `floorMaps`     | orgScope / venue / legacy-owner ✅  | ✅ org+venue or owner            | ✅ org / super                  | super ✅          | ⚠️ legacy owner fallback | dual-shape legacy support |
| `guestProfiles` | orgScope / self / super ✅          | ✅ org / owner                  | ✅ org / super                  | owner/super ✅     | ✅ | |
| `reservations`  | orgScope / super ✅                 | ✅ org + venue-in-org            | ✅ org (role-gated)             | owner/super ✅     | ✅ | |
| `roles`         | system (org null) + org custom ✅    | ✅ system (super) + org-custom   | ✅ super + org                 | super ✅          | ✅ | |
| `permissions`   | any-authenticated (read) ✅          | ✅ idempotent create             | ✅ super                        | super ✅          | n/a (catalog) | system catalog |
| `activity_logs` | orgScope / super ✅                 | ✅ org (append)                  | ❌ no update/delete (append-only) ✅ | super only | ✅ | immutable audit trail |

**Overall**: isolation is enforced with org-scope helpers everywhere; role vocabulary used consistently
(`super_admin | venue_owner | manager | hostess | staff`). The single structural hole is the **users create pivot** (P0),
plus two P1s listed in the fix plan (venue_owner/manager org-mate create role whitelist; reservations update vs
guestProfiles update role-matrix consistency).

---

## 9. Attack Scenarios (verified against rules)

| # | Attempt | Prevented? | Mechanism |
|---|---------|-----------|-----------|
| 1 | Org A reads B's reservation | ✅ | `get/list` require `organizationId == getUserOrgId()`; super only |
| 2 | Move doc `organizationId` A→B on update | ✅ for self (add-only) ; ⚠️ org-admin update is org-scoped to their own org | users update add-only pivot + org-conditioned branches |
| 3 | Guess venueId of another org's venue | ✅ | `isVenueInOrg`/venue get requires `isOrgScope`/org match |
| 4 | Make self `super_admin` at register | ❌ **NOT blocked (P0)** | users self-create branch writes arbitrary role |
| 5 | Make self `venue_owner` at register | ❌ **NOT blocked (P0 — same branch)** | users self-create |
| 6 | Mint `super_admin` org-mate via org-admin create | ⚠️ org-admin create branch doesn't restrict role to a safe enum | users create org-mate branch — P1 |
| 7 | Change another user's org | ✅ | only super (global) or org-admin within own org |
| 8 | Trust localStorage/Redux org | ✅ Client changes don't bypass rules; rules derive org from users doc server-side | rules are the boundary — but the users doc is the P0 pivot |

---

## 10. What Is Correct Already

- Deny-all root + explicit whitelist per collection; no fragile open `{document=**}` rules.
- Org-scope helpers (`getUserRole`, `getUserOrgId`, `isOrgScope`) used uniformly; `super_admin` global bypass is
  consistent.
- **Add-only pivot guard on self-update** of `role`/`organizationId`/`venueIds` (the pivot cannot be reassigned after
  onboarding) — historically the "right" identity rule.
- `eventFloorMaps` immutable; `activity_logs` append-only; `permissions` catalog idempotent.
- camelCase wiring matches camelCase code + camelCase indexes (reconciled; no snake_case drift to fix).
- Firestore (not Redux/localStorage) is the stated and enforced boundary; client selectors mirror the same user doc.

## 11. What Must Change Before Production (summary — details + order in fix-plan.md)

1. **P0 — `users` self-create must be pivot-add-only like its update**: whitelist the create payload to
   `{uid, email, createdAt[, firstName/lastName]}` + enforce that a self-creating user never writes `role`,
   `organizationId`, or `venueIds`; and restrict `role` on the org-mate create branch to a safe enum
   (`venue_owner|manager|hostess|staff` — never `super_admin`). This closes scenarios 4, 5, 6 and hardens the
   onboarding bootstrap.
2. **P1 — org-admin create of org-mates**: constrain `request.resource.data.role` to the non-super enum and require
   the created doc's `organizationId == getUserOrgId()` (already) — prevents minting `super_admin` org-mates.
3. **P1 — verify reservations vs guestProfiles role-matrix parity** on update/delete branches (both should gate on the
   same role set for org-scoped ops).
4. **P2 — remove the now-redundant stale-knowledge claims** in `.ai` (177-byte stub doc; snake_case backup doc) so
   agents act on the real wiring; add a security-rules verified marker.
5. **P3 (future)** — landing-page register → auto-email + temp-password → onboarding. The current rules already support
   self-register + self-org create structurally; only the P0 pivot whitelist must land first.

Detailed rule-snippet fixes, affected files, and test plan: **see `docs/security/fix-plan.md`**.

---

## 12. Remediation — 2026-09-20 (✅ FIXED + emulator-verified)

> The items below were implemented against `.config/firebase/firestore.rules` on 2026-09-20 and verified with the
> **Firestore rules emulator** (`npm run test:rules`, 29/29 assertions pass). The later owner-bootstrap hardening did
> **not** change rules, indexes, or migrations: the rule contract still matches all write paths (`registerUser` writes
> `{uid,email,createdAt}`; `users.createUserIfAbsent`, called through `useEnsureOwnerUserDoc` from `useEnsureOwnerDoc`
> and venue-create success, writes `{uid, role:'venue_owner', organizationId:uid, venueIds:[]}` plus profile defaults).

### ✅ P0 — `users` self-create pivot whitelist (closes audit scenarios 4 & 5)

`match /users/{userId}` create clause now accepts only three shapes:

1. **Plain registration identity doc** — `{uid, email, createdAt, …}` with **no** `role`/`organizationId`/`venueIds`
   keys (the `registerUser` service contract).
2. **Owner-bootstrap exception** — `organizationId == auth.uid && role == 'venue_owner'`, with `venueIds` either
   absent or empty (`size() == 0` — owner bootstrap writes `venueIds: []` through `createUserIfAbsent`). `role: 'super_admin'`
   at create is denied in every branch.
3. **Org-mate create by an org-admin** — `roleIn(['venue_owner','manager'])` + org match + role enum (see P1).

**Bonus P0 vector found during the fix (was NOT in the audit):** the old self-**update** guard was pivot *add-only*
(role/org/venueIds could be **added once**) — so a fresh register doc with no `role` could self-update into
`role:'super_admin'`. Self-update is now strictly **pivot-IMMUTABLE** using key-presence ternaries:
`resource.data.keys().hasAny(['role']) ? new.role == old.role : !new.keys().hasAny(['role'])` (same for
`organizationId`, `venueIds`). Profile fields stay self-editable.

### ✅ P1 — org-mate role-enum whitelist (closes audit scenario 6)

- **Create**: `request.resource.data.role in ['venue_owner','manager','hostess','staff']` — never `super_admin`.
- **Update**: org-admin branch additionally requires `request.resource.data.role != 'super_admin'` and freezes the org
  (`request.resource.data.organizationId == getUserOrgId()`).

### ✅ P2 — pivot parity + .ai/doc correction

- **P2a matrix parity**: documented as intentional — `users.update` org-mate branch is `venue_owner|manager|hostess|staff`
  (identity docs + staff venue assignment), `guestProfiles`/`reservations` update gate on the same broader set; no
  escalation path exists (`venueIds` carries no authorization weight in rules; `StaffPage` uses it for staff assignment).
- **P2b venueIds/org pivot parity**: covered by the immutable-key-presence guards on self-update (can't add/remove/
  change) + org frozen on org-mate update.
- **P2c stale `.ai` knowledge**: corrected `.ai/rules/firebase-rules.md`, `.ai/skills/data-firestore/SKILL.md`,
  `.ai/architecture/permissions-matrix.md`, `.ai/context/known-issues.md` — the "177-byte permissive stub / snake_case
  backup" claims are replaced with the wired hardened-ruleset reality + P0/P1 **RESOLVED** markers.
- **P2d deploy-verification marker**: `firebase.json` → `.config/firebase/firestore.rules` is the ONE ruleset a deploy
  pushes; live deployment still needs the manual step below.

### Simulator evidence (`npm run test:rules` → `scripts/rules-tests/users-rules.test.mjs`, 29/29 PASS)

| # | Assertion | Result |
|---|-----------|--------|
| 1 | register self-create `{uid,email,createdAt}` | ✅ allowed |
| 2–6 | self-create with `role:'super_admin'` / `venue_owner` / forged `organizationId` / non-empty `venueIds` / `uid != userId` | ✅ all denied |
| 7 | self-create with `venueIds: []` (service default) | ✅ allowed |
| 8–10 | owner-bootstrap (`organizationId==uid`, `role:'venue_owner'`); bootstrap with `role:'super_admin'` denied | ✅ allowed / denied |
| 11–17 | self-update role/org/venueIds immutability (incl. the register-doc **add-role** vector); staff cannot self-assign venueIds or change role | ✅ all denied |
| 18–22 | org-mate create: `staff`/`manager` allowed; `super_admin`/cross-org denied; `hostess` denied | ✅ |
| 23–28 | org-mate update: role-enum allowed; `super_admin`/org-change denied; venueIds add+remove allowed; hostess update denied | ✅ |
| 29 | unauthenticated create | ✅ denied |

### Required manual action — deploy

```bash
# From repo root (firebase-tools is a devDependency):
npx firebase deploy --only firestore:rules
# or: npm exec firebase deploy -- --only firestore:rules
```

> ⚠️ Verify the live posture in the **Firebase Console → Firestore → Rules** tab (deployed rules + version history).
> There is **no `rules:list` CLI command** in firebase-tools v15 — `firebase rules:list` / `firebase
> firestore:rules:list` both error with "not a Firebase command" (the old `firestore:rules:*` subcommands were
> removed).

Run `npm run test:rules` locally before deploying (needs Java ≥21; see docker fallback in `fix-plan.md` §Verification).
Deploy the rules **together with** any app build that depends on them — the service layer already matches this contract,
so a rules-only deploy is safe here.

### Orchestrator-routing deviation (transparency note)

Per `AGENTS.md`, project work routes through the `orchestrator` subagent. Spawning it failed in this session
(*"OpenCode's free tier can only be used from within OpenCode"* — provider/catalog limitation snapshotted at session
launch). The fix phase was therefore executed **inline** (Build mode) with this deviation recorded in
`.ai/memory/lessons-learned.md` (entry 2026-09-20 "Agent catalog snapshots at session launch").
