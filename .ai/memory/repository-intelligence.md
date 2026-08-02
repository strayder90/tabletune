# Repository Intelligence

## Snapshot

- Project: `tabletune`
- Type: Frontend SaaS web app (venue operations)
- Primary stack: React 19 + TypeScript 5.9 + Vite 8 + MUI 9 + Redux Toolkit + TanStack Query + Firebase 12
- Package manager: `npm`
- Last audit: 2026-07-18 — comprehensive analysis completed (structure, architecture, design system, tech debt)

## Core Architecture

- Entry: `src/main.tsx`
- Provider flow:
  `StrictMode → Provider (Redux) → QueryProvider (TanStack Query) → ThemeProvider (MUI) → BrowserRouter → AuthStateBootstrap + PersistGate (siblings) → LocalizationProvider → App`
- AuthStateBootstrap is OUTSIDE PersistGate — Firebase listener starts before rehydration to prevent flash-of-redirect
- Routing: `src/modules/routes.tsx` via `useRoutes()` in `TabletuneRouter.tsx`
- Client state: Redux `authentication` slice (user, isAuthenticated, authInitialized) + `venue` slice (selectedVenueId, hasVenues, completedSteps) — both persisted via redux-persist
- Server state: TanStack Query — ALL Firestore data (venues, events, tables, reservations, guests, users, floorMaps, activityLogs)
- Backend integration: Firebase through `src/services/*.ts` (service layer) → `src/hooks/*.hooks.ts` (TanStack Query wrappers)
- No Firebase SDK in components. No `any` types. Clean TypeScript strict mode.

## Routes (from src/modules/routes.tsx)

| Path | Component | Guards |
|------|-----------|--------|
| `/` | AuthorizationPage | Public |
| `/venues` | VenuesPage | AuthorizationGuard |
| `/floor-maps` | FloorMapsPage | AuthorizationGuard |
| `/floor-maps/floors/:floorMapId/edit` | VenueFloorEditorPage | AuthorizationGuard |
| `/dashboard` | Dashboard | AuthGuard + DashboardGuard |
| `/events/:eventId/floor` | EventFloorPage | AuthGuard + DashboardGuard |
| `/operations/events` | EventsPage | AuthGuard + DashboardGuard |
| `/operations/tables` | TablesPage | AuthGuard + DashboardGuard |
| `/operations/tables/events/:eventId/manage` | EventAllTablesPage | AuthGuard + DashboardGuard |
| `/operations/reservations` | ReservationsPage | AuthGuard + DashboardGuard |
| `/admin/staff` | StaffPage | AuthGuard + DashboardGuard |
| `/admin/permissions` | PlaceholderPage (phase 4) | AuthGuard + DashboardGuard |
| `/admin/venue` | VenueSettings | AuthGuard + DashboardGuard |
| `*` | Navigate to `/` | — |

NOTE: `/admin/venue/floors/:floorMapId/edit` route was removed. Only `/floor-maps/floors/:floorMapId/edit` exists now.

## Feature Modules

### authorization
- components: `AuthorizationGuard`, `AuthStateBootstrap`, `DashboardGuard`
- page: `AuthorizationPage` — login/signup with email/password
- forms: login schema (Zod) + `useLoginForm` (RHF)
- services: `authService` (Firebase Auth abstraction: registerUser, loginUser, logoutUser, subscribeToAuthState)
- layout: `AuthorizationLayout` — centered column with logo
- auth flow: AuthStateBootstrap dispatches `initializeAuthState()` → `subscribeToAuthState()` → onAuthStateChanged callback dispatches login/logout to Redux

### dashboard
- layout: `DashboardLayout` — provides DrawerContext + DashboardViewContext, renders Outlet + NavigationDrawer + MobileBottomNav
- components: `DashboardHeader`, `DashboardStatCard`, `EventFloorPreview`, `LiveOperationsFeedHeader`, `MobileBottomNav`, `NavigationDrawer`, `RecentActivityCard`
- pages: `Dashboard` (home with stats, recent activity, floor preview), `PlaceholderPage`
- responsive: MobileBottomNav (3 tabs) at bottom on mobile, NavigationDrawer (temporary) on desktop
- route handoff: `/events/:eventId/floor`

### events
- route: `/operations/events`
- page: `EventsPage` — title "Events", helper text, divider, search + Add Event button (right-aligned), MUI Tabs (Active/Upcoming/Past), info banner (Active tab + no events), event card list with 3-dot menu (Edit/Activate/Delete), pagination
- components: `EventCard` (gradient accent, status chip, context menu), `EventFormDialog` (create/edit), `DeleteEventDialog`, `FilterButton`, `LoadMoreButton`
- hook: `useEventsCrud` — dialog state, mutations, success/error feedback
- validation: `eventFormSchema` (Zod)
- features: tab filter (Today/Upcoming), search by name, paginated load more, full CRUD with floor map snapshot
- empty state: centered icon + 18px title + 14px muted description

### tables (operations)
- route: `/operations/tables` + `/operations/tables/events/:eventId/manage`
- pages: `TablesPage` — search filter, event table (desktop) / cards (mobile); `EventAllTablesPage` — per-event table management with stat card filters
- components: `EventsTable`, `TableCard`
- responsive: mobile cards, desktop table, search height 44/42px, borderRadius 14px

### floorEditor
- routes: `/events/:eventId/floor` (EventFloorPage), `/floor-maps/floors/:floorMapId/edit` (VenueFloorEditorPage)
- pages: `EventFloorPage`, `FloorEditorPage`, `VenueFloorEditorPage`
- canvas: react-konva Stage with GridLayer + TableLayer, drag/drop, zoom/pan, snap-to-grid
- components: `FloorEditorShell`, `FloorCanvas`, `FloorEditorTopBar`, `GridLayer`, `TableLayer`, `TableShape`, `LibrarySidebar`, `PropertiesPanel`, `StatusBar`, `ReservationFormDialog`
- hooks: `useResolveFloorMapId`, `useAutoCreateFloorMap`, `useSelection`, `useCanvasZoom`, `useContainerSize`
- utils: `gridUtils`, `snapUtils`, `tableUtils`, `canvasGestures`
- table status derived per-event from reservations via `useTableStatusMap` (shared hook)
- stroke color only for status: free=gray, reserved=blue, occupied=orange

### floors (floor maps management)
- route: `/floor-maps` (under AuthorizationGuard, outside DashboardGuard)
- page: `FloorMapsPage` — title, helper text "Pick a floor and manage its tables.", divider, Add Floor button (gradient), table/cards, create/rename/delete dialogs
- components: `FloorMapsTable`, `MobileFloorMapCard`, `CreateFloorMapDialog`, `RenameFloorMapDialog`, `DeleteFloorMapDialog`
- responsive: desktop table / mobile cards

### reservations
- route: `/operations/reservations`
- page: `ReservationsPage` — auto-selects event (running → upcoming → past → general mode), inline search + EventSelector, 3 tabs, 4 stat cards, mobile cards / desktop table, read-only detail modal
- components: `EventSelector`, `ReservationTabs`, `ReservationSearch`, `StatCards`, `ReservationCard`, `ReservationTable`, `ReservationDetailModal`
- hook: `useReservationsPage` — orchestrates events/guests/reservations queries, tab/search/modal state, stats computation
- search: consistent pattern (SearchRounded icon, 44/42px height, borderRadius 14px, backgroundInput)

### staff
- route: `/admin/staff`
- page: `StaffPage` — search, filters, table/cards, create/details modals
- components: `StaffSearch`, `StaffFilters`, `StaffTable`, `StaffCard`, `CreateStaffDialog`, `StaffDetailsModal`

### venues
- route: `/venues` (under AuthorizationGuard, outside DashboardGuard)
- page: `VenuesPage` — onboarding wizard, venue table/cards, create/edit/delete, venue selection
- components: `VenuesHeader`, `VenuesTable`, `VenueCard`, `VenuesLoadingState`, `VenuesErrorState`, `VenuesOnboarding`, `VenuesOnboardingStep`, `CreateVenueDialog`
- hooks: `useVenuesQuery`, `useSelectVenue`, `useCreateVenueForm`

### venueSettings
- route: `/admin/venue`
- page: `VenueSettings` — placeholder

## TanStack Query Configuration

- **Client**: `src/utils/react-query/queryClient.ts` — singleton `QueryClient`
- **Provider**: `src/utils/react-query/QueryProvider.tsx` — wraps `QueryClientProvider` + devtools
- **Defaults**: `staleTime: 5min`, `gcTime: 30min`, `retry: 1`, `refetchOnWindowFocus: true`
- **Library**: `@tanstack-query-firebase/react` for Firestore hooks
- **Service layer**: `src/services/*.ts` — raw Firestore SDK calls
- **Hook layer**: `src/hooks/*.hooks.ts` — TanStack Query wrappers around services
- **Query keys**: `src/hooks/queryKeys.ts` — hierarchical key factories for cache invalidation

## Global Services (`src/services/`)
activityLogs.ts, errors.ts, eventFloorMaps.ts, events.ts, floorMaps.ts, floors.ts, guests.ts, organizations.ts, reservations.ts, tables.ts, users.ts, venues.ts

## Global Hooks (`src/hooks/`)
venues.hooks.ts, events.hooks.ts, tables.hooks.ts, reservations.hooks.ts, floorMaps.hooks.ts, floors.hooks.ts, eventFloorMaps.hooks.ts, guests.hooks.ts, users.hooks.ts, activityLogs.hooks.ts
Plus: useActiveVenue.ts, useTableStatusMap.ts, queryKeys.ts

## Redux State
- **authentication**: { user (uid/email/name), isAuthenticated, authInitialized } — persisted, whitelist all 3
- **venue**: { selectedVenueId, hasVenues, completedSteps[] } — persisted, whitelist all 3
- Redux for CLIENT state ONLY. All server data → TanStack Query. Architecture rule enforced.

## Design / UI Patterns
- Dark theme only. MUI sx prop dominant (90%+). SASS layer dead (all imports commented).
- Search field pattern: SearchRounded icon, 44/42px height, borderRadius 14px, backgroundInput (#202736), borderPrimary/Light/Focus colors
- Info alert/banner pattern: `<Alert severity='info'>` with `AlertTitle` + `Typography variant='body2'`, `borderRadius: 2`, `backgroundInput` bg, `borderPrimary` border + 4px left `primary.main`, icon `primary.main`, title `text.primary` weight 600, body `textMuted`. See `.ai/context/component-architecture.md#2b-info-alert--banner-pattern`
- Empty state pattern: centered icon + 18px bold title + 14px muted description (maxWidth 320px)
- Card pattern: gradient accent border, hover lift, subtle shadow glow
- Responsive: mobile cards (<600px), desktop tables (≥600px)
- Custom palette: backgroundSurface, backgroundInput, borderPrimary, textMuted, beige, gradients

## Key Patterns
- **Edit Dialog State**: TWO state variables — `isFormOpen` (controls dialog open) + `editTarget` (controls values, kept alive during exit animation). editTarget cleared on create or successful mutation.
- **Save disabled until change**: RHF forms use `formState.isDirty`. Manual forms use `hasChanges` comparison. Create mode always allows submit.
- **Number fields use string state**: type='number' inputs store strings. parseInt at submit only. Prevents field locking to 0.
- **Validate only on submit**: forms use `noValidate`. Zod safeParse in handleSubmit only. No onBlur validation.
- **Form reset: useLayoutEffect not useEffect**: Prevents flash of wrong values when dialog opens.

## Known Issues & Technical Debt (from July 2026 audit)

### Issues Found (15 total — 0 Critical, 5 High, 7 Medium, 3 Low)

**High:**
- Build artifacts committed (src/sass/style.css, style.css.map)
- Unused `router` dependency (server-side pkg in frontend)
- ImportMetaEnv in src/firebase/types.ts instead of global types
- Missing tests: useTableStatusMap, users.hooks.ts, queryKeys.ts
- Duplicate STATUS_STYLE/ROLE_AVATAR_COLORS in staff components

**Medium:**
- File extensions (.ts) in 8 import paths
- 47 relative imports in staff/floorEditor/venues modules
- console.warn in snapUtils.ts, useReservationsPage.ts
- console.error in ErrorState.tsx
- React.FC in TabletuneRouter
- 60+ hardcoded hex colors across components
- ErrorDialog type import as value instead of `import type`

**Low:**
- Unused babel-loader dependency
- SASS layer dead (all imports commented, values stale vs theme)
- No route-level lazy loading

### Anti-Patterns (do NOT repeat)
- React.FC — use function declarations
- Hardcoded hex colors — use theme.palette variables
- Relative imports — use path aliases (@)
- File extensions in imports — NEVER include .ts/.tsx
- SASS imports — don't add new SASS, use MUI sx

## Testing Status (July 2026)

- ~1,662 tests across ~123 test files
- Coverage: statements ~95%, branches ~89.5%
- Floor editor: full coverage (components, hooks, utils)
- Dashboard: components, layout, hooks, pages, utils covered
- Authorization: auth service, guards, layout, page covered
- Services: errors, venues, tables, organizations, floorMaps covered
- EventsPage, TablesPage, FloorMapsPage, ReservationsPage: all tests pass
- Gaps: useTableStatusMap, users.hooks, queryKeys, ReservationFormDialog, routes.tsx
- Tooling: lint (--max-warnings 0), typecheck:prod, npm test required before commits

## Technology Presence Matrix

- React 19: present
- TypeScript strict: present
- Redux Toolkit 2: present
- TanStack Query 5: present (^5.100.14)
- Firebase 12: present
- Material UI 9: present
- react-konva: present (floor editor)
- Docker config: present
- PWA: present (vite-plugin-pwa, service worker with update prompt)
- Zustand/Recoil/Jotai: not present
- Node/Express/Nest backend: not present in this repo

## Snapshot

- Project: `tabletune`
- Type: Frontend SaaS web app (venue operations)
- Primary stack: React 19 + TypeScript 5.9 + Vite 8 + MUI 9 + Redux Toolkit + **TanStack Query** + Firebase
- Package manager: `npm`

## Core Architecture

- Entry: `src/main.tsx`
- Provider flow:
  `StrictMode -> Provider -> QueryProvider (TanStack Query) -> ThemeProvider -> BrowserRouter -> AuthStateBootstrap -> PersistGate -> LocalizationProvider -> App`
- Routing: `src/modules/routes.tsx` via `useRoutes()` in `TabletuneRouter.tsx`
- Client state: Redux `authentication` slice (persisted) — auth only
- Server state: **TanStack Query** — all Firestore data (venues, events, users, etc.)
- Backend integration: Firebase through service layer or TanStack Query hooks

## Feature Modules

### authorization

- components: `AuthorizationGuard`, `AuthStateBootstrap`
- forms: login schema + RHF hook
- hooks: login actions
- services: auth service (Firebase abstraction)
- layout: authorization shell

### dashboard

- productionized UI shell with reusable components
- event overview + timeline driven by mock data
- event floor route handoff (`/events/:eventId/floor`)
- `MobileBottomNav` (Overview/Events/Menu) with `useDrawer` integration

### events

- route: `/operations/events`
- page: `EventsPage` — orchestrates header, divider, search, segmented tabs, card list, load more, floor map dialog, CRUD dialogs
- components: `EventCard`, `SegmentedTabs`, `LoadMoreButton`, `EventFormDialog`, `DeleteEventDialog`
- hook: `useEventsCrud` — orchestration hook (dialog state, mutations, success/error feedback)
- responsive: mobile-first, burger (MenuOutlined) hidden on mobile, back arrow on all sizes, CircularProgress under divider for loading
- features: tab filter (Today's/Upcoming/Past Events), search by name/venue/date, paginated load more (10), floor map dialog, full CRUD

### tables (operations)

- route: `/operations/tables`
- page: `TablesPage` — orchestrates event list with mobile cards / desktop table, search filter (mobile full-width, desktop 300px left-aligned), loading via CircularProgress under divider
- page: `EventAllTablesPage` — per-event table management with clickable stat card filters (total/available/reserved/occupied/unavailable), CircularProgress loading, burger on desktop, back arrow all sizes
- components: `EventsTable`, `TableCard` (showMenu prop, click navigates to floor page with highlight)
- responsive: mobile cards, desktop table, search width 300px on desktop

### floorEditor

- route: `/events/:eventId/floor`
- page: `EventFloorPage` — orchestrates floor canvas/fallback, manages floor map resolution
- states: loading (spinner), creating (spinner + text), no floor map (fallback with MapOutlinedIcon + Go Back), error,
  canvas
- canvas: `FloorCanvas` (react-konva `<Stage>`) with `GridLayer` and `TableLayer`
- placed table shapes render with **opaque neutral fill** (`#424242`) and **label-only text** (no capacity text on
  canvas)
- status differentiation via **stroke color only**: free=`#9E9E9E`, reserved=`#3b82f6`, occupied=`#FF9800`
- Table status per event derived via deriveTableStatusMap() from reservations — not from table doc
- Shared hook useTableStatusMap wraps derivation for consistent cross-page usage
- text color is `#F9F9F9` for readability on dark fill
- label `<Text>` uses `verticalAlign='middle'` for proper centering
- `LibrarySidebar`: SVG previews are **gray** (not green), contains a **Basic Shapes** section (collapsible, locked, "
  coming soon") with 5 items: Rectangle, Circle, Line, Arrow, Diamond
- `LibrarySidebar` table templates drive table creation via `onPlaceTable`
- `PropertiesPanel` (right sidebar) for editing selected table properties
- `StatusBar` (bottom) showing cursor position, relative zoom percentage (0% baseline)
- `FloorEditorTopBar` (top toolbar) with floor name, grid/preview toggle, zoom controls (relative % display), save state
- hooks: `useResolveFloorMapId`, `useAutoCreateFloorMap`, `useSelection`, `useCanvasZoom`, `useContainerSize` (callback
  ref pattern)
- utils: `gridUtils` (MAX_ZOOM = 2 = 200%), `snapUtils`, `tableUtils` (templates, dimensions, status colors)
- components: `TableShape` (renders round/rectangle tables with Konva shapes — selection ring shows in preview mode when tableClickable=true), `TableLayer` (maps table data to shapes),
  `GridLayer` (dot grid + room bounds)
- services/hooks: `useCreateTable`, `useUpdateTable`, `useDeleteTable` — TanStack Query mutations (defined in
  `src/hooks/tables.hooks.ts`)
- `useCanvasZoom` auto-fits room to viewport on initial mount via `useEffect`; returns `relativeZoom` (percentage
  relative to fitted baseline); `MAX_ZOOM = 2`
- `StatusBar` is positioned inside the canvas column (between sidebars only), below the canvas area
- `useContainerSize` uses callback ref pattern (returns `{width, height, ref}` — no parameter required)

### floors (floor maps management)

- route: `/operations/floor-maps`
- page: `FloorMapsPage` — header, divider, CircularProgress under divider while loading, Add Floor button, floor map table/cards
- responsive: burger hidden on mobile, back arrow all sizes, desktop table / mobile cards

### staff

- route: `/operations/staff`
- page: `StaffPage` — header with back arrow, Add User button, burger on desktop, staff table/cards
- responsive: back arrow all sizes, Dashboard button removed, burger right of Add User

## TanStack Query Configuration

- **Client**: `src/utils/react-query/queryClient.ts` — singleton `QueryClient`
- **Provider**: `src/utils/react-query/QueryProvider.tsx` — wraps `QueryClientProvider` + devtools
- **Defaults**: `staleTime: 5min`, `gcTime: 30min`, `retry: 1`, `refetchOnWindowFocus: true`
- **Library**: `@tanstack-query-firebase/react` for Firestore hooks

## Existing AI Knowledge System (must be reused)

- `.ai/architecture/` system design, data flow, functions deployment docs
- `.ai/context/` decisions, glossary, issues, design tokens
- `.ai/memory/` repository intelligence, architectural decisions, session context
- `.ai/orchestration/` execution flow, handoff contracts, escalation rules, agent governance
- `.ai/rules/` coding and architecture constraints
- `.ai/skills/` library- and role-specific implementation behavior
- `.ai/workflows/` deterministic execution steps

## Current Constraints and Debt

- Remaining SASS debt (`!important`, deep `.Mui*` selectors, token drift in some files)
- Route-level lazy loading not implemented
- `ImportMetaEnv` still under `src/firebase/types.ts`
- Build works clean after removing stale root-owned dirs (`dist/`, `node_modules/.vite-temp/`). If build fails with
  EACCES, check ownership of `dist/` and `.vite-temp/` — likely from prior Docker/sudo build.

## Security and Correctness Hotspots

- Auth guard behavior (`authInitialized` before `isAuthenticated`)
- Firebase listener lifecycle (`AuthStateBootstrap` + teardown)
- Redux persistence boundaries and stale state handling
- Route transitions and event floor handoff behavior

## Testing Status

- **1,662 tests across 123 test files**
- **Coverage:** statements ~95%, branches ~89.5% (pre-existing gap in branch coverage)
- Floor editor module has full test coverage across all components (`TableShape`, `TableLayer`, `FloorCanvas`,
  `LibrarySidebar`, `GridLayer`, `StatusBar`, `FloorEditorTopBar`, `PropertiesPanel`, `FloorEditorPage`) and hooks (
  `useCanvasZoom`, `useSelection`, `useContainerSize`, `useResolveFloorMapId`, `useAutoCreateFloorMap`) and utils (
  `gridUtils`, `snapUtils`, `tableUtils`)
- Dashboard: components, layout, hooks, pages, utils covered
- Authorization: auth service, guards, layout, page covered
- Services: errors, venues, tables, organizations, floorMaps covered
- App: `AppUpdateNotification`, `useAppUpdate`, `useBuildInfo` covered
- Gaps: route guard edges, selector/slice breadth
- TanStack Query hooks tested with `QueryClientProvider` test wrapper

## Tooling Standards

- Lint command fails on warnings (`--max-warnings 0`)
- Required checks before completion:
    - `npm run lint`
    - `npm run typecheck:prod`
    - `npm test` when behavior changes

## Technology Presence Matrix

- React: present
- TypeScript strict: present
- Redux Toolkit: present
- **TanStack Query**: **present** (^5.100.14)
- Firebase: present
- Material UI: present
- Docker config: present
- Zustand: **not present**
- Node/Express/Nest backend: **not present in this repo**

## Agent Usage Example

### Request

"Add occupancy trend indicator to dashboard event cards"

### Expected Context

- planner: dashboard architecture + known issues + UI/rules
- architect: module boundaries + state rules + design tokens + tanstack-query integration
- coder: React/UI/TS skills + styling rules + tanstack-query skill + add-component workflow
- reviewer: code-review skill + affected rules + diff
- tester: testing strategy + dashboard behavior matrix
- validator: original request + acceptance criteria + implementation evidence

### reservations

- route: `/operations/reservations`
- page: `ReservationsPage` — full reservations management with auto-selected event, tab filtering, search, stat cards, mobile cards / desktop table, read-only detail modal
- components: `EventSelector`, `ReservationTabs`, `ReservationSearch`, `StatCards`, `ReservationCard`, `ReservationTable`, `ReservationDetailModal`
- hook: `useReservationsPage` — orchestrates events/guests/reservations queries, auto-selects event (running → upcoming → past → general mode), tab/search/modal state management, stats computation
- types: `ReservationDisplayData`, `StatsData`, `TabType`, `STATUS_STYLE`, `TAG_COLORS`, `buildReservationDisplayData()`, `getEventRelativeLabel()`
- responsive: mobile cards, desktop table (≥600px), search width 300px on desktop
- features: auto-select current/upcoming/past event, 3 tabs (Upcoming/Checked In/History), 4 stat cards, search by guest/phone/id/table, tags from guest profile + keyword detection, read-only detail modal with Guest/Reservation/Notes sections
- Table status for events derived from reservations via deriveTableStatusMap() — shared useTableStatusMap hook
- states: loading, error (retry), empty (no events / no match), general mode (no events → venue-wide reservations)

## Key Patterns

### Edit Dialog State (3-state separation)
Each edit dialog uses TWO state variables to prevent create-form flash during MUI exit animation:
- `isFormOpen` → controls `open` prop (set false on close)
- `editTarget` → controls values prop (NOT cleared on close — kept alive during exit)
- `editTarget` cleared when: opening create form, successful mutation
See `.ai/rules/react-rules.md#edit-dialogs` and `.ai/context/key-patterns.md#7-edit-dialog-state-management`.

### Save disabled until change (edit mode)
- **RHF forms**: `formState.isDirty` → `disabled={isSubmitting || (isEditMode && !isDirty)}`
- **Manual state forms**: `hasChanges` computed by comparing each form field against original values
- Create mode: always allow submit

### Number fields use string state
`type='number'` inputs use `string` state (not `number`). `parseInt` happens only at submit time. This prevents the field locking to 0 when cleared.

### Validate only on submit
Forms add `noValidate` to suppress browser-native validation. No `onBlur` validation. Zod `safeParse` runs in `handleSubmit` only.

### Form reset: `useLayoutEffect` not `useEffect`
Prevents flash of wrong values when dialog opens — `useLayoutEffect` fires synchronously before browser paint.

---

## Skills

| Skill                       | Location                                            | Purpose                                                                                                                                               |
|-----------------------------|-----------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| dependency-maintenance      | `.ai/skills/dependency-maintenance/SKILL.md`        | Context7-backed dependency audit, upgrade analysis, architecture review, and CI/CD pipeline analysis. Use whenever packages/dependencies are updated. |
| using-superpowers           | `.ai/skills/using-superpowers/SKILL.md`             | Meta-skill: skill discovery, activation, and priority — load at session start before any response                                                     |
| brainstorming               | `.ai/skills/brainstorming/SKILL.md`                 | Structured design exploration before implementation — new feature / creative work, gates implementation behind user design approval                   |
| dispatching-parallel-agents | `.ai/skills/dispatching-parallel-agents/SKILL.md`   | Parallel execution of independent sub-tasks — use when 2+ independent tasks with no shared state                                                      |
| find-skills                 | `~/.agents/skills/find-skills/SKILL.md`             | Discover and install agent skills when user asks "how do I do X" or about capabilities                                                                |
| frontend-design             | `~/.agents/skills/frontend-design/SKILL.md`         | Distinctive visual design guidance for new UI or reshaping existing UI — typography, layout, aesthetic direction                                      |
| sequential-thinking         | MCP tool (`sequential-thinking_sequentialthinking`) | Structured multi-step reasoning for complex planning — orchestrator uses before delegation to planner/architect for medium/high risk features         |
