# Repository Intelligence

## Snapshot

- Project: `tabletune`
- Type: Frontend SaaS web app (venue operations)
- Primary stack: React 19 + TypeScript 5.9 + Vite 8 + MUI 9 + Redux Toolkit + TanStack Query + Firebase 12
- Package manager: `npm`
- Last audit: 2026-07-18 — comprehensive analysis completed (structure, architecture, design system, tech debt). Refreshed 2026-08-09 to reconcile the audit against current code (see "Audit Reconciliation" below). Routes/venues sections refreshed 2026-08-24 (OnboardingGuard wrap on `/venues`, Go-to-Venues skip semantics). Onboarding gate refreshed 2026-09-10 (venue-existence gate: `hasVenues === null` → spinner / ErrorState+retry on first-run failure; background refetch errors fall through to normal routing; `AuthorizationPage` redirect gated on `authInitialized`; `useVenuesQuery` exposes canonical `isError`). Refreshed 2026-11-20: routes, module map, settings/staff status, test counts, rules deployment status.

## Core Architecture

- Entry: `src/main.tsx`
- Provider flow:
  `StrictMode → Provider (Redux) → QueryProvider (TanStack Query) → ThemeProvider (MUI) → BrowserRouter → AuthStateBootstrap + PersistGate (siblings) → LocalizationProvider → App`
- AuthStateBootstrap is OUTSIDE PersistGate — Firebase listener starts before rehydration to prevent flash-of-redirect
- Routing: `src/modules/routes.tsx` via `useRoutes()` in `TabletuneRouter.tsx`
- Client state: Redux `authentication` slice (user, isAuthenticated, authInitialized) + `venue` slice (selectedVenueId, hasVenues, completedSteps) — both persisted via redux-persist
- Server state: TanStack Query — ALL Firestore data (venues, events, tables, reservations, guests, users, floorMaps, activityLogs)
- Backend integration: Firebase through `src/services/*.ts` (service layer) → `src/hooks/*.hooks.ts` (TanStack Query wrappers)
- No Firebase SDK in components. No `any` types. Clean TypeScript strict mode.

## Knowledge Graph (graphify)

- Whole-repo knowledge graph of `src/` + `.ai/` + `docs/` built with graphify (tool docs: `docs/graphify.md`). Canonical output (repo root): `graphify-out/graph.json` + `GRAPH_REPORT.md` + `graph.html`.
- Query BEFORE exploring code: delegate `graphify query "<question>"` / `graphify path "A" "B"` / `graphify explain "<node>"` — saves tokens, maps where-to-implement instantly.
- `.ai/` and `docs/` are included in the canonical whole-repo graph; refresh from the repo root with `graphify update . --force`.

## Routes (from src/modules/routes.tsx)

| Path | Component | Guards |
|------|-----------|--------|
| `/` | AuthorizationPage | AuthorizationLayout (public) |
| `/venues` | VenuesPage | AuthorizationGuard → OnboardingGuard → PermissionGuard (`venues` READ or `venues.switch`) |
| `/venues/add` | VenuesPage (create dialog) | … + `venues` CREATE |
| `/venues/:venueId/edit` | VenuesPage (edit dialog) | … + `venues` UPDATE |
| `/onboarding` | VenuesOnboardingPage | AuthorizationGuard |
| `/floor-maps` | FloorMapsPage | AuthorizationGuard → PermissionGuard (`floors` READ) |
| `/floor-maps/add` | FloorMapsPage (create dialog) | … + `floors` CREATE |
| `/floor-maps/:floorMapId/edit` | FloorMapsPage (edit dialog) | … + `floors` UPDATE |
| `/floor-maps/floors/:floorMapId/edit` | VenueFloorEditorPage | … + `floors` UPDATE |
| `/dashboard` | Dashboard | AuthGuard → DashboardGuard → PermissionGuard (`dashboard.view`) |
| `/` (DashboardLayout index) | Navigate to `/operations/events` | AuthGuard → DashboardGuard → `events` READ |
| `/operations/events` | EventsPage | … + `events` READ |
| `/operations/events/add` | EventsPage (create dialog) | … + `events` CREATE |
| `/operations/events/:eventId/edit` | EventsPage (edit dialog) | … + `events` UPDATE |
| `/operations/events/:eventId/floors/:floorId` | EventFloorPage | … + `events` READ |
| `/operations/events/:eventId/floors/:floorId/tables/:tableId/{add,details,edit}` | EventFloorPage (dialog routes) | … + `events` READ |
| `/operations/tables` | TablesPage | … + `tables` READ |
| `/operations/tables/events/:eventId/manage` | EventAllTablesPage | … + `tables` READ |
| `/operations/reservations` | ReservationsPage | … + `reservations` READ |
| `/operations/reservations/:reservationId/details` | ReservationsPage (detail modal) | … + `reservations` READ |
| `/operations/reservations/add` | ReservationsPage (create dialog) | … + `reservations` CREATE |
| `/operations/reservations/:reservationId/edit` | ReservationsPage (edit dialog) | … + `reservations` UPDATE |
| `/operations/reservations/assign/:reservationId` | AssignTablePage | … + `reservations` UPDATE |
| `/operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit` | ReservationFloorPlanPage | … + `reservations` UPDATE |
| `/admin/staff` (+ `/add`, `/:staffId/edit`, `/:staffId/details`) | StaffPage | … + `staff` READ |
| `/admin/roles` (+ `/:roleId/edit`) | PermissionsPage | … + `roles.manage` **and** `manager` role allow-list |
| `/admin/settings` | SettingsPage (ungated hub) | AuthGuard → DashboardGuard only |
| `/admin/settings/account` | AccountSettingsPage | AuthGuard → DashboardGuard (self-service, ungated) |
| `/admin/settings/security` | SecuritySettingsPage | AuthGuard → DashboardGuard (self-service, ungated) |
| `/admin/settings/general` | GeneralSettingsPage | AuthGuard → DashboardGuard (self-service, ungated) |
| `/admin/venue` | → redirect `/admin/settings` | AuthGuard → DashboardGuard |
| `*` | Navigate to `/` | — |

`PermissionGuard` sets no `redirectTo` anywhere — denied routes render an inline "No access" state to avoid redirect loops.
NOTE: `/admin/venue/floors/:floorMapId/edit` route was removed. Only `/floor-maps/floors/:floorMapId/edit` exists now.

## Feature Modules

### authorization
- components: `AuthorizationGuard`, `AuthStateBootstrap`, `DashboardGuard`, `OnboardingGuard` (pathless wrap around `/venues`)
- page: `AuthorizationPage` — **login only**; `registerUser()` exists in authService but has no route/UI caller. Authed redirect effect gated on `authInitialized` (no navigation before Firebase auth resolves)
- forms: login schema (Zod) + `useLoginForm` (RHF)
- services: `authService` (Firebase Auth abstraction: registerUser, loginUser, logoutUser, subscribeToAuthState, plus account mutations added 2026-10-18 — reauthenticateUser, updateUserPassword, updateUserEmail, sendUserPasswordResetEmail — and `AUTH_ERROR_MESSAGES` error-code mapping)
- layout: `AuthorizationLayout` — centered column with logo
- hooks: `useOnboardingGate` — composes `useVenuesQuery` (sanctioned `authorization` → `venues` import); resolves `hasVenues` (null until settled) → guards show spinner, or ErrorState+retry on first-run query failure; background refetch errors fall through to normal routing. **Staff bypass (added 2026-10-02):** `AuthorizationPage`, `DashboardGuard`, `OnboardingGuard` read the profile role via `useUser(uid)` + `isStaffRole` (`@utils/roleUtils`) BEFORE consulting the gate → staff route straight to `/dashboard` on login and never wait on `hasVenues`; guards admit them regardless of venue/onboarding state
- auth flow: AuthStateBootstrap dispatches `initializeAuthState()` → `subscribeToAuthState()` → onAuthStateChanged callback dispatches login/logout to Redux

### dashboard
- layout: `DashboardLayout` — provides DrawerContext + DashboardViewContext, renders Outlet + NavigationDrawer; bottom nav is page-level
- components: `ActivityRow`, `DashboardHeader`, `DashboardStatCard`, `EventFloorPreview`, `LiveOperationsFeedHeader`, `LiveStatusCard`, `MobileBottomNav`, `NavigationDrawer`, `RecentActivityCard`
- pages: `Dashboard` (home with stats, recent activity, floor preview), `EventFloorView` (legacy), `PlaceholderPage`
- responsive: MobileBottomNav (Overview / Events / Reservations / Menu) rendered page-level at the bottom on mobile, NavigationDrawer (temporary) on desktop
- route handoff: `/operations/events/:eventId/floors/:floorId`

### events
- route: `/operations/events`
- page: `EventsPage` — title "Events", helper text, divider, search + Add Event button (right-aligned), MUI Tabs (Active/Upcoming/Past), info banner (Active tab + no events), event card list with 3-dot menu (Edit/Activate/Delete), pagination
- components: `EventCard` (gradient accent, status chip, context menu), `EventFormDialog` (create/edit), `DeleteEventDialog`, `FilterButton`, `LoadMoreButton`
- hook: `useEventsCrud` — dialog state, mutations, success/error feedback
- validation: `eventFormSchema` (Zod)
- features: tab filter (Today/Upcoming), search by name, paginated load more, full CRUD with floor map snapshot
- empty state: centered icon + 18px title + 14px muted description

### tables (operations)
- route: `/operations/tables` + `/operations/tables/events/:eventId/manage`
- pages: `TablesPage` — search filter, event table (desktop) / cards (mobile); `EventAllTablesPage` — per-event table management with stat card filters
- components: `EventsTable`, `TableCard`
- responsive: mobile cards, desktop table, search height 44/42px, borderRadius 14px

### floorEditor
- routes: `/operations/events/:eventId/floors/:floorId` (+ table dialog subroutes, EventFloorPage), `/floor-maps/floors/:floorMapId/edit` (VenueFloorEditorPage)
- pages: `EventFloorPage`, `FloorEditorPage`, `VenueFloorEditorPage`
- canvas: react-konva Stage with GridLayer + TableLayer, drag/drop, zoom/pan, snap-to-grid
- components: `FloorEditorShell`, `FloorCanvas`, `FloorEditorTopBar`, `GridLayer`, `TableLayer`, `TableShape`, `LibrarySidebar`, `PropertiesPanel`, `StatusBar`, `ReservationFormDialog`
- hooks: `useResolveFloorMapId`, `useAutoCreateFloorMap`, `useSelection`, `useCanvasZoom`, `useContainerSize`
- utils: `gridUtils`, `snapUtils`, `tableUtils`, `canvasGestures`
- table status derived per-event from reservations via `useTableStatusMap` (shared hook)
- stroke color only for status: free=gray, reserved=blue, occupied=orange

### floors (floor maps management)
- route: `/floor-maps` (under AuthorizationGuard, outside DashboardGuard)
- page: `FloorMapsPage` — title, helper text "Pick a floor and manage its tables.", divider, Add Floor button (gradient), table/cards, create/rename/delete dialogs
- components: `FloorMapsTable`, `MobileFloorMapCard`, `CreateFloorMapDialog`, `RenameFloorMapDialog`, `DeleteFloorMapDialog`
- responsive: desktop table / mobile cards

### reservations
- route: `/operations/reservations` + `/operations/reservations/:reservationId/edit` (canonical edit route)
- page: `ReservationsPage` — auto-selects event (running → upcoming → past → general mode), inline search + EventSelector, 3 tabs, 4 stat cards, mobile cards / desktop table, read-only detail modal
- components: `EventSelector`, `ReservationTabs`, `ReservationSearch`, `StatCards`, `ReservationCard`, `ReservationTable`, `ReservationDetailModal`
- hook: `useReservationsPage` — orchestrates events/guests/reservations queries, tab/search/modal state, stats computation
- search: consistent pattern (SearchRounded icon, 44/42px height, borderRadius 14px, backgroundInput)

### staff
- route: `/admin/staff`
- page: `StaffPage` — full CRUD (create via Firebase Auth + `users/{uid}`, edit, delete, search, role/venue filters, details modal, active toggle), 7 test suites
- components: `StaffSearch`, `StaffFilters`, `StaffTable`, `StaffCard`, `CreateStaffDialog`, `StaffDetailsModal`

### venues
- routes: `/venues` (VenuesPage — table-only selection hub) + `/onboarding` (VenuesOnboardingPage — 4-step wizard), both under AuthorizationGuard, outside DashboardGuard; `/venues` additionally wrapped in the pathless `OnboardingGuard` group (incomplete onboarding → bounce to `/onboarding`)
- pages: `VenuesPage` (~119 lines: header, desktop table, mobile cards, CreateVenueDialog; zero onboarding logic), `VenuesOnboardingPage` (wizard orchestration: step dialogs for floor/staff/event, skip-step, completion watcher → /venues)
- components: `VenuesHeader`, `VenuesTable`, `VenueCard`, `VenuesErrorState`, `VenuesOnboarding`, `VenuesOnboardingStep`, `CreateVenueDialog` (loading uses shared `LoadingSpinner` from app module)
- hooks: `useVenuesQuery` (dispatches `setHasVenues` migration; returns canonical `isError` passthrough from `useVenuesByOwner`), `useSelectVenue`, `useVenueCrudDialogs` (venue CRUD dialog state machine shared by BOTH pages; create success → completeStep(1) + owner-doc write), `useEnsureOwnerDoc` (ref-guarded one-shot owner user-doc bootstrap, both pages), `useCreateVenueForm`
- onboarding state: Redux `completedSteps` (persisted); `selectIsOnboardingComplete` = length ≥ 4; entry routing converges via `AuthorizationPage` effect (gated on authInitialized) + `DashboardGuard` + route-level `OnboardingGuard` — all three run the venue-existence gate first (`hasVenues === null` → spinner / ErrorState+retry, then redirect); tip-panel **Go to Venues** unlocks only when steps 1 AND 2 are done and clicking it dispatches `setCompletedSteps([1, 2, 3, 4])` (persisted skip); no dismissal flag exists (`onboardingDismissed` removed)
- docs: `docs/pages/venues.md`, `docs/pages/onboarding.md`

### settings
- routes: `/admin/settings` (ungated hub; legacy `/admin/venue` replace-redirects here) + self-service sub-routes `/admin/settings/account` · `/admin/settings/security` · `/admin/settings/general` — siblings of the hub, ungated (outside the `dashboard.view` group)
- pages: `SettingsPage` — hub rendering only the Account / Security / General cards (the other eight categories are commented out in `settingsCategories`); `AccountSettingsPage` (edit first/last/phone; read-only email / role / organization / venues), `SecuritySettingsPage` (password / email / reset), `GeneralSettingsPage` (timezone / currency / dateFormat — stored-only, no app-wide effect)
- components: `SettingsCard` (navigable / coming-soon / wide), `SettingsSectionCard`, `AccountProfileForm`, `AccountOverviewCard`, `ChangePasswordForm`, `ChangeEmailForm`, `PasswordResetSection`; `SecurityCard` (static) kept but no longer rendered
- hooks: `useAccountForm`, `useChangePasswordForm`, `useChangeEmailForm`, `useSendPasswordReset`, `useGeneralPreferencesForm`
- schemas/utils: `accountSchema`, `changePasswordSchema`, `changeEmailSchema`, `generalPreferencesSchema`; `resolveUserPreferences` (defaults), `profileDisplay`, `authErrorMapping`, `submitErrorMessage`
- constants: `settingsCategories`, `settingsGates` (`isSettingsGateSatisfied`, fail-closed), `preferencesOptions`, `accountLabels`
- data: `useUser` gates each sub-page and `useUpdateUser` writes the profile; credentials go only through the sanctioned `@/hooks/account.hooks` bridge to `authService` (`.ai/rules/module-rules.md`, 8th exception)

## TanStack Query Configuration

- **Client**: `src/utils/react-query/queryClient.ts` — singleton `QueryClient`
- **Provider**: `src/utils/react-query/QueryProvider.tsx` — wraps `QueryClientProvider` + devtools
- **Defaults**: `staleTime: 5min`, `gcTime: 30min`, `retry: 1`, `refetchOnWindowFocus: true`
- **Library**: raw `@tanstack/react-query` `useQuery`/`useMutation` with `queryFn` calling `src/services/*` (production pattern). `@tanstack-query-firebase/react` is installed but its `useFirestore*` wrappers in `src/utils/react-query/` are legacy and imported by nothing. See `.ai/context/dashboard-data-contract.md` for the polling pattern.
- **Service layer**: `src/services/*.ts` — raw Firestore SDK calls
- **Hook layer**: `src/hooks/*.hooks.ts` — TanStack Query wrappers around services
- **Query keys**: `src/hooks/queryKeys.ts` — hierarchical key factories for cache invalidation

## Global Services (`src/services/`)
activityLogs.ts, errors.ts, eventFloorMaps.ts, events.ts, floorMaps.ts, floors.ts, guests.ts, organizations.ts, permissions.ts, reservations.ts, roles.ts, tables.ts, users.ts, venues.ts (14 files)

## Global Hooks (`src/hooks/`)
venues.hooks.ts, events.hooks.ts, tables.hooks.ts, reservations.hooks.ts, floorMaps.hooks.ts, floors.hooks.ts, eventFloorMaps.hooks.ts, guests.hooks.ts, users.hooks.ts, activityLogs.hooks.ts, account.hooks.ts, organizations.hooks.ts, permissions.hooks.ts, roles.hooks.ts
- `account.hooks.ts` — `useChangePassword` / `useChangeEmail` / `useSendPasswordResetEmail`: the sanctioned bridge from the `settings` module to `authService` account mutations (`.ai/rules/module-rules.md`, 8th exception); failures resolve into stored `error` state, never thrown
- `organizations.hooks.ts` — `useOrganization(organizationId)`: one org doc (null when absent; disabled on an undefined id)
- `queryKeys.ts` — added `organizationKeys` (`all` + `detail`) for the org query
Plus: useActiveVenue.ts (role-aware venue source — owner via `useVenuesByOwner`, staff via `profile.venueIds` +
`useVenuesByIds`, auto-selects first assigned), useTableStatusMap.ts, queryKeys.ts
Plus utils: roleUtils.ts (`isStaffRole` — `manager` | `hostess` | `staff`; new 2026-10-02)
Service: venues.ts adds `getVenuesByIds` (parallel `getDoc` per id — rules-safe for org members; no
`in`-on-doc-id list query since `list` rules need field-equality)

## Redux State
- **authentication**: { user (uid/email/name), isAuthenticated, authInitialized } — persisted, whitelist all 3
- **venue**: { selectedVenueId, hasVenues, completedSteps[] } — persisted, whitelist all 3
- Redux for CLIENT state ONLY. All server data → TanStack Query. Architecture rule enforced.
- Redux `User` is still `{uid, email, name}`; the richer authorization model (`role`, `organizationId`, `venueIds[]`, `roleId`) lives on the Firestore `AppUser` document (`src/types/firestore.ts:181`).

## Design / UI Patterns
- Dark theme only. MUI sx prop dominant (90%+). SASS layer dead (all imports commented).
- Search field pattern: SearchRounded icon, 44/42px height, borderRadius 14px, backgroundInput (#202736), borderPrimary/Light/Focus colors
- Info alert/banner pattern: `<Alert severity='info'>` with `AlertTitle` + `Typography variant='body2'`, `borderRadius: 2`, `backgroundInput` bg, `borderPrimary` border + 4px left `primary.main`, icon `primary.main`, title `text.primary` weight 600, body `textMuted`. See `.ai/context/component-architecture.md#2b-info-alert--banner-pattern`
- Empty state pattern: centered icon + 18px bold title + 14px muted description (maxWidth 320px)
- Card pattern: gradient accent border, hover lift, subtle shadow glow
- Responsive: mobile cards (<600px), desktop tables (≥600px)
- Custom palette: backgroundSurface, backgroundInput, borderPrimary, textMuted, beige, gradients

## Key Patterns
- **Edit Dialog State**: TWO state variables — `isFormOpen` (controls dialog open) + `editTarget` (controls values, kept alive during exit animation). editTarget cleared on create or successful mutation.
- **Save disabled until change**: RHF forms use `formState.isDirty`. Manual forms use `hasChanges` comparison. Create mode always allows submit.
- **Number fields use string state**: type='number' inputs store strings. parseInt at submit only. Prevents field locking to 0.
- **Validate only on submit**: forms use `noValidate`. Zod safeParse in handleSubmit only. No onBlur validation.
- **Form reset: useLayoutEffect not useEffect**: Prevents flash of wrong values when dialog opens.

## Known Issues & Technical Debt (from July 2026 audit — reconciled 2026-08-09)

### Resolved since the audit

- **React.FC** — 0 occurrences left in `src/` (all converted to function declarations, incl. `TabletuneRouter`).
- **ImportMetaEnv location** — moved to `src/types/env.d.ts`; `src/firebase/types.ts` is an empty stub.
- **Build artifacts committed** — `src/sass/style.css` + `style.css.map` are git-ignored (`src/sass/*.css`, `src/sass/*.css.map` in `.gitignore`) but **still exist on disk** (untracked).
- **Unused `router` dependency** — absent from `package.json` (no server-side router package).
- **Missing `useTableStatusMap` test** — `src/hooks/__tests__/useTableStatusMap.test.ts` exists.
- **`console.warn` in snapUtils.ts** — resolved; no `console.warn` remains in `src/modules/floorEditor`.
- **Unused babel-loader dependency** — removed from `package.json`.
- **ErrorDialog type import** — now `import type {ErrorDialogProps}`.
- **File extensions in imports** — 0 (`.ts`/`.tsx` extensions never included).
- **Relative imports** — 27 non-test occurrences (mostly intra-module barrels + legacy `floorEditor/` component imports); no cross-module `../../` imports remain.

### Still open

- `console.warn` in `src/modules/reservations/hooks/useReservationsPage.ts:66` (orgId unavailable → guest names "Unknown").
- 58 distinct hardcoded hex values (336 occurrences) in `src/modules` `.ts/.tsx` files instead of theme tokens.
- SASS layer dead-but-imported — `main.tsx` still imports `@sass/style.scss`; `style.scss` body is fully commented out.
- No route-level lazy loading (`React.lazy()` + `Suspense`).
- No error boundary anywhere in the app.
- `console.error` in `ErrorState.tsx` (intentional — logs render errors).

### Anti-Patterns (do NOT repeat)
- React.FC — use function declarations
- Hardcoded hex colors — use theme.palette variables
- Relative imports — use path aliases (@)
- File extensions in imports — NEVER include .ts/.tsx
- SASS imports — don't add new SASS, use MUI sx

## Testing Status (refreshed 2026-11-27)

- **229 `*.test.ts(x)` files under `src/`** (2026-11-27); 232 files under `src/**/__tests__/` incl. 3 non-test helpers. Test totals and pass counts are reported by `npm test`, not pinned here (see `docs/pages/testing.md`).
- Venues/onboarding suites (counts verified on disk 2026-08-24): `VenuesOnboardingPage` 27, `useVenueCrudDialogs` 14, `useEnsureOwnerDoc` 6, `VenuesPage` 8, `VenuesOnboarding` 33 (31 + 2 test.each cases), `OnboardingGuard` 4, `DashboardGuard` 3, `AuthorizationPage` 12 — full suite all green as of 2026-08-24
- Floor editor: full coverage (22 test files — components, hooks, utils, pages)
- Staff: 6 test files; Floors: 7 test files (page + 5 components + utils)
- Dashboard: components, layout, hooks, pages, utils covered
- Authorization: auth service, guards, layout, page covered
- Services: all 12 `src/services/*` files covered
- TanStack hooks: all 14 global hooks + `queryKeys.ts` have test files; remaining named gap is `useLoginActions` (see `docs/pages/testing.md` §Known Gaps)
- Tooling: lint (--max-warnings 0), typecheck:prod, tests via docker exec (see `.ai/skills/docker/SKILL.md`)

## Technology Presence Matrix

- React 19: present
- TypeScript strict: present
- Redux Toolkit 2: present
- TanStack Query 5: present (^5.100.14)
- Firebase 12: present
- Material UI 9: present
- react-konva: present (floor editor)
- Docker config: present
- PWA: present (vite-plugin-pwa, service worker with update prompt)
- Zustand/Recoil/Jotai: not present
- Node/Express/Nest backend: not present in this repo

## Superseded Snapshot (pre-refresh, historical)

> The duplicate snapshot below this heading was written before the 2026-08-09 reconciliation and is **superseded** by the reconciled audit at the top of this file. Notable stale claims: floors route was `/operations/floor-maps` (now `/floor-maps`), staff route was `/operations/staff` (now `/admin/staff`), "`@tanstack-query-firebase/react` for Firestore hooks" (now raw `useQuery`/`useMutation`), "`ImportMetaEnv` still under `src/firebase/types.ts`" (now `src/types/env.d.ts`), and "1,662 tests across 123 test files" (now 211 test files). Treat the top section as authoritative.

## Agent Usage Example

### Request

"Add occupancy trend indicator to dashboard event cards"

### Expected Context

- planner: dashboard architecture + known issues + UI/rules
- architect: module boundaries + state rules + design tokens + tanstack-query integration
- coder: React/UI/TS skills + styling rules + tanstack-query skill + add-component workflow
- reviewer: code-review skill + affected rules + diff
- tester: testing strategy + dashboard behavior matrix
- validator: original request + acceptance criteria + implementation evidence

### reservations

- route: `/operations/reservations` + `/operations/reservations/:reservationId/edit` (canonical edit route)
- page: `ReservationsPage` — full reservations management with auto-selected event, tab filtering, search, stat cards, mobile cards / desktop table, read-only detail modal
- components: `EventSelector`, `ReservationTabs`, `ReservationSearch`, `StatCards`, `ReservationCard`, `ReservationTable`, `ReservationDetailModal`
- hook: `useReservationsPage` — orchestrates events/guests/reservations queries, auto-selects event (running → upcoming → past → general mode), tab/search/modal state management, stats computation
- types: `ReservationDisplayData`, `StatsData`, `TabType`, `STATUS_STYLE`, `TAG_COLORS`, `buildReservationDisplayData()`, `getEventRelativeLabel()`
- responsive: mobile cards, desktop table (≥600px), search width 300px on desktop
- features: auto-select current/upcoming/past event, 3 tabs (Upcoming/Checked In/History), 4 stat cards, search by guest/phone/id/table, tags from guest profile + keyword detection, read-only detail modal with Guest/Reservation/Notes sections
- Table status for events derived from reservations via deriveTableStatusMap() — shared useTableStatusMap hook
- states: loading, error (retry), empty (no events / no match), general mode (no events → venue-wide reservations)

## Key Patterns

### Edit Dialog State (3-state separation)
Each edit dialog uses TWO state variables to prevent create-form flash during MUI exit animation:
- `isFormOpen` → controls `open` prop (set false on close)
- `editTarget` → controls values prop (NOT cleared on close — kept alive during exit)
- `editTarget` cleared when: opening create form, successful mutation
See `.ai/rules/react-rules.md#edit-dialogs` and `.ai/context/key-patterns.md#7-edit-dialog-state-management`.

### Save disabled until change (edit mode)
- **RHF forms**: `formState.isDirty` → `disabled={isSubmitting || (isEditMode && !isDirty)}`
- **Manual state forms**: `hasChanges` computed by comparing each form field against original values
- Create mode: always allow submit

### Number fields use string state
`type='number'` inputs use `string` state (not `number`). `parseInt` happens only at submit time. This prevents the field locking to 0 when cleared.

### Validate only on submit
Forms add `noValidate` to suppress browser-native validation. No `onBlur` validation. Zod `safeParse` runs in `handleSubmit` only.

### Form reset: `useLayoutEffect` not `useEffect`
Prevents flash of wrong values when dialog opens — `useLayoutEffect` fires synchronously before browser paint.

---

## Skills

| Skill                       | Location                                            | Purpose                                                                                                                                               |
|-----------------------------|-----------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| dependency-maintenance      | `.ai/skills/dependency-maintenance/SKILL.md`        | Context7-backed dependency audit, upgrade analysis, architecture review, and CI/CD pipeline analysis. Use whenever packages/dependencies are updated. |
| using-superpowers           | `.ai/skills/using-superpowers/SKILL.md`             | Meta-skill: skill discovery, activation, and priority — load at session start before any response                                                     |
| brainstorming               | `.ai/skills/brainstorming/SKILL.md`                 | Structured design exploration before implementation — new feature / creative work, gates implementation behind user design approval                   |
| dispatching-parallel-agents | `.ai/skills/dispatching-parallel-agents/SKILL.md`   | Parallel execution of independent sub-tasks — use when 2+ independent tasks with no shared state                                                      |
| find-skills                 | `~/.agents/skills/find-skills/SKILL.md`             | Discover and install agent skills when user asks "how do I do X" or about capabilities                                                                |
| frontend-design             | `~/.agents/skills/frontend-design/SKILL.md`         | Distinctive visual design guidance for new UI or reshaping existing UI — typography, layout, aesthetic direction                                      |
| sequential-thinking         | MCP tool (`sequential-thinking_sequentialthinking`) | Structured multi-step reasoning for complex planning — orchestrator uses before delegation to planner/architect for medium/high risk features         |
