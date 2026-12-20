# Dependency upgrade audit

## Decision

The December 2026 lockfile upgrade uses Node 24, Firebase JS 13, Firebase CLI 16 and Java 25 for the Firestore emulator. Docker Compose and CI use Node 24. The production deployment target remains Firebase Hosting. The CLI requires Java 25 for emulators. No deployment was performed during this upgrade.

Babel 8 is ESM-only and requires Node 22.18 or 24.11 and newer. Its presets and ESLint parser were upgraded as a group. `.babelrc` retains classic JSX and broad browser targets, and removes options that Babel 8 now always enables. Vite uses its React plugin for the application build. A direct TSX transform also verified the Babel configuration.

The unused `@tanstack-query-firebase/react` adapter was removed. Its example wrappers now use native TanStack Query and Firebase APIs, with merge semantics for partial document updates. Production hooks continue to use typed services. The unused `vite-tsconfig-paths` package was removed in favor of Vite's native `resolve.tsconfigPaths`.

## Locked direct dependencies

Versions below come from `package-lock.json`. The manifest contains the permitted ranges.

| Family | Locked versions |
|---|---|
| React | `react` 19.3.1, `react-dom` 19.3.1, `react-redux` 9.3.2, `react-router-dom` 7.18.8, `redux-persist` 6.0.0, `@reduxjs/toolkit` 2.16.0 |
| UI | `@mui/material` 9.6.0, `@mui/icons-material` 9.6.0, `@mui/x-charts` 9.20.0, `@mui/x-date-pickers` 9.20.0, `@emotion/react` 11.14.0, `@emotion/styled` 11.14.1 |
| Forms and utilities | `react-hook-form` 7.94.0, `react-datepicker` 9.1.0, `react-toastify` 11.2.0, `zod` 4.6.7, `dayjs` 1.11.23, `konva` 10.14.0, `react-konva` 19.3.2 |
| Data | `firebase` 13.5.1, `@tanstack/react-query` 5.108.9, `@tanstack/react-query-devtools` 5.108.9, `firebase-admin` 14.7.0, `firebase-tools` 16.0.1, `@firebase/rules-unit-testing` 6.0.0 |
| Build and PWA | `vite` 8.4.4, `@vitejs/plugin-react` 6.3.1, `vite-plugin-pwa` 2.0.0, `@vite-pwa/assets-generator` 2.0.0, `workbox-window` 7.4.1, `sass` 1.109.0, `autoprefixer` 10.7.1 |
| Babel | `@babel/core` 8.1.9, `@babel/eslint-parser` 8.1.8, `@babel/preset-env` 8.1.5, `@babel/preset-react` 8.1.5, `@babel/preset-typescript` 8.1.8 |
| TypeScript | `typescript` 6.0.3, `typescript-eslint` 8.76.0, `@typescript-eslint/parser` 8.76.0, `@typescript-eslint/eslint-plugin` 8.76.0, `@types/node` 24.19.5, `@types/react` 19.3.4, `@types/react-dom` 19.3.0 |
| Lint | `eslint` 9.39.5, `@eslint/compat` 2.1.1, `@eslint/eslintrc` 3.3.7, `@eslint/js` 9.39.5, `globals` 17.15.0, `eslint-import-resolver-alias` 1.1.2, `eslint-import-resolver-typescript` 4.4.6, `eslint-plugin-import` 2.32.0, `eslint-plugin-jsx-a11y` 6.10.2, `eslint-plugin-react` 7.37.5, `eslint-plugin-react-hooks` 7.1.1, `eslint-plugin-react-refresh` 0.5.2, `eslint-plugin-jest` 29.18.2 |
| Tests and quality | `vitest` 5.1.2, `@vitest/coverage-v8` 5.1.2, `happy-dom` 21.0.4, `@testing-library/dom` 10.4.2, `@testing-library/react` 16.3.3, `@testing-library/jest-dom` 8.0.0, `fallow` 3.59.1 |

## Held majors and migration notes

- ESLint 10 remains on hold because `eslint-plugin-react` 7.37.5 declares an ESLint 9 peer. Reassess after compatible plugin support. See the [ESLint 10 migration guide](https://eslint.org/docs/latest/use/migrate-to-10.0.0).
- TypeScript 7 remains on hold because the installed TypeScript ESLint tooling supports TypeScript below 6.1. TypeScript 6 is the compatible set. See [TypeScript ESLint support](https://typescript-eslint.io/users/dependency-versions/) and [TypeScript 6 notes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-6-0.html).
- Babel 8 changes default targets and JSX runtime. Removed `useSpread` and `allowDeclareFields` options are handled by Babel 8 itself. See the [Babel migration guide](https://babeljs.io/docs/v8-migration).
- Vitest 5, jest-dom 8 and happy-dom 21 were validated together. The dashboard CSSOM assertion reflects the parsed `calc()` value. MUI mixed checkboxes explicitly expose `aria-checked="mixed"`. See the [Vitest migration guide](https://vitest.dev/guide/migration/).
- Firebase 13 and CLI 16 were validated with the demo emulator and Java 25. CLI 16 removes the previously reported high tar advisory. See the [Firebase JS release notes](https://firebase.google.com/support/release-notes/js) and [CLI 16 release](https://github.com/firebase/firebase-tools/releases/tag/v16.0.0).
- PWA 2 uses the matching assets generator 2. See the [PWA 2 release](https://github.com/vite-pwa/vite-plugin-pwa/releases/tag/v2.0.0) and [Vite path resolution](https://vite.dev/config/shared-options#resolve-tsconfigpaths).

## Remaining advisories

The final `npm audit` reported nine moderate entries and no high or critical entries. Four entries appear with `--omit=dev` through `vite-plugin-pwa` → `workbox-build` → `glob`/`minimatch`. The full graph also includes these packages through Firebase CLI's `archiver` and `exegesis`. These are build/CLI paths. The production dependency graph is not equivalent to the browser bundle.

The reported advisories are [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g), [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), and [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4). npm proposes a breaking PWA downgrade for the graph. No forced fix or override was applied. Recheck when upstream releases compatible transitive updates.

## Verification

An isolated Node 24.24.0 container with npm 11.21.3 passed engine-strict `npm ci`, `npm ls --all`, production build, lint, strict Fallow baseline and target checks, and the full application suite. The final suite passed 4,687 tests with three skipped across 253 passed files and one skipped file. The demo Firestore emulator passed with Java 25 and CLI 16. Migration tests passed 44 cases, and `docs:drift` reported zero drifts. The recreated local React service returned HTTP 200 on port 5173. The build reports large-chunk warnings and Vite's future native-config warning.
