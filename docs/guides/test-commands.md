# Test Commands

## Purpose
Lists the npm scripts used to run tests, coverage, lint, and type checks. Audience: developers running local or CI verification.

## Mandatory implementation checks

After final app edits run `docker exec -w /usr/src/app tabletune-local-app-1 npm run test:coverage -- --run`
then `npm run check:coverage` on the host. A cached report can miss test changes. Local Vitest alone can miss paths
covered only by emulator tests. CI joins the Vitest and emulator shards and compares the PR diff against its base.
The whole-app floor stays at 90%. Every instrumented file must exceed 90% on its changed executable lines.
A missing record fails. A change with no executable lines is N/A. A CI run without a comparison commit cannot
establish changed-line coverage.

For every changed user journey, run the matching Playwright spec with local emulators. Map the journey to the
test and its observable outcome. Browser coverage is assessed by journey in review. Vitest measures code execution.
See [mandatory implementation checks](../../.ai/rules/implementation-gate.md).

## Overview
All commands are defined in the root `package.json`. Vitest drives unit and component tests, the rules script drives Firestore emulator suites, the migration script runs Node tests for operator scripts, and separate scripts enforce lint, type safety, and documentation drift.

| Script | Verbatim command | Purpose |
|---|---|---|
| `test` | `vitest` | Unit and component tests, watch in TTY |
| `test:ci` | `vitest --run --maxWorkers=2` | Run the full Vitest suite |
| `test:ci:part` | `COVERAGE_PART=1 vitest --run --maxWorkers=100%` | Part of the suite with coverage, for example `-- --shard=1/6` |
| `test:ci:merge` | `vitest --merge-reports --coverage` | Join the parts in `.vitest/blob` and check the 90% limit |
| `test:ci:scripts` | `node --test scripts/ci/__tests__/*.test.mjs scripts/ai/__tests__/*.test.mjs` | Tests for the CI scripts, the import borders and the AI checks |
| `test:e2e` | `tsc -p e2e && npm run test:e2e:build && E2E_BUILT=true firebase emulators:exec --config firebase.emulators.json --project demo-tabletune --only auth,firestore "playwright test $E2E_ARGS"` | The built app in a real browser against local emulators. `E2E_ARGS` goes to Playwright |
| `test:e2e:build` | `VITE_USE_FIREBASE_EMULATORS=true NODE_ENV=development vite build --mode development --logLevel warn --outDir node_modules/.cache/e2e-app` | The app as `test:e2e` uses it: bundled, but still a development build, the only kind that accepts emulators |
| `test:coverage` | `vitest --coverage` | Coverage run |
| `check:coverage` | `node scripts/ai/check-coverage.mjs` | Check changed lines against HEAD, including untracked sources |
| `test:watch` | `vitest --watch` | Explicit watch mode |
| `test:rules` | `firebase emulators:exec --project demo-tabletune --only firestore "node scripts/rules-tests/users-rules.test.mjs && node scripts/rules-tests/roles-rules.test.mjs && node scripts/rules-tests/permissions-rules.test.mjs && node scripts/rules-tests/resource-permissions-rules.test.mjs && node scripts/rules-tests/venue-schedule-rules.test.mjs && vitest run --config vitest.emulator.config.ts"` | Five rule suites, then the service tests against the emulator |
| `test:migrations` | `node --test --experimental-test-coverage --test-coverage-include='scripts/*phone-number*.mjs' --test-coverage-lines=90 --test-coverage-functions=90 --test-coverage-branches=90 scripts/__tests__/*.test.mjs` | Node tests for operator migration scripts and their shared helper |
| `lint` | `eslint . --ext .js --ext .jsx --ext .ts --ext .tsx --report-unused-disable-directives --max-warnings 0` | Zero-warning lint gate |
| `lint-fix` | `eslint . --ext .js --ext .jsx --ext .ts --ext .tsx --fix` | Auto-fix lint issues |
| `typecheck:prod` | `tsc -p tsconfig.json --noEmit` | Typecheck of the app and its tests |
| `docs:drift` | `node scripts/docs-drift.mjs` | Detect stale numeric claims in docs |
| `check:changes` | `node scripts/ai/check-changes.mjs` | Everything that is quick, for what changed since the last commit. Needs the app container. See [AI harness](ai-harness.md) |
| `check:ai-setup` | `node scripts/ai/check-setup.mjs` | Skills that cannot be loaded, and instructions that name a missing file. `-- --fix` repairs the links |
| `quality:dead-code:ci` | `fallow dead-code --baseline scripts/ci/dead-code-baseline.json --fail-on-issues` | Fail on unused code outside the committed list |
| `check:download` | `node scripts/ci/download-size.mjs` | Whether customers download clearly more than agreed. Needs `npm run build -- --manifest` first. See [Budgets](../performance/budgets.md#on-every-pull-request) |
| `quality:dupes` | `fallow dupes` | Report code duplication across the project |
| `quality:dupes:ci` | `fallow dupes --baseline fallow-baselines/dupes.json --fail-on-issues` | Fail on clone groups outside the committed baseline |

## Architecture
`test`, `test:coverage`, and `test:watch` read `vitest.config.ts`. `test:rules` starts the emulator through `firebase-tools`, runs the `@firebase/rules-unit-testing` suites with Node, then the `*.emulator.test.ts` suites with Vitest. `test:migrations` uses Node's built-in test runner and coverage for `scripts/__tests__/*.test.mjs`. Lint uses the flat ESLint 9 configuration in `eslint.config.mjs`, and the zero-warning flag makes any warning fail the gate. `typecheck:prod` checks the app code and the tests with the same strict settings.

## Implementation Details
Related build commands are `build` (`tsc -b && vite build`) and `prebuild`/`prestart`, both of which run `scripts/generate-build-info.mjs`. `test:rules` and `test:e2e` start their own emulators, so they need Java 21 or newer and free ports (8080, and 9099 for `test:e2e`): stop the [local stack](../pages/local-emulators.md) first, or use Docker as described below.

## Source Code References
- `package.json` — script definitions.
- `vitest.config.ts` — configuration used by test scripts.
- `vitest.emulator.config.ts` — service tests that need the Firestore emulator.
- `playwright.config.ts`, `e2e/` — browser tests.
- `vitest.audit.config.mjs` — audit-only configuration without coverage thresholds.
- `eslint.config.mjs` — flat lint configuration.
- `scripts/docs-drift.mjs` — documentation drift checker.
- `scripts/__tests__/phone-number-migration-helpers.test.mjs` — operator migration planner/CLI tests.

## Dependencies and Relationships
Script behaviour depends on configuration in [Test Architecture](../pages/testing.md). Threshold interpretation is in [Coverage and Quality](../pages/testing.md). The rule suites invoked by `test:rules` are described in [Integration Testing](../pages/testing.md). Adjacent hub: [API and Integrations Overview](../codebase/04-backend/service-layer.md).

## End-to-end tests

```bash
docker compose -f compose.emulators.yml run --rm --build e2e
```

This runs the tests with emulators and a browser of their own, also while the local stack is running. Its demo data stays as it
is. The `e2e` service mounts `email-templates/` read-only so the mobile password email test renders the actual HTML with
test values in Chromium. Email clients can handle viewport sizing differently.

The report and traces of failed tests are in `.playwright/`. In CI the same tests run in four parts at
the same time. To run only some of them, name the spec or any other Playwright option:

```bash
docker compose -f compose.emulators.yml run --rm --build -e E2E_ARGS=booking e2e
```

The app is built once before the tests, because the development server sends every page as hundreds of files. The visual UI does
use that server, so it follows changes in `src/`.

To watch the tests in Playwright's visual UI, start the `playwright-ui` service of the parent `table-tune-docker` Compose file
(container `playwright_ui`). Its log links to the UI, [localhost:8123](http://localhost:8123), and to the report of the last run
of the command above, [localhost:9323](http://localhost:9323); runs in the UI do not change that report. Keep the UI open in one tab: a second one can interrupt a run. The container has
emulators of its own (`scripts/start-playwright-ui.sh`). A plain `docker compose up` does not start it. After a dependency
change, rebuild it from the parent directory with `docker compose up -d --build playwright-ui`.

Every test opens a restaurant of its own, so tests can run side by side and in any order. Its time zone is chosen so that it is
about noon there, whatever the time of the run. Import `test` and `expect` from `e2e/restaurant.ts`, never from Playwright:

| Fixture | Gives the test |
|---|---|
| `restaurant` | An owner with a venue, a floor and one table. `addMember`, `addVenue`, `addTable`, `addEvent` and `book` prepare more; `stored(collection)` reads what the app saved |
| `competitor` | A second customer, to prove that nothing crosses over |
| `newcomer` | An owner who has only just signed up |
| `secondDevice` | A page in another browser, for a second person at the same time |

`e2e/organization.ts` writes this data to the emulators and deletes it after the test. The browser may only reach this machine;
requests to any other address, such as web fonts, are blocked.

After a login or a change of venue, use `signIn`, `signInMember`, `chooseVenue` or `arriveAtWork` before opening another page. They
wait until the browser has saved the login; a test that is faster than that has to log in again.

| Spec | Covers |
|---|---|
| `login`, `access`, `roles`, `tenants` | Login, logout, accounts turned off, what each role may do, separation of customers and venues |
| `onboarding`, `venues`, `staff`, `floors`, `floor-editor` | Setting up and changing a restaurant |
| `booking`, `reservations`, `schedule`, `events`, `event-bookings` | Daily work and events, including double bookings |
| `instant-tables` | A table shows a saved change at once, on a computer and a phone, while the reports of the database are held back (`e2e/table-status.ts`) |
| `settings`, `analytics`, `phone`, `connection` | Profile and password, reports, phone layout, lost connection |
| `same-moment` | Two people who save, delete or change the same booking at the same moment, rights that end while a form is open, a returning guest, and logging out in another tab |
| `floor-changes` | Changes in the floor editor that are not saved yet, cannot be saved or are thrown away |
| `phone-management` | The scheduler, the team, events, reports and the floor in use, managed from a phone |
| `live` | A colleague sees a new booking or a changed floor at once |
| `availability` | No table looks free while the event or its bookings are missing, Retry brings them back, and years of old events stay out of today's pages |
| `slow-start` | Tapping on, changing the venue and logging out while the bookings are still on their way, a first visit over slow 4G, a start without a connection, and no code of other pages before the bookings |

Find elements by role and name first. Use a `data-testid` where a name is missing or not unique, such as `event-card`,
`reservation-card`, `table-count-available` and the menu entries (`reservations-nav-link`).

A test named `KNOWN DEFECT: …` describes what the app should do and does not do yet. It is marked with `test.fails` (Vitest) or
`test.fail()` (Playwright), so it breaks as soon as the defect is repaired. Remove the mark then. The open ones are listed in the
[test hardening report](test-hardening-report.md#g-application-bugs).

## Workflow tests

The `*Workflow.test.tsx` suites open the real app at an address: routes, guards, pages, hooks and services. Only Firebase is
replaced, by stand-ins in `src/testing/`. Use them for a flow that crosses several parts of the app and needs a refusal, a late
answer or a colleague that a browser test cannot arrange easily. Everything the security rules decide still needs the emulator.

| Helper | Gives the test |
|---|---|
| `openApp.tsx` | `openApp(path, {as, venue})` with `settle`, `go` and `location`; `seedOrganization` and `savePerson` for the data. `withSession: true` lets the login decide who is there |
| `fakeFirestore.ts`, `firestoreStandIn.ts` | A database in memory. `refuseSaves` and `refuseReads` make it refuse, `colleague.save` changes something from another device |
| `authStandIn.ts` | The logins of Firebase in memory: wrong passwords, accounts that are off, a session that ends |
| `FloorCanvasStandIn.tsx` | A floor whose tables are buttons, for pages that only need to know which one was tapped |
| `settled.ts` | Waits for what a form still does by itself after the last step, so that React has nothing left to update when the test ends |

`src/services/__tests__/colleagues.emulator.test.ts` is the place for people who act at the same moment: `as('hana', () => …)` runs
any service with the connection, and so the rights, of that person.

## Important Considerations

Fallow checks JavaScript and TypeScript duplication with the default mild mode, a minimum of 50 tokens and 5 lines, and symlinks ignored. Test files and hidden directories such as `.ai` are excluded by default. Run `npm run quality:dupes` to inspect the full backlog and `npm run quality:dupes:ci` to reproduce the CI gate. The [duplication workflow](../../.github/workflows/firebase-hosting-merge.yml) also rejects baseline growth on pull requests. Existing groups are recorded in `fallow-baselines/dupes.json`. Review baseline changes explicitly and avoid refreshing it to hide new duplication. After removing existing clones, refresh the baseline deliberately with `npx fallow dupes --save-baseline fallow-baselines/dupes.json` and inspect the diff. Detection is token-based, so review each reported group before extracting shared code. The unused code of 30 December 2026 is recorded the same way in `scripts/ci/dead-code-baseline.json`; delete entries when you delete the code, never add any. See [Fallow’s duplication guide](https://fallow.tools/docs/analysis/duplication/).
`lint` fails on warnings because of `--max-warnings 0`. `typecheck:prod` checks the tests as strictly as the app. The docs-only validation for this documentation effort relies on file counts, headings, source paths, links, and `npm run docs:drift`, not on source-code tests. Achieved coverage is not asserted by any command here without running `test:coverage`.

## Related Documentation
- [Section hub](../pages/testing.md) and [Getting started guide](setup.md).
- [Project documentation index](../index.md).
- [Root agent instructions](../../AGENTS.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Test, coverage, migration-script, lint, typecheck, and drift commands with verbatim definitions.
> **Verified against:** `package.json`, `vitest.config.ts`, `playwright.config.ts`, `scripts/docs-drift.mjs`
> **Not covered / gaps:** None noted.
