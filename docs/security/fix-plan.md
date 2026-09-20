# Security Fix Plan — TableTune

> **Status**: Planned — read-only audit produced. No code/rules/deployment changes have been made.
> **Plan date**: 2026-08-09 · **Basis**: [`docs/security/security-audit.md`](security-audit.md)
> **Order**: P0 → P1 → P2 → P3. Each item gives the exact rule/src change, evidence, and a test/verification step.
> **Boundary reminder**: The security boundary is **Firestore Security Rules**, never the frontend. All fixes below are
> rule changes (+ the matching deploy), except P3 which touches the auth service + onboarding flow.

---

## Severity legend

| Level | Meaning |
|-------|---------|
| **P0** | Privilege escalation / cross-tenant R/W/D exploitable TODAY by a normal, unprivileged user. Fix first. |
| **P1** | Escalation requires a lower-but-privileged role (org-admin path) — still defeats org isolation. Fix next. |
| **P2** | Hardening / drift cleanup / defense-in-depth; no active hole, but should land before production hardening passes. |
| **P3** | Future onboarding/registration flow — not required for the current MVP (no landing-page register flow exists yet). |

---

## P0 — `users` self-create (register) pivot is unconstrained → arbitrary role + org forgery

**Severity**: P0 — any unauthenticated-or-registering user escalates to `super_admin` and reads/writes cross-tenant.

**Where**: `.config/firebase/firestore.rules`, `match /users/{userId}` — the **create** clause (register/onboarding
branch). This is the *create asymmetry*: the `update` path is pivot **add-only** (role/`organizationId`/`venueIds`
cannot change), but the **create** path lets a registering user write those pivot fields arbitrarily.

**Current rule (create clause, self / register branch)**:

```text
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

The middle (self-create) branch only constrains `uid == userId` — it does **not** constrain `role`,
`organizationId`, or `venueIds`. Since `getUserRole()` / `getUserOrgId()` read `users/{uid}`, a registering user can:

1. Mint `users/{selfUid}` with `role: 'super_admin'` → all subsequent `isSuperAdmin()` checks pass.
2. Set a forged `organizationId` / `venueIds` in the same create → `getUserOrgId()` returns the attacker's chosen org;
   every org-scope gate (`getUserOrgId() == requestedOrg`) passes against orgs the attacker chose, which is how
   cross-tenant read/write/delete becomes possible (the pivot is derived from the attacker-controlled user doc).
3. Result: bypasses every `matched` role/org check in the hardened ruleset because the helpers trust the pivot the
   attacker just minted.

**Complete the same-class pivot guard the UPDATE path already has** → make `users` create **whitelist the payload to
registration identity fields only**, never letting the creator set `role`, `organizationId`, or `venueIds`:

```text
// Register flow (AuthStateBootstrap/SignUp + useEnsureOwnerDoc) self-creates users/{uid}
// with ONLY identity pivot fields. role/organizationId/venueIds are NEVER client-set here:
// role defaults are derived server-side on the org/venue pivot docs, not at user-create.
allow create: if isSuperAdmin()
  || (
    isAuthenticated()
    && userId == request.auth.uid
    && request.resource.data.uid == userId
    // ─ require the pivot fields to be ABSENT (or == auth.uid for org-owner bootstrap) ─
    && !request.resource.data.keys().hasAny(['role', 'organizationId', 'venueIds'])
  )
  || (
    roleIn(['venue_owner', 'manager'])
    && request.resource.data.organizationId == getUserOrgId()
  );
```

> ⚠️ **Migration consideration**: the onboarding bootstrap (`useEnsureOwnerDoc`) may currently write an owner user doc
> where `organizationId` is expected at create so the owner's own org-scope works. That is a **legitimate exception**
> (a `venue_owner` minting their own org). The fix plan must keep a narrow allow for
> `organizationId == request.auth.uid` (owner-bootstrap), but **never** for assigning an *arbitrary different* org,
> and **never** for `role`. The exact exception set must be reconciled against `useEnsureOwnerDoc` (P2 verification
> item below) before hardening is deployed, or self-onboarding breaks.

**Evidence**: `src/services/users.ts` + `src/modules/authorization/services/authService.ts` (register/self-create);
`getUserRole()`/`getUserOrgId()`/`isSuperAdmin()` read `users/{uid}` in `.config/firebase/firestore.rules` lines 49-65.

**Verification**: after the fix, a registration where `request.resource.data.keys().hasAny(['role'])` is **denied**.
Attempt `role: 'super_admin'` at create → firestore rules simulator rejects.

---

## P1 — org-mate create branch can mint `super_admin` (role-enum not constrained)

**Severity**: P1 — a `venue_owner`/`manager` in an org can create an org-mate `users` doc with `role: 'super_admin'`
(and an arbitrary org), defeating isolation without the P0 self-create hole.

**Where**: same `users` create clause, the org-mate branch (`roleIn(['venue_owner','manager']) && organizationId ==
getUserOrgId()`). It validates org scope but places **no constraint on `request.resource.data.role`**.

**Add a role-enum whitelist to the create (org-mate) branch** (never `super_admin`, never reusing any role outside
the org's allowed set):

```text
  || (
    roleIn(['venue_owner', 'manager'])
    && request.resource.data.organizationId == getUserOrgId()
    && request.resource.data.role in ['venue_owner', 'manager', 'hostess', 'staff']
  );
```

**Evidence**: rule lines 100-109 (org-mate create branch) lack any `request.resource.data.role` check; role enum
`UserRole = 'super_admin' | 'venue_owner' | 'manager' | 'hostess' | 'staff'` in `src/types/firestore.ts:150`.

**Verification**: an org-admin creates a user with `role: 'super_admin'` → denied; with `role: 'staff'` → allowed.

---

## P2 — pivot-consistency hardening + stale-knowledge cleanup (no active hole, do before production hardening)

These are not exploitable by themselves; they close latent drift and re-align docs with the verified deployment.

### 2a. `users` update vs reservations/guestProfiles update-role matrix parity

The update path allows self-update of non-pivot fields but org-mates update under `roleIn([...])` org-scope. Ensure the
role set used for **guestProfiles / reservations / users** updates is identical so org-mates can't reach an update
through one collection with a role the sibling denies. Audit `roleIn` sets across ALL update clauses (currently
`guestProfiles.update`: venue_owner|manager|hostess|staff; `reservations.update`: venue_owner|manager|hostess|staff;
`users.update`: venue_owner|manager). Confirm intent and unify.

### 2b. `organizations` / `venueIds` pivot constraint parity on user update

The update pivot guard keeps `organizationId`/`venueIds` add-only. Verify `venueIds` cannot be *removed* by the
org-mate update branch (add-only guard should cover absence, not just equality). Extend the self-update add-only check
to also forbid *removing* existing venueIds/org (not just overwriting with different values).

### 2c. Correct stale `.ai` knowledge (agents must act on the deployed reality, not the old stub claim)

The previous `.ai/rules/firebase-rules.md` and related context claimed a **177-byte permissive fingerprint stub** was
the only deployed ruleset, and that indexes were snake_case while services were camelCase. **Verified reality
(2026-08-09)**: the hardened **camelCase** ruleset (`firestore.rules`, 469 lines) with **camelCase matching
(`firestore.indexes.json`)** is what `firebase.json` references and deploys. The stale claims are disproved by
`firebase.json` + `.config/firebase/`. Fix the `.ai` docs to match the verified reality (see P2 deliverables) so
future agents audit the real ruleset instead of a phantom stub.

### 2d. (Optional) deploy-verification marker

Add a note in `.ai` confirming which ruleset `firebase deploy --only firestore:rules` actually pushes (`firebase.json`
→ `.config/firebase/firestore.rules`), so the "is it deployed?" ambiguity is removed from future audits.

---

## P3 — landing-page register flow (future — NOT required for MVP)

The landing page / public registration does **not exist yet** (no email-verification + temp-password onboarding flow).
When it is built, pair it with the P0 users-create whitelist so a landing registration cannot self-mint `super_admin`.
This is tracked here only so the P0 fix and the future register flow share the same pivot contract.

---

## Rollout order

1. **P0** users-create whitelist (`firestore.rules`) — the only exploit with a P0 bar.
2. **P1** org-mate create role-enum (`firestore.rules`).
3. **P2** matrix parity + pivot parity + `.ai`/docs correction (purely additive rules hardening, no behavior change for
   legitimate flows).
4. Verify with the Firestore rules **simulator** for each collection (`users` create w/role super → denied; w/role
   staff → allowed; owner-bootstrap org self-create → allowed).
5. Deploy rules + matching app build together (the service layer was refactored in lockstep — never deploy rules alone).

> See the full evidence + attack-matrix tables in [`docs/security/security-audit.md`](security-audit.md).
