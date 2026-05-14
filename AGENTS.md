# AGENTS.md — Table Tune

> **Table Tune** — A table reservation management web application built with React 19, TypeScript, Vite 7, Material-UI 7, Redux Toolkit, Firebase, and Zod.

---

## 1. Project Overview

| Layer      | Technology                                 |
|------------|--------------------------------------------|
| Framework  | React 19 (TypeScript, strict mode)         |
| Build Tool | Vite 7                                     |
| UI Library | Material-UI (MUI) 7 with Emotion           |
| Routing    | React Router DOM 7                         |
| State Mgmt | Redux Toolkit + Redux Persist              |
| Forms      | React Hook Form + Zod v4                   |
| Styling    | SASS (global) + MUI `sx`/`styled()`        |
| Backend    | Firebase (Auth, Firestore)                 |
| Testing    | Vitest + React Testing Library (happy-dom) |
| PWA        | vite-plugin-pwa                            |

### Current Compliance Snapshot (Apr 2026)

- **Status**: Partially compliant; core architecture exists but several critical violations remain
- **Critical violations**: non-reactive auth guard (`localStorage` at route module scope), missing Firebase auth service layer, missing MUI `ThemeProvider`
- **Type safety gaps**: selectors typed with `object`, `.tsx` files without JSX, import paths with `.ts/.tsx` extensions
- **Style system gaps**: deep `.Mui*` class targeting in SASS, `!important`, global `overflow: hidden`
- **Testing gaps**: only utility placeholder test exists; auth, Redux, and route guard behavior are untested

---

## 2. Architecture Rules

### Module Boundaries

- **ALWAYS** place feature code inside its module under `src/modules/<feature>/`
- **NEVER** import from another module's internal files (components, pages, forms). Cross-module communication goes through Redux or shared `@utils/`
- **ALWAYS** follow the module structure:
  ```
  modules/<feature>/
  ├── components/    # Reusable components scoped to this feature
  ├── pages/         # Route-level components (one per route)
  ├── layout/        # Layout wrappers with <Outlet/>
  ├── forms/         # Form schemas (Zod) + form hooks (React Hook Form)
  ├── services/      # API/backend interaction layer
  ├── hooks/         # Custom hooks scoped to this feature
  └── types.ts       # Feature-specific types (named exports only)
  ```

### Dependency Direction

```
pages → components → hooks → services → utils
  ↓         ↓          ↓         ↓
routes   MUI/SASS   Redux    Firebase
```

- Pages may import components, forms, hooks, and types from their own module
- Components must NOT import pages, services, or forms
- Services must NOT import components or pages
- `@utils/` must NOT import from `@modules/` or `@redux/`

### Provider Hierarchy (src/main.tsx)

```
StrictMode → Provider (Redux) → PersistGate → BrowserRouter → App
```

---

## 3. Strict Coding Rules

### Imports

- **NEVER** use relative imports (`../../`, `../`). Always use path aliases
- **NEVER** include file extensions in imports (`.ts`, `.tsx`, `.js`)
- **ALWAYS** use the correct alias from this table:

  | Alias              | Maps To                        |
  |--------------------|--------------------------------|
  | `@*`               | `src/*`                        |
  | `@modules/*`       | `src/modules/*`                |
  | `@redux/*`         | `src/redux/*`                  |
  | `@utils/*`         | `src/utils/*`                  |
  | `@assets/*`        | `src/assets/*`                 |
  | `@sass/*`          | `src/sass/*`                   |
  | `@appComponents/*` | `src/modules/app/components/*` |
  | `@constants/*`     | `src/modules/app/constants/*`  |

### TypeScript

- **ALWAYS** enable strict mode (enforced by `tsconfig.app.json`)
- **NEVER** use `any`. Use `unknown` if type is genuinely unknowable
- **NEVER** use `object` as a type. Define a proper interface
- **ALWAYS** use named exports for types and interfaces. Never `export default` for types
- **ALWAYS** type function return types and complex values explicitly
- **PREFER** `interface` for extendable object types, `type` for unions and mapped types
- **NEVER** use `.ts` or `.tsx` extensions in import paths

### File Extensions

- **ALWAYS** use `.tsx` only for files containing JSX
- **ALWAYS** use `.ts` for files with zero JSX (slices, selectors, services, types, utilities)
- **ALWAYS** use `.d.ts` for ambient type declarations

### General

- **NEVER** leave `console.log`, `console.warn`, or `debugger` in committed code
- **NEVER** commit build artifacts (`*.css`, `*.css.map` generated from SASS)
- **NEVER** use `// @ts-ignore`. Use `// @ts-expect-error` with a justification comment, then fix the root cause
- **ALWAYS** run `npm run lint` and `npm run typecheck:prod` before committing

---

## 4. File & Folder Conventions

### Naming

| Item            | Convention                 | Example                      |
|-----------------|----------------------------|------------------------------|
| Components      | PascalCase                 | `LoginPage.tsx`              |
| SASS partials   | `_kebab-case.scss`         | `_authorization-layout.scss` |
| SASS barrel     | `_index.scss`              | `abstracts/_index.scss`      |
| Redux slices    | PascalCase + Slice         | `AuthenticationSlice.ts`     |
| Redux selectors | camelCase + selectors      | `authenticationSelectors.ts` |
| Types files     | `types.ts`                 | `modules/auth/types.ts`      |
| Test files      | `*.test.ts` / `*.test.tsx` | `methods.test.ts`            |

### Placement

- **ALWAYS** colocate feature logic inside its module directory
- **NEVER** create orphaned files outside modules, `@redux/`, `@utils/`, `@types/`, or `@assets/`
- **NEVER** put CSS/SASS build output in `src/`. Add generated files to `.gitignore`

---

## 5. State Management Rules

### Where State Lives

| State Type                   | Location                  |
|------------------------------|---------------------------|
| Auth (user, isAuthenticated) | Redux + Persist           |
| UI (modals, sidebar, theme)  | Redux or local            |
| Form data                    | React Hook Form           |
| Server/data cache            | Redux (not RTK Query yet) |
| Component-local UI toggle    | `useState`                |

### Redux Slice Rules

- **ALWAYS** define slices in `@redux/<feature>/<FeatureName>Slice.ts`
- **ALWAYS** export actions via destructuring: `export const { login, logout } = slice.actions`
- **ALWAYS** use `PayloadAction<T>` with minimal required payload. Don't pass redundant fields the reducer can infer
- **NEVER** put async logic in reducers. Use `createAsyncThunk` for Firebase calls
- **ALWAYS** scope `serializableCheck` only to persist actions:
  ```ts
  serializableCheck: { ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'] }
  ```

### Selector Rules

- **ALWAYS** use `RootState` from `@redux/store` to type selectors, never inline state shapes
- **ALWAYS** use `createSelector` from Redux Toolkit for memoized selectors
- **NEVER** use `object` as a selector return type
- **ALWAYS** export selectors from a dedicated `*Selectors.ts` file

### Typed Hooks (Required)

Create and use these hooks — do NOT use raw `useSelector`/`useDispatch`:

```ts
// @redux/hooks.ts
import {useDispatch, useSelector} from 'react-redux';
import type {AppDispatch, RootState} from '@redux/store';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
```

### Auth State Rule

- **NEVER** read auth state from `localStorage` in routing or components
- **ALWAYS** read auth state from Redux (`useAppSelector(selectIsAuthenticated)`)
- **ALWAYS** sync Firebase `onAuthStateChanged` to Redux via a listener setup in `main.tsx` or a dedicated `AuthProvider`

---

## 6. Component Guidelines

### Definition

- **ALWAYS** use function declarations (not arrow functions) for components
- **NEVER** use `React.FC` — it adds implicit `children` and provides no benefit in React 17+
- **ALWAYS** use named function declarations:
  ```tsx
  function LoginPage() {
      return <div />;
  }
  export default LoginPage;
  ```

### Smart vs Dumb

- **Container (smart) components**: connect to Redux, call services, handle business logic. Live in `pages/` or top-level `components/`
- **Presentational (dumb) components**: receive props, render UI, no side effects. Live in `components/`
- **NEVER** mix Firebase calls directly in presentational components

### Size & Complexity

- **MAX 300 lines** per component file. Refactor if exceeded
- **MAX 3 levels** of JSX nesting before extracting a subcomponent
- **ALWAYS** extract repeated JSX patterns into reusable components

### Props

- **ALWAYS** define props as an interface named `<ComponentName>Props`
- **NEVER** use inline prop types or `Record<string, unknown>`
- **ALWAYS** provide default values via destructuring, not `defaultProps`

---

## 7. Forms & Validation Rules

### Standard Pattern

**ALWAYS** use React Hook Form + Zod together. **NEVER** use `useState` for form fields.

```tsx
// modules/authorization/forms/loginSchema.ts
import {z} from 'zod';

export const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
});
export type LoginFormValues = z.infer<typeof loginSchema>;

// modules/authorization/forms/useLoginForm.ts
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {loginSchema, type LoginFormValues} from './loginSchema';

export function useLoginForm(onSubmit: (values: LoginFormValues) => void) {
    return useForm<LoginFormValues>({
        resolver: zodResolver(loginSchema),
        mode: 'onBlur',
    });
}
```

### Form Rules

- **ALWAYS** define the Zod schema in `forms/<feature>Schema.ts`
- **ALWAYS** define the form hook in `forms/use<FormName>Form.ts`
- **ALWAYS** use `mode: 'onBlur'` for validation timing
- **ALWAYS** show error messages below each field using MUI `TextField` `error` and `helperText` props
- **NEVER** use `noValidate` without implementing equivalent validation in JS
- **ALWAYS** disable the submit button during submission (`isSubmitting` from RHF)
- **ALWAYS** display server errors via a top-level alert or toast

---

## 8. API / Backend Interaction Rules

### Firebase Abstraction

**NEVER** import Firebase SDK (`firebase/auth`, `firebase/firestore`) directly in components or pages.

**ALWAYS** create a service layer:

```
src/modules/authorization/services/
└── authService.ts   # login, logout, register, onAuthStateChange, etc.
```

```ts
// modules/authorization/services/authService.ts
import {signInWithEmailAndPassword, signOut, onAuthStateChanged, type User as FirebaseUser} from 'firebase/auth';
import {auth} from '@/firebase/firebase';

export async function loginWithEmail(email: string, password: string) {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return mapFirebaseUser(result.user);
}

export function subscribeToAuthState(callback: (user: AuthUser | null) => void) {
    return onAuthStateChanged(auth, (firebaseUser) => {
        callback(firebaseUser ? mapFirebaseUser(firebaseUser) : null);
    });
}
```

### Service Rules

- **ALWAYS** place service files in `modules/<feature>/services/`
- **ALWAYS** map Firebase types to app types before returning — never leak Firebase SDK types to Redux or components
- **ALWAYS** handle errors in services and return typed results (use `Result<T, Error>` pattern or throw typed errors)
- **NEVER** call `getAuth()`, `getFirestore()` etc. outside of `@firebase/` initialization
- **ALWAYS** set up `onAuthStateChanged` once at app startup and dispatch to Redux

---

## 9. Routing Rules

### Route Definition

- **ALWAYS** define routes in `@modules/routes.tsx` as `RouteObject[]`
- **ALWAYS** use `useRoutes()` in `TabletuneRouter.tsx`
- **ALWAYS** add a catch-all 404 route: `{path: '*', element: <NotFoundPage/>}`
- **ALWAYS** use `React.lazy()` + `Suspense` for route-level code splitting

### Auth Guards

- **NEVER** evaluate `isAuthenticated` at module load time (it won't be reactive)
- **ALWAYS** read auth state inside the guard component via `useAppSelector`
- **ALWAYS** include a loading state while auth status is being determined
- **ALWAYS** preserve the original destination URL and redirect after login

```tsx
// CORRECT pattern
function AuthorizationGuard({redirectTo = '/'}: AuthorizationGuardProps) {
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const authInitialized = useAppSelector(selectAuthInitialized);

    if (!authInitialized) return <LoadingSpinner/>;
    if (!isAuthenticated) return <Navigate to={redirectTo} replace state={{from: location}}/>;
    return <Outlet/>;
}
```

### Route Structure

- **ALWAYS** group public routes under a layout (e.g., `AuthorizationLayout`)
- **ALWAYS** group protected routes under `AuthorizationGuard`
- **NEVER** define routes outside `routes.tsx`

---

## 10. Styling Rules

### MUI vs SASS

| Use MUI (`sx`, `styled()`, theme)  | Use SASS                           |
|------------------------------------|------------------------------------|
| Component-level styles             | Global resets, base styles         |
| Layout spacing (`theme.spacing()`) | Page-level layout (auth centering) |
| Theme colors (`theme.palette.*`)   | Background colors on body/html     |
| Responsive breakpoints (MUI `sx`)  | Media queries for global elements  |

### MUI Theme

- **ALWAYS** use MUI `ThemeProvider` with a custom theme (defined in `@modules/app/theme/`)
- **ALWAYS** sync the MUI theme with SASS design tokens (colors, spacing, typography)
- **ALWAYS** wrap the app with `CssBaseline` from MUI
- **NEVER** target `.Mui*-root` classes in SASS. Use MUI's `sx` prop or `styled()` API instead

### SASS Rules

- **ALWAYS** import abstracts via barrel: `@use '../abstracts' as a;`
- **NEVER** use `@use` with `.scss` extension — omit it: `@use '../abstracts/colors'`
- **NEVER** use `!important`. If MUI styles are fighting, use `sx` prop or `styled()` instead
- **NEVER** use `transition: all`. Specify exact properties
- **ALWAYS** use `min-width` for mobile-first responsive breakpoints
- **ALWAYS** keep color values only in `abstracts/_colors.scss` — never hardcode hex values in component SASS
- **NEVER** use `overflow: hidden` on `body` globally

### Color Palette Convention

- **ALWAYS** use kebab-case for SASS color variables: `$obsidian-blue`, `$midnight-violet`
- **NEVER** misname colors (e.g., `$white` for `#f9f9f9`). Use descriptive names: `$off-white`

---

## 11. Testing Rules

### What Must Be Tested

| What                                        | Priority |
|---------------------------------------------|----------|
| Redux slices (reducers)                     | HIGH     |
| Selectors                                   | HIGH     |
| Form validation schemas (Zod)               | HIGH     |
| Auth guard routing behavior                 | HIGH     |
| Service layer (Firebase mappers)            | HIGH     |
| Page components (render + key interactions) | MEDIUM   |
| Utility functions                           | MEDIUM   |

### Testing Conventions

- **ALWAYS** colocate tests in `__tests__/` directories next to the source, or alongside as `*.test.tsx`
- **ALWAYS** import `expect` and `test` from `vitest`
- **ALWAYS** test both happy path and error/failure paths
- **ALWAYS** mock Firebase calls — never hit real Firebase in tests

```ts
import {expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

test('shows error when email is invalid', () => {
    // ...
});
```

### Coverage

- Current threshold target: 90% (lines, functions, branches, statements)
- **NEVER** lower thresholds to pass. Fix the missing tests instead

---

## 12. Performance & Scalability Rules

- **ALWAYS** use `React.lazy()` for route-level components
- **ALWAYS** memoize selectors with `createSelector`
- **ALWAYS** use `React.memo()` on presentational components that receive stable props
- **NEVER** create objects/arrays inline in JSX props — define them outside or memoize
- **ALWAYS** use `useCallback` for event handlers passed to memoized children
- **ALWAYS** use `useMemo` for expensive computations in render
- **NEVER** subscribe to Firebase listeners without cleanup in `useEffect` return

---

## 13. Anti-Patterns (DO NOT REPEAT)

These patterns exist in the current codebase and **MUST NOT** be repeated or copied:

1. **`localStorage` for auth checks** — `routes.tsx` reads `localStorage.getItem('token')` once at module load. Use Redux + Firebase auth state.
2. **`console.log` in production code** — `Login.tsx` logs credentials. Never do this.
3. **`React.FC` on all components** — adds implicit `children`, unnecessary in React 17+.
4. **`.tsx` files with no JSX** — `AuthenticationSlice.tsx`, `persistedObject.tsx`, `authenticationSelectors.tsx` are all `.tsx` with zero JSX. Use `.ts`.
5. **Importing with file extensions** — `import X from './file.ts'` is wrong. Use `import X from './file'`.
6. **`export default` for types** — `types.ts` uses `export default interface`. Use named exports.
7. **Selectors using `object` type** — `authenticationSelectors.tsx` types user as `object | null`. Use the `User` interface.
8. **Deep MUI class targeting in SASS** — `.MuiTextField-root`, `.MuiButton-root` in `_login.scss` is brittle. Use `sx` or `styled()`.
9. **`!important` in SASS** — `_authorization-layout.scss` uses `!important` to fight MUI. Fix at the source.
10. **`overflow: hidden` on body** — `_base.scss` prevents all scrolling. Only use on specific containers.
11. **`serializableCheck: false` globally** — scopes to disable to persist actions only.
12. **Dead/empty files** — `authenticationActions.tsx` is 0 lines. Delete it.
13. **Build artifacts committed** — `style.css` and `style.css.map` in `src/sass/`. Add to `.gitignore`.
14. **Hardcoded colors outside palette** — `#6247AA` button in `_login.scss`. Use palette variables.
15. **`transition: all`** — performance antipattern. Specify exact properties.
16. **Inverted responsive breakpoints** — `md` breakpoint makes elements LARGER than default in `_authorization-layout.scss`.
17. **Duplicate breakpoint definitions** — `_size.scss` and `_breakpoints.scss` define different breakpoint values. Consolidate.
18. **`@ts-expect-error` on `PersistPartial`** — `PersistPartial` IS exported from `redux-persist`. Investigate and fix.
19. **`ImportMetaEnv` in `firebase/types.ts`** — belongs in `src/types/env.d.ts`.
20. **No MUI ThemeProvider** — the entire app uses MUI without a custom theme. Add it.

---

## 14. Known Issues & Refactoring Priorities

### P0 — Must Fix Immediately

| Issue                          | Location                                | Fix                                                   |
|--------------------------------|-----------------------------------------|-------------------------------------------------------|
| Auth check is not reactive     | `modules/routes.tsx`                    | Connect guard to Redux/Firebase auth state            |
| No Firebase auth service layer | `firebase/`                             | Create `authService.ts` with login/logout/register    |
| No auth state listener         | Missing                                 | Set up `onAuthStateChanged` in `main.tsx`             |
| No MUI ThemeProvider           | `main.tsx` / `App.tsx`                  | Add `ThemeProvider` + `CssBaseline` with synced theme |
| `console.log` in Login         | `modules/authorization/pages/Login.tsx` | Remove, replace with actual auth call                 |

### P1 — Fix Next

| Issue                                 | Location                      | Fix                                            |
|---------------------------------------|-------------------------------|------------------------------------------------|
| Login form has no validation          | `Login.tsx`                   | Integrate React Hook Form + Zod                |
| Selectors use wrong types             | `authenticationSelectors.tsx` | Use `RootState`, `User` type, `createSelector` |
| `serializableCheck` disabled globally | `redux/store.tsx`             | Scope to persist actions only                  |
| Missing typed Redux hooks             | `redux/`                      | Add `useAppDispatch` / `useAppSelector`        |
| Wrong file extensions                 | Multiple redux files          | Rename `.tsx` to `.ts` where no JSX            |
| Import extensions everywhere          | Multiple files                | Remove all `.ts`/`.tsx` from imports           |
| `User.id` allows `number`             | `redux/types.ts`              | Change to `string` only (Firebase UIDs)        |

### P2 — Improve

| Issue                                    | Location                     | Fix                                            |
|------------------------------------------|------------------------------|------------------------------------------------|
| No route-level code splitting            | `routes.tsx`                 | Add `React.lazy()`                             |
| No 404 catch-all route                   | `routes.tsx`                 | Add `{path: '*', element: ...}`                |
| No redirect preservation on auth         | `AuthorizationGuard`         | Pass `state={{from: location}}`                |
| SASS and MUI design systems disconnected | `sass/` + MUI                | Create unified theme, deprecate redundant SASS |
| `!important` in SASS                     | `_authorization-layout.scss` | Replace with MUI `sx`/`styled()`               |
| `overflow: hidden` on body               | `_base.scss`                 | Move to specific layout containers             |
| Missing MUI aliases in vitest config     | `vitest.config.ts`           | Add `@redux/`, `@sass/`, `@assets/`            |
| No error boundaries                      | Missing                      | Add at app and route level                     |
| Empty dead file                          | `authenticationActions.tsx`  | Delete                                         |
| Build artifacts in git                   | `src/sass/*.css`             | Add to `.gitignore`                            |
| `ImportMetaEnv` in wrong file            | `firebase/types.ts`          | Move to `types/env.d.ts`                       |

### P3 — Cleanup

| Issue                               | Location                           | Fix                                  |
|-------------------------------------|------------------------------------|--------------------------------------|
| Inconsistent color naming           | `_colors.scss`                     | Standardize to kebab-case            |
| Misleading color names              | `_colors.scss`                     | Rename `$white` → `$off-white`, etc. |
| Mixed units in SASS                 | `_size.scss`, `_font.scss`         | Standardize to `rem`                 |
| Duplicate breakpoint values         | `_size.scss` + `_breakpoints.scss` | Consolidate to one source            |
| `Open Sans` declared but not loaded | `_font.scss` + `index.html`        | Remove or load the font              |
| `postcss.config.ts` in `src/`       | `src/postcss.config.ts`            | Move to project root                 |
| `devOptions.suppressWarnings: true` | `vite.config.ts`                   | Remove, fix warnings instead         |
| `eslint-plugin-jest` unused         | `package.json`                     | Remove, project uses Vitest          |

---

## 15. Commands Reference

```bash
npm start              # Dev server (Vite, port from vite.config.ts)
npm run build          # Type-check + production build
npm run lint           # ESLint (fails on warnings)
npm run lint-fix       # ESLint with auto-fix
npm test               # Run tests (Vitest)
npm run test:coverage  # Run tests with coverage report
npm run typecheck:prod # Type-check without emitting
npm run build-css      # Compile SASS
npm run watch-css      # Watch and compile SASS
npm run preview        # Preview production build
```

**ALWAYS** run `npm run lint` and `npm run typecheck:prod` after making changes.

---

## 16. Context7 Library ID Map

- **ALWAYS** use `CONTEXT7_LIBRARY_IDS.md` as the canonical library-ID map for this repository.
- **ALWAYS** pick the ID from `CONTEXT7_LIBRARY_IDS.md` first, before attempting any new library-ID resolution.
- **NEVER** substitute a different ID for a mapped package unless `CONTEXT7_LIBRARY_IDS.md` is updated in the same change.
- **ALWAYS** prefer versioned IDs when Context7 exposes a version that matches this project's installed major version.
- **IF MISSING** from the map, resolve the ID with Context7, add it to `CONTEXT7_LIBRARY_IDS.md`, and then use that newly recorded ID.
- **ALWAYS** use Context7 mappings from `CONTEXT7_LIBRARY_IDS.md` before resolving libraries.
- **ALWAYS** prefer mapped IDs over automatic resolution.

---

## 17. Project Conventions

- **ALWAYS** prefer React functional components.
- **ALWAYS** prefer Redux Toolkit over plain Redux.
- **ALWAYS** prefer Vite configuration patterns over legacy bundler patterns.
- **ALWAYS** prefer Firebase modular SDK syntax (`import {x} from 'firebase/...')`.
- **NEVER** use deprecated React APIs.
