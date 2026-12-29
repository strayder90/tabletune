# System Architecture

## Architecture Philosophy

Table Tune follows a **module-per-feature** architecture with strict dependency direction and a clear separation between client state and server state.

### State Separation

| State Domain        | Technology                                                               | Purpose                                                  |
|---------------------|--------------------------------------------------------------------------|----------------------------------------------------------|
| **Client state**    | Redux Toolkit + Redux Persist                                            | Auth (user, isAuthenticated) + Venue (selectedVenueId, hasVenues, completedSteps) |
| **Server state**    | TanStack Query v5 (raw `useQuery`/`useMutation` over typed services)      | All Firestore data (venues, events, users, reservations) |
| **Form state**      | React Hook Form (local)                                                  | Form field values, validation                            |
| **Component state** | useState                                                                 | UI toggles, local UI state                               |

### Why Two State Layers?

- **Redux** is great for client state that needs persistence (auth + venue selection survive page reload via
  localStorage) and cross-module sync
- **TanStack Query** is purpose-built for server state — it handles caching, deduplication (2 components = 1 Firestore read), background refetching, and a cache that live Firestore listeners write into ([`useLiveQuery`](../pages/tanstack-query-hooks.md#live-reads-uselivequery))

## Provider Hierarchy

```
StrictMode
  └─ Provider (Redux)
       └─ QueryProvider (TanStack Query)
            └─ ThemeProvider (MUI)
                 └─ BrowserRouter
                      └─ RouteHistoryProvider
                           ├─ AuthStateBootstrap (sibling, renders null)
                           ├─ RoleSeedBootstrap  (sibling, renders null)
                           └─ PersistGate (redux-persist)
                                └─ App
```

**Why this order:**
- **Provider (Redux)** must be outermost to provide Redux store to all children
- **QueryProvider** is inside Redux so TanStack Query can access auth state (e.g., enable/disable queries based on `isAuthenticated`)
- **ThemeProvider** is inside QueryProvider so the app has MUI theming; it wraps BrowserRouter so both public (login) and protected (dashboard) pages have theme access
- **BrowserRouter** is inside ThemeProvider so both public and protected routes are under the same theme
- **AuthStateBootstrap + RoleSeedBootstrap** sit as **siblings immediately before PersistGate** (all under BrowserRouter) so the Firebase `onAuthStateChanged` listener and the idempotent role seed run before the app renders — preventing flash-of-redirect and ensuring roles exist when the first permission gate resolves. Both render null.
- **Date and time pickers** each mount their own `LocalizationProvider` with `AdapterDayjs` in
  `src/modules/app/components/Pickers.tsx`. Pages without pickers can start before the adapter loads.

## Module Architecture

```
pages → components → hooks → services → utils
  ↓         ↓          ↓         ↓
routes   MUI        Redux/    Firebase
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
Component/Page → project hook (useQuery) → typed service → Firestore SDK
                → queryClient cache → automatic UI re-render
```

The production seam is `component → hook (useQuery/useMutation in src/hooks/*.hooks.ts) → typed service (src/services/*.ts) → Firestore`.
The `@tanstack-query-firebase/react` package is installed, but the `src/utils/react-query/useFirestore*` wrapper hooks
are **unused examples**, not the architecture used by any page. DevTools are mounted only when
`import.meta.env.DEV && isDesktop` (development, desktop viewport ≥600px).

### Mutation Flow
```
Component/Page → project hook (useMutation) → typed service → Firestore SDK
                → onSuccess: queryClient.invalidateQueries → UI updates automatically
```

## Route System

The canonical route and guard table is [Documentation Index → Routes](../index.md#routes). The guard order is
`AuthorizationGuard` → `OrganizationLockGuard` → `OnboardingGuard` / `DashboardGuard` → `PermissionGuard`; `PermissionGuard` deliberately renders
an inline "No access" state instead of redirecting. The route source of truth is `src/modules/routes.tsx`.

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
