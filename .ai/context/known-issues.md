# Known Issues & Technical Debt

## Missing

- **Route-level code splitting** — All routes eagerly loaded. No `React.lazy()` + `Suspense`.
- **(RESOLVED) Dashboard module tests** — `src/modules/dashboard/__tests__/` now present (hooks, utils, components, pages, layout).
- **Error boundary** — No error boundary wrapping anywhere in the app.

## SASS Violations

- `_base.scss` uses `@use '../abstracts/colors.scss'` with `.scss` extension (omit it). Entirely commented out — dead code, no runtime effect. Cleanup planned.
- `_base.scss` sets `overflow: hidden` on `body` globally.
- `_login.scss` targets deep MUI classes (`.MuiTextField-root`, `.MuiButton-root`, etc.) — should use `sx` or `styled()`.
- `_login.scss` hardcodes `#6247AA` and `#fff` instead of using palette variables.
- `_login.scss` uses `transition: all`.
- `_authorization-layout.scss` uses `!important`.
- Duplicate breakpoint definitions in `_size.scss` and `_breakpoints.scss`.
- **(RESOLVED)** `style.css` and `style.css.map` build artifacts committed to repo — no longer tracked in git or present on disk.

## Code Style

- `React.FC` still used on `TabletuneRouter.tsx` (should be function declaration). `App` and `AuthorizationLayout` have been converted to function declarations.
- `firebase/types.ts` declares `ImportMetaEnv` — belongs in `src/types/env.d.ts`.
- `ReservationFormDialog` status field uses `free|reserved|occupied` form values (table-status UX), mapped to `ReservationStatus` lifecycle values (`completed|confirmed|arrived|checked_in`) on write. Intentional design — reflects table status, not reservation lifecycle.
- **(RESOLVED 2026-08-01) `ACTIVE_RESERVATION_STATUSES` divergence** — `src/services/reservations.ts` previously
  listed `['pending', 'confirmed', 'arrived', 'checked_in']` (used for duplicate-table validation queries) while
  `src/modules/dashboard/utils/dashboardOverview.ts` added `waiting`. The service constant now includes `waiting`
  (`['pending', 'confirmed', 'arrived', 'checked_in', 'waiting']`), matching the dashboard's — waiting guests count
  toward dashboard metrics (Reservations / Expected Guests) and feed items, and duplicate-table validation treats a
  waiting reservation as active. Fixed in `src/services/reservations.ts` (ACTIVE_RESERVATION_STATUSES export).

## Cross-Event Contamination

- **(RESOLVED) `eventFloorMapId` overwrite on shared tables — Fixed ADR-017.** Table documents no longer have event-specific fields. `createEventWithSnapshot()` no longer batch-updates table documents. Tables are pure structural objects.

## Schema Debt

- **(RESOLVED) `status` and `currentReservationId` removed from Table interface.** Schema cleanup complete per ADR-009/ADR-017. Table documents are pure structural objects. Status derived from reservations.

## Build

- **Docker permissions issue:** `npm run build` fails with `EACCES: permission denied` writing `dist/sw.js` (vite-plugin-pwa). Not a code defect — Docker volume ownership issue. Workaround: run build outside Docker or fix volume permissions.
