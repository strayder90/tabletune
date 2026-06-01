# Architecture Skill

> How to design and evolve the architecture of this project.

## Module Architecture

Every feature lives in `src/modules/<feature>/` with its own:

- `components/` — presentational UI
- `pages/` — route-level containers
- `services/` — Firebase abstraction
- `hooks/` — business logic
- `forms/` — Zod schemas + RHF hooks
- `layout/` — layout wrappers
- `utils/` — module-local helpers
- `types.ts` — feature-specific types

## Dependency Direction (Inviolable)

```
pages → components → hooks → services → utils
  ↓         ↓          ↓         ↓
routes   MUI/SASS   Redux    Firebase
```

- Pages can import components, forms, hooks, utils, types.
- Components must NOT import pages, services, or forms.
- Services must NOT import components or pages.
- Global `@utils/` must NOT import from `@modules/` or `@redux/`.

## Cross-Module Communication

- No direct imports between modules.
- Communication through Redux or shared `@utils/`.
- Example: Dashboard dispatches `logoutThunk` from `@redux/authentication/`.

## Provider Hierarchy

```
StrictMode → Provider (Redux) → QueryProvider (TanStack Query) → ThemeProvider (MUI) → BrowserRouter → AuthStateBootstrap → PersistGate → App
```

- `QueryProvider` goes between Redux Provider and ThemeProvider because React Query needs Redux auth state for auth-dependent queries.
- `ThemeProvider` wraps `BrowserRouter` from the outside so both auth pages and protected routes have access to the MUI theme.
- `AuthStateBootstrap` goes outside `PersistGate` for immediate auth sync.

## State Management

- Redux for auth + persisted state.
- React Hook Form for form state (never Redux for forms).
- `useState` for component-local UI toggles.

## Adding New Features

1. Create the module directory structure.
2. Define types in the module's `types.ts`:
   - Component props interfaces (e.g., `DashboardHeaderProps`)
   - Hook return type interfaces (e.g., `UseDashboardActionsResult`)
   - State shape and data model interfaces
   - Never define these inline in component or hook files.
   - Test mock interfaces go in a `__tests__/types.ts` file (never in production `types.ts`).
3. Add Firebase service if needed (`services/`).
4. Add form schemas if needed (`forms/`).
5. Add hooks for business logic (`hooks/`).
6. Add components + pages (`components/`, `pages/`).
7. Wire routes in `@modules/routes.tsx`.
8. Add Redux slice/selectors/thunks if new state needed.
9. Add tests in `__tests__/`.
