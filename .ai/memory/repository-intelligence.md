# Repository Intelligence

## Snapshot

- Project: `tabletune`
- Type: Frontend SaaS web app (venue operations)
- Primary stack: React 19 + TypeScript 6 + Vite 8 + MUI 9 + Redux Toolkit + **TanStack Query** + Firebase
- Package manager: `npm`

## Core Architecture

- Entry: `src/main.tsx`
- Provider flow:
  `StrictMode -> Provider -> QueryProvider (TanStack Query) -> ThemeProvider -> BrowserRouter -> AuthStateBootstrap -> PersistGate -> App`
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
- event overview + timeline driven by DB dummy data
- event floor route handoff (`/events/:eventId/floor`)
- `MobileBottomNav` (Overview/Events/Menu) with `useDrawer` integration

### events

- route: `/operations/events`
- page: `EventsPage` — orchestrates header, divider, search, segmented tabs, card list, load more, floor map dialog, CRUD dialogs
- components: `EventCard`, `SegmentedTabs`, `LoadMoreButton`, `EventFormDialog`, `DeleteEventDialog`
- hook: `useEventsCrud` — orchestration hook (dialog state, mutations, success/error feedback)
- responsive: mobile-first, burger (MenuOutlined) hidden on mobile, back arrow on all sizes, CircularProgress under divider for loading
- features: tab filter (upcoming/all/past), search by name/venue/date, paginated load more (10), floor map dialog, full CRUD

### tables (operations)

- route: `/operations/tables`
- page: `TablesPage` — orchestrates event list with mobile cards / desktop table, search filter (mobile full-width, desktop 300px left-aligned)
- page: `EventAllTablesPage` — per-event table management with clickable stat card filters (replacing tabs), CircularProgress loading, burger on desktop, back arrow all sizes
- components: `EventsTable`, `TableCard` (showMenu prop, click navigates to floor page with highlight)
- features: search filter, stat card filters (total/available/reserved/occupied/unavailable), loading via CircularProgress under divider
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

## Data Source Layer

- `DB/` introduced as centralized non-production data source
- current splits:
    - `DB/events/upcomingEvents.ts`
    - `DB/dashboard/content.ts`
    - `DB/dashboard/timeline.ts`
- alias: `@db/*`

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

- **1,648 tests across 122 test files**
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
