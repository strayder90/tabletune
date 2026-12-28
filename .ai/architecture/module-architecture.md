# Module Architecture

> Last verified: 2026-09-10

## Module Structure Template

Every feature module under `src/modules/<feature>/` follows this structure:

```
modules/<feature>/
├── __tests__/       # Mirrors feature structure (mirrors services/, hooks/, etc.)
├── components/      # Reusable components scoped to this feature
├── pages/           # Route-level components (one per route)
├── layout/          # Layout wrappers with <Outlet/>
├── forms/           # Zod schemas + React Hook Form hooks
├── services/        # API/backend interaction layer (Firebase abstraction)
├── hooks/           # Custom hooks scoped to this feature
├── utils/           # Module-local helper functions
└── types.ts         # Feature-specific types (named exports only)
```

## Dependency Direction

### Cross-Module Dependency: Dashboard

All feature modules (events, tables, staff, floors, reservations) import dashboard layout components:
- `@modules/dashboard/components/MobileBottomNav` — mobile navigation bar
- `@modules/dashboard/hooks/useDrawer` — drawer open/close state

These cross-module imports are the current architectural pattern for shared layout/dashboard concerns. Future refactoring may move these to a shared layout module.

```
pages → components → hooks → services → utils
  ↓         ↓          ↓         ↓
routes   MUI        Redux    Firebase
```

- Pages may import components, forms, hooks, types, and utils from their own module
- Components must NOT import pages, services, or forms
- Services must NOT import components or pages
- `@utils/` (global) must NOT import from `@modules/` or `@redux/`

## Cross-Module Communication

- **NO direct imports** between modules
- Communication goes through Redux (`@redux/`) or shared global utilities (`@utils/`)
- Example: `dashboard` → dispatches `logoutThunk` from `@redux/authentication/authenticationActions`; `authorization` → provides auth state via selectors

### Sanctioned Cross-Module Exception: Floor Editor Rendering Infrastructure

`@modules/floorEditor/utils/tableUtils` (`getTableDimensions`, `getCornerRadius`, `DEFAULT_STATUS_COLORS`,
`deriveTableStatusMap`), `@modules/floorEditor/utils/gridUtils` (`MAX_ZOOM` — preview upscale cap), and
`@modules/floorEditor/hooks/useContainerSize` are shared floor-rendering infrastructure.
Any module may import them — precedent: `src/hooks/useTableStatusMap.ts` wraps `deriveTableStatusMap` in a
stable-memoized hook that `EventAllTablesPage`, `AssignTablePage`, `ReservationFloorPlanPage`, `EventFloorPage`, and
the dashboard consume via `@/hooks/useTableStatusMap` (the dashboard does not import `deriveTableStatusMap`
directly). The dashboard's `EventFloorPreview` reuses the same helpers for its read-only scaled floor preview. See
`.ai/rules/module-rules.md` (Sanctioned Cross-Module Exceptions).

## Module Boundaries

| What belongs inside a module | What stays outside          |
|------------------------------|-----------------------------|
| Feature-specific components  | Cross-cutting utilities     |
| Route-level pages            | Global Redux store          |
| Firebase service wrappers    | Firebase initialization     |
| Zod schemas + form hooks     | App-level type declarations |
| Feature-specific hooks       | Shared constants            |
| Feature-specific types       |                             |

## Current Modules

### `administration`
- Page: `AdministrationPage` (`/administration/requests`, `/administration/customers`, `/administration/support` and their dialog routes), `super_admin` only
- See `docs/pages/administration.md`

### `app/` (shared infrastructure)
- Components: `AppUpdateNotification`, `ErrorState`, `ErrorDialog`, `LoadingSpinner`, `PageShell`, `PageHeader`, `PageScrollArea`
- Constants: `APP_NAME` (only entry in `src/modules/app/constants/`)
- Hooks: `useAppUpdate`, `useBuildInfo`
- Utils: `errorMessages`
- Types: app-wide type declarations
- Role: app-level UX module (update prompt, error states) — **NOT** a routing/bootstrap module. `App.tsx` + `TabletuneRouter.tsx` live at the `src/` root; the MUI `ThemeProvider` lives in `@utils/mui`. There is **no error boundary** component anywhere in the app (known gap).

### `authorization` (fully structured)
- Components: `AuthorizationGuard`, `AuthStateBootstrap`, `DashboardGuard` (role-aware: org-assigned staff
  (`manager`/`hostess`/`staff`) admitted immediately; a `venue_owner` bounces to `/onboarding` when no venue is
  selected and onboarding is incomplete), `OnboardingGuard` (pathless wrapper around `/venues` — admits staff
  instantly, bounces incomplete owners to `/onboarding`)
- Guard loading behavior: for **non-staff** users, `DashboardGuard` and `OnboardingGuard` gate on `useOnboardingGate`
  before any redirect — `hasVenues === null` (venues query never resolved) renders the shared `LoadingSpinner` (NO
  `<Navigate>`/`<Outlet>`); `isError` renders `ErrorState` with `onRetry={refetch}`. This prevents the onboarding-wizard
  flash for pre-feature owners whose persisted venue slice starts empty (`null`) until `useVenuesQuery` resolves and
  the `setHasVenues` migration auto-completes steps. **Staff roles bypass the gate**: both guards check
  `isStaffRole(profile?.role)` (profile via `useUser(uid)`, `@utils/roleUtils`) before consulting `hasVenues` and
  short-circuit to `<Outlet />`; both also wait on the profile read (`undefined` → `LoadingSpinner`) so staff never
  flash through onboarding while their role resolves.
- Pages: `AuthorizationPage`
- Forms: `loginSchema` (Zod), `useLoginForm` (RHF)
- Services: `authService` (Firebase auth abstraction — the ONLY module-scoped service)
- Hooks: `useLoginActions`, `useOnboardingGate` (composes `useVenuesQuery` from the venues module — sanctioned public-hook cross-module dependency — reads `selectHasVenues` from Redux, maps `isLoading`/`isError`/`error`/`refetch`; mounted by `DashboardGuard`, `OnboardingGuard`, and `AuthorizationPage`)
- Layout: `AuthorizationLayout`
- Utils: auth helpers
- Styles: `styles/` (styled MUI components)
- Tests: present

### `dashboard` (matured)
- Pages: `Dashboard`, `PlaceholderPage`
- Hooks: `useDashboardActions`, `useDashboardOverview` (+ `useDrawer` layout hook)
- Components: `DashboardHeader`, `DashboardStatCard`, `EventFloorPreview`, `LiveOperationsFeedHeader`, `LiveStatusCard`, `RecentActivityCard`, `ActivityRow`, `MobileBottomNav`, `NavigationDrawer`
- Layout: `DashboardLayout`
- Utils: `dashboardOverview` (active-event selection, metrics, live-status rows, activity feed, relative time), `dashboardEvents` (greeting/date/weekday formatters only)
- Data flow: `useDashboardOverview` composes the global query hooks — `useActiveVenue` → `useEventsByVenue` → `selectActiveEvent` → dual-path floor-map resolution (`useEventFloorMap` legacy snapshot → `originalFloorMapId` → `useFloorMap`, with direct `useFloorMap(floorMapSnapshotId)` fallback) → `useReservationsByEvent` → `useTablesByFloorMap` → `useTableStatusMap`. See `.ai/context/dashboard-data-contract.md` for the full live-feed contract (polling, grids, LIVE STATUS rows, activity feed).
- Tests: present
- Note: no `services/` or `forms/` — data fetched via global hooks/services

### `events`
- Pages: `EventsPage`
- Components: `EventCard`, `EventFormDialog`, `DeleteEventDialog`, `SegmentedTabs`, `FilterButton`, `LoadMoreButton`
- Hooks: `useEventsCrud`
- Utils: `eventMapper`, `eventsData`, `eventDisplayMapper`
- Validation: Zod event schemas (`validation/`)
- Tests: present

### `reservations`
- Pages: `ReservationsPage`, `AssignTablePage`, `ReservationFloorPlanPage`
- Components: `EventSelector`, `ReservationTabs`, `ReservationSearch`, `StatCards`, `ReservationCard`, `ReservationTable`, `ReservationDetailModal`
- Hooks: `useReservationsPage`
- Utils: `utils/`
- Tests: present

### `tables`
- Pages: `TablesPage`, `EventAllTablesPage`
- Components: `EventsTable`, `TableCard`
- Tests: present

### `staff`
- Pages: `StaffPage`
- Components: `StaffTable`, `StaffFilters`, `CreateStaffDialog`, `StaffCard`, `StaffDetailsModal`, `StaffSearch`
- Types: `StaffRole = 'venue_owner' | 'manager' | 'hostess' | 'staff'`
- Tests: present

### `floors` (floor map management)
- Pages: `FloorMapsPage`
- Components: `CreateFloorMapDialog`, `RenameFloorMapDialog`, `DeleteFloorMapDialog`, `FloorMapsTable`, `MobileFloorMapCard`
- Hooks: `useFloorMaps`
- Forms: `floorMapSchema`
- Utils: `floorMapUtils`
- Tests: present

### `floorEditor` (matured)
- Pages: `EventFloorPage`, `FloorEditorPage`, `VenueFloorEditorPage`
- Components: `FloorEditorShell`, `FloorCanvas`, `FloorEditorTopBar`, `GridLayer`, `TableLayer`, `TableShape`, `LibrarySidebar`, `PropertiesPanel`, `StatusBar`, `ReservationFormDialog` (create/edit reservation dialog — lives in floorEditor components, used on event-floor pages)
- Hooks: `useResolveFloorMapId`, `useAutoCreateFloorMap`, `useSelection`, `useCanvasZoom`, `useContainerSize`
- Utils: `gridUtils`, `snapUtils`, `tableUtils` (`deriveTableStatusMap`, `getOnFloorMapTables`), `canvasGestures`
- Styles: `styles/`
- Tests: present (22 test files)

### `venues` (matured)
- Pages: `VenuesPage` (`/venues`, table-only selection hub), `VenuesOnboardingPage` (`/onboarding`, 4-step wizard)
- Components: `VenuesHeader`, `VenuesTable`, `VenueCard`, `VenuesErrorState`, `CreateVenueDialog`, `VenuesOnboarding`, `VenuesOnboardingStep` (loading uses shared `LoadingSpinner` from app module)
- Forms: `createVenueSchema`
- Hooks: `useVenuesQuery`, `useSelectVenue`, `useVenueCrudDialogs` (venue CRUD dialog machine shared by both pages)
- Tests: present
- Note: no `services/`, `layout/`, or `utils/`; onboarding state lives in Redux (`completedSteps`) — see `docs/pages/onboarding.md`
- Protection: `/venues` is wrapped in the pathless `OnboardingGuard` group (`routes.tsx`) — direct URL access with incomplete onboarding bounces to `/onboarding`. The tip-panel **Go to Venues** button unlocks only when steps 1 AND 2 are done; clicking it force-completes `[1, 2, 3, 4]` (persisted skip) so the guard admits the user

### `settings` (Settings hub)
- Route: `/admin/settings` — **ungated** (Auth + DashboardGuard + DashboardLayout only); the former `/admin/venue` URL redirects here
- Pages: `SettingsPage` — shared shell (`PageShell`/`PageHeader`/`PageScrollArea`) + MUI Grid + `MobileBottomNav` (PermissionsPage pattern)
- Also: `BillingPage` (`/admin/settings/pricing`, owner only) and `SupportPage` (`/support`, ungated)
- Components: `SettingsCard` (navigable / coming-soon variants), `SecurityCard` (static security strip)
- Constants: `settingsCategories.ts` — `SETTINGS_CATEGORIES` (single source of truth for card order, copy, icons, gates, destinations)
- Utils: `settingsGates.ts` — `isSettingsGateSatisfied()` fail-closed per-card gate evaluation (mirrors drawer nav gating; not imported from `dashboard`)
- Styles: `resolveAccent()` + `settingsCardSx` / `settingsCardHoverSx` / `comingSoonChipSx`
- Tests: `SettingsPage`, `SettingsCard`, `SecurityCard`, `settingsCategories`, `settingsGates`
- Data: **no Firestore reads/writes** — the page is a navigation surface; the only server interaction is `usePermissionGate()` (cached role doc)
- Note: no `services/`, `hooks/`, or `forms/`

## Global Services (`src/services/`)

Shared Firebase abstraction layer — NOT duplicated inside modules:

| File               | Responsibility                          |
|---------------------|----------------------------------------|
| `activityLogs.ts`   | Activity log CRUD                       |
| `errors.ts`         | Error handling utilities                |
| `eventFloorMaps.ts` | Event floor map associations            |
| `events.ts`         | Event CRUD                              |
| `floorMaps.ts`      | Floor map CRUD                          |
| `floors.ts`         | Floor CRUD                              |
| `guests.ts`         | Guest CRUD                              |
| `identityToolkit.ts` | Auth accounts and password email (REST) |
| `organizations.ts`  | Organization reads and access changes   |
| `payments.ts`       | What customers paid, admin only        |
| `registrationRequests.ts` | Approve and decline requests      |
| `reservations.ts`   | Reservation CRUD                        |
| `supportMessages.ts` | Support form and the admin's inbox     |
| `tables.ts`         | Table CRUD                              |
| `users.ts`          | User CRUD                               |
| `venues.ts`         | Venue CRUD                              |

## Global Hooks (`src/hooks/`)

Shared TanStack Query hooks wrapping global services:

| File (all `.hooks.ts`) | Responsibility              |
|------------------------|-----------------------------|
| `activityLogs`         | Activity log queries        |
| `eventFloorMaps`       | Event floor map queries     |
| `events`               | Event queries               |
| `floorMaps`            | Floor map queries           |
| `floors`               | Floor queries               |
| `guests`               | Guest queries               |
| `queryKeys`            | Hierarchical query key factory |
| `reservations`         | Reservation queries         |
| `tables`               | Table queries               |
| `users`                | User queries                |
| `venues`               | Venue queries               |

## Service Layer Placement (split)

Firestore services are **top-level** in `src/services/` (12 files — see table above). The **only** module-scoped service is the auth service: `src/modules/authorization/services/authService.ts` (Redux-thunk pattern). All Firestore data services are consumed via `src/hooks/*.hooks.ts` (raw `useQuery`/`useMutation` calling `src/services/*`).
