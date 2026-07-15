# Module Map

## Root Layout

- `src/main.tsx` -> app bootstrap and provider hierarchy
- `src/App.tsx` -> router shell
- `src/TabletuneRouter.tsx` -> `useRoutes(RoutesConfig)`

## Feature Modules (`src/modules`)

### `authorization/`
- `components/AuthorizationGuard.tsx` -> protected-route gate
- `components/AuthStateBootstrap.tsx` -> initializes and tears down Firebase auth listener
- `forms/loginSchema.ts` -> Zod schema
- `hooks/useLoginForm.ts` -> RHF hook
- `hooks/useLoginActions.ts` -> dispatch + navigation behavior
- `layout/AuthorizationLayout.tsx` -> login shell
- `pages/AuthorizationPage.tsx` -> login view
- `services/authService.ts` -> Firebase auth facade
- `__tests__/services/authService.test.ts`

### `dashboard/`
- `pages/Dashboard.tsx` -> primary post-login operations screen
- `pages/EventFloorView.tsx` -> event floor handoff screen
- `components/*` -> header, metrics, event cards, timeline
- `hooks/useDashboardActions.ts` -> logout + event floor navigation
- `utils/dashboardEvents.ts` -> formatting and metrics derivation
- `types.ts` -> dashboard domain types

### `floorEditor/`
- `pages/FloorEditorPage.tsx` -> route-level orchestrator for floor plan editing
- `components/FloorCanvas.tsx` -> react-konva `<Stage>` wrapper with zoom/pan
- `components/GridLayer.tsx` -> Konva dot grid + room boundary rendering
- `components/TableLayer.tsx` -> maps table data to `<TableShape>` instances
- `components/TableShape.tsx` -> renders individual tables (rectangle/round) with status-colored strokes
- `components/LibrarySidebar.tsx` -> table type palette + Basic Shapes section
- `components/PropertiesPanel.tsx` -> selected table property editor
- `components/StatusBar.tsx` -> bottom status bar (cursor, zoom, count)
- `components/FloorEditorTopBar.tsx` -> top toolbar (name, grid/preview toggle, zoom, save)
- `hooks/useResolveFloorMapId.ts` -> resolves active floor map for venue
- `hooks/useAutoCreateFloorMap.ts` -> creates default map when none exists
- `hooks/useSelection.ts` -> selected table state management
- `hooks/useCanvasZoom.ts` -> zoom controls (in, out, fit)
- `hooks/useContainerSize.ts` -> responsive container dimensions
- `utils/tableUtils.ts` -> table templates, dimensions, status color constants
- `utils/gridUtils.ts` -> grid dot generation utilities
- `utils/snapUtils.ts` -> grid snapping logic
- `types.ts` -> floorEditor domain types
- `styles/FloorEditorPage.styles.ts` -> MUI sx styles
- `__tests__/` -> 14 test files covering all components, hooks, utils, and pages

### `staff/`
- `pages/StaffPage.tsx` -> route-level orchestrator for user management
- `components/StaffTable.tsx` -> data table with rows, edit icon, visual status indicator
- `components/StaffFilters.tsx` -> search + role/venue dropdowns + search/reset buttons
- `components/CreateStaffDialog.tsx` -> create/edit dialog with validation, inline delete confirmation
- `components/StaffCard.tsx` -> staff member card for mobile layout
- `components/StaffDetailsModal.tsx` -> read-only staff detail modal
- `types.ts` -> StaffMember, CreateStaffInput, UpdateStaffInput, role/status types and labels
- `__tests__/` -> 4 test files covering page, dialogs, search, and table

### `floors/`
- `pages/FloorMapsPage.tsx` -> onboarding floor map list, create/edit/delete, row click → floor editor
- `components/CreateFloorDialog.tsx` -> create/edit floor map dialog with rename + delete
- `types.ts` -> floor map dialog prop types
- `__tests__/` -> 2 test files covering page and dialog

### `venues/`
- `pages/VenuesPage.tsx` -> venue list page with onboarding steps
- `components/VenuesOnboarding.tsx` -> 4-step onboarding flow
- `components/VenuesOnboardingStep.tsx` -> individual step card
- `components/CreateVenueDialog.tsx` -> create/edit venue dialog with inline delete
- `components/VenuesTable.tsx` -> venue data table
- `components/VenueCard.tsx` -> venue card with edit trigger
- `forms/createVenueSchema.ts` -> Zod schema
- `hooks/useCreateVenueForm.ts` -> RHF hook
- `types.ts`, `index.ts`

### `routes.tsx`
- central route config
- public: `/`
- protected (AuthorizationGuard): `/venues`, `/floor-maps`, `/floor-maps/floors/:floorMapId/edit`
- protected (Auth + DashboardGuard): `/dashboard`, `/events/:eventId/floor`, `/admin/venue/floors/:floorMapId/edit`, `/operations/events`, `/operations/tables`, `/operations/tables/events/:eventId/manage`, `/operations/reservations`, `/admin/staff`, `/admin/permissions`, `/admin/venue`

## State Layer (`src/redux`)

- `authentication/AuthenticationSlice.ts`
- `authentication/authenticationActions.ts`
- `authentication/authenticationSelectors.ts`
- `authentication/persistedObject.ts`
- `rootReducer.ts`, `store.ts`, `hooks.ts`, `types.ts`

## Service Layer (`src/firebase`)

- `config.ts` -> env-safe Firebase config
- `firebase.ts` -> app/auth/db initialization

## Global Utilities (`src/utils/`)

- `helpers.ts` — generic helpers (`sum()`, etc.)
- `mui/` — MUI theme system
  - `theme.ts` — augmented dark theme with 13 custom palette tokens + `themePalette` compat object
  - `ThemeProvider.tsx` — wraps `MuiThemeProvider` + `CssBaseline`
  - `types.ts` — `ThemeProviderProps`
  - `index.ts` — barrel: `theme`, `themePalette`, `ThemeProvider`
- `react-query/` — TanStack Query infrastructure
  - `queryClient.ts` — singleton `QueryClient` (5min stale, 30min gc, retry 1)
  - `QueryProvider.tsx` — `QueryClientProvider` wrapper with devtools
  - `types.ts` — `QueryProviderProps`
  - `useFirestoreCollection.ts` — legacy example (not used in production code): `useActiveClubs()`
  - `useFirestoreDocument.ts` — legacy example (not used in production code): `useClub()`
  - `useFirestoreMutation.ts` — legacy example (not used in production code): `useUpdateClubProfile()`
- `__tests__/` — mirrors `mui/`, `react-query/`, and `utils/` with unit tests

## Data Source Layer

- (removed — `DB/` directory and `@db/*` alias no longer exist)

## Style Layer

- `src/sass/` global SASS architecture
- MUI component-level styling with `sx`/`styled()`

## AI Knowledge Layer

- `.ai/architecture`, `.ai/context`, `.ai/rules`, `.ai/skills`, `.ai/workflows`
- plus multi-agent extension: `.ai/orchestration`, `.ai/memory`
