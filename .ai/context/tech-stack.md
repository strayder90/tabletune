# Tech Stack

> Last verified: 2026-08-11

> Versions synced 2026-08-09 — source of truth: `package.json`.

## Dependencies

| Layer             | Package                        | Version         |
|-------------------|--------------------------------|-----------------|
| Framework         | react                          | ^19.1.1         |
| Framework         | react-dom                      | ^19.1.1         |
| Build             | vite                           | ^8.0.13         |
| Language          | typescript                     | ^5.9.3          |
| UI Library        | @mui/material                  | ^9.0.0          |
| UI Icons          | @mui/icons-material            | ^9.0.0          |
| UI Engine         | @emotion/react                 | ^11.14.0        |
| UI Engine         | @emotion/styled                | ^11.14.1        |
| Date Pickers      | @mui/x-date-pickers            | ^9.7.0          |
| Date Engine       | dayjs                          | ^1.11.21        |
| Routing           | react-router-dom               | ^7.8.1          |
| State Mgmt        | @reduxjs/toolkit               | ^2.8.2          |
| React Redux       | react-redux                    | ^9.2.0          |
| Persistence       | redux-persist                  | ^6.0.0          |
| Forms             | react-hook-form                | ^7.62.0         |
| Validation        | zod                            | ^4.0.17         |
| Backend           | firebase                       | ^12.1.0         |
| Server State      | @tanstack/react-query          | ^5.100.14       |
| Firestore Hooks   | @tanstack-query-firebase/react | ^2.1.1 (legacy — unused) |
| Styling           | sass                           | ^1.90.0         |
| Canvas            | konva                          | ^10.3.0         |
| Canvas React      | react-konva                    | ^19.2.4         |
| Notifications     | react-toastify                 | ^11.0.5         |
| PWA               | vite-plugin-pwa                | ^1.2.0          |
| PWA Assets        | @vite-pwa/assets-generator     | ^1.0.0          |

## Dev Dependencies

| Layer             | Package                        | Version         |
|-------------------|--------------------------------|-----------------|
| Testing           | vitest                         | ^4.0.6          |
| Coverage          | @vitest/coverage-v8            | ^4.0.6          |
| UI Testing        | @testing-library/react         | ^16.3.0         |
| DOM Testing       | @testing-library/dom           | ^10.4.1         |
| Jest DOM Matchers | @testing-library/jest-dom      | ^6.9.1          |
| Test Runner       | happy-dom                      | ^20.0.10        |
| Query DevTools    | @tanstack/react-query-devtools | ^5.100.14       |
| Linting           | eslint                         | ^9.39.4         |
| TS Linting        | typescript-eslint              | ^8.40.0         |
| TS ESLint Plugin  | @typescript-eslint/eslint-plugin | ^8.39.1       |
| TS ESLint Parser  | @typescript-eslint/parser      | ^8.39.1         |
| Babel             | @babel/core                    | ^7.28.3         |
| Babel Parser      | @babel/eslint-parser           | ^7.28.0         |
| Babel Presets     | @babel/preset-env / preset-react / preset-typescript | ^7.28.3 / ^7.27.1 / ^7.27.1 |
| Vite Plugin       | @vitejs/plugin-react           | ^6.0.1          |
| Vite Paths        | vite-tsconfig-paths            | ^6.1.1          |
| PostCSS           | autoprefixer                   | ^10.4.21        |
| ESLint Plugins    | eslint-plugin-import / react / react-hooks / react-refresh / jsx-a11y / jest | ^2.32.0 / ^7.37.5 / ^7.0.1 / ^0.5.2 / ^6.10.2 / ^29.0.1 |
| ESLint Resolvers  | eslint-import-resolver-alias / typescript | ^1.1.2 / ^4.4.4 |
| Globals           | globals                        | ^17.6.0         |
| Service Worker    | workbox-window                 | ^7.4.1          |
| Type Types        | @types/react / @types/react-dom / @types/node | ^19.1.10 / ^19.1.7 / ^25.6.0 |
| ESLint Compat     | @eslint/compat / @eslint/eslintrc / @eslint/js | ^2.0.5 / ^3.3.1 / ^9.39.4 |

## Config Files

- `vite.config.ts` — Vite with React plugin, PWA, tsconfig paths, path aliases
- `tsconfig.app.json` — Strict TS, path aliases, bundler module resolution
- `vitest.config.ts` — Vitest with happy-dom, coverage
- `eslint.config.mjs` — ESLint flat config with TypeScript, React, a11y plugins

## Notes

- Date pickers use `@mui/x-date-pickers` + `dayjs` (`LocalizationProvider dateAdapter={AdapterDayjs}` in `src/main.tsx`).
- `@tanstack-query-firebase/react` is installed but unused in production code — the `useFirestore*` wrappers in `src/utils/react-query/` are legacy and imported by nothing. All Firestore reads/writes use raw `@tanstack/react-query` with `queryFn` calling `src/services/*`.
