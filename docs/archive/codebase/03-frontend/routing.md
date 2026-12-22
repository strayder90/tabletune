# Routing

## Purpose
Describes how URLs map to pages and which guards protect each route. Audience: developers adding routes or debugging access and redirects.

## Overview
Routing is declared centrally in `src/modules/routes.tsx` and rendered by `src/TabletuneRouter.tsx` with `useRoutes`. Public access is limited to the sign-in page; nearly every other route sits under `AuthorizationGuard redirectTo='/'`. Permission and capability gates are applied per route through `PermissionGuard`.

| Route group | Element | Guard chain |
|---|---|---|
| `/` (index) | `AuthorizationPage` | `AuthorizationLayout` |
| `onboarding`, `venues/*` | `VenuesOnboardingPage`, `VenuesPage` | `AuthorizationGuard`, onboarding and venue permission gates |
| `floor-maps/*` | `FloorMapsPage`, `VenueFloorEditorPage` | `AuthorizationGuard`, `floors` CRUD gates |
| `dashboard`, `operations/*` | `Dashboard`, events/tables/reservations pages | `AuthorizationGuard`, `DashboardGuard`, `DashboardLayout`, capability or CRUD gates |
| `admin/*` | `StaffPage`, `PermissionsPage`, settings pages | `AuthorizationGuard`, capability gates or per-card gates |
| `*` | redirect to `/` | catch-all |

## Architecture

`/operations/reservations/schedule` uses the dashboard and reservations READ guards inside `DashboardLayout`. Its shared page header opens the navigation drawer on desktop and mobile and provides a back action to the reservations list.

`/operations/reservations/floor/:floorId` and its table action routes use the same guards and open the
selected venue's operational floor. The floor route without an ID remains available for the active floor.
The reservation schedule and restaurant floor routes use `ReservationScheduleGuard`. It waits for the selected venue and active event, then allows the schedule when an event is active or Day to day operations is enabled. Restaurant floor links redirect to the schedule while an event is active. The reservation list resolves its mode from the same venue setting and event context.
`RoutesConfig` composes guarded route objects. `AuthorizationGuard` renders nothing until `authInitialized`, then redirects unauthenticated users with `state.from`. `OnboardingGuard` and `DashboardGuard` apply onboarding completion and selected-venue requirements, with staff roles bypassing onboarding. `PermissionGuard` evaluates route-level `any` expressions, `resource` plus `action`, or `capability` plus an optional role allow-list; denials render an inline "No access" state (primary action "Go to dashboard", navigate to `/dashboard` with replace) and never auto-redirect. `Can` is the control-level equivalent used inside pages.

## Implementation Details
`src/modules/routes.tsx:42` documents that `PermissionGuard` has no `redirectTo` anywhere; the table in that file is the authoritative route list. Protected operational pages are wrapped by `DashboardLayout`. The app index under `DashboardLayout` navigates to `/operations/events`. Legacy `/admin/venue` redirects to `/admin/settings` and is not a live page. Navigation visibility is computed from the same permission vocabulary by `anyGate`, `isNavGateSatisfied`, and `isNavItemVisible` in `src/modules/dashboard/utils/navGating.ts`, and by `isSettingsGateSatisfied` in `src/modules/settings/utils/settingsGates.ts`. There is no route-level `React.lazy()` or Suspense.

Event and reservation direct routes additionally use centralized visibility guards. `EventVisibilityGuard` redirects every
role away from a `draft` event, while `ReservationVisibilityGuard` resolves the linked event before admitting a reservation
route. These guards use the same centralized hook projection and do not change Firestore ACLs.

Reservations are guarded by **one shared pathless `ReservationVisibilityGuard`** inside the `reservations` READ
`PermissionGuard`, wrapping both `operations/reservations` (list) and
`operations/reservations/:reservationId/details` (modal). Sharing the element position keeps the `ReservationsPage`
instance — and its local event/status-card/search/page state — alive across list↔details. The guard is
**non-blocking**: pending or unresolved reads render `<Outlet/>`, and only a settled hidden decision redirects to the list
(`replace`). `/edit` and `/assign/:reservationId` keep their own guard nested inside the UPDATE `PermissionGuard`; that
layer is pre-existing, so list↔edit still remounts `ReservationsPage`. **Known issue:** `EventVisibilityGuard` and the
events/tables/floor-plan routes still use the blocking full-page spinner pattern — recorded in
[Known Issues](../../../../.ai/context/known-issues.md).

## Source Code References
- `src/modules/routes.tsx` (`RoutesConfig`) — full route table and guard composition.
- `src/TabletuneRouter.tsx` — `useRoutes` renderer.
- `src/modules/authorization/components/AuthorizationGuard.tsx` (`AuthorizationGuard`) — auth gate.
- `src/modules/authorization/components/ReservationScheduleGuard.tsx` (`ReservationScheduleGuard`) — schedule context gate.
- `src/hooks/useReservationMode.ts` (`useReservationMode`) — venue and active-event resolution.
- `src/modules/authorization/components/PermissionGuard.tsx` (`PermissionGuard`) — permission gate.
- `src/modules/dashboard/utils/navGating.ts` (`isNavItemVisible`) — navigation gating.

## Dependencies and Relationships
Routing depends on guards in the authorization module and on layouts in [Layouts and Navigation](layouts-and-navigation.md). Guard evaluation relies on the permission model described in [State Management](state-management.md). Adjacent hub: [Backend and Server-Side Architecture](../../../codebase/04-backend/backend-overview.md).

## Important Considerations
`PermissionGuard` misuse branches, such as an empty `any` array or mixing `any` with single gates, render a blank result with no recovery UI. Frontend capabilities such as `dashboard.view`, `floorPreview.view`, `activityLogs.view`, `analytics.view`, and `roles.manage` are not enforced by Firestore rules; CRUD bits and tenant scope are. `venues.switch` was retired 2026-12-12 (no catalog/route consumer; `/venues` is `venues` READ-only) and was likewise never enforced by rules. Do not document the legacy `/admin/venue` path as an active page. No route-level lazy loading means the whole client ships in one bundle.

## Related Documentation
- [Section hub](frontend-overview.md) and [Application Entry Points](application-entry-points.md).
- [Project documentation index](../../../index.md) and [Routing stack guide](../../../stack/routing.md).
- [Page-level route notes](../../../architecture/overview.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Route table, guard chain, redirects, and navigation gating.
> **Verified against:** `src/modules/routes.tsx` (`RoutesConfig`), `src/modules/authorization/components/PermissionGuard.tsx` (`PermissionGuard`), `src/modules/authorization/components/ReservationVisibilityGuard.tsx` (`ReservationVisibilityGuard`)
> **Not covered / gaps:** `PermissionGuard` misuse branches render blank output; no route-level lazy loading. `EventVisibilityGuard` still blocks the whole route with a spinner while its event read resolves.
