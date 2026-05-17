# Context7 Library IDs

Use this file as the canonical library-ID map for Context7 lookups in this project.

## Canonical Mapping Table

| Package(s)                                       | Project version     | Context7 ID                              | Status   | Notes                                      |
|--------------------------------------------------|---------------------|------------------------------------------|----------|--------------------------------------------|
| `react`, `react-dom`                             | `19.1.1`            | `/facebook/react/v19_1_1`                | Pinned   | Prefer versioned docs for React 19 APIs    |
| `vite`                                           | `8.0.13`            | `/vitejs/vite`                           | Default  | Use unversioned ID until v8 ID is verified |
| `typescript`                                     | `6.0.3`             | `/microsoft/typescript`                  | Default  | Upstream TS docs                           |
| `firebase`                                       | `12.1.0`            | `/firebase/firebase-js-sdk`              | Verified | JS SDK mapping confirmed                   |
| `@reduxjs/toolkit`                               | `2.8.2`             | `/reduxjs/redux-toolkit`                 | Default  | Slices/thunks/selectors docs               |
| `react-redux`                                    | `9.2.0`             | `/reduxjs/react-redux`                   | Default  | Provider and typed hooks                   |
| `react-router-dom`                               | `7.8.1`             | `/remix-run/react-router`                | Default  | Routing and navigation APIs                |
| `@mui/material`, `@mui/icons-material`           | `9.0.0`             | `/mui/material-ui`                       | Default  | UI components and theming                  |
| `react-hook-form`                                | `7.62.0`            | `/react-hook-form/react-hook-form`       | Default  | Form state and validation                  |
| `zod`                                            | `4.0.17`            | `/colinhacks/zod`                        | Default  | Schema validation                          |
| `vitest`, `@vitest/coverage-v8`                  | `4.0.6`             | `/vitest-dev/vitest`                     | Default  | Test runner and coverage                   |
| `@emotion/react`, `@emotion/styled`              | `11.14.0 / 11.14.1` | `/emotion-js/emotion`                    | Default  | Styling engine used with MUI               |
| `sass`                                           | `1.90.0`            | `/sass/sass`                             | Default  | SASS language and tooling                  |
| `@testing-library/react`, `@testing-library/dom` | `16.3.0 / 10.4.1`   | `/testing-library/react-testing-library` | Default  | UI testing patterns                        |
| `eslint`                                         | `9.39.4`            | `/eslint/eslint`                         | Default  | Lint rules and config                      |
| `@typescript-eslint/*`, `typescript-eslint`      | `8.39.1 / 8.40.0`   | `/typescript-eslint/typescript-eslint`   | Default  | TS linting rules                           |
| `@vitejs/plugin-react`                           | `6.0.1`             | `/vitejs/vite-plugin-react`              | Default  | Vite React plugin docs                     |
| `vite-plugin-pwa`, `@vite-pwa/assets-generator`  | `1.2.0 / 1.0.0`     | `/vite-pwa/vite-plugin-pwa`              | Default  | PWA integration docs                       |
| `redux-persist`                                  | `6.0.0`             | `/rt2zz/redux-persist`                   | Default  | Store persistence docs                     |
| `react-datepicker`                               | `9.1.0`             | `/hacker0x01/react-datepicker`           | Default  | Date picker component                      |
| `react-toastify`                                 | `11.0.5`            | `/fkhadra/react-toastify`                | Default  | Toast notifications                        |

## Notes

- For version-specific lookups, prefer a versioned ID when Context7 offers one (for example, `/facebook/react/v19_1_1`).
- If a package above fails to resolve in Context7, rerun the resolver with the package name and this project's use case.
- Keep this file aligned with `package.json` when dependency majors change.
