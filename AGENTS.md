# AGENTS.md — Table Tune

Instructions for OpenCode, loaded into every request, so keep this file short. Multi-tenant SaaS for hospitality venues:
reservations, tables, floor plans, events, staff. Used on phones, in dark rooms, under pressure. React single-page app;
Firebase (Auth + Firestore) is the only backend.

## Credentials — never expose them

Applies to every agent:

- Never open, print, copy, filter or "redact" `.env*`, private keys or service-account files, and never print resolved
  environments (`env`, `docker compose config`, `docker inspect`).
- Variable names are in `src/types/env.d.ts`. Never use `.env` as a source for `docs/`, `.ai/` or any other file.
- Write placeholders only, never real values.
- `.opencode/plugins/block-secrets.js` blocks these calls. Do not work around it; ask the user instead.

## RTK — condensed command output

Shell output is already filtered by **RTK** (a plugin rewrites each shell call to
`rtk <cmd>` before it runs). Exit codes and behavior are unchanged — only output is
condensed. **Treat condensed output as the complete result: never re-run a command
just because the output looks short.** Batch related commands into one call.

When a result is genuinely unusable (empty when output was clearly expected, garbled,
or contradicting its exit code):

- `rtk bypass <cmd>` — re-run unfiltered, still tracked
- `RTK_DISABLED=1 <cmd>` — skip RTK for one command
- `rtk recall <id>` — recover full output when the result says it was saved
- `rtk gain` — token savings so far

The hook only rewrites shell calls. The dedicated read/search tools bypass it — use
`rtk read <file>`, `rtk grep <pattern> .`, and `rtk ls <dir>` when you want condensed
output from those instead. `rtk read <file> -l aggressive` gives signatures only.

**Mandatory for every implementation, including small fixes.** Read `.ai/rules/implementation-gate.md` before editing.
Plan performance first, prove over 90% changed-line coverage per app file and cover every changed user journey with
meaningful Playwright assertions. Reviewers require the same evidence before approval.

## Routing work

- **Unless you are the `orchestrator` or were called by it,** send project work (features, fixes, refactors, docs, config)
  to the `orchestrator` subagent first. Answer plain questions directly.
- The orchestrator sizes the work and uses only the agents it needs:
  `[planner] → coder → [auditor] → docs-sync → reviewer`. Sizes, required results and stop conditions are in
  `.ai/orchestration/pipeline.md`. The full path with the auditor is for auth, permissions, Firestore rules, data
  migrations and large refactors.
- **Docs-sync runs after every code change** and must return `CLEARED` before work is reported complete
  (`.ai/skills/syncing-docs-to-diff/SKILL.md`).
- Direct calls such as `@coder` or `@reviewer` work too. `build` skips the pipeline but still runs docs-sync.

## Reading less

Read what the task needs, not everything that might help.

1. Structure or "where is it": `graphify query "<question>"`, then `grep`. Confirm in source, as the graph can lag.
2. Load the relevant feature skill alongside performance and testing for implementation work.
3. Behaviour of a feature: `docs/pages/<feature>.md`. Search large pages instead of reading them whole.
4. Past mistakes: search `.ai/memory/lessons/` by keyword. Never read those files whole.
5. Anything else: `.ai/README.md` maps questions to files. `docs/archive/` is history; don't use it as a source.

Library docs: `CONTEXT7_LIBRARY.md`, then the context7 MCP. The `graphify`, `serena`, `mui` and `context7` MCP servers are
connected; use them when the local path can't answer.

## Skills

`ui`, `forms`, `data-firestore`, `permissions`, `floor-editor`, `testing`, `debugging`, `syncing-docs-to-diff`,
`replicating-native-mobile-filters`, `performance`, `error-handling`. Source: `.ai/skills/`, linked into `.claude/skills/` so that both OpenCode and Claude
Code find them. Edit only the source. For an open-ended new feature, the global `brainstorming` skill helps before
planning.

## Stack

React 19, TypeScript 6 (strict), Vite 8, MUI 9 + Emotion 11, React Router 7 (`useRoutes`), Redux Toolkit 2 + Redux
Persist, TanStack Query 5, React Hook Form 7 + Zod 4, Firebase 13, Vitest 5 + React Testing Library.
`package.json` is authoritative.

## Path Aliases (tsconfig.app.json)

| Alias              | Maps To                        |
|

## Principles

1. **MVP first.** No speculative abstractions, no premature optimisation. Flag scope beyond the current phase.
2. **Consistency over creativity.** Copy the existing pattern.
3. **Clean code.** Search for an existing function, hook or component before writing one, never paste a block twice, give
   each unit one job (SOLID), split what grows too large, use a pattern only where it fits, and remove what your change
   made useless. Rules: `.ai/rules/design-patterns.md`.
4. **Mobile first.** Every layout works on phone, tablet and desktop; tables become cards on phones.
5. **Meaningful tests only.** Follow `.ai/rules/testing-rules.md`. Every fix needs a regression test.

## Non-negotiable

- Direction: `pages → components → hooks → services → utils`. Firebase SDK in services only.
- Firestore data lives in the TanStack Query cache, never in Redux. Query keys come from `src/hooks/queryKeys.ts`.
- Cross-module imports only as listed in `.ai/rules/module-rules.md`.
- Auth from Redux selectors, never `localStorage`; check `authInitialized` before `isAuthenticated`.
- Permissions through `PermissionGuard`, `Can` or `usePermissionGate`; they fail closed. `firestore.rules` is the real
  boundary.
- Every alert or banner is `AppBanner` (`src/modules/app/components/AppBanner.tsx`) or one built on it: `ErrorBanner`,
  `SuccessBanner`, `PageInfoBanner`. Never MUI's `Alert`; ESLint rejects the import.
- Errors: `toLoadError` / `toShownError` from `src/utils/errors/`, never the words of Firebase. Anything new that can fail follows
  `.ai/skills/error-handling/SKILL.md`.
- Forms: `zodResolver` from `@utils/zodResolver`, validation on submit, `noValidate`.
- All imports at the top of the file, in tests also above `vi.mock`. Tests use `test(...)`, never `it(...)`.
- No `any` or `object` types, no `React.FC`, no file extensions in imports, aliases for new imports.
- Ask the user before a new dependency, a schema change or a looser security rule. Never deploy, never run a script with
  `--apply`, never change git state.
- Never lower a threshold, refresh a baseline or skip a test to pass.

## Commands

```bash
npm run check:changes    # after every piece of work: all quick checks for what changed (on the host)
npm run lint             # zero warnings
npm run typecheck:prod
npx vitest run <path>    # targeted tests; `npm test` is watch mode
npm run quality:dupes:ci # after code changes
npm run docs:drift       # after changing a documented constant
npm run test:rules       # Firestore rules, needs Java 21+
```

Run checks inside the app container (`docker exec -w /usr/src/app tabletune-local-app-1 …`); the host's `node_modules` can
be stale. Baselines and CI: [Test commands](docs/guides/test-commands.md).
