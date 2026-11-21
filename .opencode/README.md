# .opencode/ — Agent Cheat-Sheet

> Last verified: 2026-08-11

> Quick reference for the 13 agents. Full details (pre-reads, routing matrix, dependencies): see
> [docs/ai-ecosystem.md](../docs/ai-ecosystem.md). Individual definitions: `.opencode/agents/<agent>.md`.

## Pipeline (one-liner)

`[BA] → planner → architect → [designer | migration-agent] → coder → [auditor] → [docs-writer] → DOCS-SYNC (mandatory) → reviewer → tester → validator → [remediation-engineer]`

Bracketed stages are conditional. Orchestrator delegates; it never edits. `DOCS-SYNC (mandatory)` is unbracketed, never skippable, and runs after Docs-Writer/Coder (initial gate); it is re-run by Remediation-Engineer after any fix and requires a fresh CLEARED sync report before reviewer/tester/validator completion, including trivial/docs-only changes.

## The 13 Agents

| #  | Agent                    | When to call                                                                               | Cost notes                                                            |
|----|--------------------------|--------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|
| 1  | **orchestrator**         | Default entry (primary). Routes every request, delegates, synthesizes. Never codes         | Cheap on edits (denied); spawns others — total cost = sum of pipeline |
| 2  | **planner**              | Every code/feature request — after BA (if any). Defines scope + acceptance criteria        | Read-only (edit/bash/task denied) — cheap                             |
| 3  | **architect**            | After planner. Defines structure, file plan, data flow                                     | Read-only — cheap                                                     |
| 4  | **business-analyst**     | New features / business concepts / business-analysis changes. Feasibility + business rules | Edits docs only — cheap to mid                                        |
| 5  | **designer**             | UI/component/styling changes. Produces component + interaction specs                       | Read-only — cheap                                                     |
| 6  | **migration-agent**      | Firestore schema changes / data migrations / security rules                                | Edits data layer — mid                                                |
| 7  | **coder**                | Main implementation. Writes code + tests, runs lint/typecheck/tests                        | **Most expensive** — edit + bash                                      |
| 8  | **auditor**              | After code changes (or standalone full-repo audit). Bug/stability/security sweep           | Mid — bash + task (can dispatch remediation)                          |
| 9  | **docs-writer**          | After code changes with doc impact. Keeps `docs/` in sync                                  | Cheap to mid — edits docs only                                        |
| 10 | **reviewer**             | Every code change (never skipped for code). Severity-ranked findings                       | Read-only — cheap                                                     |
| 11 | **tester**               | After review. Runtime behavior + edge cases + test quality                                 | Mid — bash (runs test suites)                                         |
| 12 | **validator**            | Final gate. Requirement traceability + verdict (COMPLETE/PARTIAL/BLOCKED)                  | Read-only — cheap                                                     |
| 13 | **remediation-engineer** | On auditor findings (conditional, after validator). Fixes validated issues                 | Mid to high — edit + bash                                             |

**Cheapest path**: planner → architect → coder → DOCS-SYNC (mandatory) → reviewer → validator (read-only stages + minimal tool use).
**Skip rules**: non-code requests → planner + validator only. Docs-only → architect/coder/tester skipped. Trivial
changes → coder + reviewer only. DOCS-SYNC is never skipped — trivial, docs-only, and non-code-with-changes included.

## Parallel Groups

Dispatch together when both trigger (load `skill("dispatching-parallel-agents")` first):

- **[designer + migration-agent]** — both consume architect output, independent of each other
- **[auditor + docs-writer]** — both consume coder output, independent of each other → then the mandatory DOCS-SYNC gate (consumes both outputs) → reviewer → tester → validator → remediation if findings (re-runs DOCS-SYNC)

## Bypass Orchestration

Press `Tab` to switch from orchestrator to the **build** agent to skip the pipeline and work directly. The mandatory DOCS-SYNC gate still applies to non-orchestrator/build agents (per AGENTS.md).
