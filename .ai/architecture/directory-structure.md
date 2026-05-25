# Directory Structure

```
├── package.json
├── vite.config.ts              # Vite config + path aliases + PWA
├── tsconfig.json               # Extends tsconfig.app.json
├── tsconfig.app.json           # Strict TS config with path aliases
├── tsconfig.test.json          # Test-specific TS config
├── tsconfig.node.json          # Node-specific TS config
├── vitest.config.ts            # Vitest configuration
├── eslint.config.mjs           # ESLint flat config
├── .gitignore
├── AGENTS.md                   # Project conventions (canonical)
├── CONTEXT7_LIBRARY.md         # Library-ID map for Context7
│
├── src/
│   ├── main.tsx                # App entry — provider hierarchy root
│   ├── App.tsx                 # Root component → TabletuneRouter
│   ├── TabletuneRouter.tsx     # useRoutes() wrapper
│   │
│   ├── modules/
│   │   ├── routes.tsx          # RouteObject[] config
│   │   │
│   │   ├── authorization/      # Auth feature module
│   │   │   ├── types.ts        # AuthorizationGuardProps
│   │   │   ├── __tests__/
│   │   │   │   └── services/
│   │   │   │       └── authService.test.ts
│   │   │   ├── components/
│   │   │   │   ├── AuthorizationGuard.tsx   # Route guard (reads Redux)
│   │   │   │   └── AuthStateBootstrap.tsx   # Firebase listener initializer
│   │   │   ├── pages/
│   │   │   │   └── Login.tsx               # Login page
│   │   │   ├── forms/
│   │   │   │   ├── loginSchema.ts          # Zod schema
│   │   │   │   └── useLoginForm.ts         # RHF hook (no resolver)
│   │   │   ├── hooks/
│   │   │   │   └── useLoginActions.ts       # Login dispatch + navigation
│   │   │   ├── layout/
│   │   │   │   └── AuthorizationLayout.tsx  # Login page layout wrapper
│   │   │   ├── services/
│   │   │   │   └── authService.ts          # Firebase auth abstraction
│   │   │   └── utils/
│   │   │       └── helpers.ts              # Module-local helpers
│   │   │
│   │   └── dashboard/          # Dashboard feature module
│   │       ├── pages/
│   │       │   └── Dashboard.tsx           # Dashboard page
│   │       └── hooks/
│   │           └── useDashboardActions.ts   # Logout handler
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
│   │   └── __tests__/
│   │       └── utils/
│   │           └── methods.test.ts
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
│   │   │   └── _base.scss      # Body resets (overflow:hidden — fix)
│   │   ├── layout/
│   │   │   └── _authorization-layout.scss
│   │   └── pages/
│   │       └── _login.scss     # Login page styles (uses MUI classes — fix)
│   │
│   └── types/
│       ├── global.d.ts
│       └── window.d.ts
│
├── public/                     # Static assets (icons, screenshots)
│
├── .ai/                        # AI-assisted dev documentation
│   ├── architecture/           # Architecture docs
│   ├── context/                # Context files for AI
│   ├── rules/                  # Coding rules
│   ├── skills/                 # AI skill definitions
│   └── workflows/              # Workflow definitions
│
└── dev-dist/                   # PWA dev build output (gitignored)
```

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

> **Note**: `@appComponents/*` and `@constants/*` are defined in tsconfig but `src/modules/app/` does not exist yet. These aliases are ready for a future `app` module.
