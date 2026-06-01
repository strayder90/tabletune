# Authentication Flow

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
          → on success: navigate('/dashboard')
          → on error: setServerError(message)   ← shown as Alert
```

### Service layer (`src/modules/authorization/services/authService.ts`)
- `loginUser()` — wraps `signInWithEmailAndPassword`
- `logoutUser()` — wraps `signOut`
- `registerUser()` — wraps `createUserWithEmailAndPassword` + creates Firestore doc
- `subscribeToAuthState()` — wraps `onAuthStateChanged`
- All errors are mapped to `AuthorizationServiceError(code, humanMessage)`
- Error codes: `auth/email-already-in-use`, `auth/wrong-password`, `auth/user-not-found`, `auth/invalid-credential`, `auth/too-many-requests`

## Route Guard Flow

```
User navigates to /dashboard
  → RoutesConfig matches /dashboard
    → AuthorizationGuard renders
        → selectAuthInitialized (from Redux)
            → false: return null                   ← wait for Firebase
        → selectIsAuthenticated (from Redux)
            → false: <Navigate to="/" state={{from: location}} />
            → true: <Outlet /> → Dashboard renders
```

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
              → dispatch(logout())              ← clears Redux
          → navigate('/', {replace: true})
```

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
