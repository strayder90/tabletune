# System Architecture

## Architecture Philosophy

Table Tune follows a **module-per-feature** architecture with strict dependency direction and a clear separation between client state and server state.

### State Separation

| State Domain        | Technology                                         | Purpose                                                  |
|---------------------|----------------------------------------------------|----------------------------------------------------------|
| **Client state**    | Redux Toolkit + Redux Persist                      | Auth (user, isAuthenticated) + Venue (selectedVenueId, hasVenues, completedSteps) |
| **Server state**    | TanStack Query v5 + @tanstack-query-firebase/react | All Firestore data (venues, events, users, reservations) |
| **Form state**      | React Hook Form (local)                            | Form field values, validation                            |
| **Component state** | useState                                           | UI toggles, local UI state                               |

### Why Two State Layers?

- **Redux** is great for client state that needs persistence (auth + venue selection survive page reload via
  localStorage) and cross-module sync
- **TanStack Query** is purpose-built for server state — it handles caching, deduplication (2 components = 1 Firestore read), background refetching, and real-time subscriptions automatically

## Provider Hierarchy

```
StrictMode
  └─ Provider (Redux)
       └─ QueryProvider (TanStack Query)
            └─ ThemeProvider (MUI)
                 └─ BrowserRouter
                      ├─ AuthStateBootstrap (sibling, renders null)
                      └─ PersistGate (redux-persist)
                           └─ LocalizationProvider (AdapterDayjs)
                                └─ App
```

**Why this order:**
- **Provider (Redux)** must be outermost to provide Redux store to all children
- **QueryProvider** is inside Redux so TanStack Query can access auth state (e.g., enable/disable queries based on `isAuthenticated`)
- **ThemeProvider** is inside QueryProvider so devtools can use MUI theme
- **BrowserRouter** is inside ThemeProvider so both public (login) and protected (dashboard) pages have theme access
- **AuthStateBootstrap** sits as a **sibling** of PersistGate (both under BrowserRouter) so Firebase `onAuthStateChanged`
  initializes before the app renders — prevents flash-of-redirect in route guards. It renders null.
- **LocalizationProvider** (AdapterDayjs) wraps App inside PersistGate so every page has access to MUI date pickers

## Module Architecture

```
pages → components → hooks → services → utils
  ↓         ↓          ↓         ↓
routes   MUI/SASS   Redux/    Firebase
                    React Query
```

Modules live under `src/modules/<feature>/` and follow a consistent structure:
- `components/` — Reusable UI components
- `pages/` — Route-level components (one per route)
- `hooks/` — Custom hooks (Redux dispatch, TanStack Query, local state)
- `services/` — Firebase SDK wrappers (for auth operations)
- `forms/` — Zod schemas + React Hook Form hooks
- `utils/` — Pure helper functions
- `styles/` — MUI styled components
- `types.ts` — Feature-specific TypeScript types

Cross-module imports are FORBIDDEN. Communication goes through:
- Redux (auth state)
- `@utils/` (shared utilities)
- Route params (URL-driven data passing)

## Data Flow

### Auth Data Flow
```
Firebase SDK → authService → Redux thunks → AuthenticationSlice → Redux Store (persisted) → Selectors → Components
```

### Server Data Flow (Firestore)
```
Component/Page → Custom Hook → TanStack Query hook (useDocumentQuery / useCollectionQuery) → Firebase SDK (Firestore)
                                 → queryClient cache → automatic UI re-render
```

### Mutation Flow
```
Component/Page → Custom Hook → TanStack Query mutation (useSetDocumentMutation) → Firebase SDK (Firestore)
                                 → onSuccess: queryClient.invalidateQueries → UI updates automatically
```

## Route System

| Path                                  | Page                      | Auth Required | AuthorizationGuard | DashboardGuard | DashboardLayout |
|---------------------------------------|---------------------------|---------------|--------------------|----------------|-----------------|
| `/`                                   | Login (AuthorizationPage) | No            | —                  | —              | —               |
| `/venues`                             | VenuesPage                | Yes           | Yes                | —              | —               |
| `/dashboard`                          | Dashboard                 | Yes           | Yes                | Yes            | Yes             |
| `/operations/events/:eventId/floors/:floorId`              | EventFloorPage            | Yes           | Yes                | Yes            | Yes             |
| `/floor-maps`                         | FloorMapsPage             | Yes           | Yes                | —              | —               |
| `/floor-maps/floors/:floorMapId/edit` | VenueFloorEditorPage      | Yes           | Yes                | —              | —               |
| `/operations/events`                  | EventsPage                | Yes           | Yes                | Yes            | Yes             |
| `/admin/settings`                     | SettingsPage (hub)        | Yes           | Yes                | Yes            | Yes             |
| `/admin/venue`                        | Redirect → `/admin/settings` | Yes        | Yes                | Yes            | Yes             |
| `*`                                   | Redirect to `/`           | —             | —                  | —              | —               |

## Key Files

| File                                      | Purpose                               |
|-------------------------------------------|---------------------------------------|
| `src/main.tsx`                            | App entry — mounts provider hierarchy |
| `src/modules/routes.tsx`                  | Route configuration                   |
| `src/redux/store.ts`                      | Redux store configuration             |
| `src/utils/react-query/queryClient.ts`    | TanStack Query client defaults        |
| `src/utils/react-query/QueryProvider.tsx` | TanStack Query provider component     |
| `src/firebase/firebase.ts`                | Firebase initialization               |
| `src/utils/mui/`                          | MUI theme + provider                  |
| `docs/`                                   | Human-readable documentation          |
| `.ai/`                                    | AI agent knowledge base               |
