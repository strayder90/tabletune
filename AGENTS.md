# AGENTS.md: Table Tune

Table Tune is a multi-tenant reservation and floor-operations app for hospitality venues. React 19 and TypeScript
client, Firebase Auth and Firestore as the only backend.

This file is the shared rulebook for **every** AI assistant and agent working here: opencode, ChatGPT/Codex, Claude
Code. `CLAUDE.md` imports it and adds only Claude-specific notes, so a project rule is written here, once.

When sources disagree, trust them in this order: the source code, this file, `docs/codebase/`, older `docs/` and `.ai/`
notes. Fix the stale document in the same task, or report it.

---

## Commands

```bash
npm start                     # dev server on :5173
npm run build                 # tsc -b + production build
npm run lint                  # ESLint, zero warnings allowed
npm run typecheck:prod        # strict typecheck of app code (skips *.test.ts and *.test.tsx)
npx vitest run <path>         # one-shot tests for a file or folder
npx vitest run                # whole suite, about 3 minutes
npm run test:rules            # Firestore rules on the emulator, needs Java 21
npm run test:migrations       # operator-script tests
npm run docs:drift            # stale numeric constants in the docs
```

- `npm test` is `vitest`, which stays in **watch mode** in a terminal. Agents use `npx vitest run`.
- In the Docker dev setup, run tests inside the container, because `node_modules/.cache` is root-owned on the host:
  `docker exec -w /usr/src/app react_app npx vitest run <path>`. Lint and typecheck work on the host. The compose file
  lives in the parent `table-tune-docker` repository.

**Before every commit:** `npm run lint && npm run typecheck:prod`, plus the tests for what you touched. CI only runs
`npm ci && npm run build`. It runs no lint and no tests, so nothing catches a skipped check after you.

## Branches and deployment

- `develop` is the working branch. Branch from it and open pull requests into it. `master` lags far behind.
- **A push or merge to `develop` deploys staging automatically.** Production is a manual workflow run. Both are the
  owner's decision.
- CI deploys Hosting only. Firestore rules and indexes in `.config/firebase/` are deployed by hand, together with the
  matching app build. A rules change that is merged is not yet live.
- Document environment variables by key name only. Never open, print or commit `.env` values.

---

## Core principles

1. **MVP first.** Build the simple version. Flag a request that exceeds the current phase in `docs/roadmap.md`.
2. **Consistency over creativity.** Find the closest existing page, hook or dialog and follow its pattern.
3. **Mobile-first operations.** Staff use this on phones, in dark rooms, under pressure. Every layout works on mobile
   (<600px), tablet (600-1024px) and desktop (>1024px). See `.ai/context/responsive-strategy.md`.
4. **Tests are mandatory.** Every new component, page, hook, service or utility ships with a test file covering at
   least 90% of it. (`vitest.config.ts` separately fails `npm run test:coverage` below 85% globally.)

---

## Where code goes

```
src/modules/<feature>/   pages, components, forms, feature hooks, types.ts, __tests__
src/hooks/*.hooks.ts     TanStack Query hooks shared by features; key factories in queryKeys.ts
src/services/*.ts        the only Firestore reads and writes
src/redux/               client state only: authentication, selected venue
src/types/firestore.ts   document types
src/testing/             test setup, permission-gate helpers
.config/firebase/        firestore.rules, firestore.indexes.json
```

Data path: `component → hook (useQuery / useMutation) → service → Firestore`. Auth path: `hook → thunk → authService`.

- Dependency direction: `pages → components → hooks → services → utils`.
- Keep feature code inside its module. Share through `src/hooks/`, `@utils/` or Redux. A few cross-module imports are
  sanctioned (the dashboard shell, floor rendering, shared dialogs, `Can`): check `.ai/rules/module-rules.md` before
  adding one. The code also has a few unlisted ones; they are not a precedent.
- Firestore data lives in the TanStack Query cache, never in Redux.
- Query keys are hierarchical (`['events']` → `['events', id]`) and come from the key factories.
- Services map errors through `mapToFirestoreServiceError` and dates through `formatDocumentDates`.
- Components and hooks never import the Firebase SDK. It stays in `src/firebase/`, `src/services/` and `authService`.

Provider order in `src/main.tsx`:

```
StrictMode → Provider → QueryProvider → ThemeProvider → BrowserRouter
  → [AuthStateBootstrap, RoleSeedBootstrap, PersistGate → LocalizationProvider → App]
```

The two bootstraps render null and sit **beside** `PersistGate`, so the auth listener and role seeding start before the
app renders. Moving them inside brings back a flash of redirect in the guards.

---

## Rules that break things when missed

### Tenancy
- `organizationId` is the tenant key. Take it from `useActiveVenue()`, never from `user.uid`.
- Every org-scoped list query needs `where('organizationId', '==', …)`; tables use `venueId`. Without it the rules
  reject the **whole** query.
- A disabled TanStack v5 query reports `isLoading: false` **and** `isError: false`. Drive loaders from `venuesResolved`
  and `venuesError`, or the page flashes an empty state.
- A failed read shows a retryable `ErrorState`, never an empty list.

### Permissions
- Bitmasks: READ 1, CREATE 2, UPDATE 4, DELETE 8. Gate controls with `usePermissionGate()` or `Can`, and routes with
  `PermissionGuard`. Missing data denies.
- Never authorize on `role.name`; it is editable text.
- Guard order: `AuthorizationGuard → OnboardingGuard / DashboardGuard → PermissionGuard`. Check `authInitialized` before
  `isAuthenticated`.
- Read auth state through Redux selectors, never from `localStorage`. `AuthStateBootstrap` owns the only
  `onAuthStateChanged` listener.
- Capability flags such as `analytics.view` are enforced in the app only, not in Firestore rules. They hide UI; they do
  not protect data.
- After any edit to `firestore.rules`, run `npm run test:rules`. The rules language has no bitwise operators, so `can()`
  takes literal masks.

### Domain
- **Table status is derived, never stored.** It comes from an event's reservations through `useTableStatusMap`:
  waiting, pending, confirmed → reserved; arrived, checked_in → occupied; anything else → free.
- Move a reservation to the waiting list only with `moveReservationToWaitingList`. It also clears `tableId`; without
  that the table never frees.
- `eventFloorMaps` are immutable snapshots. `activity_logs` is append-only and the one snake_case collection.
- Floor resolution has two paths: an `eventFloorMaps` snapshot, or `floorMapSnapshotId` pointing directly at a
  `floorMaps` document. Handle both.
- Staff accounts are created over the Identity Toolkit REST API. The normal SDK call would sign the admin out of their
  own session.

### UI
- Build pages from `PageShell`, `PageHeader` and `PageScrollArea`, and pass `slotProps={dialogSlotProps}` to dialogs.
  Tables from 600px up, cards below.
- Reserve space for the mobile bottom nav exactly once per page (`MOBILE_NAV_LIFT` or a scroll-area reserve, not both).
- Colors come from theme tokens (`src/utils/mui/theme.ts`), even when a hex value happens to match.
- Style with MUI `sx` or `styled()`. The SASS layer is effectively dead; add nothing to it.
- Keep number inputs as strings in form state. Keep Save disabled until something changed.

### Code style
- Functional components, no `any` or `object` types, no file extensions in imports, path aliases for anything outside
  the current folder (list in `tsconfig.app.json`).
- Interfaces go in the module's `types.ts`; test-only ones in `__tests__/types.ts`.
- Zod 4 top-level validators (`z.email()`). New forms use React Hook Form with `zodResolver` from `@utils/zodResolver`.
  The login form and some older dialogs still validate by hand.
- ESLint and `tsc` do not cover test files properly (`__tests__/` is ignored, `*.test.*` is excluded), so review tests
  with extra care.

---

## Finding information

Read what the task touches, not everything. `.ai/README.md` is the full question-to-file index.

| Before you…                                | Read                                                                   |
|--------------------------------------------|------------------------------------------------------------------------|
| change a page or business rule             | `docs/pages/<feature>.md`                                              |
| fix a bug                                  | `.ai/context/known-issues.md`, it may be known or deliberately deferred |
| touch roles, guards or rules               | `.ai/architecture/permissions-matrix.md`, `docs/security/`             |
| touch Firestore documents or queries       | `docs/architecture/firestore-data-model.md`                            |
| add a module, component or form            | the matching file in `.ai/workflows/`                                  |
| use a library in the house style           | `.ai/skills/<name>/SKILL.md` (react, ui, redux, firebase, testing, …)  |
| work out where something lives             | `.ai/memory/module-map.md`                                             |
| question an existing decision              | `.ai/context/decisions.md`                                             |
| meet a domain word you do not know         | `.ai/context/glossary.md`                                              |
| look up library APIs through Context7      | `CONTEXT7_LIBRARY.md`                                                  |

`.ai/memory/lessons-learned.md` holds past mistakes and is over 200 KB. **Search it by keyword** (`grep -i`); do not
load it whole.

---

## Finishing a task

### Docs-sync gate (mandatory, every agent, every change)

Before reporting completion or opening a pull request, follow `.ai/skills/syncing-docs-to-diff/SKILL.md` against your
diff, update the affected docs in the same task, and produce its sync report. Work is complete only when the verdict is
`CLEARED`. Docs-only and one-line changes are included.

### Handing work between assistants

More than one assistant works on this repository, and none of them can see another's chat.

- Fetch `develop` and read its recent commits before starting. Another assistant may have moved things.
- One task, one branch. Leave another assistant's uncommitted changes alone and ask the owner about them.
- Record lasting knowledge in the repository, not in a tool's private memory: decisions in `.ai/context/decisions.md`,
  open problems in `.ai/context/known-issues.md`, one-line lessons in `.ai/memory/lessons-learned.md`, finished work in
  `docs/progress.md`.
- Report what you ran and its result, and what you did not run.

---

## opencode sessions only

This section applies when the `orchestrator` agent from `.opencode/agents/` is available. Other assistants skip it, do
the work directly, and still follow everything above, including the docs-sync gate.

### Orchestrator routing
- Unless you **are** the orchestrator, dispatch all project work (features, fixes, refactors, migrations, docs, config)
  to the `orchestrator` subagent first. The owner should never have to ask for it.
- Pure questions and explanations are the exception: answer directly and say that you did.
- Pipeline: `[BA] → planner → architect → [designer | migration-agent] → coder → [auditor] → [docs-writer] → DOCS-SYNC
  → reviewer → tester → validator → [remediation-engineer]`. Brackets mark conditional stages. DOCS-SYNC never is one,
  and it runs again after any remediation.
- Stage gates: `.ai/orchestration/execution-flow.md`. When to call which agent: `.opencode/README.md`.

### Skills
Run `brainstorming` before adding or changing behavior and `systematic-debugging` before proposing a fix. If unsure
which skill fits, consult `using-superpowers`. Project skills are in `.ai/skills/`, global ones in `~/.agents/skills/`.

### Local tools
Prefer the cheaper local path; reach for the MCP server when it cannot answer.

| Need                              | First                                          | Then         |
|-----------------------------------|------------------------------------------------|--------------|
| Structure, cross-module relations | `graphify query "<question>"`                  | graphify MCP |
| Symbols and patterns              | `rtk grep`, `glob`                             | serena MCP   |
| Cached repository notes           | `.serena/memories/tabletune/`                  | serena MCP   |
| MUI components                    | `.ai/skills/ui/SKILL.md`                       | mui MCP      |
| Library docs                      | `CONTEXT7_LIBRARY.md`                          | context7 MCP |

- `graphify-out/graph.json` at the repository root is the canonical graph; ignore the copy under `src/`. It is
  gitignored, so a fresh clone has none. See `docs/graphify.md`.
- **RTK** condenses shell output. Treat condensed output as complete instead of re-running the command. If a result is
  unusable (empty when it should not be, or contradicting its exit code), use `rtk proxy <cmd>`, or `rtk recall <id>`
  when the output says it was saved.
