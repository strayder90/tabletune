# Pipeline

The single description of how OpenCode's agents work together. `orchestrator` sizes a request and picks a path;
`.opencode/agents/*.md` define each agent. Claude Code does not use this pipeline (see `CLAUDE.md`).

Every implementation follows `.ai/rules/implementation-gate.md`, including direct and small tasks.
Send the performance and testing skills alongside the feature skill. The coder plans performance when no planner runs.

## Paths

| Size | What it looks like | Path |
|---|---|---|
| **Small** | Typo, copy, style, a fix in one or two files | coder → docs-sync → reviewer |
| **Normal** | A feature or fix inside one module, no sensitive area | planner (only if scope is unclear) → coder → docs-sync → reviewer |
| **Sensitive or large** | Auth, permissions, `firestore.rules`, schema or data migration, dependency major, cross-module refactor | planner → coder → auditor (diff only) → docs-sync → reviewer |
| **Docs only** | Only Markdown changes | docs-writer → reviewer |
| **Question / analysis** | No change requested | answer, or planner for a feasibility study |

A small change in a sensitive area is **sensitive**. When unsure, take the larger size.

**Docs-sync** is run by `docs-writer` with `.ai/skills/syncing-docs-to-diff/SKILL.md`. It runs after every code change,
and again if a later fix changes behaviour.

## Agents

| Agent | Does | Edits |
|---|---|---|
| orchestrator | Sizes, delegates, checks | no |
| planner | Scope, acceptance criteria, file plan, feasibility | no |
| coder | Code, tests, data layer, fixes for findings | yes |
| reviewer | Correctness, behaviour, tests, request fulfilled | no |
| auditor | Security, data and stability of sensitive or large diffs | no |
| docs-writer | Docs-sync and feature docs | Markdown only |

## What each agent returns

- **planner:** scope, assumptions, numbered acceptance criteria, file plan, risks (including "is it sensitive?")
- **coder:** changes and evidence from `.ai/rules/implementation-gate.md`, including performance, coverage and journeys
- **auditor:** findings with location, cause and failure scenario; what was not checked; `CLEAN` or `ISSUES FOUND`
- **docs-writer:** sync report ending in `CLEARED` or `BLOCKED`
- **reviewer:** findings, each criterion met or not, `APPROVE` / `APPROVE WITH CHANGES` / `REJECT`

If a required field is missing, send it back once. Findings go to coder, then reviewer re-checks only the fix.

## Which skill for which change

| Change | Skill | Also useful |
|---|---|---|
| Page, component, dialog, styling, responsive, accessibility | `ui` | `.ai/context/component-architecture.md`, `.ai/context/responsive-strategy.md` |
| Form or validation | `forms` | |
| Service, query, mutation, schema, index, migration | `data-firestore` | `docs/architecture/firestore-data-model.md` |
| Auth, guards, routes, roles, Firestore rules | `permissions` | `.ai/architecture/permissions-matrix.md` |
| Floor editor, canvas, event floor | `floor-editor` | `docs/pages/floor-canvas.md` |
| Tests | `testing` | |
| Bug or failing test | `debugging` | |
| Anything new that can fail, error messages, retries | `error-handling` | `.ai/skills/error-handling/SKILL.md`, `docs/engineering/error-catalog.md` |
| Mobile filter sheet | `replicating-native-mobile-filters` | |
| Dependencies, Docker, build, lint | none | `.ai/workflows/` |

Send an agent the skill name, the affected paths, the acceptance criteria and the previous result. Never send the
conversation or a standing list of files.

## Stop and ask the user

- A critical or high finding is unresolved, or two fix rounds failed.
- A sensitive change lacks an audit or a review.
- A required implementation check failed or is unverified after attempted fixes.
- Docs-sync is missing or `BLOCKED`.
- The result differs from the request, or requirements conflict.
- The next step needs a new dependency, a schema change, a looser security rule, a deploy, or a script with `--apply`.

Never relabel a finding to get past one of these.
