# Route & Component Hierarchy

> Last verified: 2026-09-15; 2026-12-29 (reservations guard placement — list, details, add and edit share
> `ReservationActionGuard` and ONE pathless, non-blocking `ReservationVisibilityGuard`; `/assign` keeps its own guard
> inside the UPDATE `PermissionGuard`)

## Provider Hierarchy (src/main.tsx)

```
StrictMode
  → Provider (Redux store)
    → QueryProvider (TanStack Query)
      → ThemeProvider (MUI theme + CssBaseline)
        → BrowserRouter
          → RouteHistoryProvider
            → AuthStateBootstrap            ← Firebase listener (renders null, sibling to PersistGate)
            → RoleSeedBootstrap
            → PersistGate (redux-persist)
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
                                    ← OrganizationLockGuard (after the free trial or during a pause, in place of every page below)
                                      ← OnboardingGuard (pathless group — completed onboarding required)
  /venues                           ← VenuesPage
  /venues/add                       ← VenuesPage (create-venue dialog open)
  /venues/:venueId/edit             ← VenuesPage (edit-venue dialog open)
  /onboarding                       ← VenuesOnboardingPage (OUTSIDE the OnboardingGuard wrap)
  /floor-maps                       ← FloorMapsPage
  /floor-maps/add                   ← FloorMapsPage (create-floor-map dialog open)
  /floor-maps/:floorMapId/edit      ← FloorMapsPage (edit-floor-map dialog open)
                                      ← DashboardGuard (requires selectedVenueId)
                                        ← DashboardLayout
  /dashboard                        ← Dashboard
  /operations/events/:eventId/floors/:floorId   ← EventFloorPage
  /operations/events/:eventId/floors/:floorId/tables/:tableId/add   ← EventFloorPage (modal: create reservation)
  /operations/events/:eventId/floors/:floorId/tables/:tableId/details ← EventFloorPage (modal: read-only detail)
  /operations/events/:eventId/floors/:floorId/tables/:tableId/edit  ← EventFloorPage (modal: edit reservation)
  /floor-maps/floors/:floorMapId/edit   ← VenueFloorEditorPage (formerly also at /admin/venue/floors/:floorMapId/edit — removed)
  /operations/events                ← EventsPage
  /operations/events/add            ← EventsPage (create-event dialog open)
  /operations/events/:eventId/edit  ← EventsPage (edit-event dialog open)
  /operations/tables                ← TablesPage
  /operations/tables/events/:eventId/manage ← EventAllTablesPage
  /operations/reservations          ← ReservationsPage          (shared guards — list, details, add and edit)
  /operations/reservations/add      ← ReservationsPage (create-reservation dialog open)
  /operations/reservations/:reservationId/details ← ReservationsPage (read-only detail modal — same shared guard)
  /operations/reservations/:reservationId/edit ← ReservationsPage (edit-reservation dialog open — same shared guards, UPDATE)
  /operations/reservations/assign/:reservationId ← AssignTablePage (guard inside UPDATE)
  /operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit ← ReservationFloorPlanPage (EventVisibilityGuard)
  /admin/staff                      ← StaffPage
  /admin/staff/add                  ← StaffPage (create-staff dialog open)
  /admin/staff/:staffId/edit        ← StaffPage (edit-staff dialog open)
  /admin/staff/:staffId/details     ← StaffPage (read-only staff detail modal)
  /admin/roles                      ← PermissionsPage (base view — roles grid)
  /admin/roles/add                  ← PermissionsPage (create-role dialog open)
  /admin/roles/:roleId/edit         ← PermissionsPage (edit-role dialog open)
  /admin/settings                   ← SettingsPage (ungated hub)
  /admin/settings/account           ← AccountSettingsPage (ungated, self-service)
  /admin/settings/security          ← SecuritySettingsPage (ungated, self-service)
  /admin/settings/general           ← GeneralSettingsPage (ungated, self-service)
  /pricing                          ← BillingPage (main owner only; /admin/settings/pricing and /billing redirect here)
  /support                          ← SupportPage (ungated)
  /admin/venue                      ← Navigate to /admin/settings (replace; legacy placeholder URL)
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
| `/venues/add`                                    | `VenuesPage` (create dialog)     | `AuthorizationGuard` + `OnboardingGuard` | No          |
| `/venues/:venueId/edit`                          | `VenuesPage` (edit dialog)       | `AuthorizationGuard` + `OnboardingGuard` | No          |
| `/onboarding`                                    | `VenuesOnboardingPage`           | `AuthorizationGuard`                    | No          |
| `/floor-maps`                                    | `FloorMapsPage`                  | `AuthorizationGuard`                    | No          |
| `/floor-maps/add`                                | `FloorMapsPage` (create dialog)  | `AuthorizationGuard`                    | No          |
| `/floor-maps/:floorMapId/edit`                   | `FloorMapsPage` (edit dialog)    | `AuthorizationGuard`                    | No          |
| `/dashboard`                                     | `Dashboard`                      | `AuthorizationGuard` + `DashboardGuard` | No          |
| `/operations/events/:eventId/floors/:floorId`  | `EventFloorPage`                 | Auth + Dashboard                        | No          |
| `/operations/events/:eventId/floors/:floorId/tables/:tableId/add` | `EventFloorPage` | Auth + Dashboard           | No          |
| `/operations/events/:eventId/floors/:floorId/tables/:tableId/details` | `EventFloorPage` | Auth + Dashboard       | No          |
| `/operations/events/:eventId/floors/:floorId/tables/:tableId/edit` | `EventFloorPage` | Auth + Dashboard           | No          |
| `/` (DashboardLayout index)                      | `Navigate to /operations/events` | Auth + Dashboard                        | No          |
| `/floor-maps/floors/:floorMapId/edit`            | `VenueFloorEditorPage`           | Auth + Dashboard                        | No          |
| `/operations/events`                             | `EventsPage`                     | Auth + Dashboard                        | No          |
| `/operations/events/add`                         | `EventsPage` (create dialog)     | Auth + Dashboard                        | No          |
| `/operations/events/:eventId/edit`               | `EventsPage` (edit dialog)       | Auth + Dashboard                        | No          |
| `/operations/tables`                             | `TablesPage`                     | Auth + Dashboard                        | No          |
| `/operations/tables/events/:eventId/manage`      | `EventAllTablesPage`             | Auth + Dashboard                        | No          |
| `/operations/reservations`                       | `ReservationsPage`               | Auth + Dashboard                        | No          |
| `/operations/reservations/add`                   | `ReservationsPage` (create dialog) | Auth + Dashboard                    | No          |
| `/operations/reservations/:reservationId/details` | `ReservationsPage` (read-only detail modal) | Auth + Dashboard        | No          |
| `/operations/reservations/:reservationId/edit`   | `ReservationsPage` (edit dialog) | Auth + Dashboard                     | No          |
| `/operations/reservations/assign/:reservationId` | `AssignTablePage`                | Auth + Dashboard                        | No          |
| `/operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit`        | `ReservationFloorPlanPage`       | Auth + Dashboard                        | No          |
| `/admin/staff`                                   | `StaffPage`                      | Auth + Dashboard                        | No          |
| `/admin/staff/add`                               | `StaffPage` (create dialog)      | Auth + Dashboard                        | No          |
| `/admin/staff/:staffId/edit`                     | `StaffPage` (edit dialog)        | Auth + Dashboard                        | No          |
| `/admin/staff/:staffId/details`                  | `StaffPage` (details modal)      | Auth + Dashboard                        | No          |
| `/admin/roles`                                   | `PermissionsPage`                | Auth + Dashboard                        | No          |
| `/admin/roles/add`                               | `PermissionsPage` (create dialog) | Auth + Dashboard                       | No          |
| `/admin/roles/:roleId/edit`                      | `PermissionsPage` (edit dialog)  | Auth + Dashboard                        | No          |
| `/admin/settings`                                | `SettingsPage` (ungated hub)     | Auth + Dashboard                        | No          |
| `/admin/settings/account`                        | `AccountSettingsPage`            | Auth + Dashboard                        | No          |
| `/admin/settings/security`                       | `SecuritySettingsPage`           | Auth + Dashboard                        | No          |
| `/admin/settings/general`                        | `GeneralSettingsPage`            | Auth + Dashboard                        | No          |
| `/pricing`                                       | `BillingPage`                    | Auth + Dashboard + main owner only      | No          |
| `/support`                                       | `SupportPage`                    | Auth + Dashboard                        | No          |
| `/support/message`                               | `SupportPage` (form open)        | Auth + Dashboard                        | No          |
| `/admin/venue`                                   | `Navigate to /admin/settings`    | Auth + Dashboard                        | No          |
| `*`                                              | `Navigate to /`                  | —                                       | No          |

> Pages are lazy-loaded; `TabletuneRouter` holds the `Suspense` and the `AppErrorBoundary`.

> **Reservations gates (2026-12-29)**: the `reservations` READ `PermissionGuard` contains `ReservationActionGuard`, which asks
> for CREATE on `/add` and UPDATE on `/edit`, and in it ONE pathless `ReservationVisibilityGuard` around the list, details, add
> and edit routes. Sharing the element position keeps the single `ReservationsPage` instance — and its local
> search/page/sheet state — mounted while its windows open and close.
> The guard is **non-blocking**: it renders `<Outlet/>` for every pending/unresolved read (reservation, role/profile,
> linked event) and redirects to `/operations/reservations` (`replace`) only on a settled hidden decision (missing
> reservation, draft/deleted event, event read error). The windows where it must not decide early — the hidden-draft
> projection window — are covered by reading the RAW cached detail document for its `eventId`.
>
> The UPDATE `reservations` `PermissionGuard` keeps its own nested `ReservationVisibilityGuard` around
> `assign/:reservationId`, and `EventVisibilityGuard` around the floor-plan edit route.
> `EventVisibilityGuard` (event floor, event edit, tables manage, reservation floor-plan edit) waits with a spinner,
> redirects only after an answered read, and offers Retry after a failed one.

> **Venue-existence gate (non-staff)**: `OnboardingGuard` and `DashboardGuard` mount `useOnboardingGate()` first.
> While `hasVenues === null` (never resolved all-initial / reload), the guard renders `LoadingSpinner` — or
> `ErrorState` with retry when the first-run query failed. A background refetch error (stale `hasVenues` resolved)
> falls through to normal routing. `AuthorizationPage` applies the same gate to its authed redirect (only after
> `authInitialized`): it keeps rendering `<LoadingSpinner />` while the gate query is in flight and until the redirect
> effect navigates and unmounts the component (no blank/logo-only frame); `ErrorState` with `onRetry={refetch}` is
> shown when the gate query failed while `hasVenues === null` (first run) or when persisted `hasVenues === true` fails
> to hydrate its venues list (`venues === undefined`).
>
> **Staff bypass (added 2026-10-02)**: org-assigned staff (`manager`/`hostess`/`staff`, `isStaffRole(profile?.role)`
> from `@utils/roleUtils`, profile via `useUser(uid)` — never Redux) bypass the gate entirely. All three consumers
> (`AuthorizationPage`, `DashboardGuard`, `OnboardingGuard`) check the role **before** consulting `hasVenues` and wait
> on the profile read (`undefined` → `LoadingSpinner`) so staff never flash through `/onboarding` on login.
> `AuthorizationPage` routes staff straight to `/dashboard`; `DashboardGuard` admits them regardless of venue selection
> or onboarding state (`useActiveVenue` resolves venues from `profile.venueIds` via `useVenuesByIds`); `OnboardingGuard`
> admits staff so they can still pick their active venue on `/venues`.

## Nested Route Structure (logical)

```
<AuthorizationGuard redirectTo='/'>   (then <OrganizationLockGuard>, which wraps everything below)
  ├── <OnboardingGuard>                          ← pathless group; requires completed onboarding
  │   ├── /venues                                → VenuesPage
  │   ├── /venues/add                            → VenuesPage (create-venue dialog open)
  │   └── /venues/:venueId/edit                  → VenuesPage (edit-venue dialog open)
  ├── /onboarding                                → VenuesOnboardingPage (outside the guard wrap)
  ├── /floor-maps                                → FloorMapsPage
  ├── /floor-maps/add                            → FloorMapsPage (create-floor-map dialog open)
  ├── /floor-maps/:floorMapId/edit               → FloorMapsPage (edit-floor-map dialog open)
  └── <DashboardGuard>                           ← requires selectedVenueId
      └── <DashboardLayout>              ← sidebar/nav shell
          ├── / (index)                  → Navigate to /operations/events
          ├── /dashboard                 → Dashboard
          ├── /operations/events/:eventId/floors/:floorId → EventFloorPage
          ├── /operations/events/:eventId/floors/:floorId/tables/:tableId/add → EventFloorPage (create reservation)
          ├── /operations/events/:eventId/floors/:floorId/tables/:tableId/details → EventFloorPage (detail modal)
          ├── /operations/events/:eventId/floors/:floorId/tables/:tableId/edit → EventFloorPage (edit reservation)
          ├── /floor-maps/floors/:floorMapId/edit → VenueFloorEditorPage
          ├── /operations/events         → EventsPage
          ├── /operations/events/add     → EventsPage (create-event dialog open)
          ├── /operations/events/:eventId/edit → EventsPage (edit-event dialog open)
          ├── /operations/tables         → TablesPage
          ├── /operations/tables/events/:eventId/manage → EventAllTablesPage
          ├── [reservations READ PermissionGuard]
          │   ├── [ReservationActionGuard — CREATE on /add, UPDATE on /edit]
          │   │   └── [ReservationVisibilityGuard — pathless, non-blocking, SHARED]
          │   │       ├── /operations/reservations   → ReservationsPage
          │   │       ├── /operations/reservations/:reservationId/details → ReservationsPage (read-only detail modal)
          │   │       ├── /operations/reservations/add → ReservationsPage (create-reservation dialog open)
          │   │       └── /operations/reservations/:reservationId/edit → ReservationsPage (edit-reservation dialog open)
          │   └── [reservations UPDATE PermissionGuard]
          │       ├── [ReservationVisibilityGuard — pathless, non-blocking]
          │       │   └── /operations/reservations/assign/:reservationId → AssignTablePage
          │       └── [EventVisibilityGuard — blocking]
          │           └── /operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit → ReservationFloorPlanPage
          ├── /admin/staff               → StaffPage
          ├── /admin/staff/add           → StaffPage (create-staff dialog open)
          ├── /admin/staff/:staffId/edit → StaffPage (edit-staff dialog open)
          ├── /admin/staff/:staffId/details → StaffPage (read-only details modal)
          ├── /admin/roles               → PermissionsPage (base view — roles grid)
          │   ├── /admin/roles/add       → PermissionsPage (create-role dialog open)
          │   └── /admin/roles/:roleId/edit → PermissionsPage (edit-role dialog open)
          ├── /admin/settings            → SettingsPage (ungated hub)
          ├── /admin/settings/account    → AccountSettingsPage (ungated, self-service)
          ├── /admin/settings/security   → SecuritySettingsPage (ungated, self-service)
          ├── /admin/settings/general    → GeneralSettingsPage (ungated, self-service)
          ├── /pricing                   → BillingPage (main owner only)
          ├── /support                   → SupportPage (ungated)
          └── /admin/venue               → Navigate to /admin/settings (replace)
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
      │                       ├── SettingsPage
      │                       ├── AccountSettingsPage
      │                       ├── SecuritySettingsPage
      │                       ├── GeneralSettingsPage
      │                       ├── StaffPage
      │                       ├── PermissionsPage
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

    if (!authInitialized) return <LoadingSpinner />;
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
    const user = useAppSelector(selectUser);
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);
    const {hasVenues, isError, refetch} = useOnboardingGate();

    // Org-assigned team members never see onboarding — it is reserved for
    // first-time venue owners. They DO reach `/venues`: they are bound to
    // venues through their user doc `venueIds` and use that page to pick their
    // active venue.
    const {data: profile} = useUser(user?.uid);
    const isStaff = isStaffRole(profile?.role);

    if (isStaff) {
        return <Outlet />;
    }

    if (hasVenues === null) {
        return isError ? <ErrorState onRetry={refetch} /> : <LoadingSpinner />;
    }

    // Wait for the profile read before routing: staff must never flash through
    // /onboarding while their role is still resolving.
    if (profile === undefined && user?.uid) {
        return <LoadingSpinner />;
    }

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
    const user = useAppSelector(selectUser);
    const selectedVenueId = useAppSelector(selectSelectedVenueId);
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);
    const {hasVenues, isError, refetch} = useOnboardingGate();

    // Org-assigned staff skip the owner-centric gate: their venues come from
    // the user doc `venueIds`, and onboarding is for first-time owners. The
    // dashboard resolves their venue via useActiveVenue.
    const {data: profile} = useUser(user?.uid);
    const isStaff = isStaffRole(profile?.role);

    if (isStaff) {
        return <Outlet />;
    }

    // Venue-existence gate: null = unresolved → spinner, or ErrorState+retry on
    // first-run query failure. A background refetch error (isError with stale
    // hasVenues=true) falls through — it must not block the live dashboard.
    if (hasVenues === null) {
        return isError ? <ErrorState onRetry={refetch} /> : <LoadingSpinner />;
    }

    // Wait for the profile read before routing: staff members whose role is
    // still resolving must not be bounced to /onboarding as first-time owners.
    if (profile === undefined && user?.uid) {
        return <LoadingSpinner />;
    }

    if (!isOnboardingComplete) {
        return <Navigate to='/onboarding' replace state={{from: location}} />;
    }

    if (!selectedVenueId) {
        return <Navigate to='/venues' replace state={{from: location}} />;
    }

    return <Outlet />;
}
```

States (role-aware):
1. **Staff role (`manager` / `hostess` / `staff`)** → renders child routes via `<Outlet />` immediately — gate bypassed
2. **Venue existence unresolved (`hasVenues === null`)** → `LoadingSpinner`, or `ErrorState` with retry when the
   first-run query failed
3. **Profile still resolving for an authed non-staff user** → `LoadingSpinner` (staff must never be treated as
   first-time owners while their role loads)
4. **No venue selected, onboarding incomplete** → redirects to `/onboarding`
5. **No venue selected, onboarding complete** → redirects to `/venues`
6. **Venue selected** → renders child routes via `<Outlet />`
