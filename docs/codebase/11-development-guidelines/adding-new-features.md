# Adding New Features

## Purpose

This page describes the workflow for adding a feature to Table Tune, including the same-task documentation obligation. It is written for developers implementing features and for reviewers checking completeness.

## Overview

Features are added inside an existing or new feature directory under `src/modules/` and follow the module boundary rules. Tests and documentation are part of the same task as the code; a feature is not complete until both are in place.

| Step | Deliverable |
|---|---|
| Design | MVP-scoped plan aligned with existing patterns |
| Implementation | Module code behind the service/hook/component layering |
| Tests | Co-located Vitest/RTL coverage |
| Documentation | Updated `docs/codebase/` page and cross-references |

## Architecture

New features place pages first, then components, hooks, services, and utilities in that dependency direction. Server data is read and written through TanStack Query services, never stored in Redux. Route guards and permission expressions are reused from the authorization module rather than reimplemented.

## Implementation Details

- Add the route to `src/modules/routes.tsx` with the appropriate `AuthorizationGuard`, `PermissionGuard`, or capability gate.
- Define document shapes in `src/types/firestore.ts` and access collections through a service in `src/services/`.
- Add query keys under `src/hooks/queryKeys.ts` using hierarchical roots, and invalidate them after mutations.
- Register access rules in `.config/firebase/firestore.rules` and composite indexes in `.config/firebase/firestore.indexes.json` when required.
- Add tests co-located with the feature; project instructions require at least 90% coverage per new artifact while the global gate is 85%.
- Run `npm run lint && npm run typecheck:prod` before completing the task.
- Update the relevant page under `docs/codebase/` in the same task as the code, including links to sibling and outside docs; a feature without its documentation update is incomplete.

## Source Code References

- `src/modules/routes.tsx`
- `src/hooks/queryKeys.ts`
- `.config/firebase/firestore.rules`
- `AGENTS.md`
- `docs/codebase/DOCUMENTATION-MAINTENANCE.md`

## Dependencies and Relationships

Feature work follows [Project Conventions](../11-development-guidelines/project-conventions.md) and is checked through [Code Review Guidelines](../11-development-guidelines/code-review-guidelines.md). Documentation structure is defined in [Documentation Maintenance](../DOCUMENTATION-MAINTENANCE.md). External reference is [Skills](../../../.ai/skills/).

## Important Considerations

- MVP FIRST: do not add speculative abstractions, future-phase features, or premature optimization.
- CONSISTENCY OVER CREATIVITY: reuse existing naming, module layout, UI, and workflow patterns.
- Do not document unimplemented or planned capability as current; label it Planned with the reason.
- Only key names for secrets are ever written; values are never recorded in docs.

## Related Documentation

- [Documentation Maintenance](../DOCUMENTATION-MAINTENANCE.md)
- [Project Conventions](../11-development-guidelines/project-conventions.md)
- [Skills](../../../.ai/skills/)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Feature workflow, layering, tests, and same-task documentation duty.
> **Verified against:** `src/modules/routes.tsx`, `src/hooks/queryKeys.ts`, `AGENTS.md`
> **Not covered / gaps:** None.
