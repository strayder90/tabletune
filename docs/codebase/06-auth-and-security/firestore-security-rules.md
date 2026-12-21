# Firestore Security Rules

## Purpose

This page describes the active Firestore rules file, its helper functions, and per-collection authorization. It is written for developers changing access rules and for operators deploying them.

## Overview

`.config/firebase/firestore.rules` is the active rules file wired from `firebase.json`. It uses `rules_version = '2'`, a deny-all root match, and explicit collection whitelists. Two backup files are historical and are not deployed.

| Area | Behaviour |
|---|---|
| Root | `allow read, write: if false` |
| Immutability | `eventFloorMaps` update denied; `activity_logs` update denied |
| Super admin | Read and delete privileges across collections |
| Owner bootstrap | Organization and owner-profile creation |

## Architecture

Helpers at the top of the file resolve identity (`isAuthenticated`, `uid`, `getUserRole`, `getUserOrgId`) and scope (`isOrgScope`, `getVenueOrg`, `isVenueInOrg`). `roleMask()` and `can()` emulate bitmask permissions with modulo arithmetic because rules have no bitwise operators. Action bits 2/4/8 are used for CREATE/UPDATE/DELETE; READ is handled by owner/org clauses.

## Implementation Details

Per-collection enforcement highlights:

- `users`: self or same-org reads; registration, owner bootstrap, `can('staff',2)` create, mask-gated org-admin update, and super-admin or `can('staff',8)` delete.
- `organizations`: owner create, owner+org update, super-admin delete.
- `venues`, `tables`, `events`, `reservations`: org/venue reads and CRUD-bit writes with tenant cross-checks.
- Assigned reservation writes must update the table's `reservationTableLocks` document in the same commit.
  Rules verify scope, revision and the reservation entry's presence. The client transaction checks availability
  by work date or event. Rules do not independently evaluate every entry in the lock map.
- Service reservations require a timestamp for `startsAt`. `endsAt` may be absent or null, or a later timestamp.
  Older rules requiring an end timestamp reject edits to arrival-only reservations.
- `eventFloorMaps`: org-scoped reads, owner/manager create, immutable update, super-admin delete.
- `floorMaps`: production maps gated by `can('floors', ...)`; legacy maps gated by `ownerId`.
- `guestProfiles`: org-scoped reads, role-based create/update/delete.
- `roles`: org-scoped reads, seeded-kind create by owner/manager, immutable `organizationId`, super-admin delete.
- `permissions`: authenticated read, idempotent create, super-admin update/delete.
- `activity_logs`: super-admin or same-org reads, constrained create, append-only, super-admin delete.

## Source Code References

- `.config/firebase/firestore.rules`
- `firebase.json`
- `scripts/rules-tests/users-rules.test.mjs`
- `scripts/rules-tests/roles-rules.test.mjs`
- `scripts/rules-tests/permissions-rules.test.mjs`
- `scripts/rules-tests/resource-permissions-rules.test.mjs`

## Dependencies and Relationships

Rules enforce the model in [Database Schema](../05-data-model/database-schema.md) and depend on role data from [Roles and Permissions](../06-auth-and-security/roles-and-permissions.md). Emulator test coverage is described in [Testing Overview](../09-testing/testing-overview.md). External background is in [Security Audit](../../security/security-audit.md).

## Important Considerations

- `npm run test:rules` runs the rules suites and transaction integration tests against `demo-tabletune`. Deploy rules and indexes with the matching client.
- The Hosting workflow deploys rules and indexes on production dispatch before Hosting. Staging deploys only
  indexes and Hosting because both targets share `tabletuneio`. A reviewed production dispatch from `main`, or an
  authorized coordinated operator deployment of `./node_modules/.bin/firebase deploy --only firestore:rules --project tabletuneio`,
  is needed before a client relying on updated rules can work against that project.
- `.config/firebase/firestore.rules.backup` and `.backup.2` are historical (8 and 259 lines) and must not be deployed.
- `roleMask()` returns 0 on any failure — a dangling or cross-org role denies writes.
- `PermissionGuard` misuse branches in the frontend are unrelated to rules and render `null` without recovery.

## Related Documentation

- [Security Audit](../../security/security-audit.md)
- [Authorization and RBAC](../06-auth-and-security/authorization-and-rbac.md)
- [Testing Overview](../09-testing/testing-overview.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Active rules helpers, per-collection gates, and emulator verification.
> **Verified against:** `.config/firebase/firestore.rules`, `scripts/rules-tests/resource-permissions-rules.test.mjs`
> **Not covered / gaps:** Live rules deployment is NOT VERIFIED; manual deploy remains outstanding.
