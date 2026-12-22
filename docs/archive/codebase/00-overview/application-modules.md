# Application Modules

## Purpose
Answers which feature modules exist under `src/modules/` and what each is responsible for. Audience: engineers finding the right module for a change.

## Overview
Feature code is grouped into thirteen modules. Components are the leaf units; cross-module access goes through module barrel files (`index.ts`), `src/utils/`, `src/hooks/`, and `src/redux/` rather than another module's internals.

| Module | Primary responsibility |
|---|---|
| `analytics` | Analytics & Reports page; in-memory aggregation of existing reservation/event/user/guest-profile reads |
| `app` | Shared shell, error UI, loading states, page wrappers |
| `authorization` | Sign-in page, auth listener, route guards, `Can` control gate |
| `dashboard` | Operations dashboard, live status, navigation, onboarding gates |
| `events` | Event list/forms, activation, event CRUD hooks |
| `floorEditor` | react-konva floor canvas, table shapes, gestures, snapshots UX |
| `floors` | Floor-map list and create/rename/delete flows |
| `permissions` | Roles & permissions catalog, default role seeding |
| `reservations` | Reservation list/forms, assignment, floor-plan assignment |
| `settings` | Account, security, and general settings pages |
| `staff` | Staff list, create/edit/detail dialogs |
| `tables` | Table list and event table overview |
| `venues` | Venue list, onboarding, venue selection |

## Architecture
Routes map to page components in `src/modules/routes.tsx` (`RoutesConfig`). Protected pages sit under `DashboardLayout`; the sign-in page sits under `AuthorizationLayout`. Guards in `src/modules/authorization/components/` gate routes, while `src/modules/dashboard/utils/navGating.ts` and `src/modules/settings/utils/settingsGates.ts` gate navigation and settings cards with the same permission vocabulary. See [module dependencies](../01-architecture/module-dependencies.md).

## Implementation Details
- Barrels re-export public surfaces: `src/modules/venues/index.ts` (`VenuesPage`), `src/modules/staff/index.ts` (`StaffPage`), `src/modules/permissions/index.ts` (`PermissionsPage`).
- Auth lifecycle and operations live in `src/modules/authorization/services/authService.ts` (`subscribeToAuthState`, `loginUser`, `registerUser`).
- Seeding runs at startup from `src/modules/permissions/components/RoleSeedBootstrap.tsx` (`RoleSeedBootstrap`) via `src/modules/permissions/hooks/useRoleSeed.ts`.
- Dashboard polling constants and row computation live in `src/modules/dashboard/utils/dashboardOverview.ts` (`DASHBOARD_POLL_INTERVAL_MS`, `computeLiveStatusRows`); the dashboard page is `src/modules/dashboard/pages/Dashboard.tsx` (`Dashboard`).
- Table status is derived, not stored: `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`).
- Analytics adds no data layer: `src/modules/analytics/hooks/useAnalyticsData.ts` composes `useActiveVenue`, `useReservationsByVenue`, `useEventsByVenue`, `useUsersByOrganization`, and `useGuestsByOrganization`, while `src/modules/analytics/utils/analyticsAggregations.ts` (`buildAnalyticsViewModel`) and `src/modules/analytics/utils/analyticsGuestAggregations.ts` (`buildGuestAnalytics`) derive the view model in memory. Its `/analytics` route is gated on `analytics.view`.

## Source Code References
- `src/modules/routes.tsx` (`RoutesConfig`) — module-to-page routing.
- `src/modules/analytics/pages/AnalyticsPage.tsx` (`AnalyticsPage`) — analytics route page.
- `src/modules/authorization/services/authService.ts` (`subscribeToAuthState`) — auth operations.
- `src/modules/permissions/components/RoleSeedBootstrap.tsx` (`RoleSeedBootstrap`) — startup seeding.
- `src/modules/dashboard/utils/dashboardOverview.ts` (`DASHBOARD_POLL_INTERVAL_MS`) — polling cadence.
- `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`) — derived status.

## Dependencies and Relationships
Module boundaries and import direction are specified in [architectural patterns](../01-architecture/architectural-patterns.md) and [module dependencies](../01-architecture/module-dependencies.md). The adjacent [architecture hub](../01-architecture/system-architecture.md) places modules in the full system.

## Important Considerations
- A few reach-through imports exist (for example `useOnboardingGate` imports a venue hook by internal path); these are consistency notes, not build violations.
- Firebase SDK access stays out of modules except the dedicated `authService.ts`; all other Firestore access goes through `src/services/`.
- The floor editor uses `VenueFloorEditorPage` (`src/modules/floorEditor/pages/VenueFloorEditorPage.tsx`); the name "VendorFloorEditor" is unverified/misnamed.

## Related Documentation
- [Repository structure](repository-structure.md)
- [System capabilities](system-capabilities.md)
- [Existing route hierarchy note](../../../../.ai/architecture/route-hierarchy.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Module inventory and representative public surfaces.
> **Verified against:** `src/modules/venues/index.ts` (`VenuesPage`), `src/modules/permissions/index.ts` (`PermissionsPage`)
> **Not covered / gaps:** Full per-module file listings are out of scope.
