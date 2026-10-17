# Table Tune Project Overview

## What It Is

Table reservation management web app for venues (nightclubs, restaurants, bars, lounges). Dark-themed SPA built with
React 19 + TypeScript + Vite 8 + MUI 9.

## Tech Stack

- React 19 + TypeScript 5.9 strict mode
- Vite 8 + vite-tsconfig-paths
- MUI 9 + Emotion 11 + SASS (legacy, mostly unused)
- React Router DOM 7 (useRoutes)
- Redux Toolkit 2 + Redux Persist 6 (client state only: auth + venue selection)
- TanStack Query 5 + @tanstack-query-firebase (all Firestore data)
- Firebase 12 (Auth + Firestore)
- React Hook Form 7 + Zod 4
- react-konva + konva (floor plan canvas editor)
- Vitest 4 + React Testing Library + happy-dom

## Path Aliases

- @* → src/*
- @modules/* → src/modules/*
- @redux/* → src/redux/*
- @utils/* → src/utils/*
- @assets/* → src/assets/*
- @appComponents/* → src/modules/app/components/*
- @constants/* → src/modules/app/constants/*

## Architecture Highlights

- **Provider hierarchy**: StrictMode → Redux Provider → TanStack Query → ThemeProvider → BrowserRouter →
  AuthStateBootstrap (outside PersistGate) + PersistGate → LocalizationProvider → App
- **Auth**: Firebase onAuthStateChanged listener fires BEFORE PersistGate blocks — prevents flash-of-redirect
- **Client state**: Redux (auth + venue selection only, persisted to localStorage)
- **Server state**: TanStack Query — all Firestore CRUD through hooks (src/hooks/*.hooks.ts) + services (src/services/*
  .ts)
- **No Firebase SDK in components** — goes through service layer + TanStack Query hooks
- **No `any` types** — clean TypeScript strict mode

## Module Map

| Module        | Route                                                  | Purpose                                      |
|---------------|--------------------------------------------------------|----------------------------------------------|
| authorization | /                                                      | Login/signup, auth guards                    |
| dashboard     | /dashboard                                             | Main shell, navigation, stat cards           |
| venues        | /venues                                                | Venue CRUD + onboarding wizard               |
| floors        | /floor-maps                                            | Floor map management                         |
| floorEditor   | /events/:eventId/floor, /floor-maps/floors/:mapId/edit | Konva-based floor plan editor                |
| events        | /operations/events                                     | Event CRUD with tabs (Today/Upcoming)        |
| tables        | /operations/tables                                     | Table management per event                   |
| reservations  | /operations/reservations                               | Reservation management, search, detail modal |
| staff         | /admin/staff                                           | Staff CRUD                                   |
| settings      | /admin/settings                                        | Settings hub (per-card gating; `/admin/venue` redirects here) |

## Recent Polish (July 2026)

- Empty states unified across EventsPage, TablesPage, FloorMapsPage, ReservationsPage
- Search fields consistent: SearchRounded icon, 44/42px height, borderRadius 14px, backgroundInput color
- EventsPage tabs replaced SegmentedTabs with MUI Tabs (Today/Upcoming)
- EventSelector dropdown on ReservationsPage restyled to match search fields
- Add Event button gradient matches FloorMapsPage style

## Known Technical Debt

- SASS files mostly dead (all imports commented out, values stale vs MUI theme)
- Hardcoded hex colors (60+ instances) instead of theme palette
- Relative imports in staff, floorEditor, venues modules
- File extensions (.ts) in 8 import paths
- React.FC used in TabletuneRouter
- Build artifacts (style.css, style.css.map) committed
- Unused dependencies: `router` (server pkg), `babel-loader`
- ImportMetaEnv declared in firebase/types.ts instead of global types
- Missing tests: useTableStatusMap, users.hooks, queryKeys
- console.warn in snapUtils.ts, useReservationsPage.ts
- No route-level lazy loading

## Testing

- ~1,662 tests across ~123 test files
- Coverage: statements ~95%, branches ~89.5%
- npm run lint (--max-warnings 0) + npm run typecheck:prod required before commits
