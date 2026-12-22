# Table Tune — Agent Onboarding (read first)

Repo: React 19 + TS + Vite 8 + MUI 9 + Redux Toolkit + Firebase 13 + TanStack Query 5 + Zod 4 + Vitest 5. Full stack map: `.ai/` + `docs/` + AGENTS.md. Canonical quick-start: AGENTS.md.

## Definitions
- "docs" (user-mandated) = `.ai/` + `docs/` + `.opencode/` trees — see `tabletune/docs-convention` (mem:tabletune/docs-convention)
- Single-source rule: docs/ + .ai/ canonical; serena memories = session state + pointers, NEVER doc copies

## Commands (docker)
- Tests: `docker exec -w /usr/src/app react_app npx vitest run <path>`
- Coverage (single file): `docker exec -w /usr/src/app react_app npx vitest run <path> --coverage` (global threshold trip on a single file is expected)
- Typecheck: `docker exec -w /usr/src/app react_app npx tsc -p tsconfig.app.json --noEmit`
- Lint: `npm run lint` (host, zero warnings required)
- Docs drift: `npm run docs:drift` (host) — before commit after any constant change

## Memory topic scheme (use it)
- `tabletune/` — domains: dashboard/state, dashboard/request-log, events, design-system, known-issues-and-debt, project-overview, routing-and-auth, summary, docs-convention, onboarding
- `tabletune/architecture/`, `tabletune/lessons/`, `tabletune/patterns/`, `tabletune/plans/`, `tabletune/process/`
- Keep each memory scoped; split state vs history (dashboard pattern); compress with caveman-compress when fat; rename into scheme, merge duplicates, delete stale

## Conventions that bite
- Never read auth from localStorage; check authInitialized before isAuthenticated
- Never Firestore data in Redux — TanStack Query cache; hierarchical query keys
- Module boundaries: pages→components→hooks→services→utils; no cross-module internals; no firebase in components
- Path aliases @* → src/*; no file extensions in imports; no any/object
- Tests: meaningful behaviour only, no per-file or coverage quota; follow `.ai/rules/testing-rules.md`
- Pipeline: the orchestrator sizes the work. Small or normal: coder→docs-sync→reviewer. Sensitive or large: planner→coder→auditor→docs-sync→reviewer. See `.ai/orchestration/pipeline.md`; Tab bypasses to the build agent
- Run tests via docker (host node_modules root-owned); never git push

## Where things live
- Agents: `.opencode/agents/*.md` (6), overview `.opencode/README.md`
- Skills: `.ai/skills/`, linked into `.claude/skills/`
- Knowledge hub: `.ai/README.md` (question→file routing)
- Lessons: search `.ai/memory/lessons/<topic>.md`; index `.ai/memory/lessons-learned.md`
- Repo state: `.ai/memory/repository-intelligence.md`; decisions `.ai/context/decisions.md`
