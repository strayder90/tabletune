# Authorization and RBAC

## Purpose

This page explains how permissions are evaluated in the frontend and enforced in Firestore rules. It is written for developers adding gates and for reviewers checking the boundary between UI gating and server enforcement.

## Overview

Permissions are org-owned bitmasks on `roles` documents plus capability flags. `usePermissionGate` resolves the user's `roleId`, while Firestore rules resolve the same role through `roleMask()` and `can()`. `super_admin` and `venue_owner` bypass role-doc reads and mask checks in both layers.

### Diagram D4 Rbac
```mermaid
flowchart LR
  A["Auth State"] --> U["App User roleId"]
  U --> B["Bypass Roles"]
  U --> R["Org Role Doc"]
  R --> G["Frontend usePermissionGate"]
  B --> G
  G --> P["PermissionGuard and Can"]
  G --> N["Nav and Settings Gates"]
  P --> AD["Advisory UI Gates - fail closed"]
  N --> AD
  R --> RU["Firestore Rules roleMask and can"]
  B --> RU
  RU --> WR["Tenant Scoped Writes - authoritative"]
```

## Architecture

The role document feeds two INDEPENDENT paths: the frontend `usePermissionGate` → `Can`/`PermissionGuard`/nav gates (advisory, fail-closed) and Firestore rules `roleMask()`/`can()` → tenant-scoped writes (authoritative). Frontend gates do not feed or influence rules evaluation; a hidden control is never an enforcement boundary. The frontend layer gates routes via `PermissionGuard`, hides controls via `Can`, and reuses `PermissionExpression` for nav/settings gates. The rules layer is authoritative for writes. Read rules are org-scoped only; capability names such as `dashboard.view` are not enforced as read conditions in rules.

## Implementation Details

1. **Entry point:** No standalone route; gates are applied across `src/modules/routes.tsx` and the dashboard shell under `DashboardLayout`.
2. **Components:** `PermissionGuard`, `Can`, `AuthorizationGuard`, `DashboardGuard`, `OnboardingGuard`, `NavigationDrawer`, `MobileBottomNav`.
3. **Hooks / state:** `usePermissionGate` in `src/hooks/permissions.hooks.ts`; Redux `selectUser`; `usePermission` and `usePermissions` for catalog reads.
4. **Services called:** `src/services/permissions.ts` (`getPermission`, `getPermissions`), `src/services/roles.ts` (`getRole`), `src/services/users.ts` (`getUser`).
5. **Collections accessed:** `users`, `roles`, `permissions`; write checks apply to `venues`, `floors`, `tables`, `events`, `reservations`, and `staff`.
6. **Authorization checks:** `PermissionAction` bits `READ=1, CREATE=2, UPDATE=4, DELETE=8, ALL=15`; `hasPermission`, `maskHasAny`, and `hasCapability` (strict `true`); role allow-lists via `isRoleAllowed`.
7. **Post-success behaviour:** An allowed gate renders children and sets `isReady`; a denied `PermissionGuard` renders an inline "No access" `ErrorState` with no `redirectTo` and a primary "Go to dashboard" action that navigates to `/dashboard` (replace). Cache invalidation occurs on role/permission mutations through `roleKeys` and `permissionKeys`.
8. **Error handling:** Missing, dangling, or cross-org `roleId` fails closed — rules `can()` returns 0 and `usePermissionGate` waits or denies. `PermissionGuard` misuse branches render `null` with no recovery UI (deferred finding L14).

## Source Code References

- `src/hooks/permissions.hooks.ts` (`usePermissionGate`)
- `src/utils/permission.ts` (`PermissionAction`, `hasCapability`, `isPermissionExpressionSatisfied`)
- `src/utils/roleUtils.ts` (`isStaffRole`)
- `src/modules/authorization/components/PermissionGuard.tsx` (`PermissionGuard`)
- `.config/firebase/firestore.rules` (`roleMask`, `can`)

## Dependencies and Relationships

The role catalog is defined in [Roles and Permissions](../06-auth-and-security/roles-and-permissions.md) and tenant scope in [Multi-Tenant Isolation](../06-auth-and-security/multi-tenant-isolation.md). Rules detail is in [Firestore Security Rules](../06-auth-and-security/firestore-security-rules.md). External background is in [Phase 2 RBAC Summary](../../phase-2-rbac-summary.md).

## Important Considerations

- Capability flags (`dashboard.view`, `floorPreview.view`, `activityLogs.view`, `analytics.view`, `roles.manage`) are frontend-only; they authorize no write in rules. `venues.switch` was retired 2026-12-12 (removed from the catalog/gates; `/venues` is `venues` READ-only) and was likewise never enforced by rules.
- `roles.manage` is a route gate with a `manager` allow-list; rules gate role writes by `roleIn(['venue_owner','manager'])`.
- CRUD bits for venues, floors, tables, events, reservations, and staff are enforced on writes through `can(resource, action)`.
- Firestore rules have no bitwise operators; `can()` uses modulo arithmetic and numeric action literals 2/4/8, with READ handled by owner/org read clauses.

## Related Documentation

- [Phase 2 RBAC Summary](../../phase-2-rbac-summary.md)
- [Roles and Permissions](../06-auth-and-security/roles-and-permissions.md)
- [Firestore Security Rules](../06-auth-and-security/firestore-security-rules.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Frontend gates, bitmask evaluation, bypass roles, and rules enforcement boundary.
> **Verified against:** `src/hooks/permissions.hooks.ts` (`usePermissionGate`), `.config/firebase/firestore.rules` (`roleMask`, `can`)
> **Not covered / gaps:** Live rules deployment state is NOT VERIFIED.
