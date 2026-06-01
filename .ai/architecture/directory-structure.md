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
│   │   │   │   └── AuthStateBootstrap.tsx   # Firebase listener initializer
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
│   │   └── app/                # App-level UX module
│   │       ├── types.ts
│   │       ├── __tests__/      # Mirrors components/hooks
│   │       ├── components/     # AppUpdateNotification
│   │       └── hooks/          # Build info + app update hooks
│   │
│   ├── redux/                  # Global Redux store
│   │   ├── store.ts            # configureStore + persistStore
│   │   ├── rootReducer.ts      # combineReducers with persist
│   │   ├── hooks.ts            # useAppDispatch, useAppSelector
│   │   ├── types.ts            # User, AuthenticationState
│   │   └── authentication/     # Auth Redux slice
│   │       ├── AuthenticationSlice.ts      # Slice (login/logout/setAuth)
│   │       ├── authenticationActions.ts    # Thunks (init/login/logout)
│   │       ├── authenticationSelectors.ts  # Memoized selectors
│   │       └── persistedObject.ts          # Persist config
│   │
│   ├── utils/                  # Global utilities
│   │   ├── helpers.ts          # Generic helpers (sum, etc.)
│   │   ├── __tests__/          # Shared utility/provider tests
│   │   ├── mui/                # MUI theme + ThemeProvider
│   │   └── react-query/        # QueryProvider, queryClient, example Firestore hooks
│   │
│   ├── firebase/               # Firebase initialization
│   │   ├── firebase.ts         # initializeApp + getAuth + getFirestore
│   │   ├── config.ts           # Env-based FirebaseOptions
│   │   └── types.ts            # ImportMetaEnv declaration (TODO: move)
│   │
│   ├── assets/
│   │   └── css/
│   │       └── reset.css       # CSS reset
│   │
│   ├── sass/                   # Global SASS styles
│   │   ├── style.scss          # Main entry (imports all partials)
│   │   ├── style.css           # Build artifact (committed — fix)
│   │   ├── style.css.map       # Build artifact (committed — fix)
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
│       ├── global.d.ts
│       └── window.d.ts
│
├── DB/                         # Local dummy data used before Firestore integration
│   ├── dashboard/              # Dashboard content + timeline data
│   └── events/                 # Upcoming event seed data
│
├── public/                     # Static assets (icons, screenshots, build info)
│
├── docs/                       # Product, page, stack, and guide documentation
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
| `@db/*`            | `./DB/*`                         |
| `@appComponents/*` | `./src/modules/app/components/*` |
| `@constants/*`     | `./src/modules/app/constants/*`  |

> **Note**: `@appComponents/*` targets the current `src/modules/app/components/` folder. `@constants/*` is defined for `src/modules/app/constants/`, which is reserved for future app-level constants.
