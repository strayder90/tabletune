# Known Issues & Technical Debt

## Missing

- **Route-level code splitting** — All routes eagerly loaded. No `React.lazy()` + `Suspense`.
- **Dashboard module tests** — No `__tests__/` directory under `src/modules/dashboard/`.
- **Error boundary** — No error boundary wrapping anywhere in the app.
- **No event/reservation/staff UI pages** — Data layer complete but no dedicated UI views yet.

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

## Build

- **Docker permissions issue:** `npm run build` fails with `EACCES: permission denied` writing `dist/sw.js` (vite-plugin-pwa). Not a code defect — Docker volume ownership issue. Workaround: run build outside Docker or fix volume permissions.
