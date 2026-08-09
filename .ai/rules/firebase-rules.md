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

## Firestore Security Rules — DEPLOYMENT REALITY (verified 2026-08-09)

> The granular, role-based ruleset described in `.ai/architecture/permissions-matrix.md` is **NOT deployed**.

- **Active rules file**: `.config/firebase/firestore.rules` is a 177-byte **permissive stub**:
  ```
  rules_version = '2';
  service cloud.firestore {
    match /databases/{database}/documents {
      match /{document=**} {
        allow read, write: if request.auth != null;
      }
    }
  }
  ```
  Any authenticated user can read/write any document. This is the only ruleset that is wired to a Firebase deployment (`firebase.json`/`.firebaserc`).
- **Hardened ruleset**: the granular role-based rules exist only in `.config/firebase/firestore.rules.backup.2` — **unused/not deployed**.
- **Deployment state is UNVERIFIED** — no evidence in the repo that either ruleset has been pushed to the Firebase project.

### ⚠️ CRITICAL RISK — collection name mismatch

Code services use **camelCase** collection names (`floorMaps`, `guestProfiles`, `eventFloorMaps` — see `src/services/*`), but the backup rules + indexes use **snake_case** (`floor_maps`, `guest_profiles`, `event_floor_maps` — `.config/firebase/firestore.rules.backup.2`, and `guest_profiles` in `firestore.indexes.json`). If the backup ruleset were ever deployed, reads/writes against the real camelCase collections would be **denied** (no matching `match` clause) and the app would break. Reconcile collection names before any hardening work.

### In-app enforcement reality

- `UserRole` (`super_admin | venue_owner | manager | hostess | staff`) is modeled in `src/types/firestore.ts`; `StaffRole` (`venue_owner | manager | hostess | staff`) in `src/modules/staff/types.ts`.
- **NO role-based route guards exist** in the app. Route protection = `AuthorizationGuard` (auth state) + `DashboardGuard` (venue selected) only. Role checks are not enforced in UI or routes.
- The permissions matrix (`.ai/architecture/permissions-matrix.md`) is aspirational — the frontend does not yet hide/show actions by role.
