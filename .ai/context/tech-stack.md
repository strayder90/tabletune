# Tech Stack

| Layer           | Package                         | Version         |
|-----------------|---------------------------------|-----------------|
| Framework       | react, react-dom                | ^19.1.1         |
| Build           | vite                            | ^8.0.13         |
| Language        | typescript                      | ^6.0.3          |
| UI Library      | @mui/material                   | ^9.0.0          |
| UI Engine       | @emotion/react, @emotion/styled | ^11.14.x        |
| Routing         | react-router-dom                | ^7.8.1          |
| State Mgmt      | @reduxjs/toolkit                | ^2.8.2          |
| Persistence     | redux-persist                   | ^6.0.0          |
| Forms           | react-hook-form                 | ^7.62.0         |
| Validation      | zod                             | ^4.0.17         |
| Backend         | firebase                        | ^12.1.0         |
| Styling         | sass                            | ^1.90.0         |
| Testing         | vitest                          | ^4.0.6          |
| UI Testing      | @testing-library/react          | ^16.3.0         |
| Test Runner     | happy-dom                       | ^20.0.10        |
| Server State    | @tanstack/react-query           | ^5.100.14       |
| Firestore Hooks | @tanstack-query-firebase/react  | ^2.1.1          |
| Query DevTools  | @tanstack/react-query-devtools  | ^5.100.14 (dev) |
| PWA             | vite-plugin-pwa                 | ^1.2.0          |
| Linting         | eslint                          | ^9.39.4         |
| TS Linting      | typescript-eslint               | ^8.40.0         |
| Icons           | @mui/icons-material             | ^9.0.0          |
| Notifications   | react-toastify                  | ^11.0.5         |
| Date Picker     | react-datepicker                | ^9.1.0          |

## Config Files

- `vite.config.ts` — Vite with React plugin, PWA, tsconfig paths, path aliases
- `tsconfig.app.json` — Strict TS, path aliases, bundler module resolution
- `vitest.config.ts` — Vitest with happy-dom, coverage
- `eslint.config.mjs` — ESLint flat config with TypeScript, React, a11y plugins
