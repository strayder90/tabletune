# .ai: knowledge index

Which file answers which question. Open one file, not a folder.

**One home per fact:** feature behaviour in `docs/pages/`, how to work in `.ai/`, code and config win over both. Serena
memories hold session state and pointers, never copies.

## How do I do it? Load a skill

Every implementation starts with `.ai/rules/implementation-gate.md`.

| Task | Skill |
|---|---|
| Page, component, dialog, styling, responsive, accessibility | `ui` |
| Form, validation | `forms` |
| Service, query, mutation, schema, index, migration | `data-firestore` |
| Auth, guards, routes, roles, Firestore rules | `permissions` |
| Floor editor, canvas, floor previews | `floor-editor` |
| Tests | `testing` |
| Bug, failing test | `debugging` |
| Docs after a change | `syncing-docs-to-diff` |
| Mobile filter sheet | `replicating-native-mobile-filters` |
| Something slow, a benchmark, a speed limit | `performance` |
| Something that can fail, an error message, a retry, a code such as TT-RES-001 | `error-handling` |

Skills live in `.ai/skills/<name>/SKILL.md` and are linked into `.claude/skills/`, which OpenCode and Claude Code both
read. To add one: create the folder with `name` and `description` frontmatter, then run `node scripts/ai/check-setup.mjs --fix`, which links it.
How all of this is checked: `docs/guides/ai-harness.md`.

## What is allowed?

| Question | File |
|---|---|
| Code standards | `rules/coding-rules.md`, `rules/typescript-rules.md`, `rules/react-rules.md` |
| Module boundaries and allowed cross-module imports | `rules/module-rules.md` |
| What to test | `rules/testing-rules.md` |
| What a review checks | `rules/review-rubric.md` |
| Styling, state, routing, Firebase constraints | `rules/{styling,state,routing,firebase}-rules.md` |
| Patterns and principles | `rules/design-patterns.md` |
| How fast it has to be, and what may be claimed | `rules/performance-rules.md` |
| What people may read when something fails | `skills/error-handling/SKILL.md` |

## How is it built?

| Question | File |
|---|---|
| Role permissions | `architecture/permissions-matrix.md` |
| Data flow, state, queries | `architecture/{data-flow,state-management,tanstack-query-integration}.md` |
| Modules and folders | `architecture/{module-architecture,directory-structure}.md`, `memory/module-map.md` |
| Collections and fields | `docs/architecture/firestore-data-model.md`, `src/types/firestore.ts` |
| Routes | `src/modules/routes.tsx`, `docs/stack/routing.md` |
| Infrastructure, backend, data model, operations | `docs/codebase/README.md` |

## Context

| Question | File |
|---|---|
| Component patterns with code | `context/component-architecture.md` |
| Breakpoints and layout | `context/responsive-strategy.md` |
| Design tokens | `context/design-tokens.md` |
| Business terms | `context/glossary.md` |
| Known issues and debt | `context/known-issues.md` |
| Past decisions | `memory/architectural-decisions.md`, `context/decisions.md` |
| Dashboard live data | `context/dashboard-data-contract.md` |
| Past mistakes | search `memory/lessons/`; index in `memory/lessons-learned.md` |
| Snapshot of the repository | `memory/repository-intelligence.md` |

## Processes

| Question | File |
|---|---|
| OpenCode agents and pipeline | `orchestration/pipeline.md` |
| Add a module | `workflows/add-module-workflow.md` |
| Dependency audit or upgrade | `workflows/dependency-workflow.md` |
| Build, lint, test, dev server, docs drift | `workflows/` |
| Cloud Functions plan (not in use) | `architecture/functions-deployment.md` |
| Product documentation | `docs/index.md` |
