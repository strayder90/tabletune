# Testing Strategy

## CI application checks

The [CI workflow](../../.github/workflows/firebase-hosting-merge.yml) runs the Vitest suite in six `Application UI tests` jobs at the same time, and the Firestore rules, booking transactions and migration scripts in `Firestore rules and scripts`. Four `End-to-end tests` jobs use the app in a real browser. `Coverage and quality report` requires at least 90% globally and over 90% of changed executable lines in each instrumented file. Playwright must cover every changed user journey. See [CI/CD pipelines](../codebase/02-infrastructure/ci-cd-pipelines.md) for all jobs and [test commands](../guides/test-commands.md) for running them.

Deployment requires every check to pass on the triggering commit. Required checks must be selected in repository settings to enforce them before merging.

## Test Framework

- **Vitest 5** with React Testing Library for component tests
- **happy-dom** as the DOM environment
- **@vitest/coverage-v8** for coverage reporting
- **Playwright** for the end-to-end tests in `e2e/`, against local Firebase emulators
- Test files run in `vmThreads`, and `src/testing/setup.ts` replaces `@/firebase/firebase` so that no test can open a connection to Firebase
- Tests are type-checked with the same strict settings as the app, through `tsconfig.json` (`npm run typecheck:prod`)

## Theme and drawer in Playwright

Run `E2E_ARGS=theme.spec.ts npm run test:e2e` to exercise the owner flow on desktop and a 390 × 844 touch phone.
The phone signs in through the login form and taps **Choose Venue**. Both cases check the centered theme switch,
the icon-only logout button, light mode after reload and navigation to Venues, switching back to dark on Dashboard,
and returning to the login screen after logout.

## Coverage

**235 test files on disk (2026-12-13, after adding the reservations route-transition suite)** — counted via `src/**/*.test.{ts,tsx}`. 239 files under `__tests__/` directories — 4 are non-test helpers (`testUtils.ts` and three `types.ts` stubs, including `src/modules/floorEditor/__tests__/types.ts`). Coverage threshold: 90% global (`vitest.config.ts`), with a separate strict threshold for changed lines in each file. What to test is defined in `.ai/rules/testing-rules.md`; the pattern lists below describe existing suites and are not a template. Test-case totals and pass counts are reported by `npm test` at runtime and are not pinned in this doc. The 2026-11-29 historical baseline reported 4505 passing tests across 231 files; 2026-12-12 added two guard suites, and 2026-12-13 added the route-transition suite plus the non-blocking guard rewrites.

## Test File Organization

Tests mirror the source module structure under `__tests__/` directories:

```
src/
├── modules/
│   ├── authorization/
│   │   └── __tests__/
│   │       ├── components/
│   │       │   └── AuthorizationGuard.test.tsx
│   │       ├── layout/
│   │       │   └── AuthorizationLayout.test.tsx
│   │       ├── pages/
│   │       │   └── AuthorizationPage.test.tsx
│   │       └── services/
│   │           ├── authService.test.ts
│   │           └── startSession.test.tsx
│   └── dashboard/
│       └── __tests__/
│           ├── components/
│           │   ├── DashboardHeader.test.tsx
│           │   ├── DashboardStatCard.test.tsx
│           │   ├── EventFloorPreview.test.tsx
│           │   ├── LiveOperationsFeedHeader.test.tsx
│           │   ├── MobileBottomNav.test.tsx
│           │   ├── NavigationDrawer.test.tsx
│           │   └── RecentActivityCard.test.tsx
│           ├── hooks/
│           │   ├── useDashboardOverview.test.tsx
│           │   └── useDrawer.test.tsx
│           ├── layout/
│           │   └── DashboardLayout.test.tsx
│           ├── pages/
│           │   ├── Dashboard.test.tsx
│           │   └── PlaceholderPage.test.tsx
│           └── utils/
│               ├── dashboardEvents.test.ts
│               └── dashboardOverview.test.ts
└── utils/
    ├── mui/
    │   └── __tests__/
    │       ├── ThemeProvider.test.tsx
    │       └── theme.test.ts
    └── react-query/
        └── __tests__/
            ├── queryClient.test.ts
            └── QueryProvider.test.tsx
```

## Test Patterns

### Service Layer Mocking (`authService.test.ts`)
- All Firebase SDK modules (`firebase/auth`, `firebase/firestore`) are fully mocked using `vi.hoisted` + `vi.mock`
- The Firebase instance (`@/firebase/firebase`) is mocked to inject fake `auth` and `db` objects
- Tests verify: successful auth operations, error mapping to `AuthorizationServiceError`, unknown error fallback, user mapping

### Component Testing
- **StatCards:** Tests exact labels/numbers/icons, one-card selection, tab click mapping, matching status borders and glows for each selected card, and no extra border/glow on unselected cards.
- **AuthorizationGuard:** Tests all 3 auth states — uninitialized (null), unauthenticated (redirect), authenticated (Outlet)
- **startSession:** A saved login never counts, the profile and the right venues are read once, the events, floor and tables of the saved venue are opened only when the signed-in person may work there, and a logout drops all data and stops the live listeners
- **AuthorizationLayout:** Verifies logo renders with correct src and Outlet placeholder
- **AuthorizationPage:** Tests field rendering, password visibility toggle, validation errors, server errors, disabled submit, redirect when authenticated, empty field submission, invalid values, and valid submission
- **Dashboard:** Tests overview section, empty state when no active event, stat cards + recent activity card + floor preview when an active event exists, two-column desktop grid layout, header row with active-event-gated feed heading (dual responsive instances, hidden without an active event), 5-child active grid, recent-activity header divider, loading spinner while overview loads, error alert on load failure, logout error alert, display-name fallback chain (name → email → default), drawer toggle via menu tab, MobileBottomNav navigation to events/reservations, 30s relative-time tick
- **DashboardHeader:** Tests welcome message, venue name, date label, logout button enabled/disabled states, click handler
- **DashboardStatCard:** Tests label, value, description rendering; Paper `min-width: 0` shrink inside the 2×2 grid; label single-line ellipsis truncation at ALL breakpoints (static `nowrap`/`hidden`/`ellipsis`, `min-width: 0`) inside the full-height column; value + description single-line ellipsis truncation at all breakpoints with responsive value font-size assertions (1.5rem at xs via media rule, 2.125rem from sm at 600px); content column `spacing: 1` sibling-margin assertion (8px `margin-top`) + `justify-content: space-between` distribution (label top / value middle / description bottom) + `flex: 1`/`min-width: 0`/`height: 100%`; row Stack `flex-direction: row` + `align-items: center` + `height: 100%` + 8px spacing sibling-margin; per-tone inset accent strip (`left: 0`, `top: 10`, `bottom: 10`, `width: 3`, radius `999px`, `aria-hidden`) + uniform `borderPrimary` border + responsive tinted icon chip — width/height 28×28 at xs / 40×40 from sm (media-rule breakpoint asserts), icon fontSize 18px at xs / 24px at sm, `border-radius: 12px` static, `flex-shrink: 0`, `aria-hidden` on chip and icon, tint backgrounds / accent colors per tone (all 4 tones) — with responsive placement asserts: `position: absolute` at xs (`right: 12px`, `top: 50%`, `transform: translateY(-50%)` floating over the value row's right side) / `position: static` from sm (in-flow beside the content column); no gradient bar (no child carries a `linear-gradient` background)
- **TablesPage:** Tests Active and Upcoming event filtering, including exclusion of active events from Upcoming.
- **EventAllTablesPage:** Tests desktop stat-card icon/number centering, the desktop `Search guests...` 300px filter width, right-aligned grid/list view toggles while mobile remains full-width, card-target persistence when another map table is clicked/tapped, and target clearing on empty-floor click/tap.
- **FloorCanvas / TableLayer:** Tests forwarding the separate card-highlight target and that it alone controls the selected table marker over map-interaction selection; `TableShape` tests cover the static blue editor ring, plus the blinking red border on operational floors and its cleanup. `OperationalFurniture` tests that furniture never takes a click there, and `EventFloorPage` tests that furniture and tables always come from the same floor.
- **TableCard:** Tests presentation-only `T3`/`T4` formatting, the unchanged centered heading, all four reservation fields in a left-aligned vertical stack on desktop/mobile, normal-weight guest names, `DD-MM-YYYY` dates, non-italic free-card empty text, and existing data/behavior coverage.
- **EventFloorPreview:** Tests floor map notice when no map, "No tables" empty state, table rendering with status colors, legend counts, table skipping without position, scale-based label font size, **label full-rendering pin** (never ellipsized — `white-space: nowrap`, no `text-overflow`/`overflow` truncation styles). Its search: a guest's table blinks and is described, a match on the other floor switches to it, undrawn tables are not found, a click elsewhere clears it
- **LiveOperationsFeedHeader:** Tests title renders as bold `h5` heading, description as `body2` secondary text, title order before description
- **RecentActivityCard:** Tests "RECENT ACTIVITY" header + "Latest updates from today" subtitle, header divider (both states, `borderPrimary`), list/listitem roles, 6-per-page pagination, page clamp when the feed shrinks, empty "No recent activity" state
- **ActivityRow:** Tests tone icon/colors per tone, guest name as primary line, status label on its own line, detail line (table • guests • activity title), "No table assigned" red accent, relative time

### Route / Guard Testing
- **routes.test.tsx:** renders the real `RoutesConfig` guard tree under `MemoryRouter` + a scoped `QueryClientProvider` (leaf pages stubbed; the reservations guard reads the query cache, and `useReservation`/`useEvent` are overridden with pending reads so the non-blocking guard never redirects on an unresolved document). Covers: unauthenticated deep link → sign-in, allowed dashboard access, permission-denied route → inline "No access", the `/admin/roles` capability + role allow-list matrix, ungated settings hub and self-service sub-routes, legacy `/admin/venue` replace-redirect, and the wildcard.
- **routes.reservationsStatePreservation.test.tsx:** route-transition regression suite for the shared non-blocking `ReservationVisibilityGuard`. Pins: list → details does not remount the page and preserves its local input state (`mountTracker`); the page is not blanked by a spinner while the reservation/event detail reads resolve; a hidden draft event still redirects `/details` to `/operations/reservations`; opening and closing `/add` and `/edit` keeps the same page and its search; and people without CREATE or UPDATE are still denied `/add` and `/edit`, also with a slash at the end or capitals in the address (inline "No access", neither the page nor a spinner rendered).
- **AuthorizationGuard.test.tsx:** unit-level auth states (uninitialized → null, unauthenticated → redirect, authenticated → Outlet).
- **EventVisibilityGuard.test.tsx:** visible event outlet, hidden draft redirect, waiting for an unanswered read, and Retry after a failed one.
- **ReservationVisibilityGuard.test.tsx:** non-blocking gate matrix — outlet while the reservation/role/linked-event reads are pending (no spinner), outlet for the plain list route, for a reservation with no `eventId`, and for the staff/hostess projection window; redirect for a hidden draft-linked reservation, a settled missing reservation, a settled reservation read error, and a linked-event error (fail closed); outlet when the linked event settles visible.

### Utility Function Testing
- **`date-utils.test.ts`** — covers shared date helpers, including the additive `formatDateDayMonthYear` display formatter
- **`dashboardEvents.test.ts`** — covers the 3 remaining formatters: `getGreeting` (morning/afternoon/evening), `getTodaysDayName`, `formatOperationsDate`
- **`dashboardOverview.test.ts`** — covers `ACTIVE_RESERVATION_STATUSES`, `selectActiveEvent` (active flag, cancelled/completed treated as none), `computeDashboardMetrics` (active-status counts, guest sums, occupancy rounding, zero-table case, VIP), `computeLiveStatusRows`, `classifyActivity` (every status + 5-min delta heuristic + walk-in flag), `getActivityTime` (state-change vs created timestamps), `buildActivityFeed` (activity-time sorting, tie-break, 50-item cap, table label, "Unknown" guest fallback), `countFloorStatuses`, `formatRelativeTime` (including unparseable input)

### Theme Testing
- **theme.test.ts:** Verifies theme object shape, dark mode, themePalette has all 22 expected string tokens
- **ThemeProvider.test.tsx:** Verifies children render and CssBaseline doesn't throw

### TanStack Query Testing
- **queryClient.test.ts:** 5 tests verifying QueryClient defaults — staleTime (5min), gcTime (30min), retry (1), refetchOnWindowFocus (true), instance type
- **QueryProvider.test.tsx:** 2 tests verifying children render correctly wrapped in QueryClientProvider

## Commands

```bash
npm test               # Run tests once
npm run test:watch     # Watch mode
npm run test:coverage  # Run with coverage report
npm run test:migrations # Node tests for phone-number migration scripts
```
