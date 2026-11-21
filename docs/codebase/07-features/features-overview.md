# Features Overview

## Purpose

This section maps the user-facing features of Table Tune to their routes, pages, and documentation. It is written for developers locating a feature and for reviewers checking route-level access control.

## Overview

Features are grouped into access, setup, operational, and administrative areas. Every protected route is wrapped by `AuthorizationGuard` and, where relevant, a `PermissionGuard` or capability gate. No feature uses route-level `React.lazy()`.

| Area | Features |
|---|---|
| Access | [Authentication and Guards](../07-features/authentication-and-guards.md) |
| Setup | [Venues and Onboarding](../07-features/venues-and-onboarding.md), [Floor Maps](../07-features/floor-maps.md) |
| Operations | [Events](../07-features/events.md), [Tables](../07-features/tables.md), [Reservations](../07-features/reservations.md), [Floor Editor](../07-features/floor-editor.md) |
| Administration | [Staff Management](../07-features/staff-management.md), [Roles and Permissions](../07-features/roles-and-permissions.md), [Settings](../07-features/settings.md), [Activity Logs](../07-features/activity-logs.md) |
| Analytics | [Analytics & Reports](../../pages/analytics-reports.md) |
| Shared | [Dashboard](../07-features/dashboard.md), [Shared App Shell](../07-features/shared-app-shell.md) |

## Architecture

Routes are declared in `src/modules/routes.tsx` with `useRoutes(RoutesConfig)`. Authorization pages render in `AuthorizationLayout`; operational pages render in `DashboardLayout` after `DashboardGuard`. Components never read Firebase SDK or Firestore directly; data arrives through TanStack Query hooks.

## Implementation Details

Feature documentation is split across the child pages:

- [Authentication and Guards](../07-features/authentication-and-guards.md) — sign-in and guard chain.
- [Venues and Onboarding](../07-features/venues-and-onboarding.md) — org onboarding and venue CRUD.
- [Floor Maps](../07-features/floor-maps.md) — map list and lifecycle.
- [Floor Editor](../07-features/floor-editor.md) — canvas editing and event snapshots.
- [Events](../07-features/events.md), [Tables](../07-features/tables.md), [Reservations](../07-features/reservations.md) — daily operations.
- [Staff Management](../07-features/staff-management.md), [Roles and Permissions](../07-features/roles-and-permissions.md) — administration.
- [Dashboard](../07-features/dashboard.md), [Settings](../07-features/settings.md), [Activity Logs](../07-features/activity-logs.md), [Shared App Shell](../07-features/shared-app-shell.md).
- [Analytics & Reports](../../pages/analytics-reports.md) — `/analytics`, gated on `analytics.view`; derives every figure in memory from existing reads.

## Source Code References

- [Authentication and Guards](../07-features/authentication-and-guards.md)
- [Events](../07-features/events.md)
- `src/modules/routes.tsx`
- `src/modules/dashboard/layout/DashboardLayout.tsx` (`DashboardLayout`)

## Dependencies and Relationships

Features depend on the model in [Data Model Overview](../05-data-model/data-model-overview.md) and the gates in [Security Architecture](../06-auth-and-security/security-architecture.md). Routing internals are described in [Routing](../../stack/routing.md). The adjacent section continues with [API and Integrations Overview](../08-api-and-integrations/api-overview.md).

## Important Considerations

- The legacy `/admin/venue` route only redirects to `/admin/settings`; it is not a live page.
- Capability-only gates are frontend UI controls, not Firestore read restrictions.
- "Live" dashboard and floor-preview views refresh by 30-second polling, not `onSnapshot`.

## Related Documentation

- [Codebase README](../README.md)
- [Documentation Maintenance](../DOCUMENTATION-MAINTENANCE.md)
- [Documentation Index](../../index.md)
- [API and Integrations Overview](../08-api-and-integrations/api-overview.md)
- [Stack Routing](../../stack/routing.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Feature-to-route map and access-control grouping.
> **Verified against:** `src/modules/routes.tsx`, `src/modules/dashboard/layout/DashboardLayout.tsx` (`DashboardLayout`)
> **Not covered / gaps:** Activity-log viewer and operations feed remain Planned.
