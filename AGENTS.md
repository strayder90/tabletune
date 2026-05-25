# AGENTS.md — Table Tune

> **Table Tune** — A table reservation management web application built with React 19, TypeScript, Vite 8, Material-UI 9, Redux Toolkit, Firebase, and Zod.

---

## 1. Project Overview

| Layer      | Technology                                 |
|------------|--------------------------------------------|
| Framework  | React 19 (TypeScript, strict mode)         |
| Build Tool | Vite 8                                     |
| UI Library | Material-UI (MUI) 9 with Emotion           |
| Routing    | React Router DOM 7                         |
| State Mgmt | Redux Toolkit + Redux Persist              |
| Forms      | React Hook Form + Zod v4                   |
| Styling    | SASS (global) + MUI `sx`/`styled()`        |
| Backend    | Firebase (Auth, Firestore)                 |
| Testing    | Vitest + React Testing Library (happy-dom) |
| PWA        | vite-plugin-pwa                            |

### Current Compliance Snapshot (May 2026)

- **Status**: Partially compliant; several violations from the initial audit have been fixed, but gaps remain
- **Fixed violations**: auth guard reads from Redux (not `localStorage`), Firebase auth service layer exists, selectors use proper types (not `object`), `.tsx` files without JSX resolved, `import` extensions removed, `serializableCheck` scoped to persist actions, `authInitialized` flag implemented
- **Remaining violations**: missing MUI `ThemeProvider` and `CssBaseline`, deep `.Mui*` class targeting in SASS, `!important` in SASS, hardcoded colors outside palette, `transition: all`, `overflow: hidden` on body, `@use` with `.scss` extension in `_base.scss`, duplicate breakpoint definitions, `ImportMetaEnv` in `firebase/types.ts` (belongs in `@types/`), `React.FC` still used on some components, no `@modules/app/` directory (aliases `@appComponents`/`@constants` exist but target directories are missing)
- **Testing gaps**: auth service tests exist; Redux slices, selectors, form validation, auth guard, and page components remain untested

---

## 2. Architecture Rules

### Module Boundaries

- **ALWAYS** place feature code inside its module under `src/modules/<feature>/`
- **NEVER** import from another module's internal files (components, pages, forms). Cross-module communication goes through Redux or shared `@utils/`
- **ALWAYS** follow the module structure:
  ```
  modules/<feature>/
  ├── __tests__/     # Mirrors feature structure (mirrors services/, hooks/, etc.)
  ├── components/    # Reusable components scoped to this feature
  ├── pages/         # Route-level components (one per route)
  ├── layout/        # Layout wrappers with <Outlet/>
  ├── forms/         # Form schemas (Zod) + form hooks (React Hook Form)
  ├── services/      # API/backend interaction layer
  ├── hooks/         # Custom hooks scoped to this feature
  ├── utils/         # Module-local helper functions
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

### Provider Hierarchy (`src/main.tsx`)

```
StrictMode → Provider (Redux) → BrowserRouter → AuthStateBootstrap → PersistGate → App
```

> `AuthStateBootstrap` is rendered outside `PersistGate` so the Firebase auth listener initializes immediately — preventing route guards from flashing a redirect before auth state resolves.
>
> `ThemeProvider` and `CssBaseline` are **not yet implemented**. When added, they must sit inside `BrowserRouter` so MUI theme overrides are available to router-rendered components:
> ```
> StrictMode → Provider → BrowserRouter → AuthStateBootstrap → ThemeProvider → CssBaseline → PersistGate → App
> ```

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
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '@redux/store';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
```

### Auth State Rule

- **NEVER** read auth state from `localStorage` in routing or components
- **ALWAYS** read auth state from Redux (`useAppSelector(selectIsAuthenticated)`)
- **ALWAYS** sync Firebase `onAuthStateChanged` to Redux via a listener set up once in `main.tsx` or a dedicated `AuthProvider`
- **ALWAYS** track an `authInitialized` flag in Redux that becomes `true` after the first `onAuthStateChanged` callback fires, so guards can distinguish "not yet checked" from "unauthenticated"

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

### Error Boundaries

- **ALWAYS** wrap the app root with an error boundary in `App.tsx`
- **ALWAYS** add a per-route error boundary around each lazy-loaded route
- **ALWAYS** implement error boundaries as class components (React does not support hook-based boundaries):
  ```tsx
  class RouteErrorBoundary extends React.Component<PropsWithChildren, { hasError: boolean }> {
      state = { hasError: false };
      static getDerivedStateFromError() { return { hasError: true }; }
      render() {
          return this.state.hasError ? <ErrorFallback /> : this.props.children;
      }
  }
  ```

---

## 7. Forms & Validation Rules

### Standard Pattern

**ALWAYS** use React Hook Form + Zod together. **NEVER** use `useState` for form fields.

```ts
// modules/authorization/forms/loginSchema.ts
import { z } from 'zod';

export const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
});
export type LoginFormValues = z.infer<typeof loginSchema>;
```

```ts
// modules/authorization/forms/useLoginForm.ts
import { useForm } from 'react-hook-form';

import type { LoginFormValues } from '@modules/authorization/forms/loginSchema';

export function useLoginForm() {
    return useForm<LoginFormValues>({
        mode: 'onBlur',
        defaultValues: {
            email: '',
            password: '',
        },
    });
}
```

> Validation is handled in the component by calling `loginSchema.safeParse(values)` inside the `onSubmit` handler. Server errors are displayed via a top-level `Alert`, not inside field `helperText`. The `onSubmit` callback must be wired through `form.handleSubmit()` — passing the raw handler is a silent bug.

### Form Rules

- **ALWAYS** define the Zod schema in `forms/<feature>Schema.ts`
- **ALWAYS** define the form hook in `forms/use<FormName>Form.ts`
- **ALWAYS** use `mode: 'onBlur'` for validation timing
- **ALWAYS** show error messages below each field using MUI `TextField` `error` and `helperText` props
- **NEVER** use `noValidate` without implementing equivalent validation in JS
- **ALWAYS** disable the submit button during submission (`isSubmitting` from RHF)
- **ALWAYS** display server errors via a top-level `Alert` component, not inside field `helperText`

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
import {
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    type User as FirebaseUser,
} from 'firebase/auth';
import { auth } from '@/firebase/firebase';
import type { AuthUser } from '@modules/authorization/types';

export async function loginWithEmail(email: string, password: string): Promise<AuthUser> {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return mapFirebaseUser(result.user);
}

export function subscribeToAuthState(callback: (user: AuthUser | null) => void): () => void {
    return onAuthStateChanged(auth, (firebaseUser) => {
        callback(firebaseUser ? mapFirebaseUser(firebaseUser) : null);
    });
}

function mapFirebaseUser(user: FirebaseUser): AuthUser {
    return { id: user.uid, email: user.email ?? '' };
}
```

### Service Rules

- **ALWAYS** place service files in `modules/<feature>/services/`
- **ALWAYS** map Firebase types to app types before returning — never leak Firebase SDK types to Redux or components
- **ALWAYS** handle errors in services and throw typed errors or return a `Result<T, AppError>` type
- **NEVER** call `getAuth()`, `getFirestore()` etc. outside of `@firebase/` initialization
- **ALWAYS** set up `onAuthStateChanged` once at app startup and dispatch to Redux
- **ALWAYS** return the unsubscribe function from `onAuthStateChanged` and call it on app teardown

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
- **ALWAYS** include a loading state while `authInitialized` is `false`
- **ALWAYS** preserve the original destination URL using `useLocation` and redirect to it after login:

```tsx
// CORRECT pattern
function AuthorizationGuard({redirectTo = '/'}: AuthorizationGuardProps) {
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const authInitialized = useAppSelector(selectAuthInitialized);
    const location = useLocation();

    if (!authInitialized) return <LoadingSpinner />;
    if (!isAuthenticated) {
        return <Navigate to={redirectTo} replace state={{ from: location }} />;
    }
    return <Outlet />;
}
```

```tsx
// In LoginPage — redirect to original destination after successful login
const location = useLocation();
const from = (location.state as { from?: Location })?.from?.pathname ?? '/dashboard';
navigate(from, { replace: true });
```

### Route Structure

- **ALWAYS** group public routes under a layout (e.g. `AuthorizationLayout`)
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

- **ALWAYS** use MUI `ThemeProvider` with a custom theme defined in `@modules/app/theme/`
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
- **NEVER** misname colors (e.g. `$white` for `#f9f9f9`). Use descriptive names: `$off-white`

---

## 11. Accessibility Rules

MUI components have built-in ARIA support — do not undo it.

- **ALWAYS** pass a `label` or `aria-label` to every MUI `IconButton`
- **ALWAYS** ensure form fields have visible labels — use MUI `TextField`'s `label` prop, not `placeholder` alone
- **NEVER** remove focus outlines with `outline: none` unless replacing them with a custom focus indicator
- **ALWAYS** use semantic HTML elements (`<nav>`, `<main>`, `<header>`, `<section>`) where appropriate
- **ALWAYS** provide `alt` text for all `<img>` elements. Decorative images get `alt=""`
- **ALWAYS** set `aria-live="polite"` on regions that update dynamically (e.g. toast notifications, form status)
- **ALWAYS** test keyboard navigation for all interactive flows (login, reservation creation, etc.)
- **NEVER** rely on color alone to convey information (error states must also show text/icon)

---

## 12. Performance & Scalability Rules

- **ALWAYS** use `React.lazy()` for route-level components
- **ALWAYS** memoize selectors with `createSelector`
- **ALWAYS** use `React.memo()` on presentational components that receive stable props — but only when profiling shows it helps. Do not wrap every component by default; `React.memo` adds overhead on every render check
- **NEVER** create objects/arrays inline in JSX props — define them outside or memoize
- **ALWAYS** use `useCallback` for event handlers passed to memoized children
- **ALWAYS** use `useMemo` for expensive computations in render
- **NEVER** subscribe to Firebase listeners without cleanup in `useEffect` return

---

## 13. Anti-Patterns (DO NOT REPEAT)

These patterns exist in the current codebase and **MUST NOT** be repeated or copied:

1. **`localStorage` for auth checks** — ✓ FIXED. Uses Redux + Firebase auth state.
2. **`console.log` in production code** — ✓ FIXED. No longer present in committed code.
3. **`React.FC` on all components** — still used on some components (AuthorizationLayout, App, TabletuneRouter). Use function declarations instead.
4. **`.tsx` files with no JSX** — ✓ FIXED. All type-only files use `.ts`.
5. **Importing with file extensions** — ✓ FIXED. All imports omit extensions.
6. **`export default` for types** — ✓ FIXED. `types.ts` uses named exports.
7. **Selectors using `object` type** — ✓ FIXED. Selectors return `User | null` and `boolean`.
8. **Deep MUI class targeting in SASS** — `.MuiTextField-root`, `.MuiButton-root` in `_login.scss` is brittle. Use `sx` or `styled()`.
9. **`!important` in SASS** — `_authorization-layout.scss` uses `!important` to fight MUI. Fix at the source.
10. **`overflow: hidden` on body** — `_base.scss` prevents all scrolling. Only use on specific containers.
11. **`serializableCheck: false` globally** — ✓ FIXED. Scoped to persist actions only.
12. **Dead/empty files** — ✓ FIXED. `authenticationActions` is populated with thunks.
13. **Build artifacts committed** — `style.css` and `style.css.map` in `src/sass/`. Add to `.gitignore`.
14. **Hardcoded colors outside palette** — `#6247AA` button in `_login.scss`. Use palette variables.
15. **`transition: all`** — performance antipattern. Specify exact properties.
16. **Inverted responsive breakpoints** — `md` breakpoint makes elements LARGER than default in `_authorization-layout.scss`.
17. **Duplicate breakpoint definitions** — `_size.scss` and `_breakpoints.scss` define different breakpoint values. Consolidate.
18. **`@ts-expect-error` on `PersistPartial`** — ✓ FIXED. `PersistPartial` is properly imported.
19. **`ImportMetaEnv` in `firebase/types.ts`** — belongs in `src/types/env.d.ts`.
20. **No MUI ThemeProvider** — the entire app uses MUI without a custom theme. Add it.
21. **Unwired `onSubmit` in form hooks** — still possible. The hook returns raw `useForm`; wiring `handleSubmit` is delegated to the page component. Always ensure it is wired.
22. **No `authInitialized` flag** — ✓ FIXED. `AuthenticationSlice` tracks `authInitialized` and guards check it before rendering.

---

## 14. Naming Conventions

### Components & Files

- **ALWAYS** use meaningful, explicit names that describe purpose over brevity
- **NEVER** use vague names like `utils.ts`, `helper.ts`, `common.ts`, or `index.ts` for logic files
- **AVOID** redundant naming where the directory already provides context:
  - `pages/LoginPage.tsx` is redundant → prefer `pages/Login.tsx`
  - `hooks/useLoginHook.ts` is redundant → prefer `hooks/useLogin.ts`
- **ALWAYS** use PascalCase for component files: `LoginPage.tsx`, `AuthorizationLayout.tsx`
- **ALWAYS** use camelCase for non-component files: `loginSchema.ts`, `authService.ts`, `useLoginForm.ts`

### Hooks

- **ALWAYS** prefix custom hooks with `use`
- **ALWAYS** name hooks with a clear verb or domain: `useLoginActions`, `useDashboardActions`, `useLoginForm`
- **NEVER** suffix hooks with `Hook` (e.g. `useLoginHook` → `useLogin`)

### Constants & Configuration

- **ALWAYS** use `UPPER_SNAKE_CASE` for configuration constants and magic values
- **ALWAYS** use `camelCase` for module-level constants that are not configuration

### Utilities & Helpers

- **ALWAYS** name utilities with clear verb phrases: `formatDate`, `validateEmail`, `mapFirebaseUserToAuthUser`
- **NEVER** use single-letter or overly abbreviated names
- **ALWAYS** prefer full words over abbreviations (e.g. `initialize` not `init`, `authentication` not `auth` in function names)

### Functions

- **ALWAYS** name functions as verb + noun: `getCurrentUser`, `submitLogin`, `handleLogout`
- **ALWAYS** prefix event handlers with `handle`: `handleSubmit`, `handleLogout`, `handleTogglePassword`
- **PREFER** imperative verbs for actions (`create`, `get`, `update`, `delete`, `map`, `format`)

---

## 15. Utility & Helper Organization

### Scope Separation

**Global utilities** — live in `src/utils/`, shared across the entire application:
```
src/utils/
├── __tests__/
│   └── utils/
│       └── methods.test.ts
├── helpers.ts         # Generic helper functions
└── date.ts            # Date formatting utilities
```

- **ALWAYS** place cross-cutting, reusable logic in `src/utils/`
- **NEVER** import from `@modules/` or `@redux/` inside global utilities

**Module-local utilities** — live in `modules/<feature>/utils/`, scoped to a specific feature:
```
modules/authorization/
└── utils/
    └── helpers.ts     # Auth-specific helper functions
```

- **ALWAYS** place logic that is only relevant to one feature in its module's `utils/`
- **PREFER** extracting reusable logic into utilities for:
  - Reuse — avoid duplicating logic across components and hooks
  - Readability — keep components focused on rendering and interaction
  - Testing — utilities are easy to unit test without DOM setup
  - Maintainability — changes to business logic are isolated from UI code

### Extraction Criteria

- Extract into a utility when the same logic appears in two or more places
- Extract when a function exceeds 15–20 lines and contains pure logic (no side effects)
- Extract when logic is complex enough to warrant its own unit tests

---

## 16. Testing Rules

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

- **ALWAYS** create a `__tests__/` directory at the top level of each feature/module if one does not already exist
- **ALWAYS** mirror the feature structure inside `__tests__/`:
  ```
  modules/authorization/
  └── __tests__/
      ├── services/authService.test.ts
      ├── hooks/useLogin.test.ts
      └── components/AuthorizationGuard.test.tsx
  ```
  Test paths match source paths for easy navigation: `services/authService.ts` → `__tests__/services/authService.test.ts`
- **ALWAYS** import `expect`, `test`, `describe`, and `vi` from `vitest`
- **ALWAYS** test both happy path and error/failure paths
- **ALWAYS** mock Firebase calls — never hit real Firebase in tests
- **ALWAYS** wrap components under test with the same providers they need in production (Redux store, ThemeProvider)

```ts
import { expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

test('shows error when email is invalid', async () => {
    // ...
});
```

### Coverage

- Current threshold target: 80% (lines, functions, branches, statements)
- **NEVER** lower thresholds to pass. Fix the missing tests instead

---

## 17. Commands Reference

```bash
npm start              # Start Vite dev server
npm run build          # Run typecheck + production build
npm run lint           # Run ESLint (exits non-zero on warnings)
npm run lint-fix       # Run ESLint with --fix
npm test               # Run all tests with Vitest
npm run test:coverage  # Run tests and output coverage report
npm run typecheck:prod # tsc --noEmit with production tsconfig (no test types)
npm run build-css      # One-off SASS compile to CSS
npm run watch-css      # SASS compile in watch mode
npm run preview        # Serve the production build locally
```

**ALWAYS** run `npm run lint` and `npm run typecheck:prod` after making changes.

---

## 18. Context7 Library ID Map

- **ALWAYS** use `CONTEXT7_LIBRARY.md` as the canonical library-ID map for this repository.
- **ALWAYS** pick the ID from `CONTEXT7_LIBRARY.md` first, before attempting any new library-ID resolution.
- **NEVER** substitute a different ID for a mapped package unless `CONTEXT7_LIBRARY.md` is updated in the same change.
- **ALWAYS** prefer versioned IDs when Context7 exposes a version that matches this project's installed major version.
- **IF MISSING** from the map, resolve the ID with Context7, add it to `CONTEXT7_LIBRARY.md`, and then use that newly recorded ID.

---

## 19. Project Conventions

- **ALWAYS** prefer React functional components.
- **ALWAYS** prefer Redux Toolkit over plain Redux.
- **ALWAYS** prefer Vite configuration patterns over legacy bundler patterns.
- **ALWAYS** prefer Firebase modular SDK syntax (`import { x } from 'firebase/...'`).
- **NEVER** use deprecated React APIs.