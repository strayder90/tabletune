# Coding Standards

## Purpose

This section describes the coding rules that apply to Table Tune source changes. It is written for contributors and reviewers who need a single list of enforced and documented conventions.

## Overview

The project uses React 19 with TypeScript strict mode, MUI 9, Redux Toolkit, TanStack Query, Firebase, and Zod 4. Rules are split between enforced tooling (ESLint, TypeScript, Vitest) and documented project conventions in `AGENTS.md` and `.ai/rules/`.

| Area | Authority |
|---|---|
| Lint and types | `eslint.config.mjs`, `tsconfig.app.json` |
| Tests | `vitest.config.ts`, `.ai/skills/testing/SKILL.md` |
| Module and import rules | `AGENTS.md`, `.ai/rules/` |
| Documentation | `docs/codebase/DOCUMENTATION-MAINTENANCE.md` |

## Architecture

Source is organized into feature modules under `src/modules/`, shared hooks under `src/hooks/`, Redux under `src/redux/`, services under `src/services/`, and cross-cutting helpers under `src/utils/`. Dependency direction is `pages → components → hooks → services → utils`. Server data stays in TanStack Query; Redux holds only auth and selected-venue state.

## Implementation Details

Guidelines are detailed in the child documents:

- [Naming Conventions](../11-development-guidelines/naming-conventions.md) — file, symbol, and query-key naming.
- [Project Conventions](../11-development-guidelines/project-conventions.md) — module boundaries, imports, state, and forms.
- [Git Workflow](../11-development-guidelines/git-workflow.md) — observable branch and tag conventions.
- [Dependency Management](../11-development-guidelines/dependency-management.md) — dependency roles and upgrades.
- [Adding New Features](../11-development-guidelines/adding-new-features.md) — feature workflow and documentation duty.
- [Code Review Guidelines](../11-development-guidelines/code-review-guidelines.md) — review rubric and gates.

## Source Code References

- [Project Conventions](../11-development-guidelines/project-conventions.md)
- [Adding New Features](../11-development-guidelines/adding-new-features.md)
- `AGENTS.md`
- `eslint.config.mjs`
- `tsconfig.app.json`

## Dependencies and Relationships

Standards support every section of the codebase, especially [Features Overview](../07-features/features-overview.md) and [Local Development](../10-deployment-and-operations/local-development.md). The adjacent section continues with [Implementation History](../12-decisions-and-history/implementation-history.md). External references are [AGENTS.md](../../../AGENTS.md) and [Conventions](../../../.ai/rules/).

## Important Considerations

- `npm run lint && npm run typecheck:prod` is the documented pre-commit gate.
- Project instructions require at least 90% coverage per new artifact, while `vitest.config.ts` enforces 85% globally.
- Do not introduce route-level `React.lazy()` code splitting; the project treats it as an anti-pattern.
- Documentation changes follow the same-task obligation in [Adding New Features](../11-development-guidelines/adding-new-features.md).

## Related Documentation

- [Codebase README](../README.md)
- [Documentation Maintenance](../DOCUMENTATION-MAINTENANCE.md)
- [Documentation Index](../../index.md)
- [Implementation History](../12-decisions-and-history/implementation-history.md)
- [AGENTS.md](../../../AGENTS.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Standards index, enforced tooling, and module-direction rules.
> **Verified against:** `eslint.config.mjs`, `tsconfig.app.json`, `AGENTS.md`
> **Not covered / gaps:** Coverage gate mismatch with project instructions is recorded.
