# Table Tune — Agent Onboarding (read first)

Repo: React 19 + TS + Vite 8 + MUI 9 + Redux Toolkit + Firebase 12 + TanStack Query 5 + Zod 4 + Vitest 4. Full stack map: `.ai/` + `docs/` + AGENTS.md. Canonical quick-start: AGENTS.md.

## Definitions
- "docs" (user-mandated) = `.ai/` + `docs/` + `.opencode/` trees — see `tabletune/docs-convention` (mem:tabletune/docs-convention)
- Single-source rule: docs/ + .ai/ canonical; serena memories = session state + pointers, NEVER doc copies

## Commands (docker)
- Tests: `docker exec -w /usr/src/app react_app npx vitest run <path>`
- Coverage (single file): `docker exec -w /usr/src/app react_app npx vitest run <path> --coverage` (global threshold trip = structural artifact, per-file ≥90% matters)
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
- Tests mandatory ≥90% per changed unit; behavior-over-implementation
- Pipeline: orchestrator delegates (planner→architect→coder→docs-writer→DOCS-SYNC (mandatory)→reviewer→tester→validator, auditor when security/data; remediation-engineer re-runs DOCS-SYNC after fixes); Tab bypasses to build agent
- Run tests via docker (host node_modules root-owned); never git push

## Where things live
- Agents: `.opencode/agents/*.md` (13) — cheat-sheet `.opencode/README.md`, full `docs/ai-ecosystem.md`
- Knowledge hub: `.ai/README.md` (question→file routing)
- Lessons: `.ai/memory/lessons-learned.md` (append non-duplicates, table format)
- Repo state: `.ai/memory/repository-intelligence.md`; decisions `.ai/context/decisions.md`
