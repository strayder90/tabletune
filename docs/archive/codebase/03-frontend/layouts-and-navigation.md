# Layouts and Navigation

## Purpose
Explains the screen shells and navigation controls that frame every page. Audience: developers building or restyling pages and navigation.

## Overview
Two layouts cover the application: `AuthorizationLayout` wraps sign-in, and `DashboardLayout` wraps all protected operational pages. Shared page components provide consistent headers, scrolling regions, and shell structure. Navigation is rendered as a desktop drawer and a mobile bottom bar, both filtered by permission gates.

| Element | Location | Role |
|---|---|---|
| Sign-in shell | `src/modules/authorization/layout/AuthorizationLayout.tsx` | Centers the auth page |
| Operational shell | `src/modules/dashboard/layout/DashboardLayout.tsx` | Wraps guarded pages |
| Desktop navigation | `src/modules/dashboard/components/NavigationDrawer.tsx` | Full navigation drawer |
| Mobile navigation | `src/modules/dashboard/components/MobileBottomNav.tsx` | Bottom navigation bar |
| Page primitives | `src/modules/app/components/` | `PageShell`, `PageHeader`, `PageScrollArea`, `LoadingSpinner` |

## Architecture
`DashboardLayout` provides the persistent chrome for events, tables, reservations, staff, roles, and settings pages. Navigation items are described by a shared gate vocabulary and filtered through `isNavItemVisible`, `isNavGateSatisfied`, and `anyGate` so that the drawer, bottom bar, and routes cannot drift. Settings cards apply their own gates through `isSettingsGateSatisfied`. Page primitives from the app module keep headers and scroll containers consistent across modules.

Both PageHeader and FloorPlanPageHeader use HeaderBackButton. In-app navigation returns to the previous
history entry, including its query, hash and route state. A direct entry without an in-app history entry uses
the page's fallback callback. RouteHistoryProvider records in-app history entries and skips
route-backed dialogs and duplicate page entries for header back navigation. Dialog close returns
to the recorded parent entry, preserving its query, hash and state. Direct dialog links replace
themselves with the parent fallback. Standalone pages remain valid history destinations.

Opening an event reservation's table from the reservations list replaces the details entry with
the event floor. Back returns to the original list, including its filters and navigation state. A
directly opened details route first replaces itself with the list before opening the floor.

## Implementation Details

The schedule uses `PageHeader` with `showDrawerOnMobile` to expose the navigation button at every breakpoint. Other pages retain the default desktop-only header button.
`AuthorizationLayout` is attached to the `/` index route; `DashboardLayout` is attached to the `dashboard` branch in `src/modules/routes.tsx`. Header and status components in `src/modules/dashboard/components/` include `DashboardHeader`, `ActivityRow`, `DashboardStatCard`, `LiveStatusCard`, `LiveOperationsFeedHeader`, and `RecentActivityCard`. Shared shell primitives are `PageShell`, `PageHeader`, `PageScrollArea`, and `LoadingSpinner` under `src/modules/app/components/`. Layouts are responsive across mobile, tablet, and desktop breakpoints as required by the project's mobile-first strategy.

## Source Code References
- `src/modules/dashboard/layout/DashboardLayout.tsx` (`DashboardLayout`) — operational shell.
- `src/modules/authorization/layout/AuthorizationLayout.tsx` (`AuthorizationLayout`) — sign-in shell.
- `src/modules/dashboard/components/NavigationDrawer.tsx` (`NavigationDrawer`) — desktop navigation.
- `src/modules/dashboard/components/MobileBottomNav.tsx` (`MobileBottomNav`) — mobile navigation.
- `src/modules/dashboard/utils/navGating.ts` (`isNavItemVisible`) — visibility rules.

## Dependencies and Relationships
Layouts consume route definitions in [Routing](routing.md) and shared UI in [Component Architecture](component-architecture.md). Gate evaluation comes from the permission model in [State Management](state-management.md). Adjacent hub: [Backend and Server-Side Architecture](../../../codebase/04-backend/backend-overview.md).

## Important Considerations
Navigation gating hides unauthorized items from the DOM but is not a security boundary; server-side rules remain authoritative. The `admin/venue` path is a legacy redirect to `/admin/settings`, not a navigation destination. Mobile-first layout is mandatory because operations happen on phones in dark environments. No route-level `React.lazy()` means navigation does not trigger code-split chunk loads.

## Related Documentation
- [Section hub](frontend-overview.md) and [Navigation Drawer page guide](../../../pages/navigation-drawer.md).
- [Project documentation index](../../../index.md) and [Responsive strategy notes](../../../../.ai/context/responsive-strategy.md).
- [Root agent instructions](../../../../AGENTS.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Shells, desktop and mobile navigation, and page primitives.
> **Verified against:** `src/modules/dashboard/layout/DashboardLayout.tsx`, `src/modules/dashboard/components/NavigationDrawer.tsx` (`NavigationDrawer`)
> **Not covered / gaps:** None.
