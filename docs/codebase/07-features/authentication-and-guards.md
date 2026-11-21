# Authentication and Guards

## Purpose

This page describes the route and control guards that act on authentication, onboarding, and permission state. It is written for developers adding protected routes and for reviewers checking gate order.

## Overview

All protected routes sit under `AuthorizationGuard`, which waits for `authInitialized` before redirecting. `OnboardingGuard` and `DashboardGuard` then resolve owner onboarding or staff venue selection, and `PermissionGuard` applies resource, capability, or `any` gates. `Can` hides individual controls.

| Guard | Gate |
|---|---|
| `AuthorizationGuard` | `authInitialized` then authenticated |
| `OnboardingGuard` | Onboarding complete; staff bypass |
| `DashboardGuard` | Selected venue plus onboarding; staff bypass |
| `PermissionGuard` | `any`, `resource`+`action`, or `capability`+roles |
| `Can` | Component-level hide |

## Architecture

Guards are composed in `src/modules/routes.tsx`; `PermissionGuard` has no `redirectTo` anywhere, so denials render inline. Nav and settings gates reuse the same `PermissionExpression` vocabulary through `isNavItemVisible` and `isSettingsGateSatisfied`.

## Implementation Details

1. **Entry point:** `/` (index) renders `AuthorizationPage`; protected routes are composed under `DashboardLayout` in `src/modules/routes.tsx`.
2. **Components:** `AuthorizationGuard`, `OnboardingGuard`, `DashboardGuard`, `PermissionGuard`, `Can`, `AuthorizationLayout`, `NavigationDrawer`, `MobileBottomNav`.
3. **Hooks / state:** `useOnboardingGate`, Redux selectors `selectAuthInitialized`, `selectIsAuthenticated`, `selectIsOnboardingComplete`, `selectSelectedVenueId`.
4. **Services called:** `src/services/venues.ts` (`getVenuesByOwner`, reached through `useOnboardingGate` → `useVenuesQuery`). Auth state is Redux-sourced (initialized by `AuthStateBootstrap`), not read from a guard-called service: `getCurrentUser` and `findDefaultRoleByKind` are not guard dependencies.
5. **Collections accessed:** `users`, `venues`, and `roles` read through hooks; no guard writes directly.
6. **Authorization checks:** `authInitialized` is checked before `isAuthenticated`; staff roles bypass onboarding via `isStaffRole`; resource and capability gates use `usePermissionGate`.
7. **Post-success behaviour:** Unauthenticated users redirect to `redirectTo` (default `/`) with `state.from`; successful gates render children and set gate `isReady`.
8. **Error handling:** `useOnboardingGate` supplies loading/error states; denied `PermissionGuard` renders "No access" `ErrorState`; misuse branches render `null` without recovery.

## Source Code References

- `src/modules/authorization/components/AuthorizationGuard.tsx` (`AuthorizationGuard`)
- `src/modules/authorization/components/PermissionGuard.tsx` (`PermissionGuard`)
- `src/modules/authorization/components/Can.tsx` (`Can`)
- `src/modules/authorization/hooks/useOnboardingGate.ts` (`useOnboardingGate`)
- `src/modules/venues/hooks/useVenuesQuery.ts` (`useVenuesQuery`)
- `src/modules/authorization/components/AuthStateBootstrap.tsx` (`AuthStateBootstrap`)
- `src/modules/dashboard/utils/navGating.ts` (`isNavItemVisible`)
- `src/modules/routes.tsx`

## Dependencies and Relationships

Guard evaluation relies on [Authorization and RBAC](../06-auth-and-security/authorization-and-rbac.md) and the auth listener in [Authentication](../06-auth-and-security/authentication.md). Route composition is shared with [Shared App Shell](../07-features/shared-app-shell.md). External reference is [Stack Routing](../../stack/routing.md).

## Important Considerations

- `AuthorizationGuard` renders `null` until `authInitialized`; this prevents a flash-of-redirect.
- `PermissionGuard` has no `redirectTo`, so a denied route shows an inline "No access" state.
- Staff bypass sends staff to `/venues` to select a venue, not through onboarding.
- `PermissionGuard` misuse branches (`any={[]}` or mixed gates) render `null`; accepted deferred finding L14.

## Related Documentation

- [Stack Routing](../../stack/routing.md)
- [Authentication](../06-auth-and-security/authentication.md)
- [Venues and Onboarding](../07-features/venues-and-onboarding.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Guard chain, gate vocabulary, and denial behaviour.
> **Verified against:** `src/modules/authorization/components/PermissionGuard.tsx` (`PermissionGuard`), `src/modules/routes.tsx`
> **Not covered / gaps:** Misuse branches lack recovery UI (deferred).
