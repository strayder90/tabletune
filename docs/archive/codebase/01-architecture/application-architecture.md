# Application Architecture

## Purpose
Answers how the client is layered from providers and routing down to pages, components, and shared services. Audience: engineers making structural changes.

## Overview
The application is a layered SPA: providers and router at the root, layouts and guards around pages, pages composing components, and global hooks/services beneath. Dependency direction runs `pages → components → hooks → services → utils`.

| Layer | Location | Role |
|---|---|---|
| Entry / providers | `src/main.tsx` | StrictMode, Redux, Query, Theme, Router, bootstraps |
| Routing | `src/TabletuneRouter.tsx`, `src/modules/routes.tsx` | Route table and guards |
| Layouts | `src/modules/authorization/layout/AuthorizationLayout.tsx` | Sign-in shell |
| Layouts | `src/modules/dashboard/layout/DashboardLayout.tsx` | Dashboard shell |
| Pages / components | `src/modules/dashboard/pages/` | UI and interaction |
| Hooks / services | `src/hooks/`, `src/services/` | Data access and business logic |
| Utils / state | `src/utils/`, `src/redux/` | Cross-cutting helpers and ephemeral state |

## Architecture
`AuthorizationLayout` wraps the sign-in page; `DashboardLayout` wraps protected operational pages. Guards from `src/modules/authorization/components/` gate routes, with `PermissionGuard` rendering inline "No access" (no redirect) and `AuthorizationGuard` redirecting unauthenticated users to `/`. Navigation and settings gates reuse the same permission expressions via `src/modules/dashboard/utils/navGating.ts` and `src/modules/settings/utils/settingsGates.ts`. See [module dependencies](module-dependencies.md) and [request lifecycle](request-lifecycle.md).

## Implementation Details
- Root chain: `src/main.tsx` mounts `AuthStateBootstrap` and `RoleSeedBootstrap` as siblings of `PersistGate` under `BrowserRouter`.
- Router: `src/modules/routes.tsx` (`RoutesConfig`) declares the full route table; the app index under `DashboardLayout` redirects to `/operations/events`.
- Shared shell: `src/modules/app/components/` provides `PageShell`, `PageHeader`, `ErrorState`, `ErrorDialog`, and `GlobalErrorModal`.
- Dashboard page: `src/modules/dashboard/pages/Dashboard.tsx` (`Dashboard`); overview hook: `src/modules/dashboard/hooks/useDashboardOverview.ts` (`useDashboardOverview`).
- There is no route-level `React.lazy()`/`Suspense` in the current router.

## Source Code References
- `src/main.tsx` — provider chain.
- `src/App.tsx` — application root.
- `src/modules/routes.tsx` (`RoutesConfig`) — route configuration.
- `src/modules/dashboard/pages/Dashboard.tsx` (`Dashboard`) — representative protected page.
- `src/modules/settings/utils/settingsGates.ts` (`isSettingsGateSatisfied`) — settings gating.

## Dependencies and Relationships
Layering depends on the patterns in [architectural patterns](architectural-patterns.md) and the module map in [module dependencies](module-dependencies.md). The parent [system architecture](system-architecture.md) and adjacent [project overview](../00-overview/project-overview.md) provide context.

## Important Considerations
- Firebase SDK must not be imported in components; use the service layer.
- Query keys must be hierarchical for precise invalidation; all Firestore reads/writes go through TanStack Query.
- `AGENTS.md` documents the provider chain without `RoleSeedBootstrap`; the source in `src/main.tsx` is authoritative (recorded conflict).

## Related Documentation
- [Module dependencies](module-dependencies.md)
- [Existing state-management guide](../../../stack/state-management.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Layer structure, provider chain, routing, and gating.
> **Verified against:** `src/main.tsx`, `src/modules/routes.tsx` (`RoutesConfig`)
> **Not covered / gaps:** None.
