# Firebase Rules

## Abstraction
- NEVER import Firebase SDK (`firebase/auth`, `firebase/firestore`) directly in components or pages.
- ALWAYS go through a service layer or through TanStack Query hooks.

## Service Layer Placement (split)

- **Firestore services live in `src/services/` (top-level, 12 files)**: `activityLogs.ts`, `errors.ts`, `eventFloorMaps.ts`, `events.ts`, `floorMaps.ts`, `floors.ts`, `guests.ts`, `organizations.ts`, `reservations.ts`, `tables.ts`, `users.ts`, `venues.ts`. Consumed via `src/hooks/*.hooks.ts` (raw `useQuery`/`useMutation`).
- **The ONLY module-scoped service is the auth service**: `src/modules/authorization/services/authService.ts` (Redux-thunk pattern — registerUser, loginUser, logoutUser, getCurrentUser, subscribeToAuthState).

## Service Layer Pattern

### Auth (Redux Thunk pattern)
```
Component → Hook → Thunk → Service (modules/authorization/services/authService.ts) → Firebase SDK
```

### Firestore (TanStack Query pattern)
```
Component → Hook (src/hooks/*.hooks.ts) → useQuery/useMutation → Service (src/services/*) → Firebase SDK (Firestore)
```

The hook IS the boundary. Components never touch Firebase SDK directly.

## Firestore Rules for TanStack Query

1. Create custom hooks in `@modules/<feature>/hooks/` or `src/hooks/` that wrap TanStack Query hooks
2. Firestore reference creation (`doc()`, `collection()`, `query()`) belongs in the service, not in components
3. Use `queryClient.invalidateQueries()` in mutation `onSuccess`/`onSettled` callbacks
4. Never import Firebase SDK in components — the hook/service is the boundary
5. Cache invalidation follows hierarchical query key pattern: `['collection']`, `['collection', id]`

## Firebase Rules (Auth)
- Auth stays on Redux thunks.
- Services map Firebase types to app types before returning. Never leak Firebase types to Redux or components.
- Services throw typed errors (`AuthorizationServiceError`) with human-readable messages.
- Wrapping: `onAuthStateChanged`, `signInWithEmailAndPassword`, `signOut`, `createUserWithEmailAndPassword`.

## Initialization
- Firebase app + auth + firestore are initialized once in `src/firebase/firebase.ts`.
- Config comes from environment variables via `src/firebase/config.ts` (`VITE_FIREBASE_*`, typed by `src/types/env.d.ts`).
- Auth listener starts once at app startup via `AuthStateBootstrap` → `initializeAuthState` thunk.
- Return the unsubscribe function from `onAuthStateChanged` and call it on teardown.

## Firestore Security Rules — DEPLOYMENT REALITY (re-verified 2026-08-11, supersedes the stale "stub" claim)

> ⚠️ **KNOWLEDGE CORRECTION**: earlier `.ai` notes claimed the deployed ruleset was only a 177-byte permissive stub and
> that indexes were snake_case. **That is WRONG and is now corrected** — verified against `firebase.json` +
> `.config/firebase/` on 2026-08-11.

- **Wired ruleset** (`firebase.json` → `"firestore": { "rules": ".config/firebase/firestore.rules", "indexes":
  ".config/firebase/firestore.indexes.json" }`): a **hardened 469-line camelCase ruleset** (deny-all root +
  org-scoped role gates + `users` add-only pivot, P0/P1 fixed 2026-09-20). It is the ONE ruleset wired to a Firebase
  deployment — **BUT its deployment to the live Firebase project is still UNVERIFIED** (no CI deploy step in repo;
  verify live posture via the Firebase Console → Firestore → Rules tab before trusting production — note
  `firebase rules:list` / `firestore:rules:list` do NOT exist in firebase-tools v15).
- **Hardened ruleset detail**: granular role-based rules for `users`, `organizations`, `venues`, `tables`, `events`,
  `eventFloorMaps` (immutable), `floorMaps` (heterogeneous prod/legacy), `guestProfiles`, `reservations`, `roles`,
  `permissions` (global catalog), `activity_logs` (append-only). Collection names are **camelCase**, matching
  `src/services/*` exactly — **no snake_case mismatch** (the earlier "snake_case backup" claim referred to
  `.config/firebase/firestore.rules.backup.2`, an old unused file, NOT the wired ruleset).
- **✅ RESOLVED 2026-09-20 — P0 `users` create self-pivot is unconstrained (privilege escalation)**:
  FIXED in `.config/firebase/firestore.rules` (`match /users/{userId}` create clause). Self-create now accepts only:
  (a) a plain identity doc with **no** `role`/`organizationId`/`venueIds` keys (register flow writes
  `{uid,email,createdAt}`), or (b) the owner-bootstrap exception (`organizationId == auth.uid && role == 'venue_owner'`,
  `venueIds` limited to empty). A second P0 vector was found + fixed in the same pass: the old self-update "add-only"
  guard allowed ADDING pivot fields to a doc that lacked them (e.g. a fresh register doc with no `role` could
  self-update into `super_admin`); self-update is now strictly pivot-IMMUTABLE (role/org/venueIds can be neither added,
  changed, nor removed), and `roleId` joined that immutability list for the roles refactor. Verified with the Firestore
  rules emulator: the `users` + `roles` rules suites pass (`npm run test:rules`). Full plan + evidence:
  `docs/security/fix-plan.md`.
- **✅ RESOLVED 2026-09-20 — P1 org-mate create**: the org-admin create branch (`venue_owner`/`manager`) now constrains
  `request.resource.data.role in ['venue_owner','manager','hostess','staff']` — `super_admin` can never be minted by
  an org-mate create. Org-mate **update** likewise requires `role != 'super_admin'` and freezes the org
  (`request.resource.data.organizationId == getUserOrgId()`). Emulator-verified (create `role:'super_admin'` denied,
  `role:'staff'` allowed; update to super_admin denied, org change denied).
- **✅ RESOLVED 2026-09-20 — organization-scoped roles refactor**: the `roles` match block was rewritten for the
  org-scoped model — there are **no `type:'system'` / `organizationId: null` roles anymore**. Every role is an
  org-owned document (`organizationId` required, `type:'custom'` required, both immutable on update). Reads/list are
  org-scoped (`resource.data.organizationId == getUserOrgId()`); create requires `roleIn(['venue_owner','manager'])`
  + org match + `type:'custom'`; update requires org match + immutable `organizationId`/`type`; **delete is
  `venue_owner`-only**. The `users` org-admin create/update branches gate `roleId` via `roleIdIsOrgOwned(incomingData)`
  (exists + org-match of the referenced `roles/<id>` doc; absent/null roleId is always fine), and self-update keeps
  `roleId` pivot-immutable alongside `role`/`organizationId`/`venueIds`. Emulator-verified:
  `scripts/rules-tests/roles-rules.test.mjs` (org isolation, venue_owner CRUD incl. default-role delete, manager
  no-delete, orgId/type immutability, roleId assignment matrix) — full `npm run test:rules` green. Migration +
  deploy runbook: `docs/security/roles-refactor.md`.

### In-app enforcement reality

- `UserRole` (`super_admin | venue_owner | manager | hostess | staff`) is modeled in `src/types/firestore.ts`; `StaffRole` (`venue_owner | manager | hostess | staff`) in `src/modules/staff/types.ts`.
- **Role-based route guards DO exist (Phase 2 RBAC).** `PermissionGuard` (`src/modules/authorization/components/PermissionGuard.tsx`) wraps a route with a CRUD `resource` + `action` or a `capability` flag, resolving through `usePermissionGate()`. Baseline route protection is `AuthorizationGuard` (auth state) + `OnboardingGuard` + `DashboardGuard`; role/permission gating is layered on top of those, and `/onboarding` stays ungated so no account can be locked out of setup.
- Capability flags and the `roles.manage` gate are **in-app only**: the rules still authorize `roles/*` writes by the caller's `users.role`. See `docs/security/roles-refactor.md` §6.
- **Write-side resource permissions are enforced in the rules (Phase 2):** `getUserRoleId()` / `roleMask(resourceName)` / `can(resourceName, action)` gate six write families (`users`/staff, `venues`, `tables`, `events`, `floorMaps` org branch, `reservations`) as an ADDITIONAL `&&` on the existing tenant predicates. Reads (`get`/`list`) stay org-scoped and are not bit-gated. `guestProfiles/*`, `eventFloorMaps/*`, `roles/*`, `permissions/*`, `organizations/*`, `activity_logs/*` still use the coarse `roleIn([...])` allow-list. Emulator suite: `scripts/rules-tests/resource-permissions-rules.test.mjs`.
- **The security boundary is Firestore Rules, never the frontend.** Org isolation is enforced server-side; the client selectors mirror the same pivot doc. The P0 fix is rules-only (no client changes required).
