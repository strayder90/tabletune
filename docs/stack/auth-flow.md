# Authentication Flow

> Last verified: 2026-10-18 (account-security additions: reauth + password/email change + reset email)

## Overview

Authentication uses Firebase Auth (email/password) synced into Redux via a single `onAuthStateChanged` listener. The flow ensures the app never shows a flash of unauthenticated content before Firebase resolves the user's session.

## Provider Hierarchy (from `main.tsx`)

```
StrictMode
  → Provider (Redux store)
    → QueryProvider (TanStack Query)
      → ThemeProvider (MUI)
        → BrowserRouter
          → AuthStateBootstrap    ← Firebase listener starts HERE
            → PersistGate         ← Redux state restored from localStorage
              → App
```

### Why this order?
- **AuthStateBootstrap outside PersistGate**: The Firebase listener starts before Redux-persist rehydrates. This prevents a race where persisted `isAuthenticated: true` causes a guard to render before Firebase confirms the session is still valid.
- **ThemeProvider outside BrowserRouter**: Both the auth page and protected routes get theme access. `CssBaseline` applies the dark background before any route renders.

## Startup Flow

```
App boots
  → main.tsx renders Provider → QueryProvider → ThemeProvider → BrowserRouter
  → AuthStateBootstrap renders null, but fires useEffect:
      → dispatch(initializeAuthState())
          → subscribeToAuthState(callback)
              → onAuthStateChanged(firebaseAuth, callback)
                  → callback fires with FirebaseUser | null
                      → dispatch(login(firebaseUser))  ← maps to app User type
                      → dispatch(setAuthInitialized(true))
  → PersistGate hydrates persisted auth state from localStorage
      → Firebase callback overrides stale state if different
```

### AuthStateBootstrap (`src/modules/authorization/components/AuthStateBootstrap.tsx`)
```typescript
function AuthStateBootstrap(): null {
    const dispatch = useAppDispatch();
    useEffect(() => {
        void dispatch(initializeAuthState());
        return () => { teardownAuthStateListener(); };
    }, [dispatch]);
    return null;
}
```
- Renders nothing (`null`)
- Starts the Firebase listener once on mount
- Cleans up the listener on unmount (prevents memory leaks in StrictMode double-render)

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
          → on success: navigate(fromPath ?? '/dashboard')  ← authed-user effect
                         then converges to /venues or /onboarding
          → on error: setServerError(message)   ← shown as Alert
```

### Post-Login Redirect Flow

After successful login, the authed-user effect in `AuthorizationPage` routes by onboarding state before the dashboard
is reachable:

```
Login → isOnboardingComplete ? /venues : /onboarding   (AuthorizationGuard)
          │
          ├─ /onboarding: user finishes wizard steps (or completes them via dialogs)
          │     └─ completion → /venues
          └─ /venues: user selects a venue
                → dispatch(selectVenue(id))    ← sets selectedVenueId in Redux
                → navigate('/dashboard')
                  → AuthorizationGuard (still authenticated)
                    → DashboardGuard (venue/onboarding checks)
                      → /dashboard renders
```

This ensures the app always has a `selectedVenueId` — and completed onboarding — before loading venue-scoped data on
the dashboard and operations pages.

### Service layer (`src/modules/authorization/services/authService.ts`)
- `loginUser()` — wraps `signInWithEmailAndPassword`
- `logoutUser()` — wraps `signOut`
- `registerUser()` — wraps `createUserWithEmailAndPassword` + creates Firestore doc
- `subscribeToAuthState()` — wraps `onAuthStateChanged`
- `reauthenticateUser(currentPassword)` — wraps `reauthenticateWithCredential` + `EmailAuthProvider` (satisfies Firebase's recent-login requirement before a password/email change)
- `updateUserPassword(newPassword)` — wraps `updatePassword`
- `updateUserEmail(newEmail)` — wraps `updateEmail` (immediate change; never `verifyBeforeUpdateEmail`)
- `sendUserPasswordResetEmail(email)` — wraps `sendPasswordResetEmail`
- All errors are mapped to `AuthorizationServiceError(code, humanMessage)`
- Error codes: `auth/email-already-in-use`, `auth/wrong-password`, `auth/user-not-found`, `auth/invalid-email`, `auth/invalid-credential`, `auth/too-many-requests`, `auth/requires-recent-login`, `auth/weak-password`, `auth/user-mismatch`, `auth/user-disabled`, `auth/operation-not-allowed`, `auth/network-request-failed`, `auth/not-authenticated`

## Account Security (self-service)

Password and email changes and password-reset mail are self-service actions from `/admin/settings/security`. They reach
`authService` only through the shared bridge `@/hooks/account.hooks.ts` — `useChangePassword` / `useChangeEmail` /
`useSendPasswordResetEmail` — which the `settings` module consumes (sanctioned cross-module exception; see
`.ai/rules/module-rules.md`).

```
Security page form (RHF)
  → useChangePassword:         reauthenticateUser(currentPassword) → updateUserPassword(newPassword)
  → useChangeEmail:            reauthenticateUser(currentPassword) → updateUserEmail(newEmail)
                                   → then (caller) useUpdateUser mirrors the new email onto users/{uid}
  → useSendPasswordResetEmail: sendUserPasswordResetEmail(email)     ← no recent-login gate
```

- `updatePassword` / `updateEmail` require a **recent login**; the bridge re-authenticates first with the current
  password (used for the call only — never stored). An `auth/requires-recent-login` failure maps to human copy.
- Changing the email is a **two-write sequence**: Auth first (source of truth), then the Firestore `users/{uid}` mirror —
  never optimistically, at most once per address. The `onAuthStateChanged` listener re-syncs Redux auth state afterwards.
- The bridge never rejects: a failure is stored as an `AuthorizationServiceError` in the hook's `error` state, which the
  forms render inline (see `docs/pages/settings-security.md`).

## Route Guard Flow

`/venues` (AuthorizationGuard → OnboardingGuard):

```
User navigates to /venues
  → RoutesConfig matches /venues
    → AuthorizationGuard renders
        → selectAuthInitialized (from Redux)
            → false: return null                   ← wait for Firebase
        → selectIsAuthenticated (from Redux)
            → false: <Navigate to="/" state={{from: location}} />
            → true: <Outlet /> → OnboardingGuard renders
                → selectIsOnboardingComplete (from Redux)
                    → false: <Navigate to="/onboarding" state={{from: location}} />
                    → true: <Outlet /> → VenuesPage renders
```

`/dashboard` subtree (AuthorizationGuard → DashboardGuard):

```
User navigates to /dashboard
  → RoutesConfig matches the DashboardGuard group
    → AuthorizationGuard renders
        → selectAuthInitialized (from Redux)
            → false: return null                   ← wait for Firebase
        → selectIsAuthenticated (from Redux)
            → false: <Navigate to="/" state={{from: location}} />
            → true: <Outlet /> → DashboardGuard renders
                → selectSelectedVenueId + selectIsOnboardingComplete (from Redux)
                    → no venue && !isOnboardingComplete:
                          <Navigate to="/onboarding" state={{from: location}} />
                    → no venue && isOnboardingComplete:
                          <Navigate to="/venues" state={{from: location}} />
                    → venue selected: <Outlet /> → Dashboard renders
```

### DashboardGuard (`src/modules/authorization/components/DashboardGuard.tsx`)

```typescript
function DashboardGuard() {
    const location = useLocation();
    const selectedVenueId = useAppSelector(selectSelectedVenueId);
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);

    if (!selectedVenueId && !isOnboardingComplete) {
        return <Navigate to='/onboarding' replace state={{from: location}} />;
    }

    if (!selectedVenueId) {
        return <Navigate to='/venues' replace state={{from: location}} />;
    }

    return <Outlet />;
}
```

Three states:
1. **No venue selected, onboarding incomplete** → redirects to `/onboarding`, stores `from` location
2. **No venue selected, onboarding complete** → redirects to `/venues`, stores `from` location
3. **Venue selected** → renders child routes via `<Outlet />`

### OnboardingGuard (`src/modules/authorization/components/OnboardingGuard.tsx`)

```typescript
function OnboardingGuard() {
    const location = useLocation();
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);

    if (!isOnboardingComplete) {
        return <Navigate to='/onboarding' replace state={{from: location}} />;
    }

    return <Outlet />;
}
```

Pathless wrapper group around `/venues` only (`routes.tsx`); `/onboarding` sits outside the group to avoid a
redirect loop. Two states:
1. **Onboarding incomplete** → redirects to `/onboarding`, stores `from` location
2. **Complete** (all four steps done — finished normally or force-completed via the Go-to-Venues skip, which
   dispatches `setCompletedSteps([1, 2, 3, 4])`) → renders child routes via `<Outlet />`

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
| Wrong password    | `AuthorizationPage` | MUI `Alert` above form     |
| User not found    | `AuthorizationPage` | MUI `Alert` above form     |
| Too many attempts | `AuthorizationPage` | MUI `Alert` above form     |
| Logout failure    | `Dashboard`         | MUI `Alert` below header   |
| Network error     | `AuthorizationPage` | Generic auth error message |

All Firebase auth errors pass through `mapToAuthorizationServiceError()` which translates them to human-readable messages.

## Rules

- Never read auth state from `localStorage` directly — use Redux selectors
- Always check `authInitialized` before `isAuthenticated` in guards
- Never import Firebase SDK in components — use the service layer
- Never store raw Firebase `User` objects in Redux — map to the app `User` type
- The `AuthStateBootstrap` listener is the SINGLE source of truth for auth state
