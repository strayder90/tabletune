# Route & Component Hierarchy

> Last verified: 2026-08-31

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
                                      ← OnboardingGuard (pathless group — completed onboarding required)
  /venues                           ← VenuesPage
  /onboarding                       ← VenuesOnboardingPage (OUTSIDE the OnboardingGuard wrap)
  /floor-maps                       ← FloorMapsPage
                                      ← DashboardGuard (requires selectedVenueId)
                                        ← DashboardLayout
  /dashboard                        ← Dashboard
  /operations/events/:eventId/floor/:floorId   ← EventFloorPage
  /operations/events/:eventId/floor/:floorId/tables/:tableId/add   ← EventFloorPage (modal: create reservation)
  /operations/events/:eventId/floor/:floorId/tables/:tableId/details ← EventFloorPage (modal: read-only detail)
  /operations/events/:eventId/floor/:floorId/tables/:tableId/edit  ← EventFloorPage (modal: edit reservation)
  /floor-maps/floors/:floorMapId/edit   ← VenueFloorEditorPage (formerly also at /admin/venue/floors/:floorMapId/edit — removed)
  /operations/events                ← EventsPage
  /operations/tables                ← TablesPage
  /operations/tables/events/:eventId/manage ← EventAllTablesPage
  /operations/reservations          ← ReservationsPage
  /operations/reservations/assign/:reservationId ← AssignTablePage
  /operations/reservations/:eventId/floor ← ReservationFloorPlanPage
  /admin/staff                      ← StaffPage
  /admin/permissions                ← PermissionsPage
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
| `/venues`                                        | `VenuesPage`                     | `AuthorizationGuard` + `OnboardingGuard` | No          |
| `/onboarding`                                    | `VenuesOnboardingPage`           | `AuthorizationGuard`                    | No          |
| `/floor-maps`                                    | `FloorMapsPage`                  | `AuthorizationGuard`                    | No          |
| `/dashboard`                                     | `Dashboard`                      | `AuthorizationGuard` + `DashboardGuard` | No          |
| `/operations/events/:eventId/floor/:floorId`  | `EventFloorPage`                 | Auth + Dashboard                        | No          |
| `/operations/events/:eventId/floor/:floorId/tables/:tableId/add` | `EventFloorPage` | Auth + Dashboard           | No          |
| `/operations/events/:eventId/floor/:floorId/tables/:tableId/details` | `EventFloorPage` | Auth + Dashboard       | No          |
| `/operations/events/:eventId/floor/:floorId/tables/:tableId/edit` | `EventFloorPage` | Auth + Dashboard           | No          |
| `/` (DashboardLayout index)                      | `Navigate to /operations/events` | Auth + Dashboard                        | No          |
| `/floor-maps/floors/:floorMapId/edit`            | `VenueFloorEditorPage`           | Auth + Dashboard                        | No          |
| `/operations/events`                             | `EventsPage`                     | Auth + Dashboard                        | No          |
| `/operations/tables`                             | `TablesPage`                     | Auth + Dashboard                        | No          |
| `/operations/tables/events/:eventId/manage`      | `EventAllTablesPage`             | Auth + Dashboard                        | No          |
| `/operations/reservations`                       | `ReservationsPage`               | Auth + Dashboard                        | No          |
| `/operations/reservations/assign/:reservationId` | `AssignTablePage`                | Auth + Dashboard                        | No          |
| `/operations/reservations/:eventId/floor`        | `ReservationFloorPlanPage`       | Auth + Dashboard                        | No          |
| `/admin/staff`                                   | `StaffPage`                      | Auth + Dashboard                        | No          |
| `/admin/permissions`                             | `PermissionsPage`                | Auth + Dashboard                        | No          |
| `/admin/venue`                                   | `VenueSettings`                  | Auth + Dashboard                        | No          |
| `*`                                              | `Navigate to /`                  | —                                       | No          |

> **Current gap**: Routes are not lazy-loaded (`React.lazy()` + `Suspense`). This should be added for production.

## Nested Route Structure (logical)

```
<AuthorizationGuard redirectTo='/'>
  ├── <OnboardingGuard>                          ← pathless group; requires completed onboarding
  │   └── /venues                                → VenuesPage
  ├── /onboarding                                → VenuesOnboardingPage (outside the guard wrap)
  ├── /floor-maps                                → FloorMapsPage
  └── <DashboardGuard>                           ← requires selectedVenueId
      └── <DashboardLayout>              ← sidebar/nav shell
          ├── / (index)                  → Navigate to /operations/events
          ├── /dashboard                 → Dashboard
          ├── /operations/events/:eventId/floor/:floorId → EventFloorPage
          ├── /operations/events/:eventId/floor/:floorId/tables/:tableId/add → EventFloorPage (create reservation)
          ├── /operations/events/:eventId/floor/:floorId/tables/:tableId/details → EventFloorPage (detail modal)
          ├── /operations/events/:eventId/floor/:floorId/tables/:tableId/edit → EventFloorPage (edit reservation)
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
      │       ├── [onboarding-guard — OnboardingGuard, pathless]
      │       │   └── Outlet
      │       │       └── VenuesPage
      │       │           └── (venue selection)
      │       │
      │       ├── VenuesOnboardingPage
      │       │   └── VenuesOnboarding wizard + step dialogs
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

### OnboardingGuard

```tsx
function OnboardingGuard() {
    const location = useLocation();
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);

    if (!isOnboardingComplete) {
        return <Navigate to='/onboarding' replace state={{from: location}} />;
    }

    return <Outlet />;
}
```

Pathless wrapper group around `/venues` only. `/onboarding` sits OUTSIDE the wrap — otherwise incomplete users
would bounce between the two routes forever. Completion = all four steps done (finished normally, the
`setHasVenues(true)` migration, or the Go-to-Venues skip that dispatches `setCompletedSteps([1, 2, 3, 4])`).

### DashboardGuard

```tsx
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
1. **No venue selected, onboarding incomplete** → redirects to `/onboarding`
2. **No venue selected, onboarding complete** → redirects to `/venues`
3. **Venue selected** → renders child routes via `<Outlet />`
