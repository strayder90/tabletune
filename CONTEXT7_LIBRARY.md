# Context7 Library IDs

Use this file as the canonical library-ID map for Context7 lookups in this project.

## Canonical Mapping Table

| Package(s)                                                      | Installed version   | Context7 ID                                    | Status   | Notes                                                     |
|-----------------------------------------------------------------|---------------------|------------------------------------------------|----------|-----------------------------------------------------------|
| `react`, `react-dom`                                            | `19.2.6`            | `/facebook/react/v19_1_1`                      | Pinned   | Prefer versioned docs for React 19 APIs                   |
| `vite`, `@vitejs/plugin-react`                                  | `8.0.14 / 6.0.2`    | `/vitejs/vite`                                 | Default  | Build tool + React plugin                                 |
| `typescript`                                                    | `5.9.3`             | `/microsoft/typescript`                        | Default  | Upstream TS docs (v5.x)                                   |
| `firebase`                                                      | `12.14.0`           | `/firebase/firebase-js-sdk`                    | Verified | JS SDK mapping confirmed                                  |
| `@reduxjs/toolkit`                                              | `2.12.0`            | `/reduxjs/redux-toolkit`                       | Default  | Slices/thunks/selectors docs                              |
| `react-redux`                                                   | `9.3.0`             | `/reduxjs/react-redux`                         | Default  | Provider and typed hooks                                  |
| `react-router-dom`                                              | `7.16.0`            | `/remix-run/react-router`                      | Default  | Routing and navigation APIs                               |
| `@mui/material`, `@mui/icons-material`                          | `9.0.1`             | `/mui/material-ui`                             | Default  | UI components and theming                                 |
| `react-hook-form`                                               | `7.76.1`            | `/react-hook-form/react-hook-form`             | Default  | Form state and validation                                 |
| `zod`                                                           | `4.4.3`             | `/colinhacks/zod`                              | Default  | Schema validation                                         |
| `vitest`, `@vitest/coverage-v8`                                 | `4.1.7`             | `/vitest-dev/vitest`                           | Default  | Test runner and coverage                                  |
| `@emotion/react`, `@emotion/styled`                             | `11.14.0 / 11.14.1` | `/emotion-js/emotion`                          | Default  | Styling engine used with MUI                              |
| `sass`                                                          | `1.100.0`           | `/sass/sass`                                   | Default  | SASS language and tooling                                 |
| `@testing-library/react`, `@testing-library/dom`                | `16.3.2 / 10.4.1`   | `/testing-library/react-testing-library`       | Default  | UI testing patterns                                       |
| `@testing-library/jest-dom`                                     | `6.9.1`             | `/testing-library/jest-dom`                    | Default  | Custom DOM matchers for tests                             |
| `happy-dom`                                                     | `20.9.0`            | `/capricorn86/happy-dom`                       | Default  | DOM implementation for testing (Vitest)                   |
| `eslint`, `@eslint/compat`, `@eslint/eslintrc`, `@eslint/js`    | `9.39.4`            | `/eslint/eslint`                               | Default  | Lint rules and config                                     |
| `@typescript-eslint/*`, `typescript-eslint`                     | `8.60.0`            | `/typescript-eslint/typescript-eslint`         | Default  | TS linting rules                                          |
| `eslint-plugin-react`, `eslint-plugin-react-hooks`              | `7.37.5 / 7.1.1`    | `/jsx-eslint/eslint-plugin-react`              | Default  | React-specific lint rules                                 |
| `eslint-plugin-jsx-a11y`                                        | `6.10.2`            | `/jsx-eslint/eslint-plugin-jsx-a11y`           | Default  | Accessibility lint rules                                  |
| `eslint-import-resolver-typescript`                             | `4.4.4`             | `/import-js/eslint-import-resolver-typescript` | Default  | TypeScript path alias resolution for eslint-plugin-import |
| `globals`                                                       | `17.6.0`            | `/sindresorhus/globals`                        | Default  | ESLint global variable definitions                        |
| `@tanstack/react-query`, `@tanstack/react-query-devtools`       | `5.100.14`          | `/tanstack/query`                              | Default  | Server state management (TanStack Query v5)               |
| `@tanstack-query-firebase/react`                                | `2.1.1`             | `/invertase/tanstack-query-firebase`           | Default  | TanStack Query hooks for Firestore                        |
| `vite-plugin-pwa`, `@vite-pwa/assets-generator`                 | `1.3.0 / 1.0.0`     | `/vite-pwa/vite-plugin-pwa`                    | Default  | PWA integration docs                                      |
| `vite-tsconfig-paths`                                           | `6.1.1`             | `/aleclarson/vite-tsconfig-paths`              | Default  | Path alias resolution for Vite                            |
| `autoprefixer`                                                  | `10.5.0`            | `/postcss/autoprefixer`                        | Default  | CSS vendor prefix PostCSS plugin                          |
| `@babel/core`, `@babel/preset-env`, `@babel/preset-react`, etc. | `7.29.7`            | `/babel/babel`                                 | Default  | JavaScript compiler / build toolchain                     |
| `babel-loader`                                                  | `10.1.1`            | *(no direct Context7 match)*                   | Unmapped | Webpack Babel loader (rarely needed for Context7)         |
| `redux-persist`                                                 | `6.0.0`             | `/rt2zz/redux-persist`                         | Default  | Store persistence docs                                    |
| `react-datepicker`                                              | `9.1.0`             | `/hacker0x01/react-datepicker`                 | Default  | Date picker component                                     |
| `react-toastify`                                                | `11.1.0`            | `/fkhadra/react-toastify`                      | Default  | Toast notifications                                       |
| `eslint-plugin-react-refresh`                                   | `0.5.2`             | *(no direct Context7 match)*                   | Unmapped | React Fast Refresh lint rule                              |
| `eslint-plugin-jest`                                            | `29.15.2`           | `/jestjs/jest`                                 | Default  | Jest test lint rules                                      |

## Notes

- All versions reflect the actual installed version (from `node_modules`), not the `package.json` semver range.
- For version-specific lookups, prefer a versioned ID when Context7 offers one (for example, `/facebook/react/v19_1_1`).
- If a package above fails to resolve in Context7, rerun the resolver with the package name and this project's use case.
- Keep this file aligned with `package.json` when dependency majors change.
- Unmapped entries (Status = Unmapped) are packages without a known Context7 library ID. They can still be used with `websearch` or direct URL lookups.
