# Testing Strategy

## CI application checks

The `Application UI tests` GitHub Actions job runs on pull requests and pushes to `main`. The deployment workflow calls it on `develop` before deploying. It runs selected reservation components, floor components and utilities, table components, floor editor utilities, and the event card, segmented tabs, and event display mapper suites. The exact paths are in the `test:ci` script. Other suites are outside this check, including the broader page and hook suites.

A broader local selection of the event, reservation, floor, table, and floor editor directories on 2026-12-18 reported 53 failures across `useEventsCrud.test.tsx`, `StatCards.test.tsx`, `ReservationFloorPlanPage.test.tsx`, `EventFloorPage.test.tsx`, and `EventAllTablesPage.test.tsx`. Those failures remain unresolved in the broader selection, which is not yet a required CI check. Review the failing suites before expanding the CI scope.

```bash
npm run test:ci
```

The separate `Package consistency` and `Build` jobs run `npm ci` with `npm ls --all` and `npm run build` respectively. The build job uses no application environment variables. Required checks must be selected in repository settings to enforce them before merging.

> Last verified: 2026-12-13 (new `routes.reservationsStatePreservation.test.tsx` route-transition suite; guard suites
> updated for the non-blocking `ReservationVisibilityGuard` — pending now renders the outlet, not a spinner); 2026-12-12
> (targeted TableCard, TablesPage, and date-utils suites passed); 2026-11-29 post-remediation
> full-suite rerun after the app-wide clear-search helper suite, pagination tests, audit-test fixes and table/reservation
> header/stat-card polish

## Test Framework

- **Vitest 4** with React Testing Library for component tests
- **happy-dom** as the DOM environment
- **@vitest/coverage-v8** for coverage reporting
- Test config: `tsconfig.test.json`

## Coverage

**235 test files on disk (2026-12-13, after adding the reservations route-transition suite)** — counted via `src/**/*.test.{ts,tsx}`. 239 files under `__tests__/` directories — 4 are non-test helpers (`testUtils.ts` and three `types.ts` stubs, including `src/modules/floorEditor/__tests__/types.ts`). Coverage threshold: ≥90% per module (enforced by orchestrator). Test-case totals and pass counts are reported by `npm test` at runtime and are not pinned in this doc. The 2026-11-29 historical baseline reported 4505 passing tests across 231 files; 2026-12-12 added two guard suites, and 2026-12-13 added the route-transition suite plus the non-blocking guard rewrites.

## Test File Organization

Tests mirror the source module structure under `__tests__/` directories:

```
src/
├── modules/
│   ├── authorization/
│   │   └── __tests__/
│   │       ├── components/
│   │       │   ├── AuthStateBootstrap.test.tsx
│   │       │   └── AuthorizationGuard.test.tsx
│   │       ├── layout/
│   │       │   └── AuthorizationLayout.test.tsx
│   │       ├── pages/
│   │       │   └── AuthorizationPage.test.tsx
│   │       └── services/
│   │           └── authService.test.ts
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
│           │   ├── useDashboardView.test.tsx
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
- **AuthStateBootstrap:** Verifies mount dispatches `initializeAuthState`, unmount calls `teardownAuthStateListener`
- **AuthorizationLayout:** Verifies logo renders with correct src and Outlet placeholder
- **AuthorizationPage:** Tests field rendering, password visibility toggle, validation errors, server errors, disabled submit, redirect when authenticated, empty field submission, invalid values, and valid submission
- **Dashboard:** Tests overview section, empty state when no active event, stat cards + recent activity card + floor preview when an active event exists, two-column desktop grid layout, header row with active-event-gated feed heading (dual responsive instances, hidden without an active event), 5-child active grid, recent-activity header divider, loading spinner while overview loads, error alert on load failure, logout error alert, display-name fallback chain (name → email → default), drawer toggle via menu tab, MobileBottomNav navigation to events/reservations, 30s relative-time tick
- **DashboardHeader:** Tests welcome message, venue name, date label, logout button enabled/disabled states, click handler
- **DashboardStatCard:** Tests label, value, description rendering; Paper `min-width: 0` shrink inside the 2×2 grid; label single-line ellipsis truncation at ALL breakpoints (static `nowrap`/`hidden`/`ellipsis`, `min-width: 0`) inside the full-height column; value + description single-line ellipsis truncation at all breakpoints with responsive value font-size assertions (1.5rem at xs via media rule, 2.125rem from sm at 600px); content column `spacing: 1` sibling-margin assertion (8px `margin-top`) + `justify-content: space-between` distribution (label top / value middle / description bottom) + `flex: 1`/`min-width: 0`/`height: 100%`; row Stack `flex-direction: row` + `align-items: center` + `height: 100%` + 8px spacing sibling-margin; per-tone inset accent strip (`left: 0`, `top: 10`, `bottom: 10`, `width: 3`, radius `999px`, `aria-hidden`) + uniform `borderPrimary` border + responsive tinted icon chip — width/height 28×28 at xs / 40×40 from sm (media-rule breakpoint asserts), icon fontSize 18px at xs / 24px at sm, `border-radius: 12px` static, `flex-shrink: 0`, `aria-hidden` on chip and icon, tint backgrounds / accent colors per tone (all 4 tones) — with responsive placement asserts: `position: absolute` at xs (`right: 12px`, `top: 50%`, `transform: translateY(-50%)` floating over the value row's right side) / `position: static` from sm (in-flow beside the content column); no gradient bar (no child carries a `linear-gradient` background)
- **TablesPage:** Tests Active and Upcoming event filtering, including exclusion of active events from Upcoming.
- **EventAllTablesPage:** Tests desktop stat-card icon/number centering, the desktop `Search guests...` 300px filter width, right-aligned grid/list view toggles while mobile remains full-width, card-target persistence when another map table is clicked/tapped, and target clearing on empty-floor click/tap.
- **FloorCanvas / TableLayer:** Tests forwarding the separate card-highlight target and that it alone controls the selected table marker over map-interaction selection; `TableShape` tests cover the static non-red blue editor ring with no overlay/tween, plus the event-floor red marker pulse and cleanup.
- **TableCard:** Tests presentation-only `T3`/`T4` formatting, the unchanged centered heading, all four reservation fields in a left-aligned vertical stack on desktop/mobile, normal-weight guest names, `DD-MM-YYYY` dates, non-italic free-card empty text, and existing data/behavior coverage.
- **EventFloorPreview:** Tests floor map notice when no map, "No tables" empty state, table rendering with status colors, legend counts, table skipping without position, scale-based label font size, **label full-rendering pin** (never ellipsized — `white-space: nowrap`, no `text-overflow`/`overflow` truncation styles)
- **LiveOperationsFeedHeader:** Tests title renders as bold `h5` heading, description as `body2` secondary text, title order before description
- **RecentActivityCard:** Tests "RECENT ACTIVITY" header + "Latest updates from today" subtitle, header divider (both states, `borderPrimary`), list/listitem roles, 6-per-page pagination, page clamp when the feed shrinks, empty "No recent activity" state
- **ActivityRow:** Tests tone icon/colors per tone, guest name as primary line, status label on its own line, detail line (table • guests • activity title), "No table assigned" red accent, relative time

### Route / Guard Testing
- **routes.test.tsx:** renders the real `RoutesConfig` guard tree under `MemoryRouter` + a scoped `QueryClientProvider` (leaf pages stubbed; the reservations guard reads the query cache, and `useReservation`/`useEvent` are overridden with pending reads so the non-blocking guard never redirects on an unresolved document). Covers: unauthenticated deep link → sign-in, allowed dashboard access, permission-denied route → inline "No access", the `/admin/roles` capability + role allow-list matrix, ungated settings hub and self-service sub-routes, legacy `/admin/venue` replace-redirect, and the wildcard.
- **routes.reservationsStatePreservation.test.tsx:** route-transition regression suite for the shared non-blocking `ReservationVisibilityGuard`. Pins: list → details does not remount the page and preserves its local input state (`mountTracker`); the page is not blanked by a spinner while the reservation/event detail reads resolve; a hidden draft event still redirects `/details` to `/operations/reservations`; the UPDATE-gated `/edit` route is reachable without a blocking spinner; and a `reservations` READ-only user is still denied `/edit` (inline "No access", neither the page nor a spinner rendered).
- **AuthorizationGuard.test.tsx:** unit-level auth states (uninitialized → null, unauthenticated → redirect, authenticated → Outlet).
- **EventVisibilityGuard.test.tsx:** visible event outlet, hidden draft redirect, and loading state — `EventVisibilityGuard` still renders `LoadingSpinner` while its event read resolves.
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

## Known Gaps

- No tests for `useLoginActions` hook
- No end-to-end login → dashboard integration test: `routes.test.tsx` signs in by dispatching Redux `login()` directly, and `AuthorizationPage.test.tsx` asserts redirects with a mocked `useNavigate`, so the form-submit → auth-state → dashboard handoff is not exercised as one flow
- `authService.registerUser` error mapping is tested only for `auth/email-already-in-use` (the success path is also covered)
