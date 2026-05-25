# Coding Rules

## File Extensions
- `.tsx` — ONLY for files containing JSX
- `.ts` — for everything else (slices, selectors, services, types, utilities, hooks)
- `.d.ts` — for ambient type declarations

## Imports
- NEVER use relative imports (`../../`, `../`). Always use path aliases.
- NEVER include file extensions in imports.
- NEVER import Firebase SDK directly in components or pages — use the service layer.

## General
- No `console.log`, `console.warn`, or `debugger` in committed code.
- No `// @ts-ignore`. Use `// @ts-expect-error` with a justification.
- No `any`. Use `unknown` for genuinely unknowable types.
- No `object` as a type. Define a proper interface.
- Named exports only for types and interfaces. No `export default` for types.
- Type function return types and complex values explicitly.
- Prefer `interface` for extendable object types, `type` for unions and mapped types.
