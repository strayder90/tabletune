# Roles and Permissions (Feature)

## Purpose

This page describes the Roles and Permissions administration UI. It is written for developers working on role editing and for reviewers checking the gate applied to that page. This is the feature view; the security-layer view is [Roles and Permissions (Security)](../06-auth-and-security/roles-and-permissions.md).

## Overview

`PermissionsPage` shows role cards and a permission catalog organized into groups. Roles carry CRUD bitmasks and capability flags scoped to the organization. The page is gated more strictly than rules alone: a `roles.manage` capability plus a `manager` allow-list is required.

| Route | Gate |
|---|---|
| `admin/roles` | `capability='roles.manage'`, roles `['manager']` |
| `admin/roles/:roleId/edit` | Same guard chain |

## Architecture

`usePermissionsCrud` and `useRoleForm` coordinate role reads and editing. `roleMapper` converts between role documents and form values (`maskToChecked`, `checkedToMask`); `roleStats` derives catalog selection counts. `RoleSeedBootstrap` seeds defaults at startup.

## Implementation Details

1. **Entry point:** `admin/roles` (and `/:roleId/edit`) renders `PermissionsPage` (`src/modules/permissions/pages/PermissionsPage.tsx`).
2. **Components:** `RoleCard`, `RoleFormDialog`, `PermissionCatalogTab`, `PermissionGroupCard`, `PermissionsTabs`, `PermissionsStatCards`, `RolesSearch`, `RoleSeedBootstrap`.
3. **Hooks / state:** `usePermissionsCrud`, `useRoleForm`, `useRoleSeed`, `usePermissionGate`; query keys `roleKeys`, `permissionKeys`.
4. **Services called:** `src/services/roles.ts` (`getRole`, `getRolesByOrganization`, `updateRole`), `src/services/permissions.ts` (`getPermissions`, `ensurePermissions`).
5. **Collections accessed:** `roles`, `permissions`, and `users` for assignment counts.
6. **Authorization checks:** Route requires capability `roles.manage` with a `manager` allow-list; rules allow role writes to `venue_owner`/`manager` and keep `organizationId` immutable.
7. **Post-success behaviour:** `updateRole` writes the changed mask/capabilities and invalidates `roleKeys` and `permissionKeys`; seed completion invalidates the same keys.
8. **Error handling:** `roleFormSchema` validates the form; inline errors and normalized service failures are surfaced by the page components.

## Source Code References

- `src/modules/permissions/pages/PermissionsPage.tsx` (`PermissionsPage`)
- `src/modules/permissions/hooks/usePermissionsCrud.ts` (`usePermissionsCrud`)
- `src/modules/permissions/utils/roleMapper.ts` (`checkedToMask`)
- `src/modules/permissions/forms/roleFormSchema.ts` (`roleFormSchema`)
- `src/modules/routes.tsx`

## Dependencies and Relationships

Role data is defined in [Roles and Permissions (Security)](../06-auth-and-security/roles-and-permissions.md) and seeded in [Migrations and Seeding](../../../codebase/05-data-model/migrations-and-seeding.md). Staff assignment is documented in [Staff Management](staff-management.md). External reference is [Pages: Permissions](../../../pages/permissions.md).

## Important Considerations

- `super_admin` and `venue_owner` are bypass roles: `usePermissionGate` returns `true` from `can()`/`hasCapability()` via `isBypass` (`src/hooks/permissions.hooks.ts`), and `isRoleAllowed` treats bypass as allowed (`src/utils/permission.ts`). They therefore satisfy the route's `roles.manage` capability check through bypass rather than a stored capability flag; the route still declares the `roles.manage` + `manager` allow-list gate.
- `hasCapability` is strict `=== true`; absence denies.
- Custom role ids are org-owned; seeded defaults use `<orgId>:<kind>`.
- The catalog has 11 definitions, 5 capabilities, and 6 groups from `roleCatalog.ts`; `analytics.view` defaults to Manager only and gates `/analytics`. `venues.switch` was retired 2026-12-12 (removed from catalog/gates; `/venues` is `venues` READ-only); legacy role/permission docs may carry the inert key until migration/backfill prunes it.

## Related Documentation

- [Pages: Permissions](../../../pages/permissions.md)
- [Roles and Permissions (Security)](../06-auth-and-security/roles-and-permissions.md)
- [Authorization and RBAC](../06-auth-and-security/authorization-and-rbac.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Role administration UI, gates, mapping, and seeding hooks.
> **Verified against:** `src/modules/permissions/pages/PermissionsPage.tsx` (`PermissionsPage`), `src/modules/permissions/utils/roleMapper.ts` (`checkedToMask`)
> **Not covered / gaps:** None.
