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
- `forms/useLoginForm.ts` -> RHF hook
- `hooks/useLoginActions.ts` -> dispatch + navigation behavior
- `layout/AuthorizationLayout.tsx` -> login shell
- `pages/Login.tsx` -> login view
- `services/authService.ts` -> Firebase auth facade
- `__tests__/services/authService.test.ts`

### `dashboard/`
- `pages/Dashboard.tsx` -> primary post-login operations screen
- `pages/EventFloorView.tsx` -> event floor handoff screen
- `components/*` -> header, metrics, event cards, timeline
- `hooks/useDashboardActions.ts` -> logout + event floor navigation
- `utils/dashboardEvents.ts` -> formatting and metrics derivation
- `utils/dashboardPalette.ts` -> dashboard UI token map
- `types.ts` -> dashboard domain types

### `routes.tsx`
- central route config
- public: `/`
- protected: `/dashboard`, `/events/:eventId/floor`

## State Layer (`src/redux`)

- `authentication/AuthenticationSlice.ts`
- `authentication/authenticationActions.ts`
- `authentication/authenticationSelectors.ts`
- `authentication/persistedObject.ts`
- `rootReducer.ts`, `store.ts`, `hooks.ts`, `types.ts`

## Service Layer (`src/firebase`)

- `config.ts` -> env-safe Firebase config
- `firebase.ts` -> app/auth/db initialization

## Global Utilities

- `src/utils/` shared helpers
- `DB/` centralized dummy data source (`@db/*`)

## Style Layer

- `src/sass/` global SASS architecture
- MUI component-level styling with `sx`/`styled()`

## AI Knowledge Layer

- `.ai/architecture`, `.ai/context`, `.ai/rules`, `.ai/skills`, `.ai/workflows`
- plus multi-agent extension: `.ai/agents`, `.ai/orchestration`, `.ai/memory`
