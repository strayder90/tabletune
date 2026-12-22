# Known Issues

## Purpose
Answers which current operational, behavioral, and documentation issues are acknowledged but unresolved. Audience: engineers and operators triaging risk.

## Overview
The highest-risk issue is that hardened Firestore rules are emulator-verified but not confirmed deployed to the live project. Other accepted issues span the coverage gate, documentation drift, deferred RBAC policy gaps, onboarding state bleed, lint warnings, and a legacy redirect.

| Issue | Status |
|---|---|
| Firestore rules not deployed | Open (highest operational risk) |
| Coverage gate mismatch (85% vs ≥90%) | Resolved 2026-12-22: no per-file target |
| Provider hierarchy drift in AGENTS.md | Documented; source authoritative |
| Deferred RBAC policy gaps | Accepted / deferred |
| Staff onboarding state bleed (M10) | Accepted / not fixed |
| Lint warnings in permissions service | Observed at audit time |
| Legacy `/admin/venue` redirect | Intentional bookkeeping |

## Architecture
Issues touch deployment ([CI/CD pipelines](../../../codebase/02-infrastructure/ci-cd-pipelines.md)), tooling ([build configuration](../../../codebase/02-infrastructure/build-configuration.md)), guards ([authentication flow](../01-architecture/authentication-flow.md)), and documentation. Refactor-type obligations are tracked separately in [technical debt](technical-debt.md).

## Implementation Details
- Rules: `.config/firebase/firestore.rules` is wired in `firebase.json` and emulator-tested via `npm run test:rules`, but no CI step deploys rules/indexes; live state is not verified.
- Coverage: `vitest.config.ts` enforces 85% globally and there is no per-file target (see `.ai/rules/testing-rules.md`); achieved percentage was not measured in the read-only snapshot.
- Provider drift: `AGENTS.md` omits `RoleSeedBootstrap`, which `src/main.tsx` mounts as a sibling of `AuthStateBootstrap`; source wins.
- Deferred RBAC gaps: seeded `staff` role has `activityLogs.view:true` without a pinning test; the rules create gate `can('staff',2)` allows a staff-mask CREATE to create org-mate users; `PermissionGuard` misuse branches render blank `null` with no recovery UI.
- Staff onboarding M10: `useVenuesQuery` derives owner-onboarding `hasVenues` from a staff member's assigned venues; the reset branch is unreachable — accepted, not fixed.
- Legacy route: `admin/venue` redirects to `/admin/settings`; it is a bookmark-preserving placeholder, not a live page.

## Source Code References
- `firebase.json` — rules wiring without a deploy step.
- `vitest.config.ts` — 85% coverage thresholds.
- `src/main.tsx` — authoritative provider chain.
- `src/modules/venues/hooks/useVenuesQuery.ts` (`useVenuesQuery`) — onboarding state bleed.
- `.ai/context/known-issues.md` — deferred findings register.

## Dependencies and Relationships
Issues connect to [firebase configuration](../../../codebase/02-infrastructure/firebase-configuration.md), [authentication flow](../01-architecture/authentication-flow.md), and [build configuration](../../../codebase/02-infrastructure/build-configuration.md). Sibling records are [technical debt](technical-debt.md) and [implementation history](implementation-history.md).

## Important Considerations
- Treat `.ai/context/known-issues.md` and `docs/documentation-audit.md` as leads; source files are authoritative where they conflict.
- Do not describe the dashboard or floor preview as real-time; they use 30-second polling.
- Custom domain configuration and live Firebase project state are UNKNOWN from the tracked sources checked.
- Concurrency behavior for simultaneous table assignment is UNKNOWN; no locking beyond batched writes was found.

## Related Documentation
- [Technical debt](technical-debt.md)
- [Existing known-issues notes](../../../../.ai/context/known-issues.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Partial
> **Scope covered:** Acknowledged operational, behavioral, and documentation issues.
> **Verified against:** `firebase.json`, `src/main.tsx`
> **Not covered / gaps:** Live rules deployment, domain config, and concurrency behavior are UNKNOWN.
