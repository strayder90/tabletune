# Known Issues & Technical Debt

## Missing

- **MUI ThemeProvider + CssBaseline** — App uses MUI components without a custom theme. Hardcoded colors in SASS. No CSS reset via MUI.
- **Route-level code splitting** — All routes are eagerly loaded. No `React.lazy()` + `Suspense`.
- **`@constants/` path alias** — Now resolves to `src/modules/app/constants/`. (`@appComponents` also resolves to `src/modules/app/components/`.)
- **Dashboard tests** — Dashboard module has no `__tests__/` directory.
- **Lazy loading** — No lazy loading for route components.

## SASS Violations

- `_base.scss` uses `@use '../abstracts/colors.scss'` with `.scss` extension (omit it).
- `_base.scss` sets `overflow: hidden` on `body` globally.
- `_login.scss` targets deep MUI classes (`.MuiTextField-root`, `.MuiButton-root`, etc.) — should use `sx` or `styled()`.
- `_login.scss` hardcodes `#6247AA` and `#fff` instead of using palette variables.
- `_login.scss` uses `transition: all`.
- `_authorization-layout.scss` uses `!important`.
- Duplicate breakpoint definitions in `_size.scss` and `_breakpoints.scss`.
- `style.css` and `style.css.map` build artifacts committed to repo.

## Code Style

- `React.FC` still used on `AuthorizationLayout`, `App`, `TabletuneRouter` (should be function declarations).
- `firebase/types.ts` declares `ImportMetaEnv` — belongs in `src/types/env.d.ts`.
- No error boundary wrapping anywhere in the app.
