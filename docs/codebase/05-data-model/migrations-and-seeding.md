# Migrations and Seeding

## Purpose

This page records the operator migration scripts and the runtime seeding of permissions and default roles. It is written for operators running one-shot scripts and for developers working on role defaults.

## Overview

Schema changes are applied by manual `firebase-admin` scripts under `scripts/`, not by CI. After sign-in, once nothing has been loading for 2 seconds, `RoleSeedBootstrap` seeds the global permission catalog and the current organization's default roles through `useRoleSeed`. Both paths are idempotent.

| Mechanism | Trigger | Purpose |
|---|---|---|
| `RoleSeedBootstrap` / `useRoleSeed` | After sign-in, once the first page has loaded, or when Roles is opened | Seed permissions catalog and org default roles |
| `scripts/migrate-role-bitmasks.mjs` | Manual | Convert legacy `string[]` permissions to bitmasks |
| `scripts/migrate-org-roles.mjs` | Manual | Move global role docs to org-owned ids |
| `scripts/backfill-org-default-roles.mjs` | Manual | Backfill default roles per org |
| `scripts/upgrade-staff-dashboard-caps.mjs` | Manual | Flip Staff `activityLogs.view` capability |
| `scripts/migrate-guest-profiles-phone-number.mjs` | Manual | Backfill guest `phoneNumber` and delete legacy `phone` |
| `scripts/migrate-users-phone-number.mjs` | Manual | Backfill canonical user `phoneNumber` and delete legacy `phone` |

## Architecture

Seeding lives in the permissions module: `useRoleSeed` checks a role-based admin gate, reads org identity from the Firestore profile, then calls `ensurePermissions(DEFAULT_PERMISSIONS_CATALOG)` and `ensureOrgDefaultRoles(orgId, uid)`. Operator scripts run directly against Firestore with `firebase-admin` and are not wired into the GitHub Actions workflow.

## Implementation Details

- `ensureOrgDefaultRoles` in `src/services/roles.ts:155-225` creates `<orgId>:<kind>` docs with canonical masks and capabilities, upgrades legacy flat `string[]` permissions in place, and additively backfills missing capability keys without overwriting explicit `false` values.
- `DEFAULT_ROLE_KINDS` is `manager`, `hostess`, `staff`; `DEFAULT_PERMISSIONS_CATALOG` has 12 definitions; `CAPABILITY_DEFS` has 6 capabilities; `CRUD_RESOURCE_DEFS` has 6 resources; `PERMISSION_GROUPS` has 6 groups.
- `useRoleSeed` runs uid-keyed once, seeds for `venue_owner`/`manager` (and globally for `super_admin`), and never seeds for `hostess`/`staff`. It invalidates `permissionKeys.all` and `roleKeys.byOrganization` on success.
- `ensurePermissions` writes deterministic `permissions/{id}` docs; rules allow create only when the doc does not yet exist.
- `scripts/migrate-role-bitmasks.mjs` converts legacy `permissions: string[]` into CRUD bitmask maps plus capability flags. It also backfills `analytics.view` additively — `true` only for `kind: 'manager'` role docs, `false` elsewhere — because that capability has no legacy string counterpart.
- `scripts/migrate-org-roles.mjs` migrates legacy global role docs to org-owned ids of the form `<orgId>:<kind>` with `type: 'custom'`.
- `scripts/upgrade-staff-dashboard-caps.mjs` makes a one-shot flip of `capabilities['activityLogs.view']` to `true` for seeded Staff roles.
- `scripts/migrate-guest-profiles-phone-number.mjs` backfills non-blank legacy guest `phone` values into `phoneNumber`, normalizes blanks to `null`, preserves non-blank canonical values, and deletes the legacy key.
- `scripts/migrate-users-phone-number.mjs` backfills only valid legacy `phone` values into missing/null/blank `phoneNumber`, normalizes other states to `null`, preserves non-blank canonical values, and deletes the legacy key.
- `scripts/phone-number-migration.mjs` is shared by both phone scripts for dry-run-first batching, counts, and verification; see [Firestore Data Model](../../architecture/firestore-data-model.md) for the operator rollout.

## Source Code References

- `src/modules/permissions/hooks/useRoleSeed.ts` (`useRoleSeed`)
- `src/modules/permissions/components/RoleSeedBootstrap.tsx` (`RoleSeedBootstrap`)
- `src/modules/permissions/constants/roleCatalog.ts` (`DEFAULT_ROLE_KINDS`, `DEFAULT_PERMISSIONS_CATALOG`, `CAPABILITY_DEFS`)
- `src/services/roles.ts` (`ensureOrgDefaultRoles`)
- `src/services/permissions.ts` (`ensurePermissions`)
- `scripts/migrate-role-bitmasks.mjs`
- `scripts/migrate-org-roles.mjs`
- `scripts/migrate-guest-profiles-phone-number.mjs`
- `scripts/migrate-users-phone-number.mjs`
- `scripts/phone-number-migration.mjs`

## Dependencies and Relationships

Seeding depends on the role catalog described in [Roles and Permissions](../../pages/permissions.md) and on the documents in [Collections and Documents](../05-data-model/collections-and-documents.md). Script prerequisites are covered in [Local Development](../10-deployment-and-operations/local-development.md). External background is in [Phase 2 RBAC Summary](../../phase-2-rbac-summary.md).

## Important Considerations

- Migration scripts are manual, one-shot operator tools; they are not part of the release pipeline.
- Seeded role ids are `<orgId>:<kind>`; roles already carry `organizationId` and are immutable on that field after creation.
- The seeded Staff role grants `activityLogs.view: true`; this is noted as a deferred finding without a pinning test in [Known Issues](../../../.ai/context/known-issues.md).
- `super_admin` seeds globally; `hostess` and `staff` roles never seed.

## Related Documentation

- [Phase 2 RBAC Summary](../../phase-2-rbac-summary.md)
- [Roles and Permissions](../../pages/permissions.md)
- [Local Development](../10-deployment-and-operations/local-development.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Runtime seeding and the six operator migration scripts.
> **Verified against:** `src/modules/permissions/hooks/useRoleSeed.ts` (`useRoleSeed`), `src/services/roles.ts` (`ensureOrgDefaultRoles`), `scripts/migrate-guest-profiles-phone-number.mjs`, `scripts/migrate-users-phone-number.mjs`
> **Not covered / gaps:** None.
