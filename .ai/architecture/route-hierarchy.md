# Route & Component Hierarchy

## Provider Hierarchy (src/main.tsx)

```
StrictMode
  → Provider (Redux store)
      → ThemeProvider (MUI theme + CssBaseline)
          → BrowserRouter
              → AuthStateBootstrap            ← Firebase listener (renders null)
              → PersistGate (redux-persist)
                  → App
                      → TabletuneRouter
                          → useRoutes(RoutesConfig)
```

## Route Tree (src/modules/routes.tsx)

```
/                                   ← AuthorizationLayout
  / (index)                         ← LoginPage
/dashboard                          ← AuthorizationGuard
  /dashboard (index)                ← Dashboard
*                                   ← Navigate to /
```

### Route Details

| Path         | Component             | Guard      | Lazy-loaded |
|--------------|-----------------------|------------|-------------|
| `/`          | `AuthorizationLayout` | Public     | No          |
| `/` (index)  | `LoginPage`           | Public     | No          |
| `/dashboard` | `Dashboard`           | Auth Guard | No          |
| `*`          | `Navigate to /`       | —          | No          |

> **Current gap**: Routes are not lazy-loaded (`React.lazy()` + `Suspense`). This should be added for production.

## Component Tree

```
App
  └── TabletuneRouter
      ├── [public routes]
      │   └── AuthorizationLayout
      │       ├── Avatar (logo)
      │       └── Outlet
      │           └── LoginPage
      │               ├── Alert (server error)
      │               ├── TextField (email)
      │               ├── FormControl
      │               │   ├── InputLabel (password)
      │               │   ├── OutlinedInput
      │               │   │   └── IconButton (toggle visibility)
      │               │   └── span (error message)
      │               └── Button (submit)
      │
      ├── [protected routes]
      │   └── AuthorizationGuard
      │       └── Outlet
      │           └── Dashboard
      │               ├── Typography
      │               ├── Alert (logout error)
      │               └── Button (log out)
      │
      └── [catch-all]
          └── Navigate to /
```

## Auth Guard Behavior

```tsx
function AuthorizationGuard({redirectTo = '/'}) {
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const authInitialized = useAppSelector(selectAuthInitialized);
    const location = useLocation();

    if (!authInitialized) return null;   // Loading state
    if (!isAuthenticated) {
        return <Navigate to={redirectTo} replace state={{from: location}} />;
    }
    return <Outlet />;
}
```

The guard preserves the original URL in `location.state.from` so `LoginPage` can redirect the user back to their intended destination after successful login.
