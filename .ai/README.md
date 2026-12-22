# .ai/ — Knowledge Hub

> Last verified: 2026-08-11

> Routing table for agents: "question type → file". This is the entry point to the agent knowledge base. It extends
> (does not duplicate) the "Finding information" table in `AGENTS.md` and the full connection map in
> `docs/ai-ecosystem.md`. `docs/ai-ecosystem.md` documents *who reads what*; this file documents *where to look for
> what*.

## The One Rule (single source of truth)

> **`docs/` + `.ai/` are canonical. Serena memories are session state + pointers — never a copy of docs.**

- If content belongs in a doc, it lives in `docs/` (user-facing) or `.ai/` (agent-facing) — nowhere else.
- Serena memories record session findings and point back at the canonical file. Copying doc content into a memory
  creates drift — don't.
- When a memory needs updating, update the canonical file first, then the memory becomes a pointer.

## Question Type → File

### Architecture (`.ai/architecture/`)

| Question                                                          | File                                              |
|-------------------------------------------------------------------|---------------------------------------------------|
| How is the system built? Modules, data flow, routes               | `module-architecture.md`, `data-flow.md`          |
| Where does each file go? Module layout                            | `directory-structure.md`                          |
| What are the routes and route hierarchy?                          | `route-hierarchy.md`                              |
| How is client state managed?                                      | `state-management.md`                             |
| How does server state flow through TanStack Query?                | `tanstack-query-integration.md`                   |
| How are Firebase services structured?                             | `firebase-integration.md`                         |
| Who can see/do what? RBAC / permission model                      | `permissions-matrix.md`                           |
| Broad product / cross-module overview                             | `project-overview.md`                             |
| Cloud Functions deployment plan                                   | `functions-deployment.md` (⚠️ orphaned — not wired into any agent or routing row) |

### Rules (`.ai/rules/`)

| Question                                              | File                     |
|-------------------------------------------------------|--------------------------|
| Code standards, imports, naming, testing conventions  | `coding-rules.md`        |
| Module boundaries, dependency direction               | `module-rules.md`        |
| MUI sx/styled, SASS constraints                       | `styling-rules.md`       |
| TypeScript strict-mode rules                          | `typescript-rules.md`    |
| React component/hook patterns                         | `react-rules.md`         |
| Redux / client-state boundaries                       | `state-rules.md`         |
| Routing / auth guard constraints                      | `routing-rules.md`       |
| Firebase service-layer constraints                    | `firebase-rules.md`      |
| Test requirements and quality bar                     | `testing-rules.md`       |
| SOLID principles, project design patterns             | `design-patterns.md`     |

### Skills (`.ai/skills/<name>/SKILL.md`)

| Task                                                    | Skill                    |
|---------------------------------------------------------|--------------------------|
| React 19 component patterns, hooks rules                | `react`                  |
| MUI 9 sx/styled, responsive patterns                    | `ui`                     |
| Redux slices, thunks, selectors                         | `redux`                  |
| Firebase service layer, auth listener, errors           | `firebase`               |
| React Hook Form patterns                                | `react-hook-form`        |
| Zod 4 schema definition                                 | `zod`                    |
| Route config, auth guard                                | `react-router`           |
| TypeScript strict mode, aliases                         | `typescript`             |
| Vitest + RTL, Firebase mocking                          | `testing`                |
| TanStack Query v5 + Firestore                           | `tanstack-query`         |
| Code splitting, memoization                             | `performance`            |
| ARIA, labels, focus, keyboard nav                       | `accessibility`          |
| Business logic analysis, feasibility, documentation     | `business-analysis`      |
| Module design, adding features                          | `architecture`           |
| Production-grade review rubric                          | `code-review`            |
| Container commands                                      | `docker`                 |
| Dependency audits, upgrades, CI/CD review               | `dependency-maintenance` |
| Structured design exploration before implementation     | `brainstorming`          |
| Debug methodology, root-cause tracing                   | `systematic-debugging`   |
| Parallel execution of independent tasks                 | `dispatching-parallel-agents` |
| Meta-skill: skill discovery, activation, priority       | `using-superpowers`      |

### Context (`.ai/context/`)

| Question                                                       | File                         |
|----------------------------------------------------------------|------------------------------|
| Component patterns, spacing, button hierarchy                  | `component-architecture.md`  |
| Breakpoints, mobile-first layout rules                         | `responsive-strategy.md`     |
| Color palette, spacing, typography tokens                      | `design-tokens.md`           |
| Tech stack overview                                            | `tech-stack.md`              |
| Known issues and technical debt                                | `known-issues.md`            |
| Business terminology                                           | `glossary.md`                |
| Page/business patterns                                         | `key-patterns.md`            |
| Dashboard live-feed data contract                              | `dashboard-data-contract.md` |
| Testing strategy                                               | `testing-strategy.md`        |
| Decision history / ADRs                                        | `decisions.md`               |

### Memory (`.ai/memory/`)

| Question                                        | File                         |
|-------------------------------------------------|------------------------------|
| Current repo state (baseline context)           | `repository-intelligence.md` |
| Module ownership map                            | `module-map.md`              |
| Dependency tracking                             | `dependency-map.md`          |
| Prior ADRs constraining solutions               | `architectural-decisions.md` |
| Mistakes to avoid repeating                     | `lessons-learned.md`         |

### Orchestration (`.ai/orchestration/`)

| Question                                    | File                     |
|---------------------------------------------|--------------------------|
| Pipeline stages, gates, change-size routing | `execution-flow.md`      |
| What context each stage receives            | `context-routing.md`     |
| Handoff artifact contracts                  | `handoff-contracts.md`   |
| Escalation rules                            | `escalation-rules.md`    |
| Agent governance                           | `agent-governance.md`    |
| Backward-compat stub                        | `governance.md` (redirects to `agent-governance.md`) |

### Workflows (`.ai/workflows/`)

| Task                                   | File                             |
|----------------------------------------|----------------------------------|
| Add a module                           | `add-module-workflow.md`         |
| Add a component                        | `add-component-workflow.md`      |
| Add a form                             | `add-form-workflow.md`           |
| Docs drift check (stale constants)     | `docs-drift-check.md`            |
| Firebase service layer                 | `firebase-service-workflow.md`   |
| Build / typecheck                      | `build-workflow.md`              |
| Lint                                   | `lint-workflow.md`               |
| Test / coverage                        | `test-workflow.md`               |
| Dev server / Docker                    | `development-workflow.md`        |

### User Docs (`docs/`)

| Question                                  | File                                          |
|-------------------------------------------|-----------------------------------------------|
| Project index, routes, module map         | `docs/index.md`                               |
| Feature/page behavior, business rules     | `docs/pages/<feature>.md`                     |
| Dashboard sections (cards)                | `docs/features/<card>.md`                     |
| Stack guides (Redux, theme, auth, routing, queries, forms) | `docs/stack/`              |
| System design, data model                 | `docs/architecture/`                          |
| Setup / how-to                            | `docs/guides/setup.md`                        |
| MVP phases                                | `docs/roadmap.md`                             |
| Build progress tracker                    | `docs/progress.md`                            |
| Full agent ecosystem map                  | `docs/ai-ecosystem.md`                        |

### Agent Definitions (`.opencode/agents/`)

| Question                          | File                                              |
|-----------------------------------|---------------------------------------------------|
| When to call which agent, cost    | `.opencode/README.md` (cheat-sheet)               |
| Full agent-by-agent dependencies  | `docs/ai-ecosystem.md` §3                        |
| Agent definitions                 | `.opencode/agents/<agent>.md` (13 files)          |
| Root config / default agent       | `opencode.json`                                   |

### Serena Memories (topic scheme)

Serena memories are **session state + pointers** — see The One Rule. All memory names live under the `tabletune/`
root: top-level names for domain state, slash-prefixed subcategories for cross-cutting concerns.

| Topic prefix              | Content                                                                    |
|---------------------------|----------------------------------------------------------------------------|
| `tabletune/`              | Domain state (10): `dashboard/state`, `dashboard/request-log`, `events`, `design-system`, `known-issues-and-debt`, `project-overview`, `routing-and-auth`, `summary`, `docs-convention`, `onboarding` |
| `tabletune/architecture/` | Schema/architecture decisions (e.g. `table-status-derived`)                |
| `tabletune/lessons/`      | Cross-cutting lessons (`type-safety-tests-docs`, `ui-form-fixes`)          |
| `tabletune/patterns/`     | Reusable UI patterns (e.g. `snackbar`)                                     |
| `tabletune/plans/`        | Implementation plans (e.g. `error-handling`)                               |
| `tabletune/process/`      | Agent/process notes (e.g. `memory-maintenance`)                            |

Look up a memory by topic prefix via the Serena memory tools; the memory should point back to the canonical `docs/` or
`.ai/` file for the full content.

---

*Extends `AGENTS.md` → "Finding information" and `docs/ai-ecosystem.md` (connection map). Last updated: 2026-08-11.*
