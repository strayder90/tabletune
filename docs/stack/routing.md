# Routing

> Last verified: 2026-10-18 (Settings hub + self-service Account/Security/General sub-routes)

## Overview

Uses React Router DOM 7 with `useRoutes` via a `RoutesConfig` array. Routes are split into public (login) and protected (everything else) groups. The catch-all route redirects unknown paths to `/`.

## Route Configuration

File: `src/modules/routes.tsx`

```typescript
import EventsPage from '@modules/events/pages/EventsPage';
import TablesPage from '@modules/tables/pages/TablesPage';
import ReservationsPage from '@modules/reservations/pages/ReservationsPage';
import {PermissionsPage} from '@modules/permissions';

export const RoutesConfig: RouteObject[] = [
    // Public routes
    {
        path: '/',
        element: <AuthorizationLayout />,
        children: [
            {index: true, element: <AuthorizationPage />}
        ]
    },
    // Protected routes (wrapped by AuthorizationGuard)
    {
        element: <AuthorizationGuard redirectTo='/' />,
        children: [
            {
                // /venues protected by a pathless onboarding guard group
                element: <OnboardingGuard />,
                children: [
                    {path: 'venues', element: <VenuesPage />},
                    {path: 'venues/add', element: <VenuesPage />},
                    {path: 'venues/:venueId/edit', element: <VenuesPage />}
                ]
            },
            {path: 'onboarding', element: <VenuesOnboardingPage />},
            {path: 'floor-maps', element: <FloorMapsPage />},
            {path: 'floor-maps/add', element: <FloorMapsPage />},
            {path: 'floor-maps/:floorMapId/edit', element: <FloorMapsPage />},
            {path: 'floor-maps/floors/:floorMapId/edit', element: <VenueFloorEditorPage />},
            {
                element: <DashboardGuard />,
                children: [
                    {
                        element: <DashboardLayout />,
                        children: [
                            {index: true, element: <Navigate to='/operations/events' replace />}
                        ]
                    },
                    {path: 'dashboard', element: <Dashboard />},
                    {path: 'events/:eventId/floor', element: <EventFloorPage />},
                    {path: 'operations/events', element: <EventsPage />},
                    {path: 'operations/events/add', element: <EventsPage />},
                    {path: 'operations/events/:eventId/edit', element: <EventsPage />},
                    {path: 'operations/tables', element: <TablesPage />},
                    {path: 'operations/tables/events/:eventId/manage', element: <EventAllTablesPage />},
                    {path: 'operations/reservations', element: <ReservationsPage />},
                    {path: 'operations/reservations/add', element: <ReservationsPage />},
                    {path: 'operations/reservations/:reservationId/details', element: <ReservationsPage />},
                    {path: 'operations/reservations/:reservationId/edit', element: <ReservationsPage />},
                    {path: 'operations/reservations/assign/:reservationId', element: <AssignTablePage />},
                    {path: 'operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit', element: <ReservationFloorPlanPage />},
                    {path: 'admin/staff', element: <StaffPage />},
                    {path: 'admin/staff/add', element: <StaffPage />},
                    {path: 'admin/staff/:staffId/edit', element: <StaffPage />},
                    {path: 'admin/staff/:staffId/details', element: <StaffPage />},
                    {path: 'admin/roles', element: <PermissionsPage />},
                    {path: 'admin/roles/add', element: <PermissionsPage />},
                    {path: 'admin/roles/:roleId/edit', element: <PermissionsPage />},
                    {path: 'admin/settings', element: <SettingsPage />},
                    // Self-service sub-routes — ungated siblings of the hub (every operator manages their own account)
                    {path: 'admin/settings/account', element: <AccountSettingsPage />},
                    {path: 'admin/settings/security', element: <SecuritySettingsPage />},
                    {path: 'admin/settings/general', element: <GeneralSettingsPage />},
                    // Legacy placeholder URL — replace-redirect so Back never bounces between the two
                    {path: 'admin/venue', element: <Navigate to='/admin/settings' replace />}
                ]
            }
        ]
    },
    // Catch-all
    {path: '*', element: <Navigate to='/' replace />}
];
```

## Route Table

| Path                                   | Page                  | Auth Required | Layout                                  |
|----------------------------------------|-----------------------|---------------|-----------------------------------------|
| `/`                                    | Login                 | No            | AuthorizationLayout                     |
| `/venues`                              | VenuesPage            | Yes           | AuthorizationGuard + OnboardingGuard (no DashboardLayout) |
| `/venues/add`                          | VenuesPage (create dialog open) | Yes | AuthorizationGuard + OnboardingGuard (no DashboardLayout) |
| `/venues/:venueId/edit`                | VenuesPage (edit dialog open)   | Yes | AuthorizationGuard + OnboardingGuard (no DashboardLayout) |
| `/onboarding`                          | VenuesOnboardingPage  | Yes           | AuthorizationGuard (no DashboardLayout) |
| `/floor-maps`                          | FloorMapsPage         | Yes           | AuthorizationGuard (no DashboardLayout) |
| `/floor-maps/add`                      | FloorMapsPage (create dialog open) | Yes | AuthorizationGuard (no DashboardLayout) |
| `/floor-maps/:floorMapId/edit`         | FloorMapsPage (edit dialog open)   | Yes | AuthorizationGuard (no DashboardLayout) |
| `/floor-maps/floors/:floorMapId/edit` | VenueFloorEditorPage  | Yes           | AuthorizationGuard (no DashboardLayout) |
| `/dashboard`                           | Dashboard             | Yes           | DashboardLayout                         |
| `/operations/events/:eventId/floors/:floorId`               | EventFloorPage        | Yes           | DashboardLayout                         |
| `/operations/events`                   | EventsPage            | Yes           | DashboardLayout                         |
| `/operations/events/add`               | EventsPage (create dialog open) | Yes | DashboardLayout                         |
| `/operations/events/:eventId/edit`     | EventsPage (edit dialog open)   | Yes | DashboardLayout                         |
| `/operations/tables`                   | TablesPage            | Yes           | DashboardLayout                         |
| `/operations/tables/events/:eventId/manage` | EventAllTablesPage | Yes          | DashboardLayout                         |
| `/operations/reservations`             | ReservationsPage      | Yes           | DashboardLayout                         |
| `/operations/reservations/add`         | ReservationsPage (create dialog open) | Yes | DashboardLayout                         |
| `/operations/reservations/:reservationId/details` | ReservationsPage (read-only detail modal) | Yes | DashboardLayout          |
| `/operations/reservations/:reservationId/edit` | ReservationsPage (edit dialog open) | Yes | DashboardLayout                  |
| `/operations/reservations/assign/:reservationId` | AssignTablePage | Yes     | DashboardLayout                         |
| `/operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit` | ReservationFloorPlanPage | Yes    | DashboardLayout                         |
| `/admin/staff`                         | StaffPage             | Yes           | DashboardLayout                         |
| `/admin/staff/add`                     | StaffPage (create dialog open)  | Yes | DashboardLayout                         |
| `/admin/staff/:staffId/edit`           | StaffPage (edit dialog open)    | Yes | DashboardLayout                         |
| `/admin/staff/:staffId/details`        | StaffPage (details modal open)  | Yes | DashboardLayout                         |
| `/admin/roles`                           | PermissionsPage       | Yes           | DashboardLayout                         |
| `/admin/roles/add`                       | PermissionsPage (create dialog open) | Yes | DashboardLayout                   |
| `/admin/roles/:roleId/edit`              | PermissionsPage (edit dialog open)  | Yes | DashboardLayout                   |
| `/admin/settings`                       | SettingsPage          | Yes           | DashboardLayout                         |
| `/admin/settings/account`               | AccountSettingsPage   | Yes           | DashboardLayout                         |
| `/admin/settings/security`              | SecuritySettingsPage  | Yes           | DashboardLayout                         |
| `/admin/settings/general`               | GeneralSettingsPage   | Yes           | DashboardLayout                         |
| `/admin/venue`                         | Redirect → `/admin/settings` | Yes    | DashboardLayout                         |
| `*`                                    | Redirect → `/`        | No            | None                                    |

## Layout Nesting

```
BrowserRouter
  ├── AuthorizationLayout      (public: logo + centered form)
  │   └── AuthorizationPage    (login form)
  └── AuthorizationGuard       (checks auth, redirects if not)
      ├── OnboardingGuard      (pathless group: requires completed onboarding)
      │   ├── VenuesPage       (venue selection hub, post-onboarding)
      │   │   ├── /venues/add  (create-venue dialog open)
      │   │   └── /venues/:venueId/edit (edit-venue dialog open)
      ├── VenuesOnboardingPage (first-run onboarding wizard)
      ├── FloorMapsPage        (/floor-maps — floor map management)
      │   ├── /floor-maps/add  (create-floor-map dialog open)
      │   └── /floor-maps/:floorMapId/edit (edit-floor-map dialog open)
      ├── VenueFloorEditorPage (floor map editor)
      └── DashboardGuard       (venue/onboarding checks)
          └── DashboardLayout  (protected: nav drawer + contexts)
              ├── Dashboard        (main dashboard)
              ├── EventFloorPage   (per-event floor management)
              ├── EventsPage       (/operations/events — event listing)
              │   ├── /operations/events/add (create-event dialog open)
              │   └── /operations/events/:eventId/edit (edit-event dialog open)
              ├── TablesPage       (table management)
              ├── EventAllTablesPage (manage all tables for event)
              ├── ReservationsPage (reservation list)
              ├── AssignTablePage  (assign table to reservation)
              ├── ReservationFloorPlanPage (reservation floor plan)
              ├── StaffPage        (/admin/staff — staff/user management)
              │   ├── /admin/staff/add (create-staff dialog open)
              │   ├── /admin/staff/:staffId/edit (edit-staff dialog open)
              │   └── /admin/staff/:staffId/details (read-only details modal)
              ├── PermissionsPage  (roles & permissions management)
              │   ├── /admin/roles         (base view — roles grid)
              │   ├── /admin/roles/add     (create-role dialog open)
              │   └── /admin/roles/:roleId/edit (edit-role dialog open)
              ├── SettingsPage     (settings hub — /admin/settings, 3-card catalogue)
              │   ├── /admin/settings/account  (self-service account page)
              │   ├── /admin/settings/security (self-service credentials page)
              │   └── /admin/settings/general  (preferences — stored-only)
              └── /admin/venue     → Navigate to /admin/settings (replace)
```

### AuthorizationLayout
- Centered layout with venue logo above the form
- Renders child routes via `<Outlet />`
- No guard — public

### DashboardLayout
- Wraps children with `DrawerContextProvider` and `DashboardViewProvider`
- Renders `NavigationDrawer` alongside `<Outlet />`
- All protected routes live inside this layout
- The index route (`/`) inside DashboardLayout redirects to `/operations/events`

## AuthorizationGuard

File: `src/modules/authorization/components/AuthorizationGuard.tsx`

Wraps protected routes. Three states:
1. **Not initialized** → renders `null` (waiting for Firebase)
2. **Not authenticated** → `<Navigate to={redirectTo} />` with `state.from` for post-login redirect
3. **Authenticated** → renders `<Outlet />`

## OnboardingGuard

File: `src/modules/authorization/components/OnboardingGuard.tsx`

Pathless wrapper group around `/venues` only (`/onboarding` sits outside it to avoid a redirect loop). Two states:
1. **Onboarding incomplete** (`selectIsOnboardingComplete === false`) → `<Navigate to='/onboarding' replace state={{from: location}} />`
2. **Complete** (all four steps done, including the Go-to-Venues force-complete) → renders `<Outlet />`

## Placeholder Pages

Future-phase features use `PlaceholderPage` which shows a phase badge and coming-soon message:
```typescript
<PlaceholderPage title="Table Management" phase="2" />
```

This keeps routes defined without building features before their phase. When implementing a new phase, replace the `PlaceholderPage` with the real component — as was done for `/admin/roles`, which now renders `PermissionsPage` instead of `<PlaceholderPage title='Permissions & Roles' phase='4' />`. The `PlaceholderPage` component still exists in `src/modules/dashboard/pages/` but is no longer referenced by `RoutesConfig`.

## How to Add a New Route

1. Import the page component
2. Add a route object inside the appropriate layout's `children` array
3. If it needs auth, place it inside the `AuthorizationGuard`'s children
4. Create page documentation in `docs/pages/`

## Rules

- `Navigate` always uses `replace` to avoid polluting history
- The catch-all `*` route must always be last
- Route paths use `kebab-case`
- Route params use `camelCase` (e.g., `:eventId`)
- Do NOT use `React.lazy()` for code splitting — not yet needed at MVP stage
