# Graph Report - /home/strayder/workspace/table-tune-docker/webroot/tabletune/src  (2026-08-11)

## Corpus Check
- Large corpus: 344 files · ~547,741 words. Semantic extraction will be expensive (many Claude tokens). Consider running on a subfolder.

## Summary
- 1446 nodes · 3543 edges · 107 communities (97 shown, 10 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 25 edges (avg confidence: 0.79)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Floor Map Management UI|Floor Map Management UI]]
- [[_COMMUNITY_Staff Management UI|Staff Management UI]]
- [[_COMMUNITY_Reservation Management UI|Reservation Management UI]]
- [[_COMMUNITY_Activity & Event FloorMap Hooks|Activity & Event FloorMap Hooks]]
- [[_COMMUNITY_Floor Editor Canvas Controls|Floor Editor Canvas Controls]]
- [[_COMMUNITY_Event FloorMap Service|Event FloorMap Service]]
- [[_COMMUNITY_Core Firestore Data Hooks|Core Firestore Data Hooks]]
- [[_COMMUNITY_Reservation Mutation Hooks|Reservation Mutation Hooks]]
- [[_COMMUNITY_Shape Library & Preview|Shape Library & Preview]]
- [[_COMMUNITY_Live Operations Feed UI|Live Operations Feed UI]]
- [[_COMMUNITY_Reservation Form Tests|Reservation Form Tests]]
- [[_COMMUNITY_Event Service Layer|Event Service Layer]]
- [[_COMMUNITY_Venue Selection & CRUD|Venue Selection & CRUD]]
- [[_COMMUNITY_Floor Canvas Rendering|Floor Canvas Rendering]]
- [[_COMMUNITY_Venues List UI States|Venues List UI States]]
- [[_COMMUNITY_Table Properties Panel|Table Properties Panel]]
- [[_COMMUNITY_Dashboard Guards & Store|Dashboard Guards & Store]]
- [[_COMMUNITY_Dashboard Overview Computation|Dashboard Overview Computation]]
- [[_COMMUNITY_Authentication Service Layer|Authentication Service Layer]]
- [[_COMMUNITY_Event Selector & Table|Event Selector & Table]]
- [[_COMMUNITY_Filter & Tabs Components|Filter & Tabs Components]]
- [[_COMMUNITY_Guest Service Layer|Guest Service Layer]]
- [[_COMMUNITY_Reservation Service Layer|Reservation Service Layer]]
- [[_COMMUNITY_Event Tables Page Tests|Event Tables Page Tests]]
- [[_COMMUNITY_Per-Venue Data Hooks|Per-Venue Data Hooks]]
- [[_COMMUNITY_Floor Editor Shell & Selection|Floor Editor Shell & Selection]]
- [[_COMMUNITY_FloorMap Resolution Hooks|FloorMap Resolution Hooks]]
- [[_COMMUNITY_Dashboard Stat Card|Dashboard Stat Card]]
- [[_COMMUNITY_Dashboard Overview Tests|Dashboard Overview Tests]]
- [[_COMMUNITY_App Bootstrap & Routing|App Bootstrap & Routing]]
- [[_COMMUNITY_Entity Mutation Hooks|Entity Mutation Hooks]]
- [[_COMMUNITY_Error & BuildInfo Components|Error & BuildInfo Components]]
- [[_COMMUNITY_Dialog & State Test Helpers|Dialog & State Test Helpers]]
- [[_COMMUNITY_Login Form & Actions|Login Form & Actions]]
- [[_COMMUNITY_Dashboard Layout & Drawer|Dashboard Layout & Drawer]]
- [[_COMMUNITY_Activity Row Display|Activity Row Display]]
- [[_COMMUNITY_Event Card Display|Event Card Display]]
- [[_COMMUNITY_Event Floor Page Tests|Event Floor Page Tests]]
- [[_COMMUNITY_FloorMap CRUD Hooks|FloorMap CRUD Hooks]]
- [[_COMMUNITY_FloorMap Service Layer|FloorMap Service Layer]]
- [[_COMMUNITY_Auth Bootstrap & Actions|Auth Bootstrap & Actions]]
- [[_COMMUNITY_Dashboard Tests|Dashboard Tests]]
- [[_COMMUNITY_Staff Page Tests|Staff Page Tests]]
- [[_COMMUNITY_Activity Log Service|Activity Log Service]]
- [[_COMMUNITY_Auth Guard & Selectors|Auth Guard & Selectors]]
- [[_COMMUNITY_Dashboard Page Layout|Dashboard Page Layout]]
- [[_COMMUNITY_Event CRUD Hooks Tests|Event CRUD Hooks Tests]]
- [[_COMMUNITY_Organization Service Layer|Organization Service Layer]]
- [[_COMMUNITY_Venue Service Layer|Venue Service Layer]]
- [[_COMMUNITY_Firebase Config & Hooks|Firebase Config & Hooks]]
- [[_COMMUNITY_User Management Hooks|User Management Hooks]]
- [[_COMMUNITY_PWA Update Notification|PWA Update Notification]]
- [[_COMMUNITY_Event Floor Preview|Event Floor Preview]]
- [[_COMMUNITY_Event Form & Zod Resolver|Event Form & Zod Resolver]]
- [[_COMMUNITY_Events Page Tests|Events Page Tests]]
- [[_COMMUNITY_Event Mutation Hooks|Event Mutation Hooks]]
- [[_COMMUNITY_Venues Page Tests|Venues Page Tests]]
- [[_COMMUNITY_Navigation Drawer|Navigation Drawer]]
- [[_COMMUNITY_Recent Activity Card|Recent Activity Card]]
- [[_COMMUNITY_Dashboard View Context|Dashboard View Context]]
- [[_COMMUNITY_Grid Layer & Utils|Grid Layer & Utils]]
- [[_COMMUNITY_Tables Page Tests|Tables Page Tests]]
- [[_COMMUNITY_Create Venue Dialog|Create Venue Dialog]]
- [[_COMMUNITY_Event Form Mapper|Event Form Mapper]]
- [[_COMMUNITY_Venue Settings Page|Venue Settings Page]]
- [[_COMMUNITY_Redux Persist Root Reducer|Redux Persist Root Reducer]]
- [[_COMMUNITY_Navigation Drawer Tests|Navigation Drawer Tests]]
- [[_COMMUNITY_Event Display Mapper|Event Display Mapper]]
- [[_COMMUNITY_Floor Editor Shell Tests|Floor Editor Shell Tests]]
- [[_COMMUNITY_FloorMaps Page Tests|FloorMaps Page Tests]]
- [[_COMMUNITY_Auth Redux Slice|Auth Redux Slice]]
- [[_COMMUNITY_Authorization Layout|Authorization Layout]]
- [[_COMMUNITY_Login Page Tests|Login Page Tests]]
- [[_COMMUNITY_Create Staff Dialog Tests|Create Staff Dialog Tests]]
- [[_COMMUNITY_Venues Table Display|Venues Table Display]]
- [[_COMMUNITY_FloorMap Query Hooks|FloorMap Query Hooks]]
- [[_COMMUNITY_Table Shape Tests|Table Shape Tests]]
- [[_COMMUNITY_Floor Editor Page Tests|Floor Editor Page Tests]]
- [[_COMMUNITY_Active Venue Hook Tests|Active Venue Hook Tests]]
- [[_COMMUNITY_App Update Tests|App Update Tests]]
- [[_COMMUNITY_Confirm Activate Dialog|Confirm Activate Dialog]]
- [[_COMMUNITY_Delete Event Dialog|Delete Event Dialog]]
- [[_COMMUNITY_Event Card Tests|Event Card Tests]]
- [[_COMMUNITY_Venue Floor Editor Tests|Venue Floor Editor Tests]]
- [[_COMMUNITY_Venue Card Display|Venue Card Display]]
- [[_COMMUNITY_Onboarding Step Component|Onboarding Step Component]]
- [[_COMMUNITY_Event Form Dialog Tests|Event Form Dialog Tests]]
- [[_COMMUNITY_Object Helper Utils|Object Helper Utils]]
- [[_COMMUNITY_Container Size Hook Tests|Container Size Hook Tests]]
- [[_COMMUNITY_Reservation Search|Reservation Search]]
- [[_COMMUNITY_Venue Settings Hook|Venue Settings Hook]]
- [[_COMMUNITY_Vite Env Types|Vite Env Types]]

## God Nodes (most connected - your core abstractions)
1. `mapToFirestoreServiceError()` - 79 edges
2. `ThemeProvider()` - 47 edges
3. `FirestoreServiceError` - 36 edges
4. `useAppSelector()` - 35 edges
5. `useDrawer()` - 31 edges
6. `useActiveVenue()` - 27 edges
7. `FloorMap` - 26 edges
8. `formatDocumentDates()` - 26 edges
9. `Event` - 24 edges
10. `query()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `useActiveVenues()` --calls--> `query()`  [INFERRED]
  utils/react-query/useFirestoreCollection.ts → modules/dashboard/__tests__/hooks/useDashboardOverview.test.tsx
- `VenueFloorEditorPage()` --calls--> `useFloorMap()`  [EXTRACTED]
  modules/floorEditor/pages/VenueFloorEditorPage.tsx → hooks/floorMaps.hooks.ts
- `useAppUpdate()` --calls--> `useRegisterSW()`  [INFERRED]
  modules/app/hooks/useAppUpdate.ts → testing/__mocks__/virtual-pwa-register-react.ts
- `getActivityLogsByOrganization()` --calls--> `query()`  [INFERRED]
  services/activityLogs.ts → modules/dashboard/__tests__/hooks/useDashboardOverview.test.tsx
- `getActivityLogsByVenue()` --calls--> `query()`  [INFERRED]
  services/activityLogs.ts → modules/dashboard/__tests__/hooks/useDashboardOverview.test.tsx

## Import Cycles
- None detected.

## Communities (107 total, 10 thin omitted)

### Community 0 - "Floor Map Management UI"
Cohesion: 0.05
Nodes (32): FloorEditorShellProps, COLOR_PRESETS, CreateFloorMapDialog(), headerCellSx, STATUS_STYLE, MobileFloorMapCard(), STATUS_STYLE, defaultProps (+24 more)

### Community 1 - "Staff Management UI"
Cohesion: 0.07
Nodes (34): FormErrors, FormState, INITIAL_FORM, getInitials(), StaffCard(), StaffCardProps, getInitials(), StaffDetailsModal() (+26 more)

### Community 2 - "Reservation Management UI"
Cohesion: 0.06
Nodes (28): ReservationCardProps, ReservationDetailModalProps, headerCellSx, ReservationTableProps, ReservationTabsProps, TAB_OPTIONS, CARD_CONFIGS, StatCardConfig (+20 more)

### Community 3 - "Activity & Event FloorMap Hooks"
Cohesion: 0.12
Nodes (23): useActivityLog(), useActivityLogsByOrganization(), useActivityLogsByVenue(), useCreateActivityLog(), useDeleteActivityLog(), useCreateEventFloorMap(), useDeleteEventFloorMap(), useEventFloorMapsByEvent() (+15 more)

### Community 4 - "Floor Editor Canvas Controls"
Cohesion: 0.09
Nodes (22): INITIAL_STATE, INITIAL_TRANSFORM, DEFAULT_PAN_BOUNDS, mockQueryClient, mockTables, mockUseTablesByFloorMap, mockUseUpdateTable, DEFAULT_CONTAINER_SIZE (+14 more)

### Community 5 - "Event FloorMap Service"
Cohesion: 0.11
Nodes (27): COLLECTION_NAME, createEventFloorMap(), createEventWithSnapshot(), deleteEventFloorMap(), eventFloorMapDocRef(), getEventFloorMap(), getEventFloorMapsByEvent(), getEventFloorMapsByVenue() (+19 more)

### Community 6 - "Core Firestore Data Hooks"
Cohesion: 0.25
Nodes (21): useEventFloorMap(), useEvent(), useFloorMap(), useGuest(), useGuestsByOrganization(), useReservation(), useReservationsByEvent(), useUpdateReservation() (+13 more)

### Community 7 - "Reservation Mutation Hooks"
Cohesion: 0.11
Nodes (20): useFindOrCreateGuest(), useUpdateGuest(), useCreateReservationWithTableAssignment(), useDeleteReservation(), CREATE_DEFAULTS, createUserId(), formSchema, FormValues (+12 more)

### Community 8 - "Shape Library & Preview"
Cohesion: 0.12
Nodes (19): BASIC_SHAPES, SHAPE_PREVIEW_COLORS, TablePreviewSvgProps, VENUE_FEATURES, TableShape(), LibrarySidebarProps, LibraryTableTemplate, PlaceTableParams (+11 more)

### Community 9 - "Live Operations Feed UI"
Cohesion: 0.09
Nodes (13): LiveStatusRowConfig, ROW_CONFIG, RowIcon, standardRows, DashboardHeaderProps, DashboardMetricCard, DrawerContextType, LiveOperationsFeedHeaderProps (+5 more)

### Community 10 - "Reservation Form Tests"
Cohesion: 0.08
Nodes (22): DialogProps, existingReservation, fillRequiredCreateFields(), getPickerInput(), guestProfile, mockCreateReservationMutateAsync, mockDeleteReservationMutateAsync, mockFindOrCreateGuestMutateAsync (+14 more)

### Community 11 - "Event Service Layer"
Cohesion: 0.18
Nodes (22): mapToFirestoreServiceError(), COLLECTION_NAME, createEvent(), deleteEvent(), eventDocRef(), getEvent(), getEventsByOrganization(), getEventsByVenue() (+14 more)

### Community 12 - "Venue Selection & CRUD"
Cohesion: 0.16
Nodes (17): useCreateUser(), useCreateVenue(), useDeleteVenue(), useUpdateVenue(), venueKeys, SelectVenueHandler, useSelectVenue(), useVenuesQuery() (+9 more)

### Community 13 - "Floor Canvas Rendering"
Cohesion: 0.13
Nodes (13): FloorCanvas(), DEFAULT_PAN_BOUNDS, tableLayerHandlerMocks, FloorCanvasProps, animateTransform(), clampPosition(), computeCenterAnchoredZoom(), computeFingerAnchoredZoom() (+5 more)

### Community 14 - "Venues List UI States"
Cohesion: 0.16
Nodes (8): UseVenuesQueryReturn, VenueCardProps, VenuesErrorStateProps, VenuesHeaderProps, VenuesLoadingStateProps, VenuesOnboardingProps, VenuesTableProps, Venue

### Community 15 - "Table Properties Panel"
Cohesion: 0.13
Nodes (18): useDeleteTable(), useTable(), PRESET_COLORS, PropertiesPanel(), colorSwatchSx(), deleteButtonSx, floorSettingsSectionSx, panelContentSx (+10 more)

### Community 16 - "Dashboard Guards & Store"
Cohesion: 0.15
Nodes (12): DashboardGuard(), STEP_DEFS, VenuesOnboarding(), RootState, store, selectCompletedSteps(), selectHasVenues(), selectIsOnboardingComplete() (+4 more)

### Community 17 - "Dashboard Overview Computation"
Cohesion: 0.16
Nodes (18): EventFloorPreview(), ACTIVE_RESERVATION_STATUSES, buildActivityFeed(), clampProgress(), classifyActivity(), computeDashboardMetrics(), computeLiveStatusRows(), countFloorStatuses() (+10 more)

### Community 18 - "Authentication Service Layer"
Cohesion: 0.15
Nodes (18): auth, AUTH_ERROR_MESSAGES, AuthorizationServiceError, AuthStateCallback, getCurrentUser(), isFirebaseLikeError(), loginUser(), logoutUser() (+10 more)

### Community 19 - "Event Selector & Table"
Cohesion: 0.13
Nodes (12): EventSelectorProps, FIXED_NOW, getEventRelativeLabel(), headerCellSx, STATUS_STYLE, STATUS_TEXT_COLOR, defaultProps, EventsTableProps (+4 more)

### Community 20 - "Filter & Tabs Components"
Cohesion: 0.13
Nodes (11): FilterButton(), defaultTabs, EventCardProps, EventDateBlock, EventFormDialogProps, EventsCrudReturn, EventTab, FilterButtonProps (+3 more)

### Community 21 - "Guest Service Layer"
Cohesion: 0.20
Nodes (17): COLLECTION_NAME, createGuest(), deleteGuest(), findOrCreateGuest(), getGuest(), getGuestByPhone(), getGuestsByOrganization(), guestDocRef() (+9 more)

### Community 22 - "Reservation Service Layer"
Cohesion: 0.21
Nodes (18): query(), ACTIVE_RESERVATION_STATUSES, COLLECTION_NAME, createReservation(), createReservationWithTableAssignment(), deleteReservation(), getReservation(), getReservationsByEvent() (+10 more)

### Community 23 - "Event Tables Page Tests"
Cohesion: 0.12
Nodes (16): createMockEvent(), createMockEventFloorMap(), createMockReservation(), createMockTable(), DrawerStateProbe(), mockNavigate, MockTable, mockUseEvent (+8 more)

### Community 24 - "Per-Venue Data Hooks"
Cohesion: 0.33
Nodes (14): useEventsByVenue(), useFloorMapsByVenue(), useReservationsByVenue(), useTablesByVenue(), ActiveVenue, useActiveVenue(), useVenuesByOwner(), EventsPage() (+6 more)

### Community 25 - "Floor Editor Shell & Selection"
Cohesion: 0.18
Nodes (12): useUpdateFloorMap(), useCreateTable(), FloorEditorShell(), StatusBar(), useSelection(), UseSelectionReturn, CursorPosition, StatusBarProps (+4 more)

### Community 26 - "FloorMap Resolution Hooks"
Cohesion: 0.17
Nodes (10): useActiveFloorMap(), AutoCreateResult, useAutoCreateFloorMap(), useResolveFloorMapId(), FloorEditorPage(), VenueFloorEditorPage(), mockUseActiveFloorMap, mockUseFloorMap (+2 more)

### Community 27 - "Dashboard Stat Card"
Cohesion: 0.15
Nodes (8): metricToneAccent, mockMetric, DashboardMetricTone, DashboardStatCardProps, Palette, PaletteOptions, theme, ThemePalette

### Community 28 - "Dashboard Overview Tests"
Cohesion: 0.12
Nodes (15): activeEvent, floorMap, mockUseActiveVenue, mockUseEventFloorMap, mockUseEventsByVenue, mockUseFloorMap, mockUseGuestsByOrganization, mockUseReservationsByEvent (+7 more)

### Community 29 - "App Bootstrap & Routing"
Cohesion: 0.17
Nodes (9): App(), container, rootCacheWindow, RoutesConfig, persistor, TabletuneRouter(), queryClient, QueryProvider() (+1 more)

### Community 30 - "Entity Mutation Hooks"
Cohesion: 0.16
Nodes (10): activityLogKeys, eventFloorMapKeys, floorMapKeys, guestKeys, reservationKeys, tableKeys, userKeys, useUpdateTable() (+2 more)

### Community 31 - "Error & BuildInfo Components"
Cohesion: 0.16
Nodes (7): useBuildInfo(), mockFetch, TestComponent(), BuildInfo, ErrorDialogProps, ErrorStateProps, UseAppUpdateResult

### Community 32 - "Dialog & State Test Helpers"
Cohesion: 0.15
Nodes (3): defaultProps, ThemeProvider(), ThemeProviderProps

### Community 33 - "Login Form & Actions"
Cohesion: 0.22
Nodes (11): LoginFormValues, loginSchema, useLoginActions(), useLoginForm(), AuthorizationPage(), Form, StyledTextField, SubmitButton (+3 more)

### Community 34 - "Dashboard Layout & Drawer"
Cohesion: 0.19
Nodes (7): DashboardHeader(), DrawerContext, DrawerContextProvider(), useDrawer(), DashboardLayoutInner(), mockUseActiveVenue, TestComponent()

### Community 35 - "Activity Row Display"
Cohesion: 0.15
Nodes (11): ActivityRow(), ActivityToneConfig, TONE_CONFIG, ToneIcon, makeItem(), minutesAgo(), ActivityRowProps, DashboardActivityItem (+3 more)

### Community 36 - "Event Card Display"
Cohesion: 0.26
Nodes (10): EventCard(), getAccentBackground(), EventAccentColor, EventDisplayData, accentColorValues, filterEventsBySearch(), filterEventsByTab(), statusBackgroundColors (+2 more)

### Community 37 - "Event Floor Page Tests"
Cohesion: 0.12
Nodes (13): MockFloorCanvas, mockMap, mockNavigate, mockToggleDrawer, mockUseAppSelector, mockUseAutoCreateFloorMap, mockUseEvent, mockUseEventFloorMap (+5 more)

### Community 38 - "FloorMap CRUD Hooks"
Cohesion: 0.17
Nodes (11): floorKeys, useCreateFloorMap(), COLLECTION_NAME, createFloorMap(), deleteFloorMap(), floorMapDocRef(), getFloorMapsByOwner(), updateFloorMap() (+3 more)

### Community 39 - "FloorMap Service Layer"
Cohesion: 0.24
Nodes (13): COLLECTION_NAME, createFloorMap(), deleteFloorMap(), floorMapDocRef(), getActiveFloorMap(), getFloorMap(), getFloorMapsByVenue(), setActiveFloorMap() (+5 more)

### Community 40 - "Auth Bootstrap & Actions"
Cohesion: 0.21
Nodes (9): AuthStateBootstrap(), mockDispatch, mockInitializeAuthState, mockTeardownAuthStateListener, UseDashboardActionsResult, initializeAuthState, logoutThunk, teardownAuthStateListener() (+1 more)

### Community 41 - "Dashboard Tests"
Cohesion: 0.15
Nodes (11): activeOverview, defaultActions, DrawerStateObserver(), emptyOverview, mockNavigate, mockUseAppSelector, mockUseDashboardActions, mockUseDashboardOverview (+3 more)

### Community 42 - "Staff Page Tests"
Cohesion: 0.14
Nodes (12): mockCreateMutate, mockDeleteMutate, mockNavigate, mockUpdateMutate, mockUseAppSelector, mockUseCreateUserAutoId, mockUseDeleteUser, mockUsers (+4 more)

### Community 43 - "Activity Log Service"
Cohesion: 0.24
Nodes (12): activityLogDocRef(), COLLECTION_NAME, createActivityLog(), deleteActivityLog(), getActivityLog(), getActivityLogsByOrganization(), getActivityLogsByVenue(), logActivity() (+4 more)

### Community 44 - "Auth Guard & Selectors"
Cohesion: 0.23
Nodes (8): AuthorizationGuard(), mockUseAppSelector, selectAuthInitialized(), selectAuthInitializedMemoized, selectIsAuthenticated(), selectIsAuthenticatedMemoized, selectUser(), selectUserMemoized

### Community 45 - "Dashboard Page Layout"
Cohesion: 0.31
Nodes (9): NavigationDrawer(), useDashboardActions(), Dashboard(), DashboardRoot, StyledSearchField, StyledTabs, formatOperationsDate(), getGreeting() (+1 more)

### Community 46 - "Event CRUD Hooks Tests"
Cohesion: 0.17
Nodes (11): baseFormValues, mockCreateMutate, mockDeleteMutate, mockEvent, mockSelectUser, mockSetActiveMutate, mockSetActiveOptions, mockUpdateMutate (+3 more)

### Community 47 - "Organization Service Layer"
Cohesion: 0.26
Nodes (11): COLLECTION_NAME, createOrganization(), deleteOrganization(), getOrganization(), orgDocRef(), updateOrganization(), firebaseInstanceMocks, firestoreModuleMocks (+3 more)

### Community 48 - "Venue Service Layer"
Cohesion: 0.26
Nodes (11): firebaseInstanceMocks, firestoreModuleMocks, COLLECTION_NAME, createVenue(), deleteVenue(), getVenue(), getVenuesByOwner(), updateVenue() (+3 more)

### Community 49 - "Firebase Config & Hooks"
Cohesion: 0.23
Nodes (4): firebaseConfig, app, db, useActiveVenues()

### Community 50 - "User Management Hooks"
Cohesion: 0.32
Nodes (9): useCreateUserAutoId(), useDeleteUser(), userKeys, useUpdateUser(), useUsersByOrganization(), StaffPage(), AppUser, CreateAppUserInput (+1 more)

### Community 51 - "PWA Update Notification"
Cohesion: 0.20
Nodes (8): AppUpdateNotification(), useAppUpdate(), mockSetNeedRefresh, mockSwUpdate, mockUseRegisterSW, TestComponent(), RegisterSWOptions, useRegisterSW()

### Community 52 - "Event Floor Preview"
Cohesion: 0.18
Nodes (5): LEGEND_STATUSES, mockFloorMap, mockUseContainerSize, FloorStatusCounts, DEFAULT_STATUS_COLORS

### Community 53 - "Event Form & Zod Resolver"
Cohesion: 0.24
Nodes (7): DEFAULT_VALUES, EventFormDialog(), validFormData, eventFormSchema, TestFormData, testSchema, zodResolver()

### Community 54 - "Events Page Tests"
Cohesion: 0.18
Nodes (11): createStore(), FIXED_NOW, mockCreateEvent, mockDeleteEvent, mockEvents, mockNavigate, mockReservationsByVenue, mockUpdateEvent (+3 more)

### Community 55 - "Event Mutation Hooks"
Cohesion: 0.35
Nodes (7): useCreateEvent(), useDeleteEvent(), useSetActiveEvent(), useUpdateEvent(), eventKeys, useEventsCrud(), EventStatus

### Community 56 - "Venues Page Tests"
Cohesion: 0.18
Nodes (8): mockUseCreateFloorMap, mockUseCreateVenue, mockUseDeleteVenue, mockUser, mockUseSelectVenue, mockUseUpdateVenue, mockUseVenuesQuery, queryClient

### Community 57 - "Navigation Drawer"
Cohesion: 0.27
Nodes (7): NAV_SECTIONS, DrawerFooterBox, DrawerHeaderBox, NavSectionTitle, NavigationDrawerProps, NavItem, NavSection

### Community 58 - "Recent Activity Card"
Cohesion: 0.22
Nodes (3): makeItem(), minutesAgo(), RecentActivityCardProps

### Community 59 - "Dashboard View Context"
Cohesion: 0.29
Nodes (6): DashboardViewContext, DashboardViewProvider(), useDashboardView(), TestComponent(), DashboardViewContextType, FloorMapsPage()

### Community 60 - "Grid Layer & Utils"
Cohesion: 0.27
Nodes (4): GridLayerProps, clampPanBounds(), ClampPanBoundsParams, ROOM_BORDER_DASH

### Community 61 - "Tables Page Tests"
Cohesion: 0.20
Nodes (5): mockUseActiveVenue, mockUseEventsByVenue, mockUser, mockUseVenuesByOwner, queryClient

### Community 62 - "Create Venue Dialog"
Cohesion: 0.36
Nodes (7): CreateVenueDialog(), CreateVenueDialogProps, VENUE_TYPE_OPTIONS, CreateVenueFormValues, createVenueSchema, venueTypeLiterals, useCreateVenueForm()

### Community 63 - "Event Form Mapper"
Cohesion: 0.31
Nodes (7): mockFirestoreEvent, mockFormValues, eventToFormValues(), formValuesToCreate(), formValuesToUpdate(), CreateEventInput, UpdateEventInput

### Community 64 - "Venue Settings Page"
Cohesion: 0.33
Nodes (5): VenueSettings(), backButtonSx, contentCardSx, pageContainerSx, mockNavigate

### Community 65 - "Redux Persist Root Reducer"
Cohesion: 0.28
Nodes (6): authenticationPersistConfig, persistedAuthenticationReducer, persistedVenueReducer, rootReducer, venuePersistConfig, VenueState

### Community 66 - "Navigation Drawer Tests"
Cohesion: 0.25
Nodes (6): defaultActions, defaultUser, mockUseAppSelector, mockUseBuildInfo, mockUseDashboardActions, mockUseDashboardView

### Community 67 - "Event Display Mapper"
Cohesion: 0.32
Nodes (6): mockEvent, EventDisplayStatus, EVENT_STATUS_DISPLAY_MAP, mapFirestoreEventsToDisplayData(), mapFirestoreEventToDisplayData(), MONTH_ABBREVIATIONS

### Community 68 - "Floor Editor Shell Tests"
Cohesion: 0.25
Nodes (7): mockInvalidateQueries, mockUseCanvasZoom, mockUseContainerSize, mockUseCreateTable, mockUseSelection, mockUseTablesByFloorMap, mockUseUpdateFloorMap

### Community 69 - "FloorMaps Page Tests"
Cohesion: 0.25
Nodes (3): mockUseFloorMaps, mockUser, queryClient

### Community 70 - "Auth Redux Slice"
Cohesion: 0.36
Nodes (5): AuthenticationSlice, initialState, AuthenticationState, LoginWithEmailPayload, User

### Community 71 - "Authorization Layout"
Cohesion: 0.43
Nodes (3): Content, LayoutRoot, Logo

### Community 72 - "Login Page Tests"
Cohesion: 0.29
Nodes (4): defaultActions, mockUseAppSelector, mockUseLoginActions, mockUseLoginForm

### Community 73 - "Create Staff Dialog Tests"
Cohesion: 0.43
Nodes (5): defaultProps, fillAllFields(), getFirstNameInput(), getLastNameInput(), getPasswordInput()

### Community 75 - "FloorMap Query Hooks"
Cohesion: 0.60
Nodes (5): useCreateFloorMap(), useDeleteFloorMap(), useSetActiveFloorMap(), useVenue(), useFloorMaps()

### Community 76 - "Table Shape Tests"
Cohesion: 0.33
Nodes (3): DEFAULT_PAN_BOUNDS, mockGroupController, TableShapeProps

### Community 77 - "Floor Editor Page Tests"
Cohesion: 0.33
Nodes (5): MockFloorEditorShell, mockMap, mockUseAutoCreateFloorMap, mockUseMediaQuery, mockUseResolveFloorMapId

### Community 78 - "Active Venue Hook Tests"
Cohesion: 0.40
Nodes (4): mockDispatch, mockSelectSelectedVenueId, mockSelectUser, mockUseVenuesByOwner

### Community 79 - "App Update Tests"
Cohesion: 0.40
Nodes (3): mockClosePrompt, mockUpdateServiceWorker, mockUseAppUpdate

### Community 82 - "Event Card Tests"
Cohesion: 0.40
Nodes (3): mockEvent, mockEventCancelled, mockEventDraft

### Community 83 - "Venue Floor Editor Tests"
Cohesion: 0.40
Nodes (3): MockFloorEditorShell, mockUseFloorMap, mockUseMediaQuery

### Community 84 - "Venue Card Display"
Cohesion: 0.50
Nodes (3): getUpdatedDate(), VENUE_TYPE_COLORS, VenueCard()

## Knowledge Gaps
- **354 isolated node(s):** `app`, `mockLogs`, `mockSnapshot`, `mockSnapshots`, `mockFloorMaps` (+349 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `ThemeProvider()` connect `Dialog & State Test Helpers` to `Staff Management UI`, `Reservation Management UI`, `Live Operations Feed UI`, `Reservation Form Tests`, `Venues List UI States`, `Dashboard Guards & Store`, `Filter & Tabs Components`, `Event Tables Page Tests`, `Dashboard Stat Card`, `App Bootstrap & Routing`, `Activity Row Display`, `Event Floor Page Tests`, `Dashboard Tests`, `Staff Page Tests`, `Events Page Tests`, `Venues Page Tests`, `Recent Activity Card`, `Tables Page Tests`, `Venue Settings Page`, `Navigation Drawer Tests`, `FloorMaps Page Tests`, `Create Staff Dialog Tests`, `App Update Tests`, `Confirm Activate Dialog`, `Delete Event Dialog`, `Event Card Tests`, `Onboarding Step Component`, `Event Form Dialog Tests`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **Why does `useAppSelector()` connect `Per-Venue Data Hooks` to `Login Form & Actions`, `Reservation Mutation Hooks`, `FloorMap Query Hooks`, `Auth Guard & Selectors`, `Dashboard Page Layout`, `Venue Selection & CRUD`, `Dashboard Guards & Store`, `User Management Hooks`, `Event Mutation Hooks`, `Navigation Drawer`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Why does `FirestoreServiceError` connect `Activity & Event FloorMap Hooks` to `Event FloorMap Service`, `FloorMap CRUD Hooks`, `Reservation Mutation Hooks`, `FloorMap Service Layer`, `Event Service Layer`, `Venue Selection & CRUD`, `Activity Log Service`, `Organization Service Layer`, `Venue Service Layer`, `User Management Hooks`, `Filter & Tabs Components`, `Guest Service Layer`, `Reservation Service Layer`, `Event Mutation Hooks`, `FloorMap Resolution Hooks`, `Entity Mutation Hooks`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **What connects `app`, `mockLogs`, `mockSnapshot` to the rest of the system?**
  _354 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Floor Map Management UI` be split into smaller, more focused modules?**
  _Cohesion score 0.05325140809011777 - nodes in this community are weakly interconnected._
- **Should `Staff Management UI` be split into smaller, more focused modules?**
  _Cohesion score 0.06936026936026936 - nodes in this community are weakly interconnected._
- **Should `Reservation Management UI` be split into smaller, more focused modules?**
  _Cohesion score 0.06352941176470588 - nodes in this community are weakly interconnected._