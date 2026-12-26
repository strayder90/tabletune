# Coding Rules

## File Extensions
| Extension | When to Use                                                                            |
|-----------|----------------------------------------------------------------------------------------|
| `.tsx`    | **ONLY** for files containing JSX (components, pages, layouts)                         |
| `.ts`     | Everything else — hooks, services, slices, selectors, utils, types, schemas, constants |
| `.d.ts`   | Ambient type declarations only                                                         |

## Types & Interfaces
- Every module **MUST** have a `types.ts` file that exports all shared types, interfaces, and type aliases for that module.
- **NEVER define `interface` or `export type` inside a component, page, or hook file.** If a type is used by more than one consumer, it belongs in `types.ts`. If it's truly private to one function and small, you may inline it — but prefer extracting it to `types.ts` for discoverability.
- Named exports only for types and interfaces. **No `export default` for types.**
- Prefer `interface` for extendable object types, `type` for unions, intersections, and mapped types.
- **No `any`.** Use `unknown` for genuinely unknowable types and narrow with guards.
- **No `object` as a type.** Define a proper interface or use `Record<K, V>`.

## Imports
- **ALWAYS put every import at the top of the file**, before any other code. In tests that includes `vi.mock` and `vi.hoisted`.
- **NEVER use relative imports** (`../../`, `../`). Always use path aliases (`@modules/`, `@utils/`, `@redux/`).
  - Known violation: staff module uses relative imports (`../types`, `../components/*`) extensively — needs migration.
- **NEVER include file extensions** in imports.
- **NEVER import Firebase SDK directly in components or pages** — use the service layer.
- Group imports in this order, separated by blank lines: `1) externals (react, mui) → 2) internals (@alias) → 3) styles (.css)`.
- Prefer `import type { ... }` for type-only imports.

## Functions & Components
- Use `function` declarations for components and named functions. **No arrow function components.**
- **Explicitly type function return types** for exported functions, hooks, and complex computations.
- **No `React.FC`** — use `function ComponentName(props: Props): React.JSX.Element`.
  - Exception: `TabletuneRouter.tsx` still uses `React.FC` — needs conversion to function declaration.
- Hooks must be in `.ts` files (not `.tsx`). If a hook returns JSX, refactor it into a component.

## Responsive Data Display
- **Tables on desktop/tablet (≥600px), cards on mobile (<600px).** Every data collection must implement this pattern.
- Do **NOT** render MUI `<Table>` on mobile viewports — replace with responsive cards.
- Card structure: Header (primary ID) → Content (key fields) → Footer (status + ChevronRight).
- ChevronRight navigates to a dedicated details page.
- Do **NOT** modify existing desktop table behavior or introduce regressions.
- See `.ai/context/responsive-strategy.md#responsive-data-display-strategy` for full spec.

## Credentials
- **NEVER read, print, or copy `.env*`, private keys, or service-account files**, and never use them as a source for docs. Variable names are in `src/types/env.d.ts`.
- **NEVER write a real credential value** into code, docs, tests, or `.ai/` — placeholders only.

## Code Quality
- **No `console.log`, `console.warn`, or `debugger`** in committed code.
- **No `// @ts-ignore`.** Use `// @ts-expect-error` with an inline justification comment.
- **No redundant type annotations** — let TypeScript infer simple locals.

## Testing
- New or changed **behaviour** must be tested; styling, static content and plain presentational components must not. There is no per-file test or coverage quota. See `.ai/rules/testing-rules.md`.
- Test files live in `__tests__/` directories mirroring the source structure.
