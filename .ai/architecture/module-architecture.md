# Module Architecture

## Module Structure Template

Every feature module under `src/modules/<feature>/` follows this structure:

```
modules/<feature>/
├── __tests__/       # Mirrors feature structure (mirrors services/, hooks/, etc.)
├── components/      # Reusable components scoped to this feature
├── pages/           # Route-level components (one per route)
├── layout/          # Layout wrappers with <Outlet/>
├── forms/           # Zod schemas + React Hook Form hooks
├── services/        # API/backend interaction layer (Firebase abstraction)
├── hooks/           # Custom hooks scoped to this feature
├── utils/           # Module-local helper functions
└── types.ts         # Feature-specific types (named exports only)
```

## Dependency Direction

```
pages → components → hooks → services → utils
  ↓         ↓          ↓         ↓
routes   MUI/SASS   Redux    Firebase
```

- Pages may import components, forms, hooks, types, and utils from their own module
- Components must NOT import pages, services, or forms
- Services must NOT import components or pages
- `@utils/` (global) must NOT import from `@modules/` or `@redux/`

## Cross-Module Communication

- **NO direct imports** between modules
- Communication goes through Redux (`@redux/`) or shared global utilities (`@utils/`)
- Example: `dashboard` → dispatches `logoutThunk` from `@redux/authentication/authenticationActions`; `authorization` → provides auth state via selectors

## Module Boundaries

| What belongs inside a module  | What stays outside              |
|-------------------------------|----------------------------------|
| Feature-specific components   | Cross-cutting utilities          |
| Route-level pages             | Global Redux store               |
| Firebase service wrappers     | Firebase initialization          |
| Zod schemas + form hooks      | App-level type declarations      |
| Feature-specific hooks        | Shared constants                 |
| Feature-specific types        |                               |

## Current Modules

### `authorization` (fully structured)
- Components: `AuthorizationGuard`, `AuthStateBootstrap`
- Pages: `Login`
- Forms: `loginSchema` (Zod), `useLoginForm` (RHF)
- Services: `authService` (Firebase auth abstraction)
- Hooks: `useLoginActions`
- Layout: `AuthorizationLayout`

### `dashboard` (minimal)
- Pages: `Dashboard`
- Hooks: `useDashboardActions`
- Missing: components, services, forms, layout, utils, __tests__
