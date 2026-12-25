# Operational Runbooks

## Purpose

This page records manual operator procedures that are not automated by CI. It is written for operators applying role or phone-number migrations and deploying rules and indexes.

## Overview

Six migration scripts and the rules/indexes deployment are manual tasks. They are run against Firebase with `firebase-admin` or the Firebase CLI, outside the GitHub Actions workflow. Each is a one-shot or idempotent operation with an explicit purpose.

| Procedure | Tool |
|---|---|
| Deploy rules and indexes | Firebase CLI |
| Migrate role bitmasks | `firebase-admin` script |
| Migrate org-owned roles | `firebase-admin` script |
| Backfill default roles | `firebase-admin` script |
| Flip Staff dashboard capability | `firebase-admin` script |
| Rename guest/user phone fields | `firebase-admin` script |

## Architecture

Scripts live in `scripts/` and connect with `firebase-admin`; emulator rule tests live in `scripts/rules-tests/` and run through `npm run test:rules`. `firebase.json` points the CLI at the active rules and indexes files. Backups under `.config/firebase/` are historical and must not be deployed.

## Implementation Details

- Deploy rules and indexes with `firebase deploy --only firestore:rules,firestore:indexes` after verifying locally with `npm run test:rules`.
- `scripts/migrate-role-bitmasks.mjs` converts legacy `permissions: string[]` to CRUD bitmask maps and capability flags.
- `scripts/migrate-org-roles.mjs` moves global role docs to org-owned `<orgId>:<kind>` ids with `type: 'custom'`.
- `scripts/backfill-org-default-roles.mjs` creates per-org Manager/Hostess/Staff role docs from distinct `users.organizationId` values.
- `scripts/upgrade-staff-dashboard-caps.mjs` flips `capabilities['activityLogs.view']` to `true` for seeded Staff roles.
- `scripts/migrate-guest-profiles-phone-number.mjs` and `scripts/migrate-users-phone-number.mjs` rename legacy `phone` into canonical nullable `phoneNumber`. Both are dry-run by default and require `--apply` to write. Take an export/backup first, deploy the renamed `guestProfiles(organizationId, phoneNumber)` index before applying, re-run both dry-runs to confirm zero pending writes and zero legacy fields, deploy app code, then remove the old index only after verification. See [Firestore Data Model](../../architecture/firestore-data-model.md).
- Pushing to `develop` deploys staging. For production, follow [releasing to production](../../pages/deployment.md#releasing-to-production), which also covers rolling back.

## Source Code References

- `scripts/migrate-role-bitmasks.mjs`
- `scripts/migrate-org-roles.mjs`
- `scripts/backfill-org-default-roles.mjs`
- `scripts/upgrade-staff-dashboard-caps.mjs`
- `scripts/migrate-guest-profiles-phone-number.mjs`
- `scripts/migrate-users-phone-number.mjs`
- `scripts/phone-number-migration.mjs`
- `firebase.json`
- `.github/workflows/firebase-hosting-merge.yml`

## Dependencies and Relationships

Migrations relate to [Migrations and Seeding](../05-data-model/migrations-and-seeding.md); rules deployment relates to [Firestore Security Rules](../../pages/permissions.md). Workflow triggers are described in [Deployment Process](../10-deployment-and-operations/deployment-process.md). External reference is [Setup Guide](../../guides/setup.md).

## Important Considerations

- Firestore rules and indexes have no CI deploy step; skipping the manual deploy leaves the live project on older rules.
- Migration scripts are one-shot and operate on production-like data; run them in a controlled order.
- The phone-number migrations delete legacy fields; rollback is restore-from-export, not an automatic inverse.
- `.config/firebase/firestore.rules.backup` and `.backup.2` are historical and must not be deployed.
- Service-account credentials are secret material and are never recorded in docs.

## Related Documentation

- [Migrations and Seeding](../05-data-model/migrations-and-seeding.md)
- [Setup Guide](../../guides/setup.md)
- [Deployment Process](../10-deployment-and-operations/deployment-process.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Manual rules deployment, migration scripts, and release triggers.
> **Verified against:** `scripts/migrate-role-bitmasks.mjs`, `scripts/migrate-guest-profiles-phone-number.mjs`, `scripts/migrate-users-phone-number.mjs`, `firebase.json`
> **Not covered / gaps:** Live project deployment state is NOT VERIFIED.
