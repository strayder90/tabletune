# CLAUDE.md — Table Tune

Multi-tenant SaaS for hospitality venues: reservations, tables, floor plans, events, staff. Used on phones, in dark
rooms, under pressure, so favour speed, clarity and large touch targets. React single-page app; Firebase (Auth +
Firestore) is the only backend. MVP mindset: build what was asked, with no speculative abstractions.

**Mandatory for every implementation, including small fixes.** Read `.ai/rules/implementation-gate.md` before editing.
Plan performance first, prove over 90% changed-line coverage per app file and cover every changed user journey with
meaningful Playwright assertions. Reviewers require the same evidence before approval.

## Hard rules

1. **Git is the user's job.** Never run commands that change git state: `add`, `commit`, `push`, `pull`, `fetch`,
   `merge`, `rebase`, `checkout`, `switch`, `branch`, `stash`, `reset`, `restore`, `tag`. Don't open PRs or offer to.
   Read-only `git status`, `diff`, `log`, `show` and `blame` are fine. Leave finished work uncommitted.
2. **Never expose credentials.** Never open, print, copy, filter or "redact" `.env*`, private keys or service-account
   files, and never print resolved environments (`env`, `docker compose config`, `docker inspect`). Variable names are
   in `src/types/env.d.ts`; if a value matters, ask the user to check it. Never use `.env` as a source for docs, and
   write only placeholders, never real values, into any file. `.claude/hooks/block-secrets.py` enforces this for
   Claude Code and OpenCode; if it blocks you, don't work around it. It also blocks shell commands that merely mention
   `.env`, so edit such text with the Edit tool. If a secret does appear, say so at once without repeating it.
3. **Never touch live Firebase** without an explicit request: no `firebase deploy`, no migration or backfill script
   with `--apply`. Staging and production hosting share one Firebase project (`tabletuneio`), so staging uses live
   data. Use the emulators for experiments.
4. **Don't weaken checks** to get a pass: no lower thresholds, no refreshed `fallow-baselines/`, no skipped tests, no
   blanket lint disables.
5. **Ask before** adding a dependency, changing the Firestore schema, or loosening a security rule.

## Where things are

This directory is its own git repo. The parent `table-tune-docker/` is a separate repo holding only the Docker wrapper.

| Path | Contents |
|---|---|
| `src/modules/<feature>/` | Feature code: `pages/ components/ hooks/ forms/ utils/ styles/ types.ts __tests__/` |
| `src/modules/routes.tsx` | The only place routes are defined |
| `src/modules/app/` | Shared UI: page shell, header, spinner, dialogs, banners, table |
| `src/services/` | All Firestore access |
| `src/hooks/` | TanStack Query hooks over the services, `queryKeys.ts`, permission and active-venue hooks |
| `src/redux/` | Client state only: `authentication`, `venue` (persisted); `events`, `reservations` (active tab) |
| `src/types/firestore.ts` | Domain entities and their `Create*Input` / `Update*Input` types |
| `src/utils/` | Pure helpers: `permission`, `date-utils`, `venue-time`, `zodResolver`, `mui/theme.ts`, `layout/constants` |
| `src/testing/` | Vitest setup and permission-gate doubles |
| `.config/firebase/` | `firestore.rules`, `firestore.indexes.json`, disabled Cloud Function |
| `scripts/` | Migrations, emulator seed, `rules-tests/`, docs drift checker, `ci/` (quality report) |
| `e2e/` | Playwright browser tests |

Modules: `administration`, `analytics`, `app`, `authorization` (login and all guards), `dashboard` (also navigation), `events`,
`floorEditor` (Konva canvas), `floors` (floor-map list), `permissions` (roles), `reservations` (event-based, plus
`schedule/` for day-to-day restaurant service), `settings`, `staff`, `tables`, `venues` (also onboarding).

Aliases: `@modules/* @redux/* @utils/* @assets/* @appComponents/* @constants` and `@/*` for everything else in `src/`.

## Commands

Run checks **inside the app container**. The host's `node_modules` can be stale or root-owned, which produces false
errors such as an unresolved `lucide-react` or `EACCES .vite-temp`.

```bash
docker compose -f compose.emulators.yml up --build -d   # local app :5174 + Auth/Firestore emulators + demo data
docker exec -w /usr/src/app tabletune-local-app-1 npm run typecheck:prod
docker exec -w /usr/src/app tabletune-local-app-1 npm run lint                      # zero warnings allowed
docker exec -w /usr/src/app tabletune-local-app-1 npx vitest run src/modules/events # targeted tests
docker exec -w /usr/src/app tabletune-local-app-1 npm run test:ci                   # full suite
npm run quality:dupes:ci   # duplication gate; works on the host
npm run docs:drift         # stale constants in docs; works on the host
npm run check:changes      # all quick checks for what changed; on the host. Claude Code runs it by itself before it ends a turn
npm run test:rules         # Firestore rules; needs Java 21+ (CI uses 25)
npm run test:migrations    # after changing the phone-number migration scripts
docker compose -f compose.emulators.yml run --rm --build e2e   # browser tests in e2e/, own emulators, demo data untouched
npm run perf:desktop       # speed, on the host, own container; run nothing else meanwhile. Others: docs/performance/overview.md
```

- The parent compose file runs a second container, `react_app`, on :5173 using the real `.env`; treat its data as live.
  If only that one is running, use its name in `docker exec`. Check with `docker ps`.
- `npm test` is watch mode in a terminal; use `npx vitest run`.
- Demo login and emulator reset: `docs/pages/local-emulators.md`.

## Clean code

Applies to every change. Details and examples: `.ai/rules/design-patterns.md`.

- **Look before you write.** Search `src/utils`, `src/hooks`, `modules/app/components` and the feature's own folder for a
  function, hook or component that already does it. Extend that one instead of adding a near copy.
- **Never paste a block twice.** Logic that decides something (a date, a status, a permission, a price) has one home from
  the start. Layout and glue code move to a shared function or component on the second real use.
- **One job each (SOLID).** A component shows, a hook coordinates, a service reads and writes, a util calculates. Give a
  function one reason to change and only the props or arguments it needs.
- **Split when it helps the reader:** a component near 300 lines, a function you have to scroll through, or a part with
  its own state. Don't split a short, clear function only to make it shorter.
- **Name things after what they mean**, prefer early returns to nesting, and keep calculations in pure functions.
- **Use a design pattern when the problem has its shape**, not to show one. No abstraction for a need that doesn't exist
  yet: MVP first still wins.
- **Leave no leftovers.** Remove the imports, exports, files and branches your change made useless. Report unrelated dead
  code instead of removing it.
- After a change run `npx fallow dupes` and `npx fallow dead-code` in the container and clean up what you added. "Unused
  export" can still mean "used in its own file", so check before deleting.

## Architecture

```
page → component → hook (src/hooks) → service (src/services) → Firestore
login/logout: component → hook → thunk → authorization/services/authService → Firebase Auth
```

- **Server state lives only in TanStack Query.** Never put Firestore data in Redux. Redux is for auth, the selected
  venue, onboarding progress and UI tabs. Form state belongs in React Hook Form, local toggles in `useState`.
- **Firebase SDK imports belong in services only**, never in components, pages or hooks. New Firestore services go in
  `src/services/`, not inside a module. (`utils/react-query/useFirestore*.ts` are old examples; don't copy them.)
- **Module boundaries.** Prefer shared layers (`src/hooks`, `src/utils`, `app/`). Existing cross-module imports are
  sanctioned cases: navigation from `dashboard`, `Can` from `authorization`, floor rendering from `floorEditor`, and
  some shared dialogs. Reuse those, but check `.ai/rules/module-rules.md` and record any new one there.
- `src/utils` must not import from `@modules` or `@redux`. Lint enforces all these borders (`eslint.boundaries.mjs`).
- **Reservations, tables, floor maps, events and the own organization are live.** Their hooks use `useLiveQuery` (`hooks/liveQuery.ts`) with a `get*` and
  a matching `watch*` service function. Never poll and never call `onSnapshot` outside `services/liveReads.ts`. Guests, users,
  roles, venues and analytics are read once. A form open on live data must keep what the user has typed.

### Services and hooks

Copy the pattern in `src/services/venues.ts` and `src/hooks/venues.hooks.ts`.

- Wrap errors with `mapToFirestoreServiceError(error, 'Failed to …')`, and plain writes with `confirmWrite` (`services/timedReads.ts`). For reads, use `readFormattedDocument(s)` or
  `readFirstFormattedDocument` from `services/formattedReads.ts`; a missing document returns `null`.
- Never import `getDoc` or `getDocs` from the SDK: `services/timedReads.ts` has the same functions with a time limit, so a
  dead connection ends in an error with Retry instead of an endless spinner. ESLint rejects the SDK ones.
- Timestamps become ISO strings at the service boundary. Add a new timestamp field to `DATE_FIELDS` in
  `utils/date-utils.ts`, or it will leak through as a Firestore `Timestamp`.
- Writes set `createdAt` / `updatedAt` with `serverTimestamp()`.
- Hooks have explicit result types, `enabled: !!id`, keys from `hooks/queryKeys.ts` (extend that file), and invalidate
  the affected keys on success.
- A **disabled** query reports `isLoading: false` with `data: undefined`. That is unresolved, not empty: check that the
  read has settled before redirecting, clearing state or showing an empty view.

### Tenancy and permissions

- `organizationId` is the tenant key; venue data also has `venueId`. List queries on org-scoped collections **must**
  filter by `organizationId` or the rules deny them. (`tables` has only `venueId`; copy the existing queries.)
- Take the venue and org together from `useActiveVenue()`. Never pair ids from different sources.
- `users.role` is `super_admin | venue_owner | manager | hostess | staff`; the first two bypass role checks. Others get
  a role document via `roleId`, with CRUD bitmasks (READ 1, CREATE 2, UPDATE 4, DELETE 8) and capability flags.
- Gate a route with `PermissionGuard`, a control with `Can` or `usePermissionGate()`, a nav entry with its `gate`.
  Don't hand-roll role comparisons. Gates **fail closed**; unauthorized controls are **hidden**, not disabled.
- The UI is not the security boundary, `firestore.rules` is. A new collection or write path needs rules, a test in
  `scripts/rules-tests/`, and any composite index. The app must never offer an action the rules refuse.
- Keep the guard order in `routes.tsx`: `AuthorizationGuard` → `OrganizationLockGuard` → `OnboardingGuard`/`DashboardGuard` →
  `PermissionGuard`. Guards check `authInitialized` before `isAuthenticated`. State that decides a redirect must be persisted,
  except the login: Firebase alone decides it, and the saved hint (`readSignInHint()`) only chooses what to load.
- An organization is locked after its free trial and while paused (`useOrganizationLock()`, `isOrgOpen()` in the rules). Every
  new write rule for a team needs `can()` or `isOrgOpen()`, and a line in `organization-lock-rules.test.mjs`.

### Domain rules that are easy to break

- **Table status is derived, never stored.** Use `useTableStatusMap()`. Table documents hold layout only.
- **Reservation writes go through `writeReservationAtomically`** (via `services/reservations.ts`). It maintains
  `reservationTableLocks` to prevent double booking. Never write to `reservations` directly.
- **A saved booking shows at once,** without waiting for the listener: every mutation that changes one runs inside `showingSaved`
  (`hooks/showingSaved.ts`), and every live query that shows bookings names its `bookings` scope.
- **Two reservation kinds share one collection:** event bookings (`eventId`, `date`, `time`) and restaurant bookings
  (`bookingType: 'service'`, `serviceDate`, `startsAt`). Handle or exclude both deliberately.
- One venue can be a restaurant by day and an event by night on **one floor**: both kinds block the same tables.
  Day-to-day guests who do not check in lose their table after 1 hour and read as Waiting (`withoutUnclaimedTable()`); event guests
  keep theirs from their arrival time until the venue closes (`getTableRelease()`). A confirmed event
  runs by its own times (`utils/operations.ts`), never by a flag; the tabs follow the clock (`useOperationsTab()`).
- An event uses the live floor: `floorMapSnapshotId` holds the floor map's id. `eventFloorMaps` are immutable copies that
  only older events have; the app makes no new ones.
- Draft events are filtered by surface and event permission. Use `useEventVisibility()` and `utils/eventVisibility.ts`.
- Service dates are in the venue's time zone and may cross midnight. "Today" on
  a restaurant page is `getCurrentWorkDate()`: the working day until closing. Use `utils/venue-time.ts`, not raw `Date` maths.

## UI

- Support both themes. Use palette tokens from `utils/mui/theme.ts` and avoid hardcoded colours. Style with `sx`, or `styled()`
  in `styles/*.styles.ts` when reused. There is no SASS.
- Build pages from `PageShell` + `PageHeader` + `PageScrollArea`. `DashboardLayout` draws the bottom nav for all of them; a page
  never does. Reserve space for it once, through `PageScrollArea` or `MOBILE_NAV_LIFT`, never both.
- Mobile first: tables on larger screens, **cards on mobile**, touch targets ≥ 44px, no horizontal scroll from 320px.
  For the exact switch point (`sm` or `md`), match the neighbouring page.
- **Errors:** follow `.ai/skills/error-handling/SKILL.md` for anything new that can fail. Pages use `toLoadError` with `ErrorState`, forms `toShownError` with
  `ErrorBanner`. Never show `error.message` of Firebase, never draw missing data as empty or zero, never repeat an unconfirmed new save.
- Every data view handles loading, error with retry, empty and success. Page loading is the same header plus
  `<LoadingSpinner />`; no skeletons. Submitting dialogs show a top `LinearProgress`.
- Reuse `ConfirmDialog`, `ConfirmDeleteDialog`, `ConfirmDialogShell`, `AppDialog`, `SearchInput` (`ExpandingSearch` where room is short), `StatusPill`, `InfoTooltip`,
  `PageLoadError` and `dialogSlotProps` before writing new ones.
- **Every form dialog uses the same parts:** `FormDialog` (frame, header, scrolling), `FormField` (icon and label above the
  input), `FormSection` (panel, optionally an accordion), `FormSwitch` and `EntityFormActions`. Copy `CreateVenueDialog`.
- **Every read-only details dialog uses** `DetailsDialog`, `DetailSection` and `DetailRow`. Copy `StaffDetailsModal`.
- **Every table is `DataTable`**: describe the columns (`label`, `render`, `Icon`, `from` for the smallest screen that shows it)
  and leave the look to it; never build one from MUI's table parts. `ListPagination` goes under a list. Copy `StaffTable`.
- **Every list card uses** `CardFrame`, `CardMeta` and `CardMenu`. Copy `ReservationCard`.
- **Every alert or banner is `AppBanner`** (`app/components/AppBanner.tsx`, `severity` error, success, warning or info), or
  one built on it: `ErrorBanner`, `SuccessBanner`, `PageInfoBanner`. This is mandatory, also inside a `Snackbar` or dialog.
  Never use MUI's `Alert` or restyle a banner locally; ESLint rejects the import.
- **Most dialogs are routes** (`/venues/add`, `/venues/:venueId/edit`). For a new one, add the route, add its path to
  `DIALOG_PATHS` in `RouteHistoryProvider.tsx`, and close it with `useCloseRouteDialog(fallback)`.
- MUI 9: `<Grid size={{xs: 12, md: 6}}>`, not `<Grid item>`; `slotProps`, not `PaperProps`.

### Forms

- React Hook Form + Zod 4, with `zodResolver` from `@utils/zodResolver` (`@hookform/resolvers` is not installed).
- Validate on submit and set `noValidate`; don't add `onBlur` validation. Server errors go in an `ErrorBanner`.
- In edit mode, Save stays disabled until something changes.
- Keep a dialog's `open` separate from its edited entity, and don't clear the entity on close, or the title flashes to
  "Create" during the exit animation.
- Keep number inputs as strings and parse on submit.

## Code style

- TypeScript strict. No `any`, `object` or `@ts-ignore`. Use `import type`. Shared types go in the module's `types.ts`,
  domain types in `src/types/firestore.ts`.
- Components are `function` declarations with a default export; no `React.FC`. Hooks go in `.ts` files.
- **All imports go at the very top of the file**, before any other code. In tests that means above `vi.mock` and
  `vi.hoisted` too: Vitest runs those first wherever they stand.
- Use aliases rather than `../`, without file extensions. Import groups are separated by a blank line: external, then
  internal, then relative.
- 4-space indent, single quotes (JSX too), `{a, b}` without inner spaces, trailing commas in multiline literals but not
  in function arguments, and a blank line before `return`, `if`, `for` and `try`. ESLint enforces most of this.
- Import icons one by one: `import Close from '@mui/icons-material/Close'`. ESLint rejects the package itself.
- No `console.*`. Comment only to explain why.
- Aim for components under 300 lines; several older pages exceed this, so don't grow them without reason.

## Tests

**Only write tests that make sense.** Read `.ai/rules/testing-rules.md` before adding or changing one. In short:

- Vitest + React Testing Library + `jest-dom`. Vitest has a Jest-style API; don't add Jest.
- Test behaviour that a user or caller would notice breaking: business logic, permissions and guards, validation,
  services, hooks with logic, user flows, and conditional loading/error/empty states.
- **Don't** test styling, static text, constants, plain presentational components, library behaviour or your own mocks,
  and don't repeat at one level what another already proves. If nothing is worth testing, say so in one line.
- Every bug fix gets a regression test that fails without the fix.
- Follow `.ai/rules/implementation-gate.md` for Playwright and coverage. `check:changes` alone cannot verify them.
- Many older tests break these rules; don't copy them, and don't delete them without asking.

Mechanics:

- **Write `test(...)`, never `it(...)`**, including `test.each` and `test.skipIf`. Import `describe`, `test`, `expect`, `vi` and the
  rest from `vitest`; don't rely on globals.
- Tests are type-checked by `typecheck:prod` and the build, like app code. Give fixtures every required field instead of
  casting them.
- Put tests in the `__tests__/` directory the surrounding code already uses; layouts vary by module.
- Mock at the boundary: the SDK in service tests, services in hook tests, hooks in component tests. Declare shared mocks
  with `vi.hoisted`, and use `vi.resetAllMocks()` when tests set their own implementations.
- Use `createPermissionGate` / `createDenyAllGate` / `createRoleGate` from `@/testing/permissionGate`, and `createWrapper`
  from `src/hooks/__tests__/testUtils.ts`.
- Use `fireEvent`; `@testing-library/user-event` is not installed.
- `src/testing/setup.ts` replaces `@/firebase/firebase`, so no test can reach Firebase. What only the rules or a real
  transaction decides goes in a `*.emulator.test.ts` suite.
- Browser tests import `test` from `e2e/restaurant.ts`, which has ready-made people, data and steps (`testing` skill).
- Derive fixture dates from `Date.now()`, never fixed calendar dates.
- `matchMedia` is mocked to mobile, and hidden responsive copies stay in the DOM, so scope queries with `within()` or
  test ids.

## Workflow

1. **Understand.** Read the feature's `docs/pages/<feature>.md` and a similar existing implementation. For structural
   questions, try `graphify query "<question>"`, then confirm in source, as the graph can lag.
2. **Plan.** For new features, schema, permission or multi-module work, agree the approach with the user first. For
   bugs, find the root cause before changing anything.
3. **Implement** the smallest change that fits existing patterns: types → service → query keys and hook → component or
   page → route, guard and nav gate → rules and indexes. Skip what doesn't apply.
4. **Verify.** Always run typecheck, lint and the affected tests (`check:changes` does these). Run the full suite for shared code, routing, auth or
   store changes, `quality:dupes:ci` after code changes, `test:rules` for rules, and the browser specs of a flow you
   changed. Check UI changes at mobile and desktop widths when a browser is available.
5. **Sync docs in the same task.** Update docs that describe what changed, using
   `.ai/skills/syncing-docs-to-diff/SKILL.md` to find them, then run `docs:drift`. If none apply, say so.
6. **Report** what changed, which checks ran with their results, and anything unverified. Then stop; the user commits.

## Skills and agents

- Skills load when a task matches: `ui`, `forms`, `data-firestore`, `permissions`, `floor-editor`, `testing`, `debugging`,
  `syncing-docs-to-diff`, `replicating-native-mobile-filters`, `performance`, `error-handling`. The source is `.ai/skills/`; `.claude/skills/` only links
  to it.
- `security-reviewer` agent: run it on changes to login, guards, roles, `firestore.rules`, tenant filters or migrations.
- `docs-sync` agent: use it for step 5 when a change affects behaviour described in larger docs. For a small doc fix,
  edit directly.
- Large pages: search for the section instead of reading the whole file. `docs/archive/` is history, not a source.

## Reference docs — read on demand

| Need | Read |
|---|---|
| Feature behaviour and business rules | `docs/pages/<feature>.md` |
| Data model | `src/types/firestore.ts`, `docs/architecture/firestore-data-model.md` |
| Roles and permissions | `docs/pages/permissions.md`, `.ai/architecture/permissions-matrix.md` |
| UI patterns, responsive rules | `.ai/context/component-architecture.md`, `.ai/context/responsive-strategy.md` |
| Restaurant schedule and floor | `docs/pages/restaurant-schedule.md` |
| Canvas and floor editor | `docs/pages/floor-canvas.md` |
| Error codes, retries, what support sees | `docs/engineering/error-handling.md` |
| Past mistakes | search `.ai/memory/lessons/` by keyword; don't read whole files |
| Known bugs, decisions | `.ai/context/known-issues.md`, `.ai/context/decisions.md` |
| How fast it is, limits, what to speed up next | `docs/performance/overview.md`, `.ai/rules/performance-rules.md` |
| Infrastructure, backend, data model, operations | `docs/codebase/README.md` |
| Anything else | `.ai/README.md` (question → file) |
| Phases and open work | `docs/roadmap.md`, `TODO.md` |

**When sources disagree: code and config win, then this file, then `docs/`, then `.ai/`.** Some older docs are stale,
including library versions, service and test counts, services inside modules, `userEvent`, `onBlur` validation and
coverage targets. Fix a stale claim when your task touches it; otherwise mention it.

`AGENTS.md`, `opencode.json` and `.opencode/` configure **OpenCode**. Their orchestrator routing, agent pipeline and RTK
instructions don't apply to Claude Code: do the work directly and keep the quality bar above.
