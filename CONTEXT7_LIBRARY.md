# Context7 Library IDs

Use this file as the canonical library-ID map for Context7 lookups in this project.

## Canonical Mapping Table

| Package(s)                                       | Project version | Context7 ID                              | Status   | Notes                                   |
|--------------------------------------------------|-----------------|------------------------------------------|----------|-----------------------------------------|
| `react`, `react-dom`                             | `19.1.1`        | `/facebook/react/v19_1_1`                | Pinned   | Prefer versioned docs for React 19 APIs |
| `vite`                                           | `7.3.2`         | `/vitejs/vite/v7.3.1`                    | Pinned   | Closest available Context7 v7.x         |
| `typescript`                                     | `6.0.3`         | `/microsoft/typescript`                  | Default  | Upstream TS docs                        |
| `firebase`                                       | `12.1.0`        | `/firebase/firebase-js-sdk`              | Verified | JS SDK mapping confirmed                |
| `@reduxjs/toolkit`                               | `2.8.2`         | `/reduxjs/redux-toolkit`                 | Default  | Slices/thunks/selectors docs            |
| `react-redux`                                    | `9.2.0`         | `/reduxjs/react-redux`                   | Default  | Provider and typed hooks                |
| `react-router-dom`                               | `7.8.1`         | `/remix-run/react-router`                | Default  | Routing and navigation APIs             |
| `@mui/material`, `@mui/icons-material`           | `9.0.0`         | `/mui/material-ui`                       | Default  | UI components and theming               |
| `react-hook-form`                                | `7.62.0`        | `/react-hook-form/react-hook-form`       | Default  | Form state and validation               |
| `zod`                                            | `4.0.17`        | `/colinhacks/zod`                        | Default  | Schema validation                       |
| `vitest`, `@vitest/coverage-v8`                  | `4.0.6`         | `/vitest-dev/vitest`                     | Default  | Test runner and coverage                |
| `@emotion/react`, `@emotion/styled`              | n/a             | `/emotion-js/emotion`                    | Default  | Styling engine used with MUI            |
| `sass`                                           | n/a             | `/sass/sass`                             | Default  | SASS language and tooling               |
| `@testing-library/react`, `@testing-library/dom` | n/a             | `/testing-library/react-testing-library` | Default  | UI testing patterns                     |
| `eslint`                                         | n/a             | `/eslint/eslint`                         | Default  | Lint rules and config                   |
| `@typescript-eslint/*`, `typescript-eslint`      | n/a             | `/typescript-eslint/typescript-eslint`   | Default  | TS linting rules                        |
| `@vitejs/plugin-react`                           | n/a             | `/vitejs/vite-plugin-react`              | Default  | Vite React plugin docs                  |
| `vite-plugin-pwa`, `@vite-pwa/assets-generator`  | n/a             | `/vite-pwa/vite-plugin-pwa`              | Default  | PWA integration docs                    |
| `redux-persist`                                  | n/a             | `/rt2zz/redux-persist`                   | Default  | Store persistence docs                  |
| `react-datepicker`                               | n/a             | `/hacker0x01/react-datepicker`           | Default  | Date picker component                   |
| `react-toastify`                                 | n/a             | `/fkhadra/react-toastify`                | Default  | Toast notifications                     |

## Notes

- For version-specific lookups, prefer a versioned ID when Context7 offers one (for example, `/vitejs/vite/v7.3.1`).
- If a package above fails to resolve in Context7, rerun the resolver with the package name and this project's use case.
- Keep this file aligned with `package.json` when dependency majors change.
