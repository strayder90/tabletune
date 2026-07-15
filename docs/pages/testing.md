# Testing Strategy

## Test Framework

- **Vitest 4** with React Testing Library for component tests
- **happy-dom** as the DOM environment
- **@vitest/coverage-v8** for coverage reporting
- Test config: `tsconfig.test.json`

## Coverage

123 test files, 1662 tests passing covering all feature modules. Coverage threshold: ≥90% per module (enforced by orchestrator).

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
│           │   ├── DashboardEventsGrid.test.tsx
│           │   ├── UpcomingEventCard.test.tsx
│           │   └── LiveOperationsFeed.test.tsx
│           ├── pages/
│           │   └── Dashboard.test.tsx
│           └── utils/
│               └── dashboardEvents.test.ts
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
- **AuthorizationGuard:** Tests all 3 auth states — uninitialized (null), unauthenticated (redirect), authenticated (Outlet)
- **AuthStateBootstrap:** Verifies mount dispatches `initializeAuthState`, unmount calls `teardownAuthStateListener`
- **AuthorizationLayout:** Verifies logo renders with correct src and Outlet placeholder
- **AuthorizationPage:** Tests field rendering, password visibility toggle, validation errors, server errors, disabled submit, redirect when authenticated, empty field submission, invalid values, and valid submission
- **Dashboard:** Tests loading skeletons, full render after load, logout error alert, tab switching, search filtering, user name display, name/email fallback chain
- **DashboardHeader:** Tests welcome message, venue name, date label, logout button enabled/disabled states, click handler
- **DashboardStatCard:** Tests label, value, description rendering
- **DashboardEventsGrid:** Tests loading skeleton, empty state message, event card rendering, click handler delegation
- **UpcomingEventCard:** Tests event details, status chip, click triggers onSelect with event ID
- **LiveOperationsFeed:** Tests title/description, capacity bars, staff focus items, peak label, empty state, multiple tones, unknown tone fallback, unknown severity fallback

### Utility Function Testing (`dashboardEvents.test.ts`)
- 20+ test cases across 12 `describe` blocks
- Tests: status labels, tones, name filtering (empty, case-insensitive, partial, no match), event sorting (live first, date ordering, immutability), event retrieval (copy reference), greeting time-of-day, day name formatting, today's events filtering, event tier calculation (all 6 tiers), upcoming filter, tab filtering, metrics aggregation, date formatting, countdown logic (null, live, past, minutes, hours, day name)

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
```

## Known Gaps

- No tests for `EventFloorView` page
- No tests for `useLoginActions` hook
- No tests for `useDashboardActions` hook
- No integration tests for the login → dashboard flow
- No route-level integration tests for `AuthorizationGuard` with actual navigation
- No tests covering `authService.registerUser` error paths beyond email-already-in-use
