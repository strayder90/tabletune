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
- `pages/EventFloorPage.tsx`, `pages/VenueFloorEditorPage.tsx` -> event-floor and venue-floor route pages
- `components/FloorEditorShell.tsx` -> editor layout shell
- `components/FloorCanvas.tsx` -> react-konva `<Stage>` wrapper with zoom/pan
- `components/GridLayer.tsx` -> Konva dot grid + room boundary rendering
- `components/TableLayer.tsx` -> maps table data to `<TableShape>` instances
- `components/TableShape.tsx` -> renders individual tables (rectangle/round) with status-colored strokes
- `components/LibrarySidebar.tsx` -> table type palette + Basic Shapes section
- `components/PropertiesPanel.tsx` -> selected table property editor
- `components/StatusBar.tsx` -> bottom status bar (cursor, zoom, count)
- `components/FloorEditorTopBar.tsx` -> top toolbar (name, grid/preview toggle, zoom, save)
- `components/ReservationFormDialog.tsx` -> create/edit reservation dialog (lives in floorEditor, used on event-floor pages)
- `hooks/useResolveFloorMapId.ts` -> resolves active floor map for venue
- `hooks/useAutoCreateFloorMap.ts` -> creates default map when none exists
- `hooks/useSelection.ts` -> selected table state management
- `hooks/useCanvasZoom.ts` -> zoom controls (in, out, fit)
- `hooks/useContainerSize.ts` -> responsive container dimensions
- `utils/tableUtils.ts` -> table templates, dimensions, status color constants, `deriveTableStatusMap`, `getOnFloorMapTables`
- `utils/gridUtils.ts` -> grid dot generation utilities
- `utils/snapUtils.ts` -> grid snapping logic
- `utils/canvasGestures.ts` -> canvas pan/gesture handling
- `types.ts` -> floorEditor domain types
- `styles/FloorEditorPage.styles.ts` -> MUI sx styles
- `__tests__/` -> 22 test files covering all components, hooks, utils, and pages

### `staff/`
- `pages/StaffPage.tsx` -> route-level orchestrator for user management
- `components/StaffTable.tsx` -> data table with rows, edit icon, visual status indicator
- `components/StaffFilters.tsx` -> search + role/venue dropdowns; shared by the sm+ header bar and the mobile Filters sheet (Add User hidden in sheet mode)
- `components/CreateStaffDialog.tsx` -> create/edit dialog with validation, inline delete confirmation
- `components/StaffCard.tsx` -> staff member card for mobile layout
- `components/StaffDetailsModal.tsx` -> read-only staff detail modal
- `components/StaffSearch.tsx` -> search field
- `types.ts` -> StaffMember, CreateStaffInput, UpdateStaffInput, `StaffRole` (`venue_owner | manager | hostess | staff`), role/status types and labels
- `index.ts` -> barrel export
- `styles/` -> styled MUI components
- `__tests__/` -> 7 test files covering page, dialogs, filters, search, table, and card

### `floors/`
- `pages/FloorMapsPage.tsx` -> floor map list, create/edit/delete, row click → floor editor
- `components/CreateFloorMapDialog.tsx` -> create floor map dialog
- `components/RenameFloorMapDialog.tsx` -> rename dialog
- `components/DeleteFloorMapDialog.tsx` -> delete dialog
- `components/FloorMapsTable.tsx` -> floor map data table
- `components/MobileFloorMapCard.tsx` -> mobile card view
- `hooks/useFloorMaps.ts` -> floor map query/mutation hooks
- `forms/floorMapSchema.ts` -> Zod schema
- `utils/floorMapUtils.ts` -> floor map helpers
- `styles/floorMaps.styles.ts` -> styled MUI components
- `types.ts` -> floor map types
- `__tests__/` -> 7 test files covering page, all 5 components, and utils

### `events/`
- `pages/EventsPage.tsx` -> event list with tabs (Active/Upcoming/Past), search, load-more pagination
- `components/EventCard.tsx`, `EventFormDialog.tsx`, `DeleteEventDialog.tsx`, `ConfirmActivateDialog.tsx`, `SegmentedTabs.tsx`, `FilterButton.tsx`, `LoadMoreButton.tsx`
- `hooks/useEventsCrud.ts` -> dialog state + CRUD mutations
- `utils/eventMapper.ts`, `eventsData.ts`, `eventDisplayMapper.ts` -> display mapping/form values
- `validation/` -> Zod event schemas
- `types.ts`
- `__tests__/` -> component, page, schema, mapper, and hook tests

### `reservations/`
- `pages/ReservationsPage.tsx` -> reservation management (event-scoped tabs, search, stat cards, detail modal)
- `pages/AssignTablePage.tsx` -> per-reservation table assignment flow
- `pages/ReservationFloorPlanPage.tsx` -> per-event floor plan with reservation handoff
- `components/EventSelector.tsx`, `ReservationTabs.tsx`, `ReservationSearch.tsx`, `StatCards.tsx`, `ReservationCard.tsx`, `ReservationTable.tsx`, `ReservationDetailModal.tsx`
- `hooks/useReservationsPage.ts` -> orchestrates events/guests/reservations queries, tab/search/modal state, stats
- `utils/`, `types.ts`
- `__tests__/`

### `tables/`
- `pages/TablesPage.tsx` -> event table list (desktop table / mobile cards)
- `pages/EventAllTablesPage.tsx` -> per-event table management with stat card filters + status map
- `components/EventsTable.tsx`, `TableCard.tsx`
- `types.ts`
- `__tests__/` -> page + component tests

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

### `settings/`
- `pages/SettingsPage.tsx` -> Settings hub (route `/admin/settings`; shared shell + MUI Grid + `MobileBottomNav`; per-card gating)
- `pages/BillingPage.tsx` -> plans, payment and current billing (owner only); plans in `constants/billingPlans.ts`
- `pages/SupportPage.tsx` -> `/support`; address in `constants/support.ts`
- `components/SettingsCard.tsx` -> catalogue card (navigable / coming-soon)
- `components/SecurityCard.tsx` -> static security reassurance strip
- `constants/settingsCategories.ts` -> `SETTINGS_CATEGORIES` (card order, copy, icons, gates, destinations)
- `utils/settingsGates.ts` -> `isSettingsGateSatisfied()` fail-closed gate evaluation
- `styles/Settings.styles.ts` -> `resolveAccent()` + shared card/chip styles
- `types.ts`
- `__tests__/` -> SettingsPage, SettingsCard, SecurityCard, settingsCategories, settingsGates

### `routes.tsx`
- central route config
- public: `/`
- protected (AuthorizationGuard): `/venues`, `/venues/add`, `/venues/:venueId/edit`, `/floor-maps`, `/floor-maps/add`, `/floor-maps/:floorMapId/edit`, `/floor-maps/floors/:floorMapId/edit`
- protected (Auth + DashboardGuard): `/` (index → redirect `/operations/events`), `/dashboard`, `/operations/events/:eventId/floors/:floorId`, `/operations/events`, `/operations/events/add`, `/operations/events/:eventId/edit`, `/operations/tables`, `/operations/tables/events/:eventId/manage`, `/operations/reservations`, `/operations/reservations/add`, `/operations/reservations/:reservationId/details`, `/operations/reservations/:reservationId/edit`, `/operations/reservations/assign/:reservationId`, `/operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit`, `/admin/staff`, `/admin/staff/add`, `/admin/staff/:staffId/edit`, `/admin/staff/:staffId/details`, `/admin/roles`, `/admin/settings`, `/admin/venue` (→ redirect `/admin/settings`)

## State Layer (`src/redux`)

- `authentication/AuthenticationSlice.ts`
- `authentication/authenticationActions.ts`
- `authentication/authenticationSelectors.ts`
- `authentication/persistedObject.ts`
- `authentication/types.ts` — `User`, `AuthenticationState`
- `venue/VenueSlice.ts` — active venue selection
- `venue/venueSelectors.ts`, `venue/persistedObject.ts`, `venue/types.ts`
- `rootReducer.ts`, `store.ts`, `hooks.ts` (no `types.ts` at `src/redux/` root)

## Service Layer (`src/firebase`)

- `config.ts` -> env-safe Firebase config
- `firebase.ts` -> app/auth/db initialization
- `types.ts` -> empty stub (`export {}`); `ImportMetaEnv` lives in `src/types/env.d.ts`

## Global Utilities (`src/utils/`)

- `helpers.ts` — generic helpers (`sum()`, etc.)
- `date-utils.ts` — date formatting utilities
- `zodResolver.ts` — custom RHF + Zod resolver used by EventFormDialog + ReservationFormDialog
- `mui/` — MUI theme system
  - `theme.ts` — augmented dark theme with 28 custom palette tokens + `themePalette` compat object
  - `colorTokens.ts` — standalone color constants (status/role/accent tokens)
  - `ThemeProvider.tsx` — wraps `MuiThemeProvider` + `CssBaseline`
  - `types.ts` — `ThemeProviderProps`
  - `index.ts` — barrel: `theme`, `themePalette`, `ThemeProvider`
- `react-query/` — TanStack Query infrastructure
  - `queryClient.ts` — singleton `QueryClient` (5min stale, 30min gc, retry 1)
  - `QueryProvider.tsx` — `QueryClientProvider` wrapper with devtools
  - `types.ts` — `QueryProviderProps`
  - `useFirestoreCollection.ts` — legacy example (imported by nothing): `useActiveClubs()`
  - `useFirestoreDocument.ts` — legacy example (imported by nothing): `useClub()`
  - `useFirestoreMutation.ts` — legacy example (imported by nothing): `useUpdateClubProfile()`
- `__tests__/` — mirrors `mui/`, `react-query/`, and `utils/` with unit tests

## Data Source Layer

- (removed — `DB/` directory and `@db/*` alias no longer exist)

## Path Aliases (tsconfig.app.json)

- `@*` -> `src/*` (wildcard; also resolves `@sass/*` → `src/sass/*`, `@firebase/*` → `src/firebase/*`, etc.)
- `@modules/*` -> `src/modules/*`
- `@redux/*` -> `src/redux/*`
- `@utils/*` -> `src/utils/*`
- `@assets/*` -> `src/assets/*`
- `@appComponents/*` -> `src/modules/app/components/*`
- `@constants/*` -> `src/modules/app/constants/*`

## Style Layer

- `src/sass/` global SASS architecture — **dead**: `style.scss` imports are commented out, only `@sass/style.scss` import remains in `main.tsx`
- MUI component-level styling with `sx`/`styled()`

## AI Knowledge Layer

- `.ai/architecture`, `.ai/context`, `.ai/rules`, `.ai/skills`, `.ai/workflows`
- plus multi-agent extension: `.ai/orchestration`, `.ai/memory`
