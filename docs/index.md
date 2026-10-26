# Table Tune — Documentation

> Last verified: 2026-09-15

## What is Tabletune?

Tabletune is a multi-tenant venue reservation and operational management SaaS platform.

**Long-term vision:** *"An operational operating system for hospitality venues of all types."*

**MVP goal:** *"Help venues manage reservations, tables, and staff coordination simply, reliably, and fast under real
operational pressure."*

Tabletune is **NOT:**

- a generic CRM
- a social app
- an overly complex ERP
- a feature-heavy enterprise suite

Tabletune **IS:**

- **operational** — built for real-time venues floor management
- **fast** — performance is critical in chaotic nightlife environments
- **mobile-friendly** — used on phones in dark, loud, fast-paced settings
- **responsive data display** — tables on desktop/tablet, card-based lists on mobile
- **role-driven** — staff see only what they need to do their job
- **staff-oriented** — designed for the people running the floor, not just managers

### Business Model

Tabletune is a multi-tenant SaaS platform built around the concept of **venues**.

A **venue** is any hospitality space — a nightclub, restaurant, bar, lounge, catering event space, or similar. Each
venue is a fully isolated tenant:

| Concept          | Implementation                                                                           |
|------------------|------------------------------------------------------------------------------------------|
| Tenant isolation | Every business data document scoped by `venueId` (conceptually `clubId` in current code) |
| User identity    | Firebase Authentication (email/password)                                                 |
| Business data    | Firestore                                                                                |
| File storage     | Firebase Storage (future)                                                                |

A `venue_owner` can own **1-4 venues** and manages each one independently. Staff (manager, hostess, waiter, security)
are assigned to exactly one venue.

### Role Hierarchy (envisioned)

```
super_admin          — Platform owner, full access to everything
└── venue_owner      — Owns 1-4 venues, full access within their venues
    └── manager      — Manages daily operations for one specific venue
        ├── hostess  — Guest seating and table assignments (per venue)
        └── staff    — General staff (waiters, security, warehouse, etc.)
```

- A `venue_owner` authenticates once and switches between their venues via a venue selector
- Staff are bound to exactly **one** venue
- Roles are implemented: `UserRole = 'super_admin' | 'venue_owner' | 'manager' | 'hostess' | 'staff'` (
  `src/types/firestore.ts:150`), stored on the Firestore `AppUser` document
- All future feature work should keep this hierarchy and venue model in mind

### MVP Feature Priority

Build ONLY in this order unless explicitly instructed otherwise.

| Phase                       | Scope                                                                                                       | Status                |
|-----------------------------|-------------------------------------------------------------------------------------------------------------|-----------------------|
| **Phase 1 — Foundation**    | Firebase setup, Authentication, Redux store, Route guards, MUI theme system, Venue selection infrastructure | ✅ **Complete**        |
| **Phase 2 — Tables**        | Table CRUD, services, hooks, tests, UI (grid, search, create/edit/delete)                                    | ✅ **Complete**        |
| **Phase 3 — Reservations**  | Reservation creation, table assignment, status transitions, guest mgmt, form dialog, table status sync       | ✅ **Complete**        |
| **Phase 4 — Staff**         | Staff management, roles, permission-based views — Roles & Permissions page + Phase 2 RBAC enforcement shipped (definitions, in-app gates, rules write gates) | ⏳ In Progress         |
| **Phase 5 — Activity Logs** | Operational auditing, activity viewers                                                                      | ⏳ In Progress         |

> A table reservation management web app built with React 19, TypeScript, Vite 8, MUI 9, Redux Toolkit, Firebase, and
> Zod.

## Project Overview

Table Tune is a frontend SaaS application for venues operations management. It provides staff with tools to manage table
reservations, view event schedules, monitor live venue capacity, and oversee floor operations — all through a dark-themed
MUI interface.

The app uses Firebase Authentication for login (email/password) and Firestore for all business data storage across 12
production collections — organizations, venues, tables, floor maps, users, events, event floor maps, guest profiles,
reservations, activity logs, roles, and permissions.

### Provider Hierarchy

```
StrictMode → Provider (Redux) → QueryProvider (TanStack Query) → ThemeProvider (MUI) → BrowserRouter → [AuthStateBootstrap (sibling, renders null) + PersistGate (redux-persist)] → LocalizationProvider (AdapterDayjs) → App
```

QueryProvider is placed inside the Redux Provider so TanStack Query can access auth state (for enabling/disabling
queries based on `isAuthenticated`), but outside ThemeProvider and BrowserRouter since it has no dependency on routing
or theming.

AuthStateBootstrap sits as a **sibling** of PersistGate (both under BrowserRouter) so the Firebase `onAuthStateChanged`
listener initializes before the app renders — preventing a flash-of-redirect in route guards. It renders null.
LocalizationProvider (AdapterDayjs) wraps App inside PersistGate so every page has access to MUI date pickers.

### Tech Stack

| Layer            | Technology                                        |
|------------------|---------------------------------------------------|
| Framework        | React 19 (TypeScript strict mode)                 |
| Build Tool       | Vite 8 + vite-tsconfig-paths                      |
| UI               | MUI 9 + Emotion 11 + SASS                         |
| Routing          | React Router DOM 7 (useRoutes)                    |
| State Management | Redux Toolkit 2 + Redux Persist 6                 |
| Server State     | TanStack Query 5 + @tanstack-query-firebase/react |
| Forms            | React Hook Form 7 + Zod 4                         |
| Backend          | Firebase 12 (Auth + Firestore)                    |
| Testing          | Vitest 4 + React Testing Library                  |
| Container        | Docker (Node 22, dev server at :5173)             |
| CI/CD            | GitHub Actions → Firebase Hosting                 |

### Path Aliases

| Alias              | Maps To                        |
|--------------------|--------------------------------|
| `@*`               | `src/*`                        |
| `@modules/*`       | `src/modules/*`                |
| `@redux/*`         | `src/redux/*`                  |
| `@utils/*`         | `src/utils/*`                  |
| `@assets/*`        | `src/assets/*`                 |
| `@appComponents/*` | `src/modules/app/components/*` |
| `@constants/*`     | `src/modules/app/constants/*`  |


### Module Architecture

```
src/
├── modules/
│   ├── app/                    # Shared app components, constants, hooks
│   │   ├── components/         # Global shared components (PageShell/PageHeader/PageScrollArea shell, header, nav drawer)
│   │   ├── constants/          # App-wide constants
│   │   ├── hooks/              # Shared hooks
│   │   └── types.ts
│   ├── authorization/          # Login, auth guard, state bootstrap
│   │   ├── components/         # AuthStateBootstrap, AuthorizationGuard
│   │   ├── forms/              # Login schema + RHF hook
│   │   ├── hooks/              # useLoginActions
│   │   ├── layout/             # AuthorizationLayout
│   │   ├── pages/              # AuthorizationPage (login form)
│   │   ├── services/           # authService (Firebase abstraction)
│   │   ├── styles/             # Styled MUI components
│   │   ├── utils/              # Pure helpers
│   │   └── types.ts
│   ├── venues/                 # Venue selection hub + onboarding wizard
│   │   ├── components/         # Table, Card, Empty/Error/Loading states, Header, Onboarding wizard + step card, dialogs
│   │   ├── hooks/              # useVenuesQuery, useSelectVenue, useVenueCrudDialogs, useEnsureOwnerDoc
│   │   ├── pages/              # VenuesPage (/venues), VenuesOnboardingPage (/onboarding)
│   │   └── types.ts
│   ├── dashboard/              # Dashboard + Event Floor View
│   │   ├── components/         # Header, stat cards, floor preview, feed header, recent activity
│   │   ├── hooks/              # useDashboardActions
│   │   ├── pages/              # Dashboard, EventFloorView
│   │   ├── styles/             # Dashboard MUI styles
│   │   ├── utils/              # Event sorting, filtering, formatting
│   │   └── types.ts
│   ├── floors/                 # Floor map CRUD, list/search, set active
│   │   ├── pages/              # FloorMapsPage
│   │   ├── components/         # FloorMapsTable, MobileFloorMapCard, Create/Rename/Delete dialogs
│   │   ├── hooks/              # useFloorMaps
│   │   ├── utils/              # floorMapUtils
│   │   ├── styles/             # MUI sx-style objects
│   │   ├── forms/              # floorMapSchema
│   │   └── types.ts
│   ├── settings/               # Settings hub + self-service sub-pages (routes: /admin/settings{,/account,/security,/general}; 3-card catalogue + 8 parked entries)
│   │   ├── constants/          # settingsCategories (3 active + 8 commented/parked), preferencesOptions, accountLabels
│   │   ├── components/         # SettingsCard, SecurityCard (kept, not rendered), SettingsSectionCard, AccountProfileForm, AccountOverviewCard, ChangePasswordForm, ChangeEmailForm, PasswordResetSection, GeneralPreferencesForm
│   │   ├── forms/              # account / changePassword / changeEmail / generalPreferences (Zod 4)
│   │   ├── hooks/              # useAccountForm, useChangePasswordForm, useChangeEmailForm, useSendPasswordReset, useGeneralPreferencesForm
│   │   ├── pages/              # SettingsPage + AccountSettingsPage, SecuritySettingsPage, GeneralSettingsPage
│   │   ├── styles/             # accent resolution + shared card/chip/field/section styles
│   │   ├── utils/              # settingsGates, authErrorMapping, profileDisplay, resolveUserPreferences, submitErrorMessage
│   │   └── types.ts
│   ├── permissions/            # Roles & Permissions (route: /admin/roles; edit-only UI, 3 fixed role kinds: manager/hostess/staff)
│   │   ├── constants/          # roleCatalog: DEFAULT_ROLE_KINDS, PERMISSION_GROUPS, DEFAULT_PERMISSIONS_CATALOG (10 docs), DEFAULT_ROLE_MASK_BY_KIND
│   │   ├── components/         # PermissionsTabs, PermissionCatalogTab, PermissionGroupCard, PermissionsStatCards, RoleCard, RoleFormDialog (single edit dialog), RoleSeedBootstrap, RolesSearch
│   │   ├── hooks/              # useRoleSeed, useRoleForm, usePermissionsCrud
│   │   ├── forms/              # roleFormSchema (Zod 4)
│   │   ├── utils/              # roleMapper, roleStats
│   │   ├── pages/              # PermissionsPage
│   │   ├── styles/             # PermissionsPage.styles (StatCardTile, SectionCard, searchFieldSx)
│   │   └── types.ts
│   └── floorEditor/            # Floor plan canvas editor
│       ├── components/         # FloorEditorTopBar, FloorCanvas, GridLayer, TableLayer, TableShape, LibrarySidebar, PropertiesPanel, StatusBar
│       ├── hooks/              # useCanvasZoom, useContainerSize, useSelection, useResolveFloorMapId, useAutoCreateFloorMap
│       ├── pages/              # FloorEditorPage
│       ├── utils/              # gridUtils, snapUtils, tableUtils
│       └── types.ts
├── redux/                      # Redux store, auth slice, venue slice, selectors
│   ├── authentication/         # Auth slice, actions, selectors, persist config
│   ├── venue/                  # Venue slice (selectedVenueId), selectors
│   ├── store.ts                # Redux store config
│   ├── hooks.ts                # Typed hooks (useAppDispatch, useAppSelector)
│   ├── rootReducer.ts          # Combined reducers
│   └── types.ts                # RootState, User types
├── utils/                      # Theme, TanStack Query, shared utilities
│   ├── mui/                    # MUI theme, ThemeProvider, types
│   └── react-query/            # QueryClient, QueryProvider, example Firestore hooks
├── firebase/                   # Firebase init + config
├── hooks/                      # Shared TanStack Query hooks (tables, floorMaps)
├── services/                   # Firestore CRUD services
├── types/                      # Shared TypeScript types (firestore, global)
├── testing/                    # Test setup, mocks
├── sass/                       # Global SASS styles
└── assets/                     # CSS reset, static files
DB/                             # Dummy data (events, timeline, content)
```

### Routes

| Path                                                                     | Page                                  | Auth Required | Guard                                |
|--------------------------------------------------------------------------|---------------------------------------|---------------|--------------------------------------|
| `/`                                                                      | Login                                 | No            | None                                 |
| `/venues`                                                                | Venues List                           | Yes           | AuthorizationGuard + OnboardingGuard |
| `/venues/add`                                                            | Venues List (create dialog)           | Yes           | AuthorizationGuard + OnboardingGuard |
| `/venues/:venueId/edit`                                                  | Venues List (edit dialog)             | Yes           | AuthorizationGuard + OnboardingGuard |
| `/onboarding`                                                            | VenuesOnboardingPage                  | Yes           | AuthorizationGuard                   |
| `/floor-maps`                                                            | Floor Maps                            | Yes           | AuthorizationGuard                   |
| `/floor-maps/add`                                                        | Floor Maps (create dialog)            | Yes           | AuthorizationGuard                   |
| `/floor-maps/:floorMapId/edit`                                           | Floor Maps (edit dialog)              | Yes           | AuthorizationGuard                   |
| `/floor-maps/floors/:floorMapId/edit`                                    | VenueFloorEditorPage                  | Yes           | AuthorizationGuard                   |
| `/dashboard`                                                             | Dashboard                             | Yes           | AuthorizationGuard → DashboardGuard  |
| `/events/:eventId/floor`                                                 | Floor Editor (Canvas)                 | Yes           | AuthorizationGuard                   |
| `/operations/events`                                                     | Events                                | Yes           | AuthorizationGuard                   |
| `/operations/events/add`                                                 | Events (create dialog)                | Yes           | AuthorizationGuard                   |
| `/operations/events/:eventId/edit`                                       | Events (edit dialog)                  | Yes           | AuthorizationGuard                   |
| `/operations/tables`                                                     | Tables                                | Yes           | AuthorizationGuard                   |
| `/operations/tables/events/:eventId/manage`                              | EventAllTablesPage                    | Yes           | AuthorizationGuard                   |
| `/operations/reservations`                                               | Reservations                          | Yes           | AuthorizationGuard                   |
| `/operations/reservations/add`                                           | Reservations (create dialog)          | Yes           | AuthorizationGuard                   |
| `/operations/reservations/:reservationId/details`                        | Reservations (read-only detail modal) | Yes           | AuthorizationGuard                   |
| `/operations/reservations/:reservationId/edit`                           | Reservations (edit dialog)            | Yes           | AuthorizationGuard                   |
| `/operations/reservations/assign/:reservationId`                         | AssignTablePage                       | Yes           | AuthorizationGuard                   |
| `/operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit` | ReservationFloorPlanPage              | Yes           | AuthorizationGuard                   |
| `/admin/staff`                                                           | Staff                                 | Yes           | AuthorizationGuard                   |
| `/admin/staff/add`                                                       | Staff (create dialog)                 | Yes           | AuthorizationGuard                   |
| `/admin/staff/:staffId/edit`                                             | Staff (edit dialog)                   | Yes           | AuthorizationGuard                   |
| `/admin/staff/:staffId/details`                                          | Staff (details modal)                 | Yes           | AuthorizationGuard                   |
| `/admin/roles`                                                           | Roles & Permissions                   | Yes           | AuthorizationGuard                   |
| `/admin/settings`                                                        | Settings hub                          | Yes           | AuthorizationGuard                   |
| `/admin/settings/account`                                                | Settings — Account                    | Yes           | AuthorizationGuard                   |
| `/admin/settings/security`                                               | Settings — Security                   | Yes           | AuthorizationGuard                   |
| `/admin/settings/general`                                                | Settings — General                    | Yes           | AuthorizationGuard                   |
| `/admin/venue`                                                           | Redirect to `/admin/settings`         | Yes           | AuthorizationGuard                   |
| `*`                                                                      | Redirect to `/`                       | —             | —                                    |

### Data Flow

#### Auth Data Flow

```
Firebase SDK → authService → Redux thunks → AuthenticationSlice → Redux Store (persisted) → Selectors → Components
```

#### Server Data Flow (Firestore)

```
Component/Page → Custom Hook → TanStack Query hook (useDocumentQuery / useCollectionQuery) → Firebase SDK (Firestore)
→ queryClient cache → automatic UI re-render
```

#### Mutation Flow (Firestore writes)

```
Component/Page → Custom Hook → TanStack Query mutation (useSetDocumentMutation) → Firebase SDK (Firestore)
  → onSuccess: queryClient.invalidateQueries → UI refetches automatically
```

All business data flows from Firestore → TanStack Query hooks → components. The full database layer covers 12
collections with typed services, hooks, security rules, and tests.

### Quick Start

```bash
npm start              # Dev server at :5173
npm run build          # Typecheck + production build
npm run lint           # ESLint (zero warnings required)
npm test               # Vitest
npm run typecheck:prod # tsc --noEmit
```

## Architecture

| Topic             | Doc                                                                |
|-------------------|--------------------------------------------------------------------|
| System Overview   | [Architecture Overview](architecture/overview.md)                  |
| Floor Editor Spec | [UI & Functional Specification](architecture/floor-editor-spec.md) |
| Floor Editor      | [Floor Plan Editor](architecture/floor-plan-editor.md)             |
| Firestore         | [Firestore Data Model](architecture/firestore-data-model.md)       |
| Firestore         | [Data Model Diagram](architecture/firestore-data-model-diagram.md) |
| Firestore         | [Indexes Visual](architecture/firestore-indexes-visual.md)         |

## Pages

| Page                 | Route                    | Doc                                                                                         |
|----------------------|--------------------------|---------------------------------------------------------------------------------------------|
| AuthorizationPage    | `/`                      | [Login](pages/AuthorizationPage.md)                                                         |
| Venues               | `/venues`                | [Venues](pages/venues.md)                                                                   |
| Venues Onboarding    | `/onboarding`            | [Onboarding](pages/onboarding.md)                                                           |
| Floor Maps           | `/floor-maps`            | [Floor Maps](pages/floor-maps.md)                                                           |
| Dashboard            | `/dashboard`             | [Dashboard](pages/dashboard.md)                                                             |
| Event Floor View     | `/events/:eventId/floor` | [Event Floor](pages/event-floor.md)                                                         |
| Floor Canvas         | `/events/:eventId/floor` | [Floor Canvas](pages/floor-canvas.md)                                                       |
| Floor Editor TopBar  | —                        | [Top Toolbar](pages/floor-editor-topbar.md)                                                 |
| Status Bar           | —                        | [Status Bar](pages/floor-editor-statusbar.md)                                               |
| Properties Panel     | —                        | [Properties Panel](pages/floor-editor-properties-panel.md)                                  |
| Floor Editor Spec    | —                        | [UI & Functional Specification](architecture/floor-editor-spec.md)                          |
| Events (data layer)  | —                        | [Events](pages/events.md)                                                                   |
| Guest Profiles       | —                        | [Guest Profiles](pages/guests.md)                                                           |
| Firestore Foundation | —                        | [Firestore Foundation](pages/firestore-foundation.md)                                       |
| TanStack Query Hooks | —                        | [TanStack Query Hooks](pages/tanstack-query-hooks.md)                                       |
| Reservations         | —                        | [Reservations](pages/reservations.md)                                                       |
| Activity Logs        | —                        | [Activity Logs](pages/activity-logs.md)                                                     |
| Staff / Users        | `/admin/staff`           | [Staff / Users](pages/staff.md)                                                             |
| Settings             | `/admin/settings`        | [Settings](pages/settings.md)                                                               |
| Settings — Account   | `/admin/settings/account` | [Settings — Account](pages/settings-account.md)                                            |
| Settings — Security  | `/admin/settings/security` | [Settings — Security](pages/settings-security.md)                                         |
| Settings — General   | `/admin/settings/general` | [Settings — General](pages/settings-general.md)                                            |
| Lessons Learned      | —                        | [Lessons Learned](../.ai/memory/lessons-learned.md) — Mistakes and fixes to avoid repeating |
| Navigation Drawer    | —                        | [Navigation Drawer](pages/navigation-drawer.md)                                             |
| Roles & Permissions  | `/admin/roles`           | [Roles & Permissions](pages/permissions.md)                                                 |
| App Update           | —                        | [App Update](pages/app-update.md)                                                           |
| Live Status Card     | — (dashboard section)    | [Live Status Card](features/live-status-card.md)                                            |
| Recent Activity Card | — (dashboard section)    | [Recent Activity Card](features/recent-activity-card.md)                                    |

## Operations

| Topic            | Doc                               |
|------------------|-----------------------------------|
| Testing Strategy | [Testing](pages/testing.md)       |
| Deployment       | [Deployment](pages/deployment.md) |

## Security

Read-only multi-tenancy / Firestore-rules audit + the prioritized fix plan. Audit was **read-only** — no code, rules,
or data were changed; apply the plan in `fix-plan.md` before production hardening.

| Topic                          | Doc                                          |
|--------------------------------|----------------------------------------------|
| Security & Multi-Tenancy Audit | [Security Audit](security/security-audit.md) |
| Prioritized Fix Plan (P0→P3)   | [Fix Plan](security/fix-plan.md)             |
| Roles & permissions refactor + deploy runbook | [Roles Refactor](security/roles-refactor.md) |
| **Phase 2 RBAC enforcement** (product summary, 2026-09-28) | [Phase 2 RBAC Summary](phase-2-rbac-summary.md) |

## Roadmap & Planning

| Topic                   | Doc                                                                   |
|-------------------------|-----------------------------------------------------------------------|
| MVP Roadmap             | [Roadmap](roadmap.md)                                                 |
| Progress Tracker        | [Progress](progress.md)                                               |
| Settings MVP Progress   | [Settings Progress](settingsProgress.md)                              |
| Database Implementation | [Database Implementation Roadmap](database-implementation-roadmap.md) |

## AI Ecosystem

| Topic            | Doc                                                     |
|------------------|---------------------------------------------------------|
| Agent ecosystem  | [AI Ecosystem Map](ai-ecosystem.md)                     |

## Stack Guides

| Topic            | Doc                                                   |
|------------------|-------------------------------------------------------|
| State Management | [Redux Toolkit](stack/state-management.md)            |
| Theme System     | [MUI Theme](stack/theme.md)                           |
| Auth Flow        | [Authentication Flow](stack/auth-flow.md)             |
| Routing          | [Routing](stack/routing.md)                           |
| Data Fetching    | [TanStack Query + Firestore](stack/tanstack-query.md) |
| Forms            | [Forms Pattern](stack/forms.md)                       |

## Development Guides

| Topic | Doc                            |
|-------|--------------------------------|
| Setup | [Setup Guide](guides/setup.md) |
