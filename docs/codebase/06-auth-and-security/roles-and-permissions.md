# Roles and Permissions (Security)

## Purpose

This page documents the role and permission data that security decisions depend on. It is written for developers resolving role documents and for reviewers checking RBAC data integrity. This is the security-layer view; the page-level view is [Roles and Permissions (Feature)](../07-features/roles-and-permissions.md).

## Overview

Roles are organization-owned documents holding a CRUD bitmask map and a capability map. The global `permissions` collection is a read-only catalog of 11 deterministic documents (6 CRUD resources + 5 capabilities). `AppUser.roleId` points to a same-org role, while `AppUser.role` is a coarse string pivot.

| Concept | Storage |
|---|---|
| CRUD permission | `roles.permissions[resource]` bitmask |
| Capability | `roles.capabilities[key]` boolean |
| Permission catalog | `permissions/{id}` global docs |
| User assignment | `AppUser.roleId` plus coarse `AppUser.role` |

## Architecture

`roleCatalog` defines six CRUD resources, six capabilities, six permission groups, and per-kind default masks. `useRoleSeed` seeds the catalog and default roles at startup. `usePermissionGate` resolves a user's role document; rules independently resolve the same document for write checks.

## Implementation Details

- `Role` fields: `id`, `name`, `description`, `permissions: CrudPermissionMap`, `capabilities: CapabilityMap`, `organizationId`, `kind`, and audit fields.
- `CapabilityKey` values: `dashboard.view`, `activityLogs.view`, `floorPreview.view`, `analytics.view`, `roles.manage`. `analytics.view` gates `/analytics` and defaults to `true` only on the seeded Manager role; like the other capabilities it is an in-app gate, not a Firestore rule. `venues.switch` was retired 2026-12-12 (removed from catalog/gates; `/venues` is `venues` READ-only); legacy docs may carry the inert key until migration/backfill prunes it.
- Seeded role kinds are `manager`, `hostess`, `staff`; seeded ids are `<orgId>:<kind>`. Custom roles use `type: 'custom'` in legacy migrations.
- `roleMask(resourceName)` reads `users/<uid>.roleId`, guards `exists()` before `get()`, requires same-org ownership, and returns 0 on failure.
- `roleIdIsOrgOwned(incomingData)` prevents assigning a role from another organization.
- `ensureOrgDefaultRoles` upgrades legacy flat `string[]` permissions and backfills missing capability keys additively.
- Rules allow role creation only for seeded kinds by `venue_owner`/`manager`; deletion is super-admin only.

## Source Code References

- `src/modules/permissions/constants/roleCatalog.ts` (`CRUD_RESOURCE_DEFS`, `CAPABILITY_DEFS`, `DEFAULT_ROLE_MASK_BY_KIND`)
- `src/types/firestore.ts` (`Role`, `Permission`, `AppUser`, `CapabilityKey`)
- `.config/firebase/firestore.rules` (`roleIdIsOrgOwned`, `roleMask`)
- `src/services/roles.ts` (`ensureOrgDefaultRoles`)

## Dependencies and Relationships

Role resolution is consumed by [Authorization and RBAC](../06-auth-and-security/authorization-and-rbac.md) and seeded by [Migrations and Seeding](../05-data-model/migrations-and-seeding.md). The UI for editing roles is in [Roles and Permissions (Feature)](../07-features/roles-and-permissions.md). External background is in [Security Audit](../../security/security-audit.md).

## Important Considerations

- `hasCapability` is strict `=== true`; an absent or `false` value denies.
- `PermissionAction.ALL` requires an exact 15 in `hasPermission`; partial masks do not count as ALL.
- The seeded Staff role has `activityLogs.view: true` without a pinning test (deferred finding L18).
- `super_admin` and `venue_owner` bypass role-doc reads in the frontend and mask checks in rules.

## Related Documentation

- [Security Audit](../../security/security-audit.md)
- [Roles and Permissions (Feature)](../07-features/roles-and-permissions.md)
- [Authorization and RBAC](../06-auth-and-security/authorization-and-rbac.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Role/permission data shape, seeding, and resolution constraints.
> **Verified against:** `src/types/firestore.ts` (`Role`, `CapabilityKey`), `src/services/roles.ts` (`ensureOrgDefaultRoles`)
> **Not covered / gaps:** None.
