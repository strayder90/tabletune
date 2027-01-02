# Table Tune — Documentation

The [welcome wizard](pages/welcome.md) guides customers and staff through installation before login.

> **New here? Start with the [Documentation Summary](docs-summary.md) for a concise product/architecture orientation.**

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
| Tenant isolation | Business docs are org-scoped (`organizationId`); venue-scoped docs also carry `venueId`. No `clubId` remains in `src/` |
| User identity    | Firebase Authentication (email/password)                                                 |
| Business data    | Firestore                                                                                |
| File storage     | Firebase Storage (future)                                                                |

A `venue_owner` can own **1-4 venues** and manages each one independently. Staff carry `venueIds: string[]` on their
Firestore `AppUser` document (one or more venues).

### Role Hierarchy (envisioned)

```
super_admin          — Platform owner, cross-org bypass
└── venue_owner      — Owns 1-4 venues, full role admin within their org
    └── manager      — Manages daily operations for assigned venues
        ├── hostess  — Guest seating and table assignments
        └── staff    — General venue/floor staff
```

- A `venue_owner` authenticates once and switches between their venues via a venue selector
- Staff carry `venueIds: string[]` (one or more); `AppUser.role` holds the system role and optional `roleId` points to
  an org-owned custom role document
- `UserRole = 'super_admin' | 'venue_owner' | 'manager' | 'hostess' | 'staff'` (`src/types/firestore.ts:150`); seeded
  role docs are per-organization (`<orgId>:<kind>` for manager/hostess/staff), never global
- All future feature work should keep this hierarchy and venue model in mind

### MVP Feature Priority

Build ONLY in this order unless explicitly instructed otherwise.

| Phase                       | Scope                                                                                                       | Status                |
|-----------------------------|-------------------------------------------------------------------------------------------------------------|-----------------------|
| **Phase 1 — Foundation**    | Firebase setup, Authentication, Redux store, Route guards, MUI theme system, Venue selection infrastructure | ✅ **Complete**        |
| **Phase 2 — Tables**        | Table CRUD, services, hooks, tests, UI (grid, search, create/edit/delete)                                    | ✅ **Complete**        |
| **Phase 3 — Reservations**  | Reservation creation, table assignment, status transitions, guest mgmt, form dialog, table status sync       | ✅ **Complete**        |
| **Phase 4 — Staff**         | Staff CRUD + org-scoped roles + RBAC enforcement shipped; `event_staff/`, Redux `User` expansion and roster remain   | ⏳ Core complete       |
| **Phase 5 — Activity Logs** | `activity_logs` data layer complete; viewer, `operations_feed/` and `logActivity()` wiring remain             | ⏳ Data layer complete |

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
StrictMode → Provider (Redux) → QueryProvider (TanStack Query) → ThemeProvider (MUI) → BrowserRouter → [RoleSeedBootstrap (sibling, renders null) + PersistGate (redux-persist)] → LocalizationProvider (AdapterDayjs) → App
```

QueryProvider is placed inside the Redux Provider so TanStack Query can access auth state (for enabling/disabling
queries based on `isAuthenticated`), but outside ThemeProvider and BrowserRouter since it has no dependency on routing
or theming.

The Firebase `onAuthStateChanged` listener starts before React, in `src/session.ts` (see [Authentication Flow](stack/auth-flow.md)).
RoleSeedBootstrap sits before PersistGate, renders null and adds the missing roles of an organization.
LocalizationProvider (AdapterDayjs) wraps App inside PersistGate so every page has access to MUI date pickers.

### Tech Stack

| Layer            | Technology                                        |
|------------------|---------------------------------------------------|
| Framework        | React 19 (TypeScript strict mode)                 |
| Build Tool       | Vite 8 + vite-tsconfig-paths                      |
| UI               | MUI 9 + Emotion 11                                |
| Routing          | React Router DOM 7 (useRoutes)                    |
| State Management | Redux Toolkit 2 + Redux Persist 6                 |
| Server State     | TanStack Query 5 + @tanstack-query-firebase/react |
| Forms            | React Hook Form 7 + Zod 4                         |
| Backend          | Firebase 13 (Auth + Firestore)                    |
| Testing          | Vitest 5 + React Testing Library                  |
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
│   ├── analytics/              # Analytics & Reports: in-memory aggregation of existing reads
│   │   ├── components/         # Filter bar, summary cards, charts, team performance table
│   │   ├── hooks/              # useAnalyticsFilters, useAnalyticsData
│   │   ├── pages/              # AnalyticsPage (/analytics)
│   │   ├── utils/              # Date-range presets, pure aggregation mapper
│   │   └── types.ts
│   ├── app/                    # Shared app components, constants, hooks
│   │   ├── components/         # PageShell, PageHeader, PageScrollArea, ErrorState/ErrorDialog, LoadingSpinner, AppUpdateNotification
│   │   ├── constants/          # App-wide constants
│   │   ├── hooks/              # Shared hooks
│   │   └── types.ts
│   ├── authorization/          # Login, auth guard, state bootstrap
│   │   ├── components/         # AuthorizationGuard and the other guards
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
│   │   ├── hooks/              # useVenuesQuery, useSelectVenue, useVenueCrudDialogs
│   │   ├── pages/              # VenuesPage (/venues), VenuesOnboardingPage (/onboarding)
│   │   └── types.ts
│   ├── dashboard/              # Dashboard
│   │   ├── components/         # Header, stat cards, floor preview, feed header, recent activity
│   │   ├── hooks/              # useDashboardActions
│   │   ├── pages/              # Dashboard (live route page)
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
│   │   ├── components/         # SettingsCard, SecurityCard (kept, not rendered), SettingsPanel, AccountProfileForm, AccountOverviewCard, ChangePasswordForm, GeneralPreferencesForm, PreferenceSelect, TimezonePreference
│   │   ├── forms/              # account / changePassword / generalPreferences (Zod 4)
│   │   ├── hooks/              # useAccountForm, useChangePasswordForm, useGeneralPreferencesForm
│   │   ├── pages/              # SettingsPage + AccountSettingsPage, SecuritySettingsPage, GeneralSettingsPage
│   │   ├── styles/             # accent resolution + shared card/chip/field/section styles
│   │   ├── utils/              # settingsGates, authErrorMapping, profileDisplay, resolveUserPreferences
│   │   └── types.ts
│   ├── permissions/            # Roles & Permissions (routes: /admin/roles, /admin/roles/:roleId/edit; org-scoped seeded roles manager/hostess/staff + custom)
│   │   ├── constants/          # roleCatalog: DEFAULT_ROLE_KINDS, PERMISSION_GROUPS, DEFAULT_PERMISSIONS_CATALOG (12 docs: 6 CRUD + 6 capabilities), DEFAULT_ROLE_MASK_BY_KIND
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
│       ├── pages/              # EventFloorPage, VenueFloorEditorPage
│       ├── utils/              # gridUtils, snapUtils, tableUtils
│       └── types.ts
│   ├── events/                 # Events CRUD, activation, floor snapshot
│   │   ├── components/         # EventCard, EventFormDialog, DeleteEventDialog, filters
│   │   ├── hooks/              # useEventsCrud
│   │   ├── pages/              # EventsPage
│   │   ├── utils/              # Event display mappers
│   │   └── validation/         # eventFormSchema (Zod 4)
│   ├── reservations/           # Reservation CRUD, assignment, floor-plan edit
│   │   ├── components/         # EventSelector, tabs, search, stat cards, cards/table, detail modal
│   │   ├── hooks/              # useReservationsPage
│   │   ├── pages/              # ReservationsPage, AssignTablePage, ReservationFloorPlanPage
│   │   └── utils/              # Display data + status/label helpers
│   ├── staff/                  # Staff CRUD (create edit delete search filters details active toggle)
│   │   ├── components/         # StaffSearch, StaffFilters, StaffTable, StaffCard, dialogs
│   │   ├── pages/              # StaffPage
│   │   └── styles/             # MUI sx-style objects
│   └── tables/                 # Table overview + per-event table management
│       ├── components/         # EventsTable, TableCard
│       └── pages/              # TablesPage, EventAllTablesPage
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
└── assets/                     # CSS reset, static files
```

### Routes

| Path | Page | Auth | Guard |
|------|------|------|-------|
| `/` | Login (`AuthorizationPage`) | No | None |
| `/?forgot=1` | [Password recovery](pages/AuthorizationPage.md#password-recovery) | No | None |
| `/auth/action` | [Email actions](pages/AuthorizationPage.md#email-actions) (`AuthActionPage`) | No | None |
| `/welcome` | Installation wizard (`WelcomePage`) | No | None |
| `/venues` | Venues List | Yes | AuthorizationGuard → OnboardingGuard → PermissionGuard (`venues` READ) |
| `/venues/add` | Venues List (create dialog) | Yes | … + `venues` CREATE |
| `/venues/:venueId/edit` | Venues List (edit dialog) | Yes | … + `venues` UPDATE |
| `/onboarding` | VenuesOnboardingPage | Yes | AuthorizationGuard |
| `/floor-maps` | Floor Maps | Yes | AuthorizationGuard → PermissionGuard (`floors` READ) |
| `/floor-maps/add` | Floor Maps (create dialog) | Yes | … + `floors` CREATE |
| `/floor-maps/:floorMapId/edit` | Floor Maps (edit dialog) | Yes | … + `floors` UPDATE |
| `/floor-maps/floors/:floorMapId/edit` | VenueFloorEditorPage | Yes | … + `floors` UPDATE |
| `/dashboard` | Dashboard | Yes | AuthorizationGuard → DashboardGuard → PermissionGuard (`dashboard.view`) |
| `/analytics` | Analytics & Reports | Yes | AuthorizationGuard → DashboardGuard → PermissionGuard (`analytics.view`) |
| `/` (DashboardLayout index) | Redirect to `/operations/events` | Yes | … + `events` READ |
| `/operations/events` | Events | Yes | AuthorizationGuard → DashboardGuard → PermissionGuard (`events` READ) |
| `/operations/events/add` | Events (create dialog) | Yes | … + `events` CREATE |
| `/operations/events/:eventId/edit` | Events (edit dialog) | Yes | … + `events` UPDATE |
| `/operations/events/:eventId/floors/:floorId` | EventFloorPage (view/manage) | Yes | … + `events` READ |
| `/operations/events/:eventId/floors/:floorId/tables/:tableId/add` | EventFloorPage (create-reservation dialog) | Yes | … + `events` READ |
| `/operations/events/:eventId/floors/:floorId/tables/:tableId/details` | EventFloorPage (details dialog) | Yes | … + `events` READ |
| `/operations/events/:eventId/floors/:floorId/tables/:tableId/edit` | EventFloorPage (edit dialog) | Yes | … + `events` READ |
| `/operations/tables` | Tables | Yes | … + `tables` READ |
| `/operations/tables/events/:eventId/manage` | EventAllTablesPage | Yes | … + `tables` READ |
| `/operations/reservations` | Reservations | Yes | … + `reservations` READ |
| `/operations/reservations/add` | Reservations (create dialog) | Yes | … + `reservations` CREATE |
| `/operations/reservations/:reservationId/details` | Reservations (read-only detail modal) | Yes | … + `reservations` READ |
| `/operations/reservations/:reservationId/edit` | Reservations (edit dialog) | Yes | … + `reservations` UPDATE |
| `/operations/reservations/assign/:reservationId` | AssignTablePage | Yes | … + `reservations` UPDATE |
| `/operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit` | ReservationFloorPlanPage | Yes | … + `reservations` UPDATE |
| `/admin/staff` | Staff | Yes | … + `staff` READ |
| `/admin/staff/add` | Staff (create dialog) | Yes | … + `staff` READ |
| `/admin/staff/:staffId/edit` | Staff (edit dialog) | Yes | … + `staff` READ |
| `/admin/staff/:staffId/details` | Staff (details modal) | Yes | … + `staff` READ |
| `/admin/roles` | Roles & Permissions | Yes | … + `roles.manage` capability **and** `manager` role allow-list |
| `/admin/roles/:roleId/edit` | Roles & Permissions (edit form) | Yes | same as `/admin/roles` |
| `/admin/settings` | Settings hub | Yes | AuthorizationGuard → DashboardGuard only (hub deliberately ungated) |
| `/admin/settings/account` | Settings — Account | Yes | AuthorizationGuard → DashboardGuard (self-service, ungated) |
| `/admin/settings/security` | Settings — Security | Yes | AuthorizationGuard → DashboardGuard (self-service, ungated) |
| `/admin/settings/general` | Settings — General | Yes | AuthorizationGuard → DashboardGuard (self-service, ungated) |
| `/pricing` | Pricing | Yes | … + `PermissionGuard mainOwnerOnly` (the owner who registered the organization) |
| `/support` | Contact Support | Yes | AuthorizationGuard → DashboardGuard (ungated) |
| `/support/message` | Contact Support — form | Yes | AuthorizationGuard → DashboardGuard (ungated) |
| `/administration/overview`, `…/payments`, `…/customers/:customerId/details` | Administration | Yes | AuthorizationGuard → AdministrationGuard (`super_admin`) |
| `/administration/requests`, `…/:requestId/approve`, `…/:organizationId/plan` | Administration | Yes | AuthorizationGuard → AdministrationGuard (`super_admin`) |
| `/administration/customers`, `…/:customerId/details` | Administration | Yes | AuthorizationGuard → AdministrationGuard (`super_admin`) |
| `/administration/support`, `…/:messageId/details` | Administration | Yes | AuthorizationGuard → AdministrationGuard (`super_admin`) |
| `/admin/venue` | Redirect to `/admin/settings` | Yes | AuthorizationGuard → DashboardGuard |
| `*` | Redirect to `/` | — | — |

`PermissionGuard` never sets `redirectTo`: a denied route renders an inline "No access" state with a "Go to dashboard" escape,
because every candidate bounce target is itself gated and would loop.

### Data Flow

Auth state is persisted in Redux; all Firestore data is read and written through TanStack Query hooks backed by typed
services. Events, floors, tables and reservations follow other
people's changes through [live reads](pages/tanstack-query-hooks.md#live-reads-uselivequery). The diagrams and full
explanation live in [Architecture Overview](architecture/overview.md#data-flow) to avoid duplicating them here.

The database layer covers 12 production collections with typed services, hooks, security rules, and tests.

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
| Firestore         | [Firestore Data Model](architecture/firestore-data-model.md)       |
| Firestore         | [Data Model Diagram](architecture/firestore-data-model-diagram.md) |
| Firestore         | [Indexes Visual](architecture/firestore-indexes-visual.md)         |

## Pages

| Page                 | Route                    | Doc                                                                                         |
|----------------------|--------------------------|---------------------------------------------------------------------------------------------|
| AuthorizationPage    | `/`                      | [Login](pages/AuthorizationPage.md)                                                         |
| Administration       | `/administration`        | [Administration](pages/administration.md)                                                   |
| Venues               | `/venues`                | [Venues](pages/venues.md)                                                                   |
| Venues Onboarding    | `/onboarding`            | [Onboarding](pages/onboarding.md)                                                           |
| Floor Maps           | `/floor-maps`            | [Floor Maps](pages/floor-maps.md)                                                           |
| Tables               | `/operations/tables`     | [Tables](pages/tables.md)                                                                   |
| Dashboard            | `/dashboard`             | [Dashboard](pages/dashboard.md)                                                             |
| Analytics & Reports  | `/analytics`             | [Analytics & Reports](pages/analytics-reports.md)                                                   |
| Event Floor View     | `/operations/events/:eventId/floors/:floorId` | [Event Floor](pages/event-floor.md)                                     |
| Floor Canvas         | `/operations/events/:eventId/floors/:floorId` | [Floor Canvas](pages/floor-canvas.md)                                   |
| Floor Editor TopBar  | —                        | [Top Toolbar](pages/floor-editor-topbar.md)                                                 |
| Status Bar           | —                        | [Status Bar](pages/floor-editor-statusbar.md)                                               |
| Properties Panel     | —                        | [Properties Panel](pages/floor-editor-properties-panel.md)                                  |
| Floor Editor Spec    | —                        | [UI & Functional Specification](architecture/floor-editor-spec.md)                          |
| Events (data layer)  | —                        | [Events](pages/events.md)                                                                   |
| Guest Profiles       | —                        | [Guest Profiles](pages/guests.md)                                                           |
| Firestore Foundation | —                        | [Firestore Foundation](pages/firestore-foundation.md)                                       |
| TanStack Query Hooks | —                        | [TanStack Query Hooks](pages/tanstack-query-hooks.md)                                       |
| Reservations         | —                        | [Reservations](pages/reservations.md)                                                       |
| Restaurant schedule and floor | `/operations/schedule`, `/operations/reservations/floor/:floorId` | [Restaurant schedule](pages/restaurant-schedule.md) |
| Activity Logs        | —                        | [Activity Logs](pages/activity-logs.md)                                                     |
| Staff / Users        | `/admin/staff`           | [Staff / Users](pages/staff.md)                                                             |
| Settings             | `/admin/settings`        | [Settings](pages/settings.md)                                                               |
| Settings — Account   | `/admin/settings/account` | [Settings — Account](pages/settings-account.md)                                            |
| Settings — Security  | `/admin/settings/security` | [Settings — Security](pages/settings-security.md)                                         |
| Settings — General   | `/admin/settings/general` | [Settings — General](pages/settings-general.md)                                            |
| Pricing              | `/pricing`               | [Pricing](pages/settings-billing.md)                                                       |
| Contact Support      | `/support`               | [Contact Support](pages/support.md)                                                         |
| Lessons Learned      | —                        | [Lessons Learned](../.ai/memory/lessons-learned.md) — Mistakes and fixes to avoid repeating |
| Navigation Drawer    | —                        | [Navigation Drawer](pages/navigation-drawer.md)                                             |
| Roles & Permissions  | `/admin/roles`           | [Roles & Permissions](pages/permissions.md)                                                 |
| App Update           | —                        | [App Update](pages/app-update.md)                                                           |
| Error Handling       | —                        | [Error handling](engineering/error-handling.md), [codes](engineering/error-catalog.md), [retries](engineering/error-recovery.md), [window over the app](features/global-error-handling.md) |
| Shared Page Shell    | —                        | [Shared Page Shell](features/shared-page-shell.md)                                          |
| Live Status Card     | — (dashboard section)    | [Live Status Card](features/live-status-card.md)                                            |
| Recent Activity Card | — (dashboard section)    | [Recent Activity Card](features/recent-activity-card.md)                                    |

## Operations

| Topic            | Doc                               |
|------------------|-----------------------------------|
| Testing Strategy | [Testing](pages/testing.md)       |
| Deployment       | [Deployment](pages/deployment.md) |
| Performance      | [Performance](performance/overview.md) |

## Security

Multi-tenancy / Firestore-rules audit + the prioritized fix plan. The audit was read-only, but its fixes are now
**implemented and emulator-verified** (`npm run test:rules`, 4 suites). The only remaining step is **live rules
deployment**: run `node scripts/migrate-role-bitmasks.mjs` (dry-run then `--apply`), then
`firebase deploy --only firestore:rules` with the matching app build. See `fix-plan.md` for the per-item record.

| Topic                          | Doc                                          |
|--------------------------------|----------------------------------------------|
| Security & Multi-Tenancy Audit | [Security Audit](security/security-audit.md) |
| Prioritized Fix Plan (P0→P3)   | [Fix Plan](security/fix-plan.md)             |
| Roles & permissions refactor + deploy runbook | [Roles Refactor](security/roles-refactor.md) |
| **Phase 2 RBAC enforcement** (product summary, 2026-09-28) | [Phase 2 RBAC Summary](phase-2-rbac-summary.md) |

## Roadmap & Planning

| Topic | Doc |
|-------|-----|
| MVP Roadmap | [Roadmap](roadmap.md) |
| Finished plans and replaced documents | [Archive](archive/README.md) |

## AI tooling

| Topic | Doc |
|-------|-----|
| Knowledge index, skills, rules | [.ai](../.ai/README.md) |
| OpenCode agents and pipeline | [Pipeline](../.ai/orchestration/pipeline.md) |

## Codebase reference

| Topic | Doc |
|-------|-----|
| Infrastructure, backend, data model, operations | [Codebase reference](codebase/README.md) |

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
| Test commands, baselines, CI | [Test Commands](guides/test-commands.md) |
| What the tests prove, known defects, gaps | [Test hardening report](guides/test-hardening-report.md) |
| How AI tools are guided and checked | [AI Harness](guides/ai-harness.md) |
| Presenting that to a manager | [Presenting the AI harness](guides/presenting-the-ai-harness.md) |
