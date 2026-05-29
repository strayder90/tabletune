# Table Tune — Documentation

> A table reservation management web app built with React 19, TypeScript, Vite 8, MUI 9, Redux Toolkit, Firebase, and Zod.

## Project Overview

Table Tune is a frontend SaaS application for nightclub operations management. It provides staff with tools to manage table reservations, view event schedules, monitor live club capacity, and oversee floor operations — all through a dark-themed MUI interface.

The app uses Firebase Authentication for login (email/password) and Firestore for user profile storage. All event and operations data is currently served from local dummy data (`DB/` directory) as the Firestore integration for event data is not yet built.

### Provider Hierarchy

```
StrictMode → Provider (Redux) → ThemeProvider (MUI) → BrowserRouter → AuthStateBootstrap → PersistGate (redux-persist) → App
```

AuthStateBootstrap sits outside PersistGate so the Firebase `onAuthStateChanged` listener initializes before the rest of the app renders — preventing a flash-of-redirect in route guards.

### Tech Stack

| Layer            | Technology                              |
|------------------|-----------------------------------------|
| Framework        | React 19 (TypeScript strict mode)       |
| Build Tool       | Vite 8 + vite-tsconfig-paths            |
| UI               | MUI 9 + Emotion 11 + SASS               |
| Routing          | React Router DOM 7 (useRoutes)          |
| State Management | Redux Toolkit 2 + Redux Persist 6       |
| Forms            | React Hook Form 7 + Zod 4               |
| Backend          | Firebase 12 (Auth + Firestore)          |
| Testing          | Vitest 4 + React Testing Library        |
| Container        | Docker (Node 22, dev server at :5173)   |
| CI/CD            | GitHub Actions → Firebase Hosting       |

### Path Aliases

| Alias          | Maps To                        |
|----------------|--------------------------------|
| `@*`           | `src/*`                        |
| `@modules/*`   | `src/modules/*`                |
| `@redux/*`     | `src/redux/*`                  |
| `@utils/*`     | `src/utils/*`                  |
| `@assets/*`    | `src/assets/*`                 |
| `@db/*`        | `DB/*`                         |

### Module Architecture

```
src/
├── modules/
│   ├── authorization/      # Login, auth guard, state bootstrap
│   │   ├── components/      # AuthStateBootstrap, AuthorizationGuard
│   │   ├── forms/           # Login schema + RHF hook
│   │   ├── hooks/           # useLoginActions
│   │   ├── layout/          # AuthorizationLayout
│   │   ├── pages/           # AuthorizationPage (login form)
│   │   ├── services/        # authService (Firebase abstraction)
│   │   ├── styles/          # Styled MUI components
│   │   ├── utils/           # Pure helpers
│   │   └── types.ts
│   └── dashboard/           # Dashboard + Event Floor View
│       ├── components/      # Header, stat cards, event grid, ops feed
│       ├── hooks/           # useDashboardActions
│       ├── pages/           # Dashboard, EventFloorView
│       ├── styles/          # Dashboard MUI styles
│       ├── utils/           # Event sorting, filtering, formatting
│       └── types.ts
├── redux/                   # Redux store, auth slice, selectors
├── utils/                   # MUI theme provider
├── firebase/                # Firebase init + config
├── sass/                    # Global SASS styles
└── assets/                  # CSS reset
DB/                          # Dummy data (events, timeline, content)
```

### Routes

| Path                      | Page              | Auth Required | Guard             |
|---------------------------|-------------------|---------------|-------------------|
| `/`                       | Login             | No            | None              |
| `/dashboard`              | Dashboard         | Yes           | AuthorizationGuard|
| `/events/:eventId/floor`  | Event Floor View  | Yes           | AuthorizationGuard|
| `*`                       | Redirect to `/`   | —             | —                 |

### Data Flow

```
Firebase SDK → authService → Redux thunks → AuthenticationSlice → Redux Store (persisted) → Selectors → Components
```

All event and operations data flows from `DB/` → dashboard utils → components (no backend for events yet).

### Quick Start

```bash
npm start              # Dev server at :5173
npm run build          # Typecheck + production build
npm run lint           # ESLint (zero warnings required)
npm test               # Vitest
npm run typecheck:prod # tsc --noEmit
```

## Pages

| Page                | Route                   | Doc                                  |
|---------------------|-------------------------|--------------------------------------|
| Login               | `/`                     | [Login](pages/login.md)              |
| Dashboard           | `/dashboard`            | [Dashboard](pages/dashboard.md)      |
| Event Floor View    | `/events/:eventId/floor`| [Event Floor](pages/event-floor.md)  |

## Operations

| Topic              | Doc                                    |
|--------------------|----------------------------------------|
| Testing Strategy   | [Testing](pages/testing.md)            |
| Deployment         | [Deployment](pages/deployment.md)      |

*This file is maintained by the Business-Analyst agent.*
