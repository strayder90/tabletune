# Tech Stack

| Layer             | Package                        | Version         |
|-------------------|--------------------------------|-----------------|
| Framework         | react, react-dom               | ^19.2.6         |
| Build             | vite                           | ^8.0.14         |
| Language          | typescript                     | ^5.9.3          |
| UI Library        | @mui/material                  | ^9.0.1          |
| UI Engine         | @emotion/react                 | ^11.14.0        |
| UI Engine         | @emotion/styled                | ^11.14.1        |
| Routing           | react-router-dom               | ^7.16.0         |
| State Mgmt        | @reduxjs/toolkit               | ^2.12.0         |
| Persistence       | redux-persist                  | ^6.0.0          |
| Forms             | react-hook-form                | ^7.76.1         |
| Validation        | zod                            | ^4.4.3          |
| Backend           | firebase                       | ^12.14.0        |
| Styling           | sass                           | ^1.100.0        |
| Testing           | vitest                         | ^4.1.7          |
| Coverage          | @vitest/coverage-v8            | ^4.1.7          |
| UI Testing        | @testing-library/react         | ^16.3.2         |
| DOM Testing       | @testing-library/dom           | ^10.4.1         |
| Jest DOM Matchers | @testing-library/jest-dom      | ^6.9.1          |
| Test Runner       | happy-dom                      | ^20.9.0         |
| Server State      | @tanstack/react-query          | ^5.100.14       |
| Firestore Hooks   | @tanstack-query-firebase/react | ^2.1.1          |
| Query DevTools    | @tanstack/react-query-devtools | ^5.100.14 (dev) |
| PWA               | vite-plugin-pwa                | ^1.3.0          |
| Linting           | eslint                         | ^9.39.4         |
| TS Linting        | typescript-eslint              | ^8.60.0         |
| Icons             | @mui/icons-material            | ^9.0.1          |
| Notifications     | react-toastify                 | ^11.1.0         |
| Date Picker       | react-datepicker               | ^9.1.0          |
| Babel             | @babel/core                    | ^7.29.7         |
| Vite Plugin       | @vitejs/plugin-react           | ^6.0.2          |
| Babel Loader      | babel-loader                   | ^10.1.1         |
| PostCSS           | autoprefixer                   | ^10.5.0         |
| Globals           | globals                        | ^17.6.0         |

## Config Files

- `vite.config.ts` — Vite with React plugin, PWA, tsconfig paths, path aliases
- `tsconfig.app.json` — Strict TS, path aliases, bundler module resolution
- `vitest.config.ts` — Vitest with happy-dom, coverage
- `eslint.config.mjs` — ESLint flat config with TypeScript, React, a11y plugins
