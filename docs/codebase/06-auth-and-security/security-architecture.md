# Security Architecture

## Purpose

This section describes how authentication, authorization, and tenant isolation combine to protect Table Tune data. It is written for developers and reviewers who need the source-accurate security model.

## Overview

Security is split across layers. Firebase Auth establishes identity; Redux holds that identity behind `authInitialized`; frontend gates hide UI and block routes; Firestore rules are the authoritative boundary for writes and tenant-scoped reads. Capability flags are advisory in the frontend and are not read restrictions in rules.

| Layer | Role |
|---|---|
| Firebase Auth | Identity and session |
| Redux + guards | Route and control visibility |
| Firestore rules | Authoritative write and tenant enforcement |
| Role catalog | Org-owned bitmasks and capability flags |

## Architecture

`AuthStateBootstrap` mounts the single auth listener; `RoleSeedBootstrap` seeds permissions and default roles. Guards in `src/modules/routes.tsx` evaluate `PermissionExpression` values, and `usePermissionGate` resolves the current role. Rules resolve the same role via `roleMask()` and evaluate `can()` before permitting writes.

## Implementation Details

The security model is detailed in the child documents:

- [Authentication](../06-auth-and-security/authentication.md) — sign-in, listener, and Redux sync.
- [Authorization and RBAC](../06-auth-and-security/authorization-and-rbac.md) — frontend vs rules boundary, diagram D4.
- [Roles and Permissions](../06-auth-and-security/roles-and-permissions.md) — role data and resolution.
- [Multi-Tenant Isolation](../06-auth-and-security/multi-tenant-isolation.md) — org/venue isolation, diagram D5.
- [Firestore Security Rules](../06-auth-and-security/firestore-security-rules.md) — active rules and per-collection gates.
- [Security Considerations](../06-auth-and-security/security-considerations.md) — risk register and caveats.

## Source Code References

- [Authorization and RBAC](../06-auth-and-security/authorization-and-rbac.md)
- [Firestore Security Rules](../06-auth-and-security/firestore-security-rules.md)
- `src/modules/authorization/components/AuthStateBootstrap.tsx` (`AuthStateBootstrap`)

## Dependencies and Relationships

Security builds on the data model in [Data Model Overview](../05-data-model/data-model-overview.md) and gates the pages in [Features Overview](../07-features/features-overview.md). External references are [Security Audit](../../security/security-audit.md) and [Security Policy Notes](../../security/2026-09-21-roles-permissions-bitmask-refactor.md).

## Important Considerations

- Frontend gates (`usePermissionGate`, `Can`, `PermissionGuard`, nav/settings gates) are fail-closed for UX but are not the security boundary; Firestore rules are.
- `super_admin` and `venue_owner` bypass role-doc reads and mask checks.
- Rules are emulator-verified but not confirmed deployed to the live project.
- Secret values are never stored in these docs; only environment key names appear.

## Related Documentation

- [Codebase README](../README.md)
- [Documentation Maintenance](../DOCUMENTATION-MAINTENANCE.md)
- [Documentation Index](../../index.md)
- [Features Overview](../07-features/features-overview.md)
- [Security Audit](../../security/security-audit.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Auth, RBAC, tenant isolation, rules, and security caveats.
> **Verified against:** `src/modules/authorization/components/AuthStateBootstrap.tsx` (`AuthStateBootstrap`), `.config/firebase/firestore.rules`
> **Not covered / gaps:** Live rules deployment state is NOT VERIFIED.
