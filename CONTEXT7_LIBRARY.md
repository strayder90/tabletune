# Context7 Library IDs

Use this file as the canonical library-ID map for Context7 lookups in this project.

## Canonical Mapping Table

| Package(s)                                                                                                    | Installed version   | Context7 ID                                    | Status   | Notes                                                     |
|---------------------------------------------------------------------------------------------------------------|---------------------|------------------------------------------------|----------|-----------------------------------------------------------|
| `react`, `react-dom`                                                                                          | `19.3.1 / 19.3.1`   | `/facebook/react`                      | Default  | React 19 APIs                   |
| `vite`, `@vitejs/plugin-react`                                                                                | `8.4.4 / 6.3.1`     | `/vitejs/vite`                                 | Default  | Build tool + React plugin                                 |
| `typescript`                                                                                                  | `6.0.3`             | `/microsoft/typescript`                        | Default  | Upstream TypeScript 6 docs                                   |
| `firebase`                                                                                                    | `13.5.1`            | `/firebase/firebase-js-sdk`                    | Verified | JS SDK mapping confirmed                                  |
| `@reduxjs/toolkit`                                                                                            | `2.16.0`            | `/reduxjs/redux-toolkit`                       | Default  | Slices/thunks/selectors docs                              |
| `react-redux`                                                                                                 | `9.3.2`             | `/reduxjs/react-redux`                         | Default  | Provider and typed hooks                                  |
| `react-router-dom`                                                                                            | `7.18.8`            | `/remix-run/react-router`                      | Default  | Routing and navigation APIs                               |
| `@mui/material`, `@mui/icons-material`                                                                        | `9.6.0 / 9.6.0`     | `/mui/material-ui`                             | Default  | UI components and theming                                 |
| `@mui/x-charts`                                                                                               | `9.20.0`            | `/mui/mui-x`                                   | Default  | MUI X charts for analytics dashboards                     |
| `@mui/x-date-pickers`                                                                                         | `9.20.0`            | `/mui/mui-x`                                   | Default  | MUI X date/time pickers                                   |
| `dayjs`                                                                                                       | `1.11.23`           | `/iamkun/dayjs`                                | Default  | Date/time handling (AdapterDayjs for MUI X pickers)       |
| `react-hook-form`                                                                                             | `7.94.0`            | `/react-hook-form/react-hook-form`             | Default  | Form state and validation                                 |
| `zod`                                                                                                         | `4.6.7`             | `/colinhacks/zod`                              | Default  | Schema validation                                         |
| `vitest`, `@vitest/coverage-v8`                                                                               | `5.1.2 / 5.1.2`     | `/vitest-dev/vitest`                           | Default  | Test runner and coverage                                  |
| `@emotion/react`, `@emotion/styled`                                                                           | `11.14.0 / 11.14.1` | `/emotion-js/emotion`                          | Default  | Styling engine used with MUI                              |
| `sass`                                                                                                        | `1.109.0`           | `/sass/sass`                                   | Default  | SASS language and tooling                                 |
| `@testing-library/react`, `@testing-library/dom`                                                              | `16.3.3 / 10.4.2`   | `/testing-library/react-testing-library`       | Default  | UI testing patterns                                       |
| `@testing-library/jest-dom`                                                                                   | `8.0.0`             | `/testing-library/jest-dom`                    | Default  | Custom DOM matchers for tests                             |
| `happy-dom`                                                                                                   | `21.0.4`            | `/capricorn86/happy-dom`                       | Default  | DOM implementation for testing (Vitest)                   |
| `eslint`, `@eslint/compat`, `@eslint/eslintrc`, `@eslint/js`                                                  | `9.39.5 / 2.1.1 / 3.3.7 / 9.39.5` | `/eslint/eslint`                               | Default  | Lint rules and config                                     |
| `@typescript-eslint/*`, `typescript-eslint`                                                                   | `8.76.0 / 8.76.0 / 8.76.0` | `/typescript-eslint/typescript-eslint`         | Default  | TS linting rules                                          |
| `eslint-plugin-react`, `eslint-plugin-react-hooks`                                                            | `7.37.5 / 7.1.1`    | `/jsx-eslint/eslint-plugin-react`              | Default  | React-specific lint rules                                 |
| `eslint-plugin-jsx-a11y`                                                                                      | `6.10.2`            | `/jsx-eslint/eslint-plugin-jsx-a11y`           | Default  | Accessibility lint rules                                  |
| `eslint-import-resolver-typescript`                                                                           | `4.4.6`             | `/import-js/eslint-import-resolver-typescript` | Default  | TypeScript path alias resolution for eslint-plugin-import |
| `globals`                                                                                                     | `17.15.0`           | `/sindresorhus/globals`                        | Default  | ESLint global variable definitions                        |
| `@tanstack/react-query`, `@tanstack/react-query-devtools`                                                     | `5.108.9 / 5.108.9` | `/tanstack/query`                              | Default  | Server state management (TanStack Query v5)               |
| `konva`, `react-konva`                                                                                        | `10.14.0 / 19.3.2`  | `/konvajs/site`                                | Default  | HTML5 canvas + React bindings (floor editor)              |
| `vite-plugin-pwa`, `@vite-pwa/assets-generator`                                                               | `2.0.0 / 2.0.0`     | `/vite-pwa/vite-plugin-pwa`                    | Default  | PWA integration docs                                      |
| `autoprefixer`                                                                                                | `10.7.1`            | `/postcss/autoprefixer`                        | Default  | CSS vendor prefix PostCSS plugin                          |
| `@babel/core`, `@babel/eslint-parser`, `@babel/preset-env`, `@babel/preset-react`, `@babel/preset-typescript` | `8.1.9 / 8.1.8 / 8.1.5 / 8.1.5 / 8.1.8` | `/babel/babel`                                 | Default  | JavaScript compiler / build toolchain + ESLint parser     |
| `redux-persist`                                                                                               | `6.0.0`             | `/rt2zz/redux-persist`                         | Default  | Store persistence docs                                    |
| `react-datepicker`                                                                                            | `9.1.0`             | `/hacker0x01/react-datepicker`                 | Default  | Date picker component                                     |
| `react-toastify`                                                                                              | `11.2.0`            | `/fkhadra/react-toastify`                      | Default  | Toast notifications                                       |
| `eslint-plugin-react-refresh`                                                                                 | `0.5.8`             | *(no direct Context7 match)*                   | Unmapped | React Fast Refresh lint rule                              |
| `eslint-plugin-jest`                                                                                          | `29.18.2`           | `/jestjs/jest`                                 | Default  | Jest test lint rules                                      |
| `firebase-tools`, `firebase-admin`, `@firebase/rules-unit-testing` | `16.0.1 / 14.7.0 / 6.0.0` | *(no direct Context7 match)* | Unmapped | Firebase CLI, Admin SDK and emulator tests |
| `fallow` | `3.59.1` | *(no direct Context7 match)* | Unmapped | Duplication checks |

## Notes

- All versions reflect the actual installed version (from `node_modules`), not the `package.json` semver range.
- For version-specific lookups, prefer a versioned ID when Context7 offers one (for example, `/facebook/react/v19_1_1`).
- If a package above fails to resolve in Context7, rerun the resolver with the package name and this project's use case.
- Keep this file aligned with `package.json` when dependency majors change.
- Unmapped entries (Status = Unmapped) are packages without a known Context7 library ID. They can still be used with `websearch` or direct URL lookups.
