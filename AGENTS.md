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

## Tech Stack

| Layer        | Technology                                  |
|--------------|---------------------------------------------|
| Framework    | React 19 (TypeScript, strict mode)          |
| Build Tool   | Vite 8 + `vite-tsconfig-paths`              |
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

---

## Non-Negotiable Rules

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

---

## Multi-Agent System

The project uses two complementary systems:

| Directory           | Role                                                | What it contains                                              |
|---------------------|-----------------------------------------------------|---------------------------------------------------------------|
| `.opencode/agents/` | **Execution layer** — loaded by opencode at startup | Agent definitions with permissions, modes, and system prompts |
| `.ai/`              | **Knowledge layer** — read by agents on demand      | Architecture, rules, skills, workflows, context, memory       |

### Workflow Execution

When you type a prompt, this happens:

```
1. USER PROMPT
       ↓
2. ORCHESTRATOR (.opencode/agents/orchestrator.md) ← default_agent
   └─ Reads .ai/memory/, .ai/rules/ for baseline context
   └─ Delegates via Task tool (skips bracketed agents unless change type requires them):
       ↓
3. [BUSINESS-ANALYST] (.opencode/agents/business-analyst.md)
   └─ Reads `.ai/skills/business-analysis/SKILL.md`, `.ai/context/`
   └─ Produces: feasibility assessment, business logic notes, documentation plan
       ↓
4. PLANNER (.opencode/agents/planner.md)
   └─ Reads .ai/context/, .ai/architecture/, .ai/workflows/
   └─ Receives `.ai/skills/business-analysis/SKILL.md` via orchestrator when business analysis is needed
   └─ Produces: scope, AC, risk flags, impact map
       ↓
5. ARCHITECT (.opencode/agents/architect.md)
   └─ Reads .ai/architecture/, .ai/rules/
   └─ Produces: architecture contract, file plan
       ↓
6. [DESIGNER] (.opencode/agents/designer.md)
   └─ Reads `.ai/context/component-architecture.md`, `.ai/context/responsive-strategy.md`, `.ai/skills/ui/SKILL.md`
   └─ Produces: component specs, design tokens, responsive layout
       ↓
7. [MIGRATION-AGENT] (.opencode/agents/migration-agent.md)
   └─ Reads `.ai/architecture/tanstack-query-integration.md`, `.ai/skills/firebase/SKILL.md`
   └─ Produces: schema change plan, migration strategy, security rules impact
       ↓
8. CODER (.opencode/agents/coder.md)
   └─ Reads .ai/rules/, .ai/skills/, .ai/workflows/
   └─ Implements code, writes tests (≥90% coverage), runs lint/typecheck/coverage
       ↓
8.5 [AUDITOR] (.opencode/agents/auditor.md) — runs after code changes (skips if no audit impact)
    └─ Reads .ai/memory/, .ai/rules/, .ai/context/decisions.md
    └─ Produces: severity-ranked findings (bugs, race conditions, security, stability)
    └─ Delegates fixes to remediation-engineer (.opencode/agents/remediation-engineer.md) via Task tool when approved
       ↓
9. [DOCS-WRITER] (.opencode/agents/docs-writer.md)
   └─ Reads coder output, affected `docs/pages/`, architect contract
   └─ Creates/updates documentation for new/modified features
       ↓
10. REVIEWER (.opencode/agents/reviewer.md)
    └─ Reads .ai/skills/code-review/SKILL.md
    └─ Produces: severity-tagged findings
       ↓
11. TESTER (.opencode/agents/tester.md)
    └─ Reads .ai/context/testing-strategy.md
    └─ Runs tests via docker, validates edge cases
       ↓
12. VALIDATOR (.opencode/agents/validator.md)
    └─ Maps result → requirements → COMPLETE/PARTIAL/BLOCKED
       ↓
13. ORCHESTRATOR synthesizes final response
```

### Agents

| Agent                | Mode     | Permission                           | Reads from `.ai/`                                                            |
|----------------------|----------|--------------------------------------|------------------------------------------------------------------------------|
| Orchestrator         | primary  | edit: deny, bash: deny               | `orchestration/*`, `memory/`, `rules/`                                       |
| Business-Analyst     | subagent | edit: allow (docs only)              | `skills/business-analysis/SKILL.md`, `context/`, `docs/pages/`               |
| Planner              | subagent | read-only                            | `context/`, `architecture/`, `workflows/`                                    |
| Architect            | subagent | read-only                            | `architecture/*`, `rules/`                                                   |
| Designer             | subagent | read-only                            | `context/component-architecture.md`, `skills/ui/SKILL.md`                    |
| Migration-Agent      | subagent | edit: allow                          | `architecture/tanstack-query-integration.md`, `skills/firebase/SKILL.md`     |
| Coder                | subagent | full access                          | `rules/*`, `skills/*`, `workflows/*`                                         |
| Auditor              | subagent | edit: deny, bash: allow, task: allow | `memory/`, `rules/`, `context/decisions.md`                                  |
| Remediation-Engineer | subagent | edit: allow, bash: allow             | `rules/`, `memory/lessons-learned.md`, `skills/testing/SKILL.md`, `context/` |
| Docs-Writer          | subagent | edit: allow (docs only)              | `docs/pages/`, coder output, architect contract                              |
| Reviewer             | subagent | read-only                            | `skills/code-review/SKILL.md`                                                |
| Tester               | subagent | bash: allow (runs tests)             | `context/testing-strategy.md`                                                |
| Validator            | subagent | read-only                            | planner/architect outputs                                                    |

### How to Use

- **Automatic**: Just prompt normally. Orchestrator is the default and runs the pipeline.
- **Manual**: `@coder implement that`, `@reviewer check this`
- **Skip orchestration** (forces `build` agent directly): Press `Tab` to switch from orchestrator to build.

### Live Agents

- **Build** (built-in primary, full access) — for when you don't want orchestration
- **Plan** (built-in primary, read-only) — for analysis without changes
- **General** (built-in subagent) — general-purpose multi-step work
- **Explore** (built-in subagent, read-only) — fast codebase search
