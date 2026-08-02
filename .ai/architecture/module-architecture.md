# Module Architecture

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
- `@modules/dashboard/hooks/useDashboardView` — current view tracking

These cross-module imports are the current architectural pattern for shared layout/dashboard concerns. Future refactoring may move these to a shared layout module.

```
pages → components → hooks → services → utils
  ↓         ↓          ↓         ↓
routes   MUI/SASS   Redux    Firebase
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

### `app/` (shared infrastructure)
- Components: `App`, `TabletuneRouter`, error boundary, theme provider wrappers
- Constants: route paths, app-level constants
- Hooks: global hooks (e.g., `useAuthInitialized`)
- Types: app-wide type declarations
- Role: bootstrapping, routing, global providers — not a feature module

### `authorization` (fully structured)
- Components: `AuthorizationGuard`, `AuthStateBootstrap`
- Pages: `Login`
- Forms: `loginSchema` (Zod), `useLoginForm` (RHF)
- Services: `authService` (Firebase auth abstraction)
- Hooks: `useLoginActions`
- Layout: `AuthorizationLayout`
- Utils: auth helpers
- Styles: module-specific SASS
- Tests: present

### `dashboard` (matured)
- Pages: `Dashboard`
- Hooks: `useDashboardActions`, `useDashboardOverview` (+ `useDrawer`, `useDashboardView` layout hooks)
- Components: `DashboardHeader`, `DashboardStatCard`, `EventFloorPreview`, `LiveOperationsFeedHeader`, `MobileBottomNav`, `NavigationDrawer`, `RecentActivityCard`
- Layout: dashboard layout wrapper
- Utils: `dashboardOverview` (active-event selection, metrics, activity feed, status counts, relative time), `dashboardEvents` (greeting/date/weekday formatters only)
- Data flow: `useDashboardOverview` composes the global query hooks — `useActiveVenue` → `useEventsByVenue` → `selectActiveEvent` → dual-path floor-map resolution (`useEventFloorMap` legacy snapshot → `originalFloorMapId` → `useFloorMap`, with direct `useFloorMap(floorMapSnapshotId)` fallback) → `useReservationsByEvent` → `useTablesByFloorMap` → `useTableStatusMap`
- Styles: module-specific SASS
- Tests: present
- Note: no `services/` or `forms/` — data fetched via global hooks/services

### `floorEditor` (in progress)
- Pages: floor editor pages
- Components: floor map editing components
- Hooks: floor editor hooks
- Utils: floor editor helpers
- Styles: module-specific SASS
- Tests: present
- Note: no `services/`, `forms/`, or `layout/` yet

### `venues` (in progress)
- Pages: venue listing/detail pages
- Components: venue-related components
- Forms: venue schemas + form hooks
- Hooks: venue hooks
- Tests: present
- Note: no `services/`, `layout/`, or `utils/` yet

### `venueSettings` (in progress)
- Pages: venue settings pages
- Components: settings components
- Hooks: venue settings hooks
- Types: `types/` directory with sub-type modules
- Utils: venue settings helpers
- Styles: module-specific SASS
- Tests: present
- Note: no `services/`, `forms/`, or `layout/` yet

## Global Services (`src/services/`)

Shared Firebase abstraction layer — NOT duplicated inside modules:

| File               | Responsibility                          |
|---------------------|----------------------------------------|
| `activityLogs.ts`   | Activity log CRUD                       |
| `errors.ts`         | Error handling utilities                |
| `eventFloorMaps.ts` | Event floor map associations            |
| `events.ts`         | Event CRUD                              |
| `floorMaps.ts`      | Floor map CRUD                          |
| `guests.ts`         | Guest CRUD                              |
| `organizations.ts`  | Organization CRUD                       |
| `reservations.ts`   | Reservation CRUD                        |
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
| `guests`               | Guest queries               |
| `queryKeys`            | Hierarchical query key factory |
| `reservations`         | Reservation queries         |
| `tables`               | Table queries               |
| `users`                | User queries                |
| `venues`               | Venue queries               |
