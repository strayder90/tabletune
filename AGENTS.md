# AGENTS.md — Table Tune

> A table reservation management web app built with React 19, TypeScript, Vite 8, MUI 9, Redux Toolkit, Firebase, and Zod.

---

## Quick Start

```bash
npm start              # Dev server (HMR at :5173)
npm run build          # typecheck + production build
npm run lint           # ESLint (zero warnings required)
npm test               # Vitest
npm run typecheck:prod # tsc --noEmit
```

---

## Tech Stack

| Layer      | Technology                            |
|------------|---------------------------------------|
| Framework  | React 19 (TypeScript, strict mode)    |
| Build Tool | Vite 8 + `vite-tsconfig-paths`       |
| UI         | MUI 9 + Emotion 11 + SASS             |
| Routing    | React Router DOM 7 (`useRoutes`)      |
| State      | Redux Toolkit 2 + Redux Persist 6     |
| Forms      | React Hook Form 7 + Zod 4             |
| Backend    | Firebase 12 (Auth + Firestore)        |
| Testing    | Vitest 4 + React Testing Library      |

---

## Path Aliases (tsconfig.app.json)

| Alias              | Maps To                        |
|--------------------|--------------------------------|
| `@*`               | `src/*`                        |
| `@modules/*`       | `src/modules/*`                |
| `@redux/*`         | `src/redux/*`                  |
| `@utils/*`         | `src/utils/*`                  |
| `@assets/*`        | `src/assets/*`                 |
| `@appComponents/*` | `src/modules/app/components/*` |
| `@constants/*`     | `src/modules/app/constants/*`  |

> **Note**: `@appComponents`/`@constants` exist in config but `src/modules/app/` is not yet created.

---

## Non-Negotiable Rules

### Module Boundaries
- Place all feature code under `src/modules/<feature>/`
- **Never** import from another module's internals — cross-module communication goes through Redux or `@utils/`
- Dependency direction: `pages → components → hooks → services → utils`

### Imports
- **Never** use relative imports — always use path aliases
- **Never** include file extensions (`.ts`, `.tsx`, `.js`) in imports
- **Never** import Firebase SDK in components — use the service layer

### Auth State
- **Never** read auth state from `localStorage` — use Redux selectors
- **Always** check `authInitialized` before `isAuthenticated` in guards
- Sync Firebase `onAuthStateChanged` via the single listener in `AuthStateBootstrap`

### Anti-Patterns (still present, do NOT repeat)
- `React.FC` on AuthorizationLayout/App/TabletuneRouter — use function declarations
- Deep `.Mui*` class targeting in SASS (`_login.scss`) — use `sx` or `styled()`
- `!important` in `_authorization-layout.scss` — fix at the source
- `overflow: hidden` on `body` in `_base.scss` — scope to containers
- `transition: all` in `_login.scss` — specify exact properties
- Hardcoded colors (`#6247AA`) — use palette variables
- Duplicate breakpoints (`_size.scss` vs `_breakpoints.scss`)
- Build artifacts (`style.css`, `style.css.map`) committed
- `ImportMetaEnv` in `firebase/types.ts` — belongs in `@types/`
- No `ThemeProvider`/`CssBaseline` wrapping the app
- No route-level `React.lazy()` code splitting

---

## Provider Hierarchy

```
StrictMode → Provider → BrowserRouter → AuthStateBootstrap → PersistGate → App
```

AuthStateBootstrap is outside PersistGate so the Firebase listener initializes before the app renders — prevents flash-of-redirect in route guards. ThemeProvider/CssBaseline are not yet added but would go inside BrowserRouter.

---

## .ai/ Directory Mapping

All detailed guidance lives in `.ai/`. Consult these when making changes:

| Need | Look in |
|------|---------|
| How the system is built (data flow, routes, state) | `.ai/architecture/` |
| Why decisions were made, known issues, glossary | `.ai/context/` |
| Coding constraints (imports, modules, TS, styling) | `.ai/rules/` |
| Library-specific how-tos (React, MUI, Redux, Firebase) | `.ai/skills/<name>/SKILL.md` |
| Step-by-step workflows (add module, test, lint, deploy) | `.ai/workflows/` |
| Context7 library IDs for API docs | `CONTEXT7_LIBRARY.md` |

### Skills Quick Reference

```
.ai/skills/
├── react/SKILL.md              # Component patterns, hooks rules
├── ui/SKILL.md                 # MUI 9 sx/styled, SASS rules
├── redux/SKILL.md              # Slices, thunks, selectors, store
├── firebase/SKILL.md           # Service layer, auth listener, errors
├── react-hook-form/SKILL.md    # Form hook, register, setError
├── zod/SKILL.md                # Schema definition, Zod 4 syntax
├── react-router/SKILL.md       # Route config, auth guard, redirect
├── typescript/SKILL.md         # Strict mode, types, aliases
├── testing/SKILL.md            # Vitest + RTL, Firebase mocking
├── performance/SKILL.md        # Code splitting, memoization
├── accessibility/SKILL.md      # ARIA, labels, focus, keyboard nav
├── architecture/SKILL.md       # Module design, adding features
├── docker/SKILL.md             # Container commands
└── git/SKILL.md                # Commit style, pre-commit checks
```

---

## Project Conventions

- Functional components only (no classes except error boundaries)
- Redux Toolkit over plain Redux
- Firebase modular SDK syntax (`import { x } from 'firebase/...'`)
- Zod 4 top-level validators preferred (`z.email()` not `z.string().email()`)
- Manual Zod validation in `onSubmit` (no `zodResolver`)
- Never use `any` or `object` as types
- Run `npm run lint && npm run typecheck:prod` before every commit
