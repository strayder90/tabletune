# Directory Structure

```
├── index.html                  # Vite HTML entry
├── package.json
├── package-lock.json
├── vite.config.ts              # Vite config + path aliases + PWA
├── pwa-assets.config.ts         # PWA asset generation config
├── tsconfig.json               # Extends tsconfig.app.json
├── tsconfig.app.json           # Strict TS config with path aliases
├── tsconfig.test.json          # Test-specific TS config
├── tsconfig.node.json          # Node-specific TS config
├── vitest.config.ts            # Vitest configuration
├── eslint.config.mjs           # ESLint flat config
├── .babelrc                    # Babel configuration
├── firebase.json               # Firebase Hosting config
├── opencode.json               # opencode configuration
├── Dockerfile                  # Local/container dev image
├── .gitignore
├── .firebaserc                 # Firebase project aliases
├── .github/
│   └── workflows/              # GitHub Actions deployment workflows
├── README.md                    # Project overview and quick start
├── LICENSE                      # Project license
├── Instructions.md              # Project setup/usage instructions
├── AGENTS.md                   # Project conventions (canonical)
├── CLAUDE.md                   # Claude Code adapter, imports AGENTS.md
├── CONTEXT7_LIBRARY.md         # Library-ID map for Context7
├── scripts/
│   └── generate-build-info.mjs # Build metadata generation
│
├── src/
│   ├── main.tsx                # App entry — provider hierarchy root
│   ├── App.tsx                 # Root component → TabletuneRouter
│   ├── TabletuneRouter.tsx     # useRoutes() wrapper
│   ├── vite-env.d.ts           # Vite ambient types
│   ├── postcss.config.ts       # PostCSS config
│   │
│   ├── modules/
│   │   ├── routes.tsx          # RouteObject[] config
│   │   │
│   │   ├── authorization/      # Auth feature module
│   │   │   ├── types.ts        # AuthorizationGuardProps
│   │   │   ├── __tests__/      # Mirrors components/layout/pages/services/types
│   │   │   ├── components/
│   │   │   │   ├── AuthorizationGuard.tsx   # Route guard (reads Redux)
│   │   │   │   ├── AuthStateBootstrap.tsx   # Firebase listener initializer
│   │   │   │   └── DashboardGuard.tsx       # Dashboard-scoped route guard
│   │   │   ├── pages/
│   │   │   │   └── AuthorizationPage.tsx   # Login page
│   │   │   ├── forms/
│   │   │   │   └── loginSchema.ts          # Zod schema
│   │   │   ├── hooks/
│   │   │   │   ├── useLoginForm.ts         # RHF hook (no resolver)
│   │   │   │   └── useLoginActions.ts       # Login dispatch + navigation
│   │   │   ├── layout/
│   │   │   │   └── AuthorizationLayout.tsx  # Login page layout wrapper
│   │   │   ├── services/
│   │   │   │   └── authService.ts          # Firebase auth abstraction
│   │   │   ├── styles/                     # Styled MUI components
│   │   │   └── utils/
│   │   │       └── helpers.ts              # Module-local helpers
│   │   │
│   │   ├── dashboard/          # Dashboard + operations shell module
│   │   │   ├── types.ts
│   │   │   ├── __tests__/      # Mirrors components/hooks/layout/pages/utils
│   │   │   ├── components/     # Header, drawer, cards, grids, feed, bottom nav
│   │   │   ├── hooks/          # Dashboard actions, drawer, dashboard view
│   │   │   ├── layout/         # DashboardLayout
│   │   │   ├── pages/          # Dashboard, EventFloorView, PlaceholderPage
│   │   │   ├── styles/         # Dashboard/Navigation/Placeholder styled MUI
│   │   │   └── utils/          # Event filtering/sorting/formatting helpers
│   │   │
│   │   ├── floorEditor/        # Floor plan editor module
│   │   │   ├── types.ts
│   │   │   ├── components/     # FloorEditorShell, FloorCanvas, FloorEditorTopBar, GridLayer, LibrarySidebar, PropertiesPanel, StatusBar, TableLayer, TableShape, ReservationFormDialog
│   │   │   ├── hooks/          # Canvas zoom, container size, selection, floor map resolution, auto-create
│   │   │   ├── pages/          # EventFloorPage, FloorEditorPage, VenueFloorEditorPage
│   │   │   ├── styles/         # Editor page styled MUI components
│   │   │   └── utils/          # Grid/snap/table/canvas-gesture utilities
│   │   │
│   │   ├── floors/              # Floor map management module
│   │   │   ├── types.ts
│   │   │   ├── components/     # CreateFloorMapDialog, RenameFloorMapDialog, DeleteFloorMapDialog, FloorMapsTable, MobileFloorMapCard
│   │   │   ├── hooks/          # useFloorMaps
│   │   │   ├── forms/          # floorMapSchema
│   │   │   ├── utils/          # floorMapUtils
│   │   │   ├── styles/         # floorMaps.styles
│   │   │   └── pages/          # FloorMapsPage
│   │   │
│   │   ├── events/             # Event management module
│   │   │   ├── types.ts
│   │   │   ├── components/     # EventCard, EventFormDialog, DeleteEventDialog, ConfirmActivateDialog, SegmentedTabs, FilterButton, LoadMoreButton
│   │   │   ├── hooks/          # useEventsCrud
│   │   │   ├── pages/          # EventsPage
│   │   │   ├── utils/          # eventMapper, eventsData, eventDisplayMapper
│   │   │   ├── validation/     # Zod event schemas
│   │   │   └── __tests__/
│   │   │
│   │   ├── reservations/       # Reservation management module
│   │   │   ├── types.ts
│   │   │   ├── components/     # EventSelector, ReservationTabs, ReservationSearch, StatCards, ReservationCard, ReservationTable, ReservationDetailModal
│   │   │   ├── hooks/          # useReservationsPage
│   │   │   ├── pages/          # ReservationsPage, AssignTablePage, ReservationFloorPlanPage
│   │   │   ├── utils/
│   │   │   └── __tests__/
│   │   │
│   │   ├── tables/             # Table operations module
│   │   │   ├── types.ts
│   │   │   ├── components/     # EventsTable, TableCard
│   │   │   ├── pages/          # TablesPage, EventAllTablesPage
│   │   │   └── __tests__/
│   │   │
│   │   ├── staff/              # Staff management module
│   │   │   ├── types.ts        # StaffMember, StaffRole
│   │   │   ├── components/     # StaffTable, StaffFilters, CreateStaffDialog, StaffCard, StaffDetailsModal, StaffSearch
│   │   │   ├── pages/          # StaffPage
│   │   │   ├── styles/
│   │   │   ├── index.ts        # Barrel export
│   │   │   └── __tests__/
│   │   │
│   │   ├── venues/             # Venue management module
│   │   │   ├── types.ts
│   │   │   ├── index.ts        # Barrel export
│   │   │   ├── components/     # CreateVenueDialog, VenueCard, VenuesEmptyState, VenuesErrorState, VenuesHeader, VenuesTable
│   │   │   ├── forms/          # createVenueSchema
│   │   │   ├── hooks/          # useCreateVenueForm, useSelectVenue, useVenuesQuery
│   │   │   └── pages/          # VenuesPage
│   │   │
│   │   ├── settings/           # Settings hub module (route: /admin/settings)
│   │   │   ├── types.ts
│   │   │   ├── __tests__/      # SettingsPage, SettingsCard, SecurityCard, constants, gates
│   │   │   ├── constants/      # settingsCategories
│   │   │   ├── components/     # SettingsCard, SecurityCard
│   │   │   ├── pages/          # SettingsPage
│   │   │   ├── styles/         # resolveAccent + shared card/chip styles
│   │   │   └── utils/          # settingsGates
│   │   │
│   │   └── app/                # App-level UX module
│   │       ├── types.ts
│   │       ├── __tests__/      # Mirrors components/hooks
│   │       ├── constants/      # App-level constants (index.ts — only APP_NAME)
│   │       ├── components/     # AppUpdateNotification, ErrorState, ErrorDialog, LoadingSpinner, PageShell, PageHeader, PageScrollArea
│   │       ├── hooks/          # Build info + app update hooks
│   │       └── utils/          # errorMessages
│   │
│   ├── redux/                  # Global Redux store
│   │   ├── store.ts            # configureStore + persistStore
│   │   ├── rootReducer.ts      # combineReducers with persist
│   │   ├── hooks.ts            # useAppDispatch, useAppSelector
│   │   ├── authentication/     # Auth Redux slice
│   │   │   ├── AuthenticationSlice.ts      # Slice (login/logout/setAuth)
│   │   │   ├── authenticationActions.ts    # Thunks (init/login/logout)
│   │   │   ├── authenticationSelectors.ts  # Memoized selectors
│   │   │   ├── persistedObject.ts          # Persist config
│   │   │   └── types.ts                     # User, AuthenticationState
│   │   └── venue/               # Venue Redux slice
│   │       ├── VenueSlice.ts    # Slice (active venue selection)
│   │       ├── types.ts         # Venue state types
│   │       ├── venueSelectors.ts# Memoized selectors
│   │       ├── persistedObject.ts # Persist config
│   │       └── __tests__/       # Venue slice tests
│   │
│   ├── services/               # Shared Firebase service layer
│   │   ├── activityLogs.ts    # Activity log Firestore ops
│   │   ├── errors.ts          # Error handling
│   │   ├── eventFloorMaps.ts  # Event floor maps Firestore ops
│   │   ├── events.ts          # Events Firestore ops
│   │   ├── floorMaps.ts       # Floor maps Firestore ops
│   │   ├── floors.ts          # Floors Firestore ops
│   │   ├── guests.ts          # Guests Firestore ops
│   │   ├── organizations.ts   # Organizations Firestore ops
│   │   ├── reservations.ts    # Reservations Firestore ops
│   │   ├── tables.ts          # Tables Firestore ops
│   │   ├── users.ts           # Users Firestore ops
│   │   ├── venues.ts          # Venues Firestore ops
│   │   └── __tests__/         # Service tests
│   │
│   ├── hooks/                  # Shared TanStack Query hooks
│   │   ├── queryKeys.ts       # Hierarchical query key factory
│   │   ├── activityLogs.hooks.ts  # Activity log hooks
│   │   ├── eventFloorMaps.hooks.ts # Event floor map hooks
│   │   ├── events.hooks.ts    # Events hooks
│   │   ├── floorMaps.hooks.ts # Floor map hooks
│   │   ├── floors.hooks.ts    # Floors hooks
│   │   ├── guests.hooks.ts    # Guests hooks
│   │   ├── reservations.hooks.ts  # Reservations hooks
│   │   ├── tables.hooks.ts    # Tables hooks
│   │   ├── users.hooks.ts     # Users hooks
│   │   ├── venues.hooks.ts    # Venues hooks
│   │   └── __tests__/         # Hook tests
│   │
│   ├── utils/                  # Global utilities
│   │   ├── helpers.ts          # Generic helpers (sum, etc.)
│   │   ├── date-utils.ts       # Date formatting utilities
│   │   ├── zodResolver.ts      # Custom RHF + Zod resolver
│   │   ├── __tests__/          # Shared utility/provider tests
│   │   ├── mui/                # MUI theme + ThemeProvider
│   │   │   ├── index.ts        # Barrel export
│   │   │   ├── theme.ts        # MUI theme tokens (28 augmented palette tokens)
│   │   │   ├── colorTokens.ts  # Standalone color constants
│   │   │   ├── types.ts        # Theme type definitions
│   │   │   └── ThemeProvider.tsx # Theme provider wrapper
│   │   └── react-query/        # TanStack Query setup + legacy Firestore hooks
│   │       ├── QueryProvider.tsx # QueryClientProvider wrapper
│   │       ├── queryClient.ts   # QueryClient config
│   │       ├── types.ts         # Query-related types
│   │       ├── useFirestoreCollection.ts  # LEGACY — imported by nothing
│   │       ├── useFirestoreDocument.ts    # LEGACY — imported by nothing
│   │       └── useFirestoreMutation.ts    # LEGACY — imported by nothing
│   │
│   ├── firebase/               # Firebase initialization
│   │   ├── firebase.ts         # initializeApp + getAuth + getFirestore
│   │   ├── config.ts           # Env-based FirebaseOptions
│   │   └── types.ts            # Empty stub (`export {}`) — ImportMetaEnv is in src/types/env.d.ts
│   │
│   ├── assets/
│   │   ├── css/
│   │   │   └── reset.css       # CSS reset
│   │   └── images/             # App images and assets
│   │
│   ├── sass/                   # Global SASS styles
│   │   ├── style.scss          # Main entry (imports all partials)
│   │   ├── style.css           # Build artifact (git-ignored via src/sass/*.css, still on disk)
│   │   ├── style.css.map       # Build artifact (git-ignored via src/sass/*.css.map, still on disk)
│   │   ├── abstracts/
│   │   │   ├── _index.scss     # Barrel export
│   │   │   ├── _colors.scss    # Design tokens — color palette
│   │   │   ├── _font.scss      # Typography tokens
│   │   │   ├── _size.scss      # Spacing/sizing tokens
│   │   │   ├── _spacing.scss   # Additional spacing
│   │   │   ├── _breakpoints.scss # Responsive breakpoints (DUPLICATE)
│   │   │   ├── _mixins.scss    # Reusable mixins
│   │   │   └── _variables.scss # General variables
│   │   ├── base/
│   │   │   └── _base.scss      # Global base styles
│   │
│   ├── testing/                # Vitest setup + test-only mocks
│   │   ├── setup.ts
│   │   └── __mocks__/
│   │
│   └── types/
│       ├── env.d.ts           # ImportMetaEnv interface
│       └── firestore.ts        # Firestore document type definitions
│
├── public/                     # Static assets (icons, screenshots, build info)
│
├── docs/                       # Product, page, stack, and guide documentation
│   ├── ai-ecosystem.md         # AI ecosystem documentation
│   ├── index.md                # Documentation index
│   ├── progress.md             # Progress tracking
│   ├── roadmap.md              # Project roadmap
│   ├── database-implementation-roadmap.md  # Database implementation plan
│   ├── architecture/           # Architecture docs
│   ├── floorEditor/            # Floor editor docs
│   ├── guides/                 # User guides
│   ├── pages/                  # Page-specific docs
│   └── stack/                  # Stack documentation
│
├── .ai/                        # AI-assisted dev documentation
│   ├── architecture/           # Architecture docs
│   ├── context/                # Context files for AI
│   ├── memory/                 # Repository intelligence and long-term notes
│   ├── orchestration/          # Multi-agent workflow contracts
│   ├── rules/                  # Coding rules
│   ├── skills/                 # AI skill definitions
│   └── workflows/              # Workflow definitions
│
├── .opencode/                  # opencode execution-layer agents and config
│
├── dist/                       # Production build output
└── dev-dist/                   # PWA dev build output
```

## opencode Execution Layer

`.opencode/` contains execution-layer agent definitions and related opencode configuration. It is separate from `.ai/`, which contains repository knowledge, architecture, rules, skills, workflows, memory, and orchestration documentation.

## Path Aliases (tsconfig.app.json)

| Alias              | Maps To                          |
|--------------------|----------------------------------|
| `@*`               | `./src/*`                        |
| `@modules/*`       | `./src/modules/*`                |
| `@redux/*`         | `./src/redux/*`                  |
| `@utils/*`         | `./src/utils/*`                  |
| `@assets/*`        | `./src/assets/*`                 |
| `@appComponents/*` | `./src/modules/app/components/*` |
| `@constants/*`     | `./src/modules/app/constants/*`  |

> **Note**: `@appComponents/*` targets `src/modules/app/components/`. `@constants/*` targets `src/modules/app/constants/` (currently only `APP_NAME`).
