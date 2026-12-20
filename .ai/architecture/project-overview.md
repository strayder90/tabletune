# Project Overview — Table Tune

> Table reservation management web application.

## Tech Stack

| Layer      | Technology                                       |
|------------|--------------------------------------------------|
| Framework  | React 19 (TypeScript 6, strict mode)             |
| Build Tool | Vite 8 with native tsconfig paths                   |
| UI Library | Material-UI 9 + Emotion 11                       |
| Routing    | React Router DOM 7 (`useRoutes` + `RouteObject`) |
| State Mgmt | Redux Toolkit 2 + Redux Persist 6                |
| Forms      | React Hook Form 7 + Zod 4                        |
| Styling    | MUI `sx`/`styled()` (SASS layer legacy/dead — see `.ai/context/design-tokens.md`) |
| Backend    | Firebase 12 (Auth + Firestore)                   |
| Testing    | Vitest 4 + React Testing Library + happy-dom     |
| PWA        | `vite-plugin-pwa` 1 + Workbox                    |
| Linting    | ESLint 9 + `typescript-eslint` 8                 |

## Key Packages (from package.json)

- `react` / `react-dom` `^19.1.1`
- `@mui/material` `^9.0.0`
- `@reduxjs/toolkit` `^2.8.2`
- `firebase` `^12.1.0`
- `react-router-dom` `^7.8.1`
- `zod` `^4.0.17`
- `react-hook-form` `^7.62.0`
- `vite` `^8.0.13`
- `typescript` `^5.9.3`
- `vitest` `^4.0.6`
- `sass` `^1.90.0`
- `redux-persist` `^6.0.0`
- `react-toastify` `^11.0.5`

## Module Feature Set

| Module          | Directories                                              | Status      |
|-----------------|----------------------------------------------------------|-------------|
| authorization   | components, pages, forms, services, hooks, layout, utils | Implemented |
| dashboard       | components, pages, hooks, layout, styles, utils          | Implemented |
| app             | components, hooks                                        | Implemented |
| floorEditor     | components, pages, hooks, utils, styles                  | Implemented |
| venues          | pages                                                    | Implemented |
| settings        | constants, components, pages, styles, utils              | Implemented |
| routes.tsx      | Route config at `src/modules/`                           | Implemented |
| src/services/   | 12 service files (activityLogs, events, tables, etc.)    | Implemented |
| src/hooks/      | 10 TanStack Query hook files                             | Implemented |

## Build & Scripts

```
npm start              # Vite dev server
npm run build          # tsc -b + vite build
npm run lint           # ESLint (exits on warnings)
npm test               # Vitest
npm run typecheck:prod # tsc --noEmit with prod config
npm start              # Vite compiles and watches imported SASS
npm run preview        # Preview production build
```
