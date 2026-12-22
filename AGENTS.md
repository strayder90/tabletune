# AGENTS.md — Table Tune

> A table reservation management web app built with React 19, TypeScript, Vite 8, MUI 9, Redux Toolkit, Firebase, and Zod.

---

## Quick Start

```bash
npm start              # Dev server (HMR at :5173)
npm run build          # typecheck + production build
npm run lint           # ESLint (zero warnings required)
npm test               # Vitest
npm run typecheck:prod # tsc --noEmit
```

---

## Credentials — never expose them

Applies to every agent:

- Never open, print, copy, filter or "redact" `.env*`, private keys or service-account files, and never print resolved
  environments (`env`, `docker compose config`, `docker inspect`).
- Variable names are in `src/types/env.d.ts`. Never use `.env` as a source for `docs/`, `.ai/` or any other file.
- Write placeholders only, never real values.
- `.opencode/plugins/block-secrets.js` blocks these calls. Do not work around it; ask the user instead.

---

## RTK — condensed command output

Shell output is already filtered by **RTK** (a plugin rewrites each shell call to
`rtk <cmd>` before it runs). Exit codes and behavior are unchanged — only output is
condensed. **Treat condensed output as the complete result: never re-run a command
just because the output looks short.** Batch related commands into one call.

When a result is genuinely unusable (empty when output was clearly expected, garbled,
or contradicting its exit code):

- `rtk proxy <cmd>` — re-run unfiltered, still tracked
- `RTK_DISABLED=1 <cmd>` — skip RTK for one command
- `rtk recall <id>` — recover full output when the result says it was saved
- `rtk gain` — token savings so far

The hook only rewrites shell calls. The dedicated read/search tools bypass it — use
`rtk read <file>`, `rtk grep <pattern> .`, and `rtk ls <dir>` when you want condensed
output from those instead. `rtk read <file> -l aggressive` gives signatures only.

---

## Tooling — local + MCP (all connected)

The `graphify`, `serena`, `mui`, and `context7` MCP servers are **configured and
connected** — `graphify`/`serena`/`mui` in the project `opencode.json`, `context7` in
the global `~/.config/opencode/opencode.json`. They are callable directly. A connected
MCP server still injects its tool schemas into every request, so prefer the cheaper
local path when it answers the question just as well:

| Need | Use | Also available |
|------|-----|----------------|
| Codebase structure, cross-module relations, where-to-implement | `graphify query "<question>"` CLI (see `docs/graphify.md`) | graphify MCP (graph traversal, path/explain queries) |
| Symbol / pattern search | `grep`, `rtk grep`, `glob` | serena MCP (semantic symbol work) |
| Cached repo knowledge | `read .serena/memories/tabletune/<topic>.md` | serena MCP |
| Library API docs | `CONTEXT7_LIBRARY.md` → context7 MCP | — (context7 stays the documented library-docs path) |
| MUI component patterns | `.ai/skills/ui/SKILL.md`, `src/utils/mui/theme.ts` | mui MCP (live MUI API lookups) |

Reach for the MCP tool when the local path genuinely cannot answer the question —
not by reflex, since each connected server costs context on every turn.

---

## Tech Stack

| Layer        | Technology                                  |
|--------------|---------------------------------------------|
| Framework    | React 19 (TypeScript, strict mode)          |
| Build Tool   | Vite 8 with native tsconfig paths              |
| UI           | MUI 9 + Emotion 11 + SASS                   |
| Routing      | React Router DOM 7 (`useRoutes`)            |
| State        | Redux Toolkit 2 + Redux Persist 6           |
| Forms        | React Hook Form 7 + Zod 4                   |
| Backend      | Firebase 12 (Auth + Firestore)              |
| Server State | TanStack Query 5 + @tanstack-query-firebase |
| Testing      | Vitest 4 + React Testing Library            |

---

## Path Aliases (tsconfig.app.json)

| Alias              | Maps To                        |
|--------------------|--------------------------------|
| `@*`               | `src/*`                        |
| `@modules/*`       | `src/modules/*`                |
| `@redux/*`         | `src/redux/*`                  |
| `@utils/*`         | `src/utils/*`                  |
| `@assets/*`        | `src/assets/*`                 |
| `@appComponents/*` | `src/modules/app/components/*` |
| `@constants/*`     | `src/modules/app/constants/*`  |


---

## Core Principles

These principles override personal preferences and apply to EVERY engineering decision:

1. **MVP FIRST** — Never introduce unnecessary abstractions, speculative features, enterprise patterns without need, or premature optimization. Simple, maintainable code is preferred. If a feature request adds scope beyond the current MVP phase, flag it during planning.

2. **CONSISTENCY OVER CREATIVITY** — Preserve naming, architectural, UI, styling, and workflow consistency. Avoid random patterns, inconsistent structures, isolated abstractions, and ad-hoc solutions. When in doubt, follow existing patterns.

3. **MOBILE-FIRST OPERATIONS + RESPONSIVE LAYOUT** — The platform is used in dark environments, under pressure, on mobile devices, during operational chaos. Prioritize readability, large interaction targets, clarity, fast interactions, and minimal friction. **All layouts must be responsive** across mobile (<600px), tablet (600–1024px), and desktop (>1024px). See `.ai/context/responsive-strategy.md` for breakpoints, grid patterns, and mobile-first layout rules. Never ship a broken or non-responsive layout.

4. **TESTS ARE MANDATORY** — Every new component, page, hook, service, or utility MUST have a corresponding test file with ≥90% coverage. No exceptions. The orchestrator will reject outputs that skip tests.

- **KNOWLEDGE GRAPH (graphify)**: `graphify-out/graph.json` (repo root) is the **canonical** knowledge graph — freshly regenerated 2026-10-25 (**5,786 nodes / 10,146 edges / 422 communities**) over the whole repo including `.ai/` and `docs/`. Query it via `graphify query "..."` before manual exploration; it is the CLI default path, so plain `graphify query "..."` works with no `--graph` flag — token saver, instant module map. The narrower copy under `src/` (a `src`-only build, not an older one) is non-canonical and should not be used. See `docs/graphify.md`.

---

## Non-Negotiable Rules

### Orchestrator Routing (applies to EVERY session)
- **Unless you ARE the `orchestrator` agent**: dispatch ALL project work — features, fixes, refactors, migrations, docs, config — to the `orchestrator` subagent as the FIRST step of handling any request. Never make the user ask "use the orchestrator". The orchestrator pre-reads `docs/` + `.ai/` + the graphify graph before acting, owns the pipeline, and enforces quality gates.
- The ONLY exception: pure conversational questions/explanation — answer directly and state that you did so.
- The orchestrator is `mode: all`, so it can be spawned as a subagent from any primary agent and still runs its full pipeline (delegating to planner/coder/reviewer/... and synthesizing the result).

### MANDATORY POST-IMPLEMENTATION DOCS-SYNC GATE (all agents, including non-orchestrator)
- Every codebase change MUST run `syncing-docs-to-diff` against the diff and apply affected doc updates; completion is BLOCKING on a CLEARED sync report — no deferrals, no self-scoped skips.
- No agent (orchestrator or otherwise) may report complete, merge/open a PR, or pass final validation without that CLEARED report. See `.ai/skills/syncing-docs-to-diff/SKILL.md` and `.ai/orchestration/execution-flow.md`.

### Module Boundaries
- Place all feature code under `src/modules/<feature>/`
- **Never** import from another module's internals — cross-module communication goes through Redux or `@utils/`
- Dependency direction: `pages → components → hooks → services → utils`
- **Never** store Firestore data in Redux — server state belongs in TanStack Query cache
- **Always** use hierarchical query keys (`['collection']`, `['collection', id]`) for precise cache invalidation

### Imports
- **Prefer** path aliases for all new imports — legacy relative imports remain in `floorEditor/`, `hooks/`, `utils/`
- **Never** include file extensions (`.ts`, `.tsx`, `.js`) in imports
- **Never** import Firebase SDK in components — use the service layer

### Auth State
- **Never** read auth state from `localStorage` — use Redux selectors
- **Always** check `authInitialized` before `isAuthenticated` in guards
- Sync Firebase `onAuthStateChanged` via the single listener in `AuthStateBootstrap`

### Anti-Patterns (still present, do NOT repeat)
- No route-level `React.lazy()` code splitting

---

## Provider Hierarchy

```
StrictMode → Provider → QueryProvider → ThemeProvider → BrowserRouter → [AuthStateBootstrap (sibling, renders null) + PersistGate] → LocalizationProvider (AdapterDayjs) → App
```

AuthStateBootstrap sits as a sibling of PersistGate (both under BrowserRouter) so the Firebase listener initializes before the app renders — prevents flash-of-redirect in route guards. It renders null. LocalizationProvider (AdapterDayjs) wraps App inside PersistGate so every page has access to MUI date pickers. ThemeProvider wraps BrowserRouter from the outside so both the auth page and protected routes have access to the MUI theme.

QueryProvider wraps TanStack Query's QueryClientProvider and ReactQueryDevtools. It lives between Redux Provider and ThemeProvider because React Query needs Redux auth state (for auth-dependent queries) but doesn't depend on the router.

---

## .ai/ Directory Mapping

All detailed guidance lives in `.ai/`. Consult these when making changes:

| Need                                                         | Look in                         |
|--------------------------------------------------------------|---------------------------------|
| How the system is built (data flow, routes, state)           | `.ai/architecture/`             |
| Why decisions were made, known issues, glossary              | `.ai/context/`                  |
| Coding constraints (imports, modules, TS, styling)           | `.ai/rules/`                    |
| Library-specific how-tos (React, MUI, Redux, Firebase)       | `.ai/skills/<name>/SKILL.md`    |
| Step-by-step workflows (add module, test, lint, deploy)      | `.ai/workflows/`                |
| Multi-agent execution system (routing, handoffs, escalation) | `.ai/orchestration/`            |
| Long-term repository memory for agents                       | `.ai/memory/`                   |
| Lessons learned — mistakes to avoid repeating                | `.ai/memory/lessons-learned.md` |
| Context7 library IDs for API docs                            | `CONTEXT7_LIBRARY.md`           |

### Skills Quick Reference

```
.ai/skills/
├── react/SKILL.md              # Component patterns, hooks rules
├── ui/SKILL.md                 # MUI 9 sx/styled, SASS rules
├── redux/SKILL.md              # Slices, thunks, selectors, store
├── firebase/SKILL.md           # Service layer, auth listener, errors
├── react-hook-form/SKILL.md    # Form hook, register, setError
├── zod/SKILL.md                # Schema definition, Zod 4 syntax
├── react-router/SKILL.md       # Route config, auth guard, redirect
├── typescript/SKILL.md         # Strict mode, types, aliases
├── testing/SKILL.md            # Vitest + RTL, Firebase mocking
├── tanstack-query/SKILL.md      # TanStack Query v5 + Firestore patterns
├── performance/SKILL.md        # Code splitting, memoization
├── accessibility/SKILL.md      # ARIA, labels, focus, keyboard nav
├── business-analysis/SKILL.md  # Business logic analysis, feasibility, documentation
├── architecture/SKILL.md       # Module design, adding features
├── brainstorming/SKILL.md      # Structured design exploration before implementation
├── using-superpowers/SKILL.md  # Meta-skill: skill discovery, activation, priority
├── dispatching-parallel-agents/SKILL.md  # Parallel execution of independent tasks
├── systematic-debugging/SKILL.md  # Root-cause investigation before any fix
├── docker/SKILL.md             # Container commands
├── code-review/SKILL.md        # Production-grade review rubric
├── dependency-maintenance/SKILL.md  # Context7-backed audits, upgrades, architecture & CI/CD review
├── find-skills/SKILL.md         # Discover and install agent skills (system-level, ~/.agents/skills/)
├── frontend-design/SKILL.md     # Distinctive visual design guidance for new/reskinned UI (system-level, ~/.agents/skills/)
├── syncing-docs-to-diff/SKILL.md  # MANDATORY diff-driven docs-sync gate: repo canonical + global harness adapter in ~/.agents/skills/
├── replicating-native-mobile-filters/SKILL.md  # Native mobile filter picker recipe (Analytics/Staff) + global harness adapter in ~/.agents/skills/
└── component-architecture      # `.ai/context/component-architecture.md` — Component patterns, spacing, form layout, button hierarchy, dialog/card/list standards
```

---

## Project Conventions

- Functional components only (no classes except error boundaries)
- Redux Toolkit over plain Redux
- Firebase modular SDK syntax (`import { x } from 'firebase/...'`)
- Zod 4 top-level validators preferred (`z.email()` not `z.string().email()`)
- Custom `@utils/zodResolver` used by EventFormDialog + ReservationFormDialog; other forms validate manually in `onSubmit`
- Never use `any` or `object` as types
- TanStack Query for all Firestore reads/writes (never raw `getDocs`/`setDoc` in components)
- Query key hierarchy: `['collection']` → `['collection', id]` → `['collection', id, 'subcollection']`
- Run `npm run lint && npm run typecheck:prod` before every commit
- Run `npm run quality:dupes:ci` after code changes. Review reported clones for equivalent behavior before extracting shared code. Follow [Test Commands](docs/codebase/09-testing/test-commands.md) for baseline updates and CI behavior.

---

## Multi-Agent System

The project uses two complementary systems:

| Directory           | Role                                                | What it contains                                              |
|---------------------|-----------------------------------------------------|---------------------------------------------------------------|
| `.opencode/agents/` | **Execution layer** — loaded by opencode at startup | Agent definitions with permissions, modes, and system prompts |
| `.ai/`              | **Knowledge layer** — read by agents on demand      | Architecture, rules, skills, workflows, context, memory       |

### Workflow Execution

Agent definitions and permissions live in `.opencode/agents/*.md` (13 agents). Canonical pipeline + stage gates + change-size routing: `.ai/orchestration/execution-flow.md`. Per-stage context routing: `.ai/orchestration/context-routing.md`. The orchestrator (default agent) delegates via the Task tool.

Pipeline: `[BA] → planner → architect → [designer | migration-agent] → coder → [auditor] → [docs-writer] → DOCS-SYNC (mandatory) → reviewer → tester → validator → [remediation-engineer]`

DOCS-SYNC (mandatory) is unbracketed and never skippable: it runs after Docs-Writer/Coder, is re-run by Remediation-Engineer after any fix, and must be `CLEARED` before reviewer/tester/validator completion.

### How to Use

- **Default — always routed**: New sessions default to the orchestrator (`default_agent` in `opencode.json`). If you switch to another agent (`shift+tab` cycles, `<leader>a` lists), that agent MUST still route all project work through the `orchestrator` subagent before acting — you never need to ask for the orchestrator.
- **Direct calls**: `@coder implement that`, `@reviewer check this` still work — the invoked agent either handles that slice itself or routes it through the orchestrator when it spans the pipeline.

### Live Agents

- **Build** (built-in primary, full access) — for when you don't want orchestration
- **Plan** (built-in primary, read-only) — for analysis without changes
- **General** (built-in subagent) — general-purpose multi-step work
- **Explore** (built-in subagent, read-only) — fast codebase search

## Skills Activation Guidance

The orchestrator (and all agents that follow orchestration rules) SHOULD invoke the
available skills when appropriate:

- **brainstorming** — MUST run before creating/adding/modifying features or behavior (per its description). Invoke before writing-plans when intent/requirements are unclear.
- **systematic-debugging** — MUST run before proposing fixes for any bug, test failure, or unexpected behavior.
- **using-superpowers** — This meta-skill establishes skill discovery and should be consulted if the right skill is unclear.

These two skills already exist in `~/.agents/skills/` and in `.ai/skills/`. Also
available globally: `writing-plans`, `executing-plans`, `subagent-driven-development`,
`verification-before-completion`, `test-driven-development`, `dispatching-parallel-agents`.
Load them via the `skill` tool (or call them when context matches their trigger).

