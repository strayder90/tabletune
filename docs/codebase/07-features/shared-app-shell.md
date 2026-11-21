# Shared App Shell

## Purpose

This page describes the provider hierarchy, layouts, shared UI components, and global error/update handling. It is written for developers adding pages and for reviewers checking where cross-cutting behaviour lives.

## Overview

`main.tsx` mounts Redux, TanStack Query, MUI theming, routing, the auth and role-seed bootstraps, persisted state, and date-picker localization. `DashboardLayout` wraps operational pages; `AuthorizationLayout` wraps sign-in. Shared components provide page chrome, loading, and error presentation.

| Concern | Owner |
|---|---|
| Providers | `src/main.tsx` |
| Operational layout | `src/modules/dashboard/layout/DashboardLayout.tsx` |
| Page chrome | `src/modules/app/components/` |
| Errors and updates | `src/modules/app/hooks/` |

## Architecture

Provider order places `QueryProvider` between Redux and theme, with `BrowserRouter` inside theme. `AuthStateBootstrap` and `RoleSeedBootstrap` render as siblings of `PersistGate` under the router, before `App`. The PWA plugin registers with `registerType: 'prompt'` and dev service workers are unregistered.

## Implementation Details

1. **Entry point:** No dedicated route. `src/main.tsx` renders `App`, which delegates to `TabletuneRouter` and `useRoutes(RoutesConfig)` from `src/modules/routes.tsx`.
2. **Components:** `PageShell`, `PageHeader`, `PageScrollArea`, `LoadingSpinner`, `ErrorState`, `ErrorDialog`, `GlobalErrorModal`, `DashboardLayout`, `AuthorizationLayout`.
3. **Hooks / state:** `useBuildInfo`, `useAppUpdate`, `usePermissionDeniedNotification`, `useDrawer`, `useDashboardView`; Redux `store` and `persistor` from `src/redux/store.ts`.
4. **Services called:** None. The shell reads generated build info from `scripts/generate-build-info.mjs` and does not call Firestore services itself.
5. **Collections accessed:** None. Data is loaded by individual feature pages through their hooks.
6. **Authorization checks:** Guards are composed in `src/modules/routes.tsx`; the shell itself provides no gate beyond mounting `AuthStateBootstrap` and `RoleSeedBootstrap`.
7. **Post-success behaviour:** `AppUpdateNotification` prompts a PWA reload when an update is available; guards render the routed page after state settles.
8. **Error handling:** `GlobalErrorModal`, `ErrorState`, `ErrorDialog`, `getErrorMessage`, and `usePermissionDeniedNotification` present global and permission errors.

## Source Code References

- `src/main.tsx`
- `src/App.tsx` (`App`)
- `src/TabletuneRouter.tsx` (`TabletuneRouter`)
- `src/modules/dashboard/layout/DashboardLayout.tsx` (`DashboardLayout`)
- `src/modules/app/hooks/useAppUpdate.ts` (`useAppUpdate`)
- `src/utils/react-query/QueryProvider.tsx` (`QueryProvider`)

## Dependencies and Relationships

The shell hosts every feature in [Features Overview](../07-features/features-overview.md) and initializes auth from [Authentication](../06-auth-and-security/authentication.md). External reference is [Shared Page Shell](../../features/shared-page-shell.md).

## Important Considerations

- `AGENTS.md` omits `RoleSeedBootstrap` from its provider hierarchy; source mounts it as a sibling of `AuthStateBootstrap`. Use the source order.
- There is no route-level `React.lazy()` or `Suspense`.
- `QueryProvider` shows React Query devtools only in development and at viewports of at least 600 px.
- Build info comes from `GITHUB_RUN_NUMBER` or the package version via `scripts/generate-build-info.mjs`.

## Related Documentation

- [Shared Page Shell](../../features/shared-page-shell.md)
- [Routing](../../stack/routing.md)
- [Features Overview](../07-features/features-overview.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Providers, layouts, shared UI, error handling, and update prompt.
> **Verified against:** `src/main.tsx`, `src/modules/dashboard/layout/DashboardLayout.tsx` (`DashboardLayout`)
> **Not covered / gaps:** None.
