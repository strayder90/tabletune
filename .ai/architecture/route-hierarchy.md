# Route & Component Hierarchy

## Provider Hierarchy (src/main.tsx)

```
StrictMode
  → Provider (Redux store)
    → QueryProvider (TanStack Query)
      → ThemeProvider (MUI theme + CssBaseline)
        → BrowserRouter
          → AuthStateBootstrap            ← Firebase listener (renders null, sibling to PersistGate)
          → PersistGate (redux-persist)
            → LocalizationProvider (dayjs)
              → App
                → TabletuneRouter
                  → useRoutes(RoutesConfig)
```

AuthStateBootstrap is OUTSIDE PersistGate (sibling, not wrapper). This ensures Firebase onAuthStateChanged starts before rehydration — prevents flash-of-redirect in route guards.

QueryProvider sits between Redux and ThemeProvider because React Query needs Redux auth state for auth-dependent queries but doesn't depend on the router.

```
StrictMode
  → Provider (Redux store)
      → QueryProvider (TanStack Query)
          → ThemeProvider (MUI theme + CssBaseline)
              → BrowserRouter
                  → AuthStateBootstrap            ← Firebase listener (renders null)
                  → PersistGate (redux-persist)
                      → App
                          → TabletuneRouter
                              → useRoutes(RoutesConfig)
```

QueryProvider sits between Redux and ThemeProvider because React Query needs Redux auth state for auth-dependent queries but doesn't depend on the router.

## Route Tree (src/modules/routes.tsx)

```
/                                   ← AuthorizationLayout (public)
  / (index)                         ← AuthorizationPage (login/register)
                                    ← AuthorizationGuard (protected, redirectTo='/')
  /venues                           ← VenuesPage
  /floor-maps                       ← FloorMapsPage
                                      ← DashboardGuard (requires selectedVenueId)
                                        ← DashboardLayout
  /dashboard                        ← Dashboard
  /events/:eventId/floor            ← EventFloorPage
  /floor-maps/floors/:floorMapId/edit   ← VenueFloorEditorPage (formerly also at /admin/venue/floors/:floorMapId/edit — removed)
  /operations/events                ← EventsPage
  /operations/tables                ← TablesPage
  /operations/tables/events/:eventId/manage ← EventAllTablesPage
  /operations/reservations          ← ReservationsPage
  /operations/reservations/assign/:reservationId ← AssignTablePage
  /operations/reservations/:eventId/floor ← ReservationFloorPlanPage
  /admin/staff                      ← StaffPage
  /admin/permissions                ← PlaceholderPage (phase 4)
  /admin/venue                      ← VenueSettings
*                                   ← Navigate to /
```

`DashboardLayout` renders an index route that redirects to `/operations/events`:

```
<DashboardLayout> (index) → <Navigate to='/operations/events' replace />
```

### Route Details

| Path                                             | Component                        | Guard                                   | Lazy-loaded |
|--------------------------------------------------|----------------------------------|-----------------------------------------|-------------|
| `/`                                              | `AuthorizationLayout`            | Public                                  | No          |
| `/` (index)                                      | `AuthorizationPage`              | Public                                  | No          |
| `/venues`                                        | `VenuesPage`                     | `AuthorizationGuard`                    | No          |
| `/floor-maps`                                    | `FloorMapsPage`                  | `AuthorizationGuard`                    | No          |
| `/dashboard`                                     | `Dashboard`                      | `AuthorizationGuard` + `DashboardGuard` | No          |
| `/events/:eventId/floor`                         | `EventFloorPage`                 | Auth + Dashboard                        | No          |
| `/` (DashboardLayout index)                      | `Navigate to /operations/events` | Auth + Dashboard                        | No          |
| `/floor-maps/floors/:floorMapId/edit`            | `VenueFloorEditorPage`           | Auth + Dashboard                        | No          |
| `/operations/events`                             | `EventsPage`                     | Auth + Dashboard                        | No          |
| `/operations/tables`                             | `TablesPage`                     | Auth + Dashboard                        | No          |
| `/operations/tables/events/:eventId/manage`      | `EventAllTablesPage`             | Auth + Dashboard                        | No          |
| `/operations/reservations`                       | `ReservationsPage`               | Auth + Dashboard                        | No          |
| `/operations/reservations/assign/:reservationId` | `AssignTablePage`                | Auth + Dashboard                        | No          |
| `/operations/reservations/:eventId/floor`        | `ReservationFloorPlanPage`       | Auth + Dashboard                        | No          |
| `/admin/staff`                                   | `StaffPage`                      | Auth + Dashboard                        | No          |
| `/admin/permissions`                             | `PlaceholderPage`                | Auth + Dashboard                        | No          |
| `/admin/venue`                                   | `VenueSettings`                  | Auth + Dashboard                        | No          |
| `*`                                              | `Navigate to /`                  | —                                       | No          |

> **Current gap**: Routes are not lazy-loaded (`React.lazy()` + `Suspense`). This should be added for production.

## Nested Route Structure (logical)

```
<AuthorizationGuard redirectTo='/'>
  ├── /venues                                    → VenuesPage
  ├── /floor-maps                                → FloorMapsPage
  └── <DashboardGuard>                           ← requires selectedVenueId
      └── <DashboardLayout>              ← sidebar/nav shell
          ├── / (index)                  → Navigate to /operations/events
          ├── /dashboard                 → Dashboard
          ├── /events/:eventId/floor     → EventFloorPage
          ├── /floor-maps/floors/:floorMapId/edit → VenueFloorEditorPage
          ├── /operations/events         → EventsPage
          ├── /operations/tables         → TablesPage
          ├── /operations/tables/events/:eventId/manage → EventAllTablesPage
          ├── /operations/reservations   → ReservationsPage
          ├── /operations/reservations/assign/:reservationId → AssignTablePage
          ├── /operations/reservations/:eventId/floor → ReservationFloorPlanPage
          ├── /admin/staff               → StaffPage
          ├── /admin/permissions         → PlaceholderPage
          └── /admin/venue               → VenueSettings
```

## Component Tree

```
App
  └── TabletuneRouter
      ├── [public routes]
      │   └── AuthorizationLayout
      │       ├── Avatar (logo)
      │       └── Outlet
      │           └── AuthorizationPage
      │               ├── Alert (server error)
      │               ├── TextField (email)
      │               ├── FormControl
      │               │   ├── InputLabel (password)
      │               │   ├── OutlinedInput
      │               │   │   └── IconButton (toggle visibility)
      │               │   └── span (error message)
      │               └── Button (submit)
      │
      ├── [protected routes — AuthorizationGuard]
      │   └── Outlet
      │       ├── VenuesPage
      │       │   └── (venue selection)
      │       │
      │       └── [venue-guard — DashboardGuard]
      │           └── Outlet
      │               └── DashboardLayout
      │                   └── (sidebar nav + content area)
      │                       ├── Dashboard
      │                       │   └── (rich dashboard — stats, quick actions, etc.)
      │                       ├── EventFloorPage
      │                       ├── VenueFloorEditorPage
      │                       ├── VenueSettings
      │                       ├── StaffPage
      │                       ├── EventsPage
      │                       ├── TablesPage
      │                       ├── EventAllTablesPage
      │                       ├── ReservationsPage
      │                       ├── AssignTablePage
      │                       └── ReservationFloorPlanPage
      │
      └── [catch-all]
          └── Navigate to /
```

Dashboard is more complex than a simple Typography+Alert+Button — contains stats, quick actions, etc. Documented separately.

## Auth Guard Behavior

### AuthorizationGuard

```tsx
function AuthorizationGuard({redirectTo = '/'}: AuthorizationGuardProps) {
    const location = useLocation();
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const authInitialized = useAppSelector(selectAuthInitialized);

    if (!authInitialized) return null;   // Loading state
    if (!isAuthenticated) {
        return <Navigate to={redirectTo} replace state={{from: location}} />;
    }
    return <Outlet />;
}
```

Preserves original URL in `location.state.from` so `AuthorizationPage` redirects back after login.

### DashboardGuard

```tsx
function DashboardGuard() {
    const location = useLocation();
    const selectedVenueId = useAppSelector(selectSelectedVenueId);

    if (!selectedVenueId) {
        return <Navigate to='/venues' replace state={{from: location}} />;
    }
    return <Outlet />;
}
```

Redirects to `/venues` when no venue is selected — ensures a venue context exists before rendering dashboard-scoped pages.
