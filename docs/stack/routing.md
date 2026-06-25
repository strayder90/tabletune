# Routing

## Overview

Uses React Router DOM 7 with `useRoutes` via a `RoutesConfig` array. Routes are split into public (login) and protected (everything else) groups. The catch-all route redirects unknown paths to `/`.

## Route Configuration

File: `src/modules/routes.tsx`

```typescript
export const RoutesConfig: RouteObject[] = [
        // Public routes
        {
            path: '/',
            element: <AuthorizationLayout / >,
            children: [
                {index: true, element: <AuthorizationPage / >}
            ]
        },
        // Protected routes (wrapped by AuthorizationGuard)
        {
            element: <AuthorizationGuard redirectTo = '/' / >,
            children: [
                {path: 'venues', element: <VenuesPage / >},
                {path: 'floor-maps', element: <FloorMapsPage / >},
                {
                    element: <DashboardGuard / >,
                    children: [
                        {
                            element: <DashboardLayout / >,
                            children: [
                                {index: true, element: <Navigate to = '/dashboard' replace / >
                        },
                        {path: 'dashboard', element: <Dashboard / >},
                        {path: 'events/:eventId/floor', element: <EventFloorPage / >},
                        {path: 'admin/venue/floors/:floorMapId/edit', element: <VenueFloorEditorPage / >},
                        {path: 'operations/events', element: <PlaceholderPage title = 'Events Management' phase = '2' / >},
                        {path: 'operations/tables', element: <PlaceholderPage title = 'Table Management' phase = '2' / >},
                        {path: 'operations/reservations', element: <PlaceholderPage title = 'Reservations' phase = '3' / >},
                        {path: 'admin/staff', element: <StaffPage / >},
                        {
                            path: 'admin/permissions',
                            element: <PlaceholderPage title = 'Permissions & Roles'
                            phase = '4' / >
                        },
                        {path: 'admin/venue', element: <VenueSettings / >}
                    ]
                }
            ]
        }
    ],
    },
    // Catch-all
    {path: '*', element:
<Navigate to = '/';
replace / >
},
]
;
```

## Route Table

| Path                                   | Page                  | Auth Required | Layout                                  |
|----------------------------------------|-----------------------|---------------|-----------------------------------------|
| `/`                                    | Login                 | No            | AuthorizationLayout                     |
| `/venues`                              | VenuesPage            | Yes           | AuthorizationGuard (no DashboardLayout) |
| `/floor-maps`                          | FloorMapsPage         | Yes           | AuthorizationGuard (no DashboardLayout) |
| `/dashboard`                           | Dashboard             | Yes           | DashboardLayout                         |
| `/events/:eventId/floor`               | EventFloorPage        | Yes           | DashboardLayout                         |
| `/admin/venue/floors/:floorMapId/edit` | VenueFloorEditorPage  | Yes           | DashboardLayout                         |
| `/operations/events`                   | Placeholder (Phase 2) | Yes           | DashboardLayout                         |
| `/operations/tables`                   | Placeholder (Phase 2) | Yes           | DashboardLayout                         |
| `/operations/reservations`             | Placeholder (Phase 3) | Yes           | DashboardLayout                         |
| `/admin/staff`                         | StaffPage             | Yes           | DashboardLayout                         |
| `/admin/permissions`                   | Placeholder (Phase 4) | Yes           | DashboardLayout                         |
| `/admin/venue`                         | VenueSettings         | Yes           | DashboardLayout                         |
| `*`                                    | Redirect → `/`        | No            | None                                    |

## Layout Nesting

```
BrowserRouter
  ├── AuthorizationLayout      (public: logo + centered form)
  │   └── AuthorizationPage    (login form)
  └── AuthorizationGuard       (checks auth, redirects if not)
      ├── VenuesPage           (venue listing, pre-dashboard)
      ├── FloorMapsPage        (floor map management)
      └── DashboardGuard
          └── DashboardLayout  (protected: nav drawer + contexts)
              ├── Dashboard        (main dashboard)
              ├── EventFloorPage   (per-event floor management)
              ├── VenueFloorEditorPage (admin venue floor edit)
              ├── StaffPage        (staff/user management)
              └── PlaceholderPage  (future feature placeholders)
```

### AuthorizationLayout
- Centered layout with venue logo above the form
- Renders child routes via `<Outlet />`
- No guard — public

### DashboardLayout
- Wraps children with `DrawerContextProvider` and `DashboardViewProvider`
- Renders `NavigationDrawer` alongside `<Outlet />`
- All protected routes live inside this layout
- The index route (`/`) inside DashboardLayout redirects to `/dashboard`

## AuthorizationGuard

File: `src/modules/authorization/components/AuthorizationGuard.tsx`

Wraps protected routes. Three states:
1. **Not initialized** → renders `null` (waiting for Firebase)
2. **Not authenticated** → `<Navigate to={redirectTo} />` with `state.from` for post-login redirect
3. **Authenticated** → renders `<Outlet />`

## Placeholder Pages

Future-phase features use `PlaceholderPage` which shows a phase badge and coming-soon message:
```typescript
<PlaceholderPage title="Table Management" phase="2" />
```

This keeps routes defined without building features before their phase. When implementing a new phase, replace the `PlaceholderPage` with the real component.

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
