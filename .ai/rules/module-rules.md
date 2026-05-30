# Module Rules

## Structure
Every feature module under `src/modules/<feature>/` should eventually have:

```
__tests__/     # Mirrors module structure
components/    # Presentational components (no Firebase, no Redux direct)
pages/         # Route-level container components (Redux-connected)
layout/        # Layout wrappers with <Outlet/>
forms/         # Zod schemas + React Hook Form hooks
services/      # Firebase abstraction layer
styles/        # ModuleName.styles.ts (styled() components)
hooks/         # Custom hooks (Redux dispatch, business logic)
utils/         # Module-local pure helper functions
types.ts       # Named exports only
```

## Type Convention

- **Component & hook interfaces** (props, return types, state shapes) must be defined in the module's `types.ts`, never inside component or hook files. This keeps types discoverable, importable, and prevents duplication.
- **Test mock interfaces** go in a `__tests__/types.ts` file within the module — never in production `types.ts` or inline in test files.
- **Redux action payload types** live in `src/redux/types.ts` alongside the store's `User` and `AuthenticationState` types.
- **ALL interfaces** must go in a `types.ts` file — no exceptions for utility/singleton providers. Every `src/utils/` subdirectory with a component should have its own `types.ts` if it defines an interface.

## Dependency Direction (strict)
```
pages → components → hooks → services → utils
  ↓         ↓          ↓         ↓
routes   MUI/SASS   Redux    Firebase
```

- Pages may import components, forms, hooks, types, and utils from their own module.
- Components must NOT import pages, services, or forms.
- Services must NOT import components or pages.
- Global `@utils/` must NOT import from `@modules/` or `@redux/`.

## Cross-Module
- No direct imports between modules.
- Communication goes through Redux (`@redux/`) or shared global utils (`@utils/`).
