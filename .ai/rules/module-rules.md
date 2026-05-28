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
