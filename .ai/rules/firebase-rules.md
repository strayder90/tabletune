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
  org-scoped role gates + `users` add-only pivot). It is the ONE ruleset wired to a Firebase deployment — **BUT its
  deployment to the live Firebase project is still UNVERIFIED** (no CI deploy step in repo; confirm with
  `firebase rules:list` before trusting production posture).
- **Hardened ruleset detail**: granular role-based rules for `users`, `organizations`, `venues`, `tables`, `events`,
  `eventFloorMaps` (immutable), `floorMaps` (heterogeneous prod/legacy), `guestProfiles`, `reservations`, `roles`,
  `permissions` (global catalog), `activity_logs` (append-only). Collection names are **camelCase**, matching
  `src/services/*` exactly — **no snake_case mismatch** (the earlier "snake_case backup" claim referred to
  `.config/firebase/firestore.rules.backup.2`, an old unused file, NOT the wired ruleset).
- **⭐ P0 — `users` create self-pivot is unconstrained (privilege escalation)**:
  The `users` **create** path (`allow create`) lets self-registration write any `role`/`organizationId`/`venueIds`,
  while the **update** path is pivot **add-only** (role/org/venue can only be added-once, never reassigned). The
  create/update asymmetry is the hole: a registering user can mint `users/{uid}` with `role: 'super_admin'` (or any
  role) + arbitrary `organizationId`/`venueIds` at **create**. Since `getUserRole()/getUserOrgId()` read
  `users/{uid}`, that self-minted pivot propagates everywhere → cross-tenant read/write/delete. **Fix first (P0)**:
  pivot-create must be whitelisted like pivot-update (self-create may only write identity fields, never
  `role`/`organizationId`/`venueIds`). Full plan: `docs/security/fix-plan.md`.
- **P1 — org-mate create**: the org-admin create branch (`venue_owner`/`manager`) doesn't constrain `role` to the
  org-mate enum — can mint org-mates with arbitrary role incl. `super_admin`. Add a role-enum constraint.

### In-app enforcement reality

- `UserRole` (`super_admin | venue_owner | manager | hostess | staff`) is modeled in `src/types/firestore.ts`; `StaffRole` (`venue_owner | manager | hostess | staff`) in `src/modules/staff/types.ts`.
- **NO role-based route guards exist** in the app. Route protection = `AuthorizationGuard` (auth state) + `DashboardGuard` (venue selected) only. Role checks are not enforced in UI or routes.
- The permissions matrix (`.ai/architecture/permissions-matrix.md`) is aspirational — the frontend does not yet hide/show actions by role.
- **The security boundary is Firestore Rules, never the frontend.** Org isolation is enforced server-side; the client selectors mirror the same pivot doc. The P0 fix is rules-only (no client changes required).
