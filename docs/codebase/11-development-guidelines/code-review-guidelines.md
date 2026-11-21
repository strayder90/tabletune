# Code Review Guidelines

## Purpose

This page describes the checks applied when reviewing changes to Table Tune. It is written for reviewers and for contributors preparing changes for review.

## Overview

Reviews verify that changes follow module boundaries, state rules, security enforcement, and the project's verification gates. Documentation is reviewed alongside code so that source and docs remain in sync.

| Area | Review focus |
|---|---|
| Architecture | Module boundaries and dependency direction |
| Security | Tenant scope, gates, and rules parity |
| Quality | Types, lint, tests, and naming |
| Documentation | Same-task updates and link validity |

## Architecture

Reviewers trace a change from route to page to component to hook to service, confirming that no layer reaches past its boundary. Firestore access must be confined to services, and Redux must not hold server documents. Rules changes must be checked against the frontend gates they mirror.

## Implementation Details

- Run `npm run lint && npm run typecheck:prod` and confirm zero lint warnings.
- Confirm new artifacts have co-located tests; note the 85% global gate versus the 90% per-artifact instruction.
- Check that Firestore reads/writes use hierarchical query keys and that mutations invalidate the correct subtree.
- Verify tenant scope on every new query and write, including rules `isOrgScope`/`isVenueInOrg` checks.
- Confirm capability gates are understood as frontend-only; write enforcement must exist in rules.
- Reject `any` and `object` types and route-level `React.lazy()`.
- Check that `docs/codebase/` pages were updated in the same task and that cross-references resolve.
- Add or update rules tests under `scripts/rules-tests/` when access rules change; run `npm run test:rules`.

## Source Code References

- `package.json`
- `vitest.config.ts`
- `eslint.config.mjs`
- `.config/firebase/firestore.rules`
- `docs/codebase/DOCUMENTATION-MAINTENANCE.md`

## Dependencies and Relationships

Reviews apply [Project Conventions](../11-development-guidelines/project-conventions.md) and the security model in [Security Architecture](../06-auth-and-security/security-architecture.md). External reference is [Code Review Skill](../../../.ai/skills/code-review/SKILL.md).

## Important Considerations

- Emulator-verified rules are not proof of live deployment; deployment is a separate operator step.
- `PermissionGuard` misuse branches fail closed but render `null`; reviewers should flag new instances.
- Documentation must describe what was built, not speculative future phases.
- No remote observability exists, so runtime regressions rely on tests and review.

## Related Documentation

- [Code Review Skill](../../../.ai/skills/code-review/SKILL.md)
- [Adding New Features](../11-development-guidelines/adding-new-features.md)
- [Documentation Maintenance](../DOCUMENTATION-MAINTENANCE.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Review checklist, gates, and documentation parity.
> **Verified against:** `package.json`, `vitest.config.ts`, `.config/firebase/firestore.rules`
> **Not covered / gaps:** None.
