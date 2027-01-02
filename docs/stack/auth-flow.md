# Authentication Flow

## Overview

[Password recovery](../pages/AuthorizationPage.md#password-recovery) stays available with an active session.
The [email action handler](../pages/AuthorizationPage.md#email-actions) strips the link query before router startup.
The code identifies the account through Firebase independently of any existing browser session.

Authentication uses Firebase Auth (email/password) synced into Redux via a single `onAuthStateChanged` listener. The flow ensures the app never shows a flash of unauthenticated content before Firebase resolves the user's session. Authorization (roles, venues, permissions) is resolved from Firestore through TanStack Query, not from Redux.

## Provider Hierarchy (from `main.tsx`)

```
StrictMode
  → Provider (Redux store)
    → QueryProvider (TanStack Query)
      → ThemeProvider (MUI)
        → BrowserRouter
          → RouteHistoryProvider
            → RoleSeedBootstrap      ← per-org role/catalog seed (sibling, renders null)
            → PersistGate            ← venue choice restored from localStorage
              → App
```

The Firebase listener is not in this tree: `src/session.ts` starts it before React does.

### Why this order?
- **RoleSeedBootstrap sits before PersistGate** (siblings under BrowserRouter) and renders `null`: it seeds missing roles
  soon after the start, whatever page is open.
- **QueryProvider** sits inside Redux so queries can read auth state, but outside ThemeProvider/BrowserRouter (no
  dependency on routing or theming). Its DevTools are gated on `import.meta.env.DEV && isDesktop`.
- **ThemeProvider outside BrowserRouter**: both the auth page and protected routes get theme access. `CssBaseline` applies the active theme background.

## Startup Flow

```
index.html
  → draws the start screen: a spinner and, on a phone that was signed in, the plain heading of /dashboard or /venues
  → session.ts and Firebase Auth load as files of their own, beside the rest of the app
      → startSession(store, queryClient)
          → dispatch(initializeAuthState()) → subscribeToAuthState() → onAuthStateChanged
              → login(user) or logout(), then authInitialized = true
          → as soon as Firebase has confirmed who it is:
              → reads users/{uid}
              → then side by side: the role of a team member, and the venues of that person (owner: by ownerId, team member: by venueIds)
              → then, for the venue of the last visit if it is one of these: listens to its events and, on the dashboard,
                the schedule and the restaurant floor of a day-to-day venue, to the active floor map and its tables
  → main.tsx
      → preloadEntryPage()  ← fetches the code of the page, or of the login form, by the saved hint
      → persistStore(), then React renders → guards → page
```

### Who decides that somebody is signed in

**Firebase alone.** The browser keeps one value, `isAuthenticated` in `persist:authentication`. It is only a hint: `readSignInHint()`
(`src/redux/authentication/signInHint.ts`) uses it to choose which code to fetch and whether a heading may show. `startSession` saves it, but
only after Firebase has answered, and it never gets into the Redux state. So somebody who changes it by hand sees two lines of static text and a spinner. No
Firestore read starts before Firebase has answered; `e2e/login.spec.ts` holds the answer back to prove it.

### startSession (`src/modules/authorization/services/startSession.ts`)
- Listens to the store. When the person changes, it closes the live listeners and empties the query cache before the next page renders
- Its reads use the same query keys as `useUser` and `useVenuesQuery`, so the guards find them and start none of their own
- A successful venue list can fill missing `useVenue` cache entries with the original read time. The profile must still
  match, the list must remain valid, and each venue must belong to the same organization and be owned by or assigned
  to the signed-in person. Existing detail entries stay untouched.
- **The saved venue is no permission.** It only picks one of the venues that were just read for this person. An unknown or foreign id, an account
  that is turned off, or a logout meanwhile: nothing is opened, and the page finds out itself. The guards and the rules decide as before
- Bookings and guests are never opened here. They come with the page, after its guards

### PageLoader (`src/modules/app/components/PageLoader.tsx`)
- What `PersistGate`, the guards and the page code show while they wait: the spinner, and the heading on `/dashboard` and `/venues`
- `index.html` draws the same heading before any code has arrived. Change the texts and sizes in both; `e2e/start.spec.ts` compares the texts

### RoleSeedBootstrap (`src/modules/permissions/components/RoleSeedBootstrap.tsx`)
- Renders nothing (`null`); before `PersistGate`
- Seeds the global permission catalog and the signed-in user's organization default roles idempotently (create-if-absent)
- Decouples role availability from any single page: the seed runs once nothing has been loading for 2 seconds (`SEED_AFTER_QUIET_MS`). `/admin/roles` seeds at once when
  it is opened earlier. After a logout nothing runs any more
- **Never start it by the clock alone.** On a slow connection a question in the middle of a long answer makes the Firestore library give that answer up, and with
  the emulator the bookings then never came: see [Phase 9](../performance/phase-9-results.md#a-page-that-never-loaded-on-a-slow-connection)

## Login Flow

```
User submits form
  → AuthorizationPage: form.handleSubmit(onSubmit)
      → loginSchema.safeParse(values)          ← Zod validation
      → useLoginActions: submitLogin(values)
          → dispatch(loginWithEmailThunk({email, password}))
              → authService.loginUser(email, password)
                  → signInWithEmailAndPassword(auth, email, password)
              → maps FirebaseUser → app User type
              → dispatch(login(mappedUser))     ← updates Redux
          → on success: the authed-user effect in AuthorizationPage navigates by profile + venue state
          → on error: setServerError(message)   ← shown as Alert
```

### Post-Login / Entry Routing (`AuthorizationPage`)

Once `authInitialized && isAuthenticated`, an effect at `/` picks the destination. It waits for the Firestore profile
(`useUser(authUser?.uid)`) to settle — while `profile === undefined` it navigates nowhere and the page renders a
`LoadingSpinner` (a staff member must never flash through `/onboarding` while their role is still resolving). A failed
venue query with no usable persisted state renders a retryable `ErrorState`.

```
profile.role is manager / hostess / staff (isStaffRole)
  → navigate('/dashboard', replace)             ← org-assigned staff skip onboarding entirely
                                                  (their venues come from user doc `venueIds`, not `ownerId`)

owner path (useOnboardingGate: hasVenues / venues / isError / refetch):
  hasVenues === null        → wait (spinner); on first-run/read failure → retryable ErrorState
  hasVenues === false       → navigate('/onboarding', replace)
  venues === undefined      → wait
  venues.length === 1       → dispatch(selectVenue(venues[0].id)) → navigate('/dashboard', replace)
  otherwise                 → navigate('/venues', replace)          ← pick an active venue
```

**No `selectedVenueId` invariant.** The old claim that the app "always has a `selectedVenueId` before the dashboard
loads" is false for org-assigned staff. They reach `/dashboard` without selecting a venue in-app and resolve their
active venue through `useActiveVenue` (`src/hooks/useActiveVenue.ts`) — owner-scoped `useVenuesByOwner` for owners,
`user.venueIds` + `useVenuesByIds` for staff. That hook settles the profile first, auto-selects the first venue when the
persisted id is missing or stale, and clears it when the actor has no venues; a failed read is retryable
(`venuesError` / `refetchVenues`) rather than an empty/dead state.

### Service layer (`src/modules/authorization/services/authService.ts`)
- `loginUser()` — wraps `signInWithEmailAndPassword`
- `logoutUser()` — wraps `signOut`
- `subscribeToAuthState()` — wraps `onAuthStateChanged`
- `reauthenticateUser(currentPassword)` — wraps `reauthenticateWithCredential` + `EmailAuthProvider` (satisfies Firebase's recent-login requirement before a password change)
- `updateUserPassword(newPassword)` — wraps `updatePassword`
- All errors are mapped to `AuthorizationServiceError(code, humanMessage)`
- Error codes: `auth/email-already-in-use`, `auth/wrong-password`, `auth/user-not-found`, `auth/invalid-email`, `auth/invalid-credential`, `auth/too-many-requests`, `auth/requires-recent-login`, `auth/weak-password`, `auth/user-mismatch`, `auth/user-disabled`, `auth/operation-not-allowed`, `auth/network-request-failed`, `auth/not-authenticated`

## Account Security (self-service)

Password changes are a self-service action from `/admin/settings/security`, which now renders only the Password section.
The address somebody signs in with can't be changed in the app.
Rendered actions reach `authService` only through the shared
bridge `@/hooks/account.hooks.ts` — `useChangePassword` — which the `settings` module consumes (sanctioned cross-module
exception; see `.ai/rules/module-rules.md`).

```
Security page form (RHF)
  → useChangePassword:         reauthenticateUser(currentPassword) → updateUserPassword(newPassword)
```

- `updatePassword` requires a **recent login**; the bridge re-authenticates first with the current
  password (used for the call only — never stored). An `auth/requires-recent-login` failure maps to human copy.
- The bridge never rejects: a failure is stored as an `AuthorizationServiceError` in the hook's `error` state, which the
  password form renders inline (see `docs/pages/settings-security.md`).

## Route Guard Flow

Guard order is `AuthorizationGuard → OnboardingGuard` / `DashboardGuard → PermissionGuard`. The canonical path list is
[Documentation Index → Routes](../index.md#routes); [Routing](routing.md) documents the guard ordering and the `any` OR
gate.

### AuthorizationGuard (`src/modules/authorization/components/AuthorizationGuard.tsx`)
```typescript
function AuthorizationGuard({redirectTo = '/'}) {
    const authInitialized = useAppSelector(selectAuthInitialized);
    const isAuthenticated = useAppSelector(selectIsAuthenticated);

    if (!authInitialized) return null;          // Still waiting
    if (!isAuthenticated)
        return <Navigate to={redirectTo} replace state={{from: location}} />;
    return <Outlet />;                          // Authenticated
}
```

Three states:
1. **Not initialized** → renders nothing (prevents flash)
2. **Not authenticated** → redirects to login, stores `from` location for post-login redirect
3. **Authenticated** → renders child routes via `<Outlet />`

### RemovedAccountGuard (`src/modules/authorization/components/RemovedAccountGuard.tsx`)

`AuthorizationGuard` renders it for everybody who is signed in, so it covers `/onboarding` too. A login without a
profile sees `AccountOffScreen`: "Your account was removed" for a team login (`isTeamLogin`), otherwise "Your account
is not ready yet". If the profile can't be read, the guard itself shows the error with Retry.

`AdministrationGuard` admits only `super_admin` to `/administration` and redirects others to `/dashboard`.
`VenueAccessGate` sends `super_admin` from the dashboard and onboarding groups to `/administration`.

### OnboardingGuard (`src/modules/authorization/components/OnboardingGuard.tsx`)

Pathless group around `/venues` only (`/onboarding` sits outside it to avoid a redirect loop). It settles the profile
before deciding anything, so a staff member never flashes through `/onboarding` while their role is unresolved:

```
const {hasVenues, isError, refetch} = useOnboardingGate();
const {data: profile, isSuccess: profileLoaded, isError: profileFailed, refetch: refetchProfile} = useUser(user?.uid);
const isStaff = isStaffRole(profile?.role);
const profileSettled = profile !== undefined || profileLoaded || profileFailed;   // failure is terminal too

!profileSettled && user?.uid        → <LoadingSpinner />                       // wait for role
profileFailed                       → <ErrorState onRetry={refetchProfile} />  // no endless spinner
isStaff                             → <Outlet />                              // staff bypass (they DO reach /venues)
hasVenues === null                  → isError ? <ErrorState onRetry={refetch}/> : <LoadingSpinner/>
!isOnboardingComplete               → <Navigate to='/onboarding' replace state={{from: location}} />
otherwise                           → <Outlet />                              // all four steps done (or Go-to-Venues skip)
```

The profile-settle check sits **above** the staff branch on purpose: the branch's answer depends entirely on the profile,
so checking `isStaff` first admitted an unresolved (unverified) role.

### DashboardGuard (`src/modules/authorization/components/DashboardGuard.tsx`)

Wraps the dashboard subtree. Same profile-settle + staff-bypass + retryable-error behavior, plus the owner venue gate:

```
const {hasVenues, isError, refetch} = useOnboardingGate();
const {data: profile, isSuccess: profileLoaded, isError: profileFailed, refetch: refetchProfile} = useUser(user?.uid);
const isStaff = isStaffRole(profile?.role);
const profileSettled = profile !== undefined || profileLoaded || profileFailed;

!profileSettled && user?.uid        → <LoadingSpinner />
profileFailed                       → <ErrorState onRetry={refetchProfile} />
isStaff                             → <Outlet />                              // staff bypass; useActiveVenue resolves their venue
hasVenues === null                  → isError ? <ErrorState onRetry={refetch}/> : <LoadingSpinner/>
!isOnboardingComplete               → <Navigate to='/onboarding' replace state={{from: location}} />
!selectedVenueId                    → <Navigate to='/venues' replace state={{from: location}} />
otherwise                           → <Outlet />
```

Two guard layers, in order: the `location` state is preserved in `state.from`, and every failed read is terminal
(settled) so a denied/missing document produces a retry instead of a spinner that can never resolve.

## PermissionGuard / usePermissionGate

`PermissionGuard` (`src/modules/authorization/components/PermissionGuard.tsx`) is the route-level enforcement primitive;
`usePermissionGate` (`src/hooks/permissions.hooks.ts`) is its shared resolver (also used by `Can`, nav gating and the
settings hub). Both are **fail-closed**.

- **Resolution chain:** `selectUser` (uid) → `useUser(uid)` (Firestore profile) → `useRole(profile.roleId)` (role doc in
  the TanStack Query cache, `['roles', roleId]`) → bitmask (`can`) / capability flag (`hasCapability`) via `@utils/permission`.
  The role document is server state and never enters Redux. `super_admin` / `venue_owner` bypass role resolution
  (`isBypass === true` → `can`/`hasCapability` always true).
- **`isReady`** — true only once auth is initialized, a user is authenticated, and the profile/role reads have settled.
  A read that FAILED is settled too, so a dead query cannot hold the gate at `false` forever. Callers render a spinner
  while `false`; evaluating the bit early would flash "no access" at users who do have access.
- **`isError`** — a settled read failed (denied/missing profile or unreadable role doc). The answer is still "no
  permission", but the surface is a retryable `ErrorState`, not a denial verdict.
- **`retry()`** — re-runs only the reads that can actually resolve (skips a disabled role query for bypass users or a
  profile with no `roleId`). Stable identity, safe as an `onRetry` handler.
- **`any` OR gate** — either one `resource` + `action`, one `capability`, or an `any` array (any satisfied entry opens
  the route). Mixing `any` with a single gate is misuse: renders nothing (fail-closed + DEV console error). An optional
  `roles` allow-list is ANDed on top for surfaces the rules authorize by enum (e.g. `/admin/roles` requires `manager`).
- **No route passes `redirectTo` to `PermissionGuard`, ever.** The component supports the prop, but every candidate
  bounce target is itself gated, so using it would loop. A denied route renders an inline "No access" `ErrorState` with
  a **Go to dashboard** action (navigates to `/dashboard`, replace); the operator escapes via that or the drawer.

## Logout Flow

```
User clicks "Log Out"
  → Dashboard: handleLogout()
      → useDashboardActions: handleLogout()
          → dispatch(logoutThunk())
              → authService.logoutUser()
                  → signOut(auth)
              → dispatch(logout())              ← clears Redux auth
              → dispatch(clearVenue())           ← clears selectedVenueId
          → navigate('/', {replace: true})
```

> `clearVenue()` is dispatched inside `logoutThunk` to ensure `selectedVenueId` is reset on logout. This prevents stale venue context if a different user logs in on the same device.

## Error Handling

| Error             | Where it appears    | Surface                    |
|-------------------|---------------------|----------------------------|
| Wrong password    | `AuthorizationPage` | `AppBanner` above form     |
| User not found    | `AuthorizationPage` | `AppBanner` above form     |
| Too many attempts | `AuthorizationPage` | `AppBanner` above form     |
| Logout failure    | `Dashboard`         | `AppBanner` below header   |
| Network error     | `AuthorizationPage` | Generic auth error message |

All Firebase auth errors pass through `mapToAuthorizationServiceError()` which translates them to human-readable messages.

## Rules

- Never read auth state from `localStorage` directly — use Redux selectors. `readSignInHint()` is a guess for loading, never a permission
- Always check `authInitialized` before `isAuthenticated` in guards
- Never import Firebase SDK in components — use the service layer
- Never store raw Firebase `User` objects in Redux — map to the app `User` type
- The listener of `startSession` is the SINGLE source of truth for auth state
- Permission/role reads are TanStack Query server state — never mirror them into Redux
