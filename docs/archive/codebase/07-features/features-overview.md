# Features Overview

## Purpose

This section maps the user-facing features of Table Tune to their routes, pages, and documentation. It is written for developers locating a feature and for reviewers checking route-level access control.

## Overview

Features are grouped into access, setup, operational, and administrative areas. Every protected route is wrapped by `AuthorizationGuard` and, where relevant, a `PermissionGuard` or capability gate. No feature uses route-level `React.lazy()`.

| Area | Features |
|---|---|
| Access | [Authentication and Guards](authentication-and-guards.md) |
| Setup | [Venues and Onboarding](venues-and-onboarding.md), [Floor Maps](floor-maps.md) |
| Operations | [Events](events.md), [Tables](tables.md), [Reservations](reservations.md), [Floor Editor](floor-editor.md) |
| Administration | [Staff Management](staff-management.md), [Roles and Permissions](roles-and-permissions.md), [Settings](settings.md), [Activity Logs](activity-logs.md) |
| Analytics | [Analytics & Reports](../../../pages/analytics-reports.md) |
| Shared | [Dashboard](dashboard.md), [Shared App Shell](shared-app-shell.md) |

## Architecture

Routes are declared in `src/modules/routes.tsx` with `useRoutes(RoutesConfig)`. Authorization pages render in `AuthorizationLayout`; operational pages render in `DashboardLayout` after `DashboardGuard`. Components never read Firebase SDK or Firestore directly; data arrives through TanStack Query hooks.

## Implementation Details

Feature documentation is split across the child pages:

- [Authentication and Guards](authentication-and-guards.md) — sign-in and guard chain.
- [Venues and Onboarding](venues-and-onboarding.md) — org onboarding and venue CRUD.
- [Floor Maps](floor-maps.md) — map list and lifecycle.
- [Floor Editor](floor-editor.md) — canvas editing and event snapshots.
- [Events](events.md), [Tables](tables.md), [Reservations](reservations.md) — daily operations.
- [Staff Management](staff-management.md), [Roles and Permissions](roles-and-permissions.md) — administration.
- [Dashboard](dashboard.md), [Settings](settings.md), [Activity Logs](activity-logs.md), [Shared App Shell](shared-app-shell.md).
- [Analytics & Reports](../../../pages/analytics-reports.md) — `/analytics`, gated on `analytics.view`; derives every figure in memory from existing reads.

## Source Code References

- [Authentication and Guards](authentication-and-guards.md)
- [Events](events.md)
- `src/modules/routes.tsx`
- `src/modules/dashboard/layout/DashboardLayout.tsx` (`DashboardLayout`)

## Dependencies and Relationships

Features depend on the model in [Data Model Overview](../../../codebase/05-data-model/data-model-overview.md) and the gates in [Security Architecture](../06-auth-and-security/security-architecture.md). Routing internals are described in [Routing](../../../stack/routing.md). The adjacent section continues with [API and Integrations Overview](../08-api-and-integrations/api-overview.md).

## Important Considerations

- The legacy `/admin/venue` route only redirects to `/admin/settings`; it is not a live page.
- Capability-only gates are frontend UI controls, not Firestore read restrictions.
- "Live" dashboard and floor-preview views refresh by 30-second polling, not `onSnapshot`.

## Related Documentation

- [Codebase README](../../../codebase/README.md)
- [Documentation Maintenance](../DOCUMENTATION-MAINTENANCE.md)
- [Documentation Index](../../../index.md)
- [API and Integrations Overview](../08-api-and-integrations/api-overview.md)
- [Stack Routing](../../../stack/routing.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Feature-to-route map and access-control grouping.
> **Verified against:** `src/modules/routes.tsx`, `src/modules/dashboard/layout/DashboardLayout.tsx` (`DashboardLayout`)
> **Not covered / gaps:** Activity-log viewer and operations feed remain Planned.
