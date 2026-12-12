# Security Considerations

## Purpose

This page records security constraints and known gaps that affect how features are built and reviewed. It is written for developers and reviewers who need a risk-oriented view of the current implementation.

## Overview

The main risks are deployment- and configuration-related rather than missing code: hardened rules are local/emulator-verified but not confirmed live, capabilities are frontend-only, and several RBAC edge cases are accepted deferred findings.

| Concern | Current state |
|---|---|
| Rules deployment | Wired and emulator-verified; live state NOT VERIFIED |
| Capability read restrictions | Frontend-only in rules |
| Signup surface | `registerUser` service only; no route/UI |
| Secrets | Key names only; values never logged or committed |

## Architecture

Security controls are layered: Firebase Auth for identity, Redux and guards for UI gating, and Firestore rules for authoritative enforcement. A deny-all root with per-collection whitelists limits exposure; role masks and capability flags decide write eligibility.

## Implementation Details

- Capabilities `dashboard.view`, `floorPreview.view`, `activityLogs.view`, `analytics.view`, and `roles.manage` are not enforced as conditions in Firestore read rules. `venues.switch` was retired 2026-12-12 (removed from catalog/gates; `/venues` is `venues` READ-only) and was likewise never enforced by rules.
- `roles.manage` is a route gate with a `manager` allow-list; rules gate role writes by `roleIn(['venue_owner','manager'])`.
- Rules create gate `can('staff',2)` can allow any same-org actor with staff CREATE to create org-mate users; this is an accepted deferred finding.
- The seeded Staff role grants `activityLogs.view: true` without a pinning test.
- `PermissionGuard` misuse branches (`any={[]}` or mixed gates) render `null` with no recovery UI.
- Cross-org or dangling `roleId` fails closed in both rules (`roleMask` returns 0) and `usePermissionGate`.
- Staff account creation uses the Identity Toolkit REST API in `src/services/users.ts` to create the account without swapping the admin's active Firebase Auth session; no session restoration occurs.

## Source Code References

- `.config/firebase/firestore.rules`
- `src/hooks/permissions.hooks.ts` (`usePermissionGate`)
- `src/modules/authorization/components/PermissionGuard.tsx` (`PermissionGuard`)
- `src/services/users.ts` (`createUserAccount`)
- `.ai/context/known-issues.md`

## Dependencies and Relationships

Gaps mirror the rules described in [Firestore Security Rules](../06-auth-and-security/firestore-security-rules.md) and the roles in [Roles and Permissions](../06-auth-and-security/roles-and-permissions.md). Environment key names are listed in [Environment Management](../10-deployment-and-operations/environment-management.md). External reference is [Security Audit](../../security/security-audit.md).

## Important Considerations

- Only `VITE_*` variables are exposed to the client bundle; other keys are tooling/secret material.
- No remote observability SDK was found, so security events are not centrally collected.
- `eventFloorMaps` and `activity_logs` are immutable/append-only at the rules layer; deletions require super admin where allowed.
- The live deployment state of rules is a docs claim, not a verified remote observation.

## Related Documentation

- [Security Audit](../../security/security-audit.md)
- [Known Issues](../../../.ai/context/known-issues.md)
- [Firestore Security Rules](../06-auth-and-security/firestore-security-rules.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Known security gaps, advisory gates, and secret handling constraints.
> **Verified against:** `.config/firebase/firestore.rules`, `src/hooks/permissions.hooks.ts` (`usePermissionGate`)
> **Not covered / gaps:** Live deployment and remote security posture are NOT VERIFIED.
