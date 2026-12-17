# Tabletune — Documentation Summary (Start Here)

> **Orientation layer.** Read this first if you are new to the project — human or AI agent. It explains what the product
> is, how the running app fits together, what is actually implemented, and where each canonical document lives. It does
> **not** duplicate the [master index](index.md), the route table, or the audit log — follow the links for that detail.
>
> Last verified: 2026-11-21 — full docs↔code reconciliation in [Documentation Audit](documentation-audit.md).

---

## 1. Product vision

> **Long-term vision:** *"An operational operating system for hospitality venues of all types."*
>
> **MVP goal:** *"Help venues manage reservations, tables, and staff coordination simply, reliably, and fast under real
> operational pressure."*

Tabletune is a **multi-tenant SaaS** for hospitality venue operations. A *venue* is any hospitality space — nightclub,
restaurant, bar, lounge, catering event space. Each venue is an isolated tenant: business documents are **org-scoped**
(`organizationId`) and venue-scoped documents also carry `venueId`; no `clubId` remains in `src/`. Identity is Firebase
Authentication (email/password); business data lives in Firestore.

An owner (`venue_owner`) owns 1–4 venues and switches between them; org-assigned staff carry `venueIds[]` on their
Firestore user document. The envisioned hierarchy is `super_admin → venue_owner → manager → {hostess, staff}`.
More context: [What is Tabletune?](index.md#what-is-tabletune) · [Business Model](index.md#business-model).

### What it is / is not

**IS:** operational (live floor management) · fast (built for chaotic nightlife) · mobile-friendly (phones, dark, loud,
fast-paced settings) · responsive data display (tables on desktop/tablet, cards on mobile) · role-driven (staff see only
what they need to do their job) · staff-oriented (built for the people running the floor, not just managers).

**IS NOT:** a generic CRM · a social app · an overly complex ERP · a feature-heavy enterprise suite.

## 2. MVP scope and status

Build order is deliberate — implement in this order unless explicitly told otherwise. The task-level tracker is
[Progress](progress.md); the phased plan is [Roadmap](roadmap.md).

| Phase | Scope | Status |
|-------|-------|--------|
| **1 — Foundation** | Firebase, auth, Redux store, route guards, MUI theme, venue selection | ✅ Complete |
| **2 — Tables** | Table CRUD, services, hooks, UI (grid, search, create/edit/delete) | ✅ Complete |
| **3 — Reservations** | Creation, table assignment, status transitions, guest management, form dialog, table status sync | ✅ Complete |
| **4 — Staff** | Staff CRUD + org-scoped roles + RBAC enforcement | ⏳ Core complete — `event_staff/`, Redux `User` expansion, roster pending |
| **5 — Activity Logs** | `activity_logs` data layer | ⏳ Data layer complete — viewer, `operations_feed/`, `logActivity()` wiring pending |

> Full wording: [MVP Feature Priority](index.md#mvp-feature-priority) and [Current Position](progress.md#current-position).

## 3. How the app works, end to end

### 3.1 Boot and providers (`src/main.tsx`)

```
StrictMode → Redux Provider → QueryProvider → ThemeProvider → BrowserRouter
  ├─ AuthStateBootstrap  (sibling, renders null)
  ├─ RoleSeedBootstrap   (sibling, renders null)
  └─ PersistGate → LocalizationProvider (AdapterDayjs) → App
```

`App` renders `TabletuneRouter` + `AppUpdateNotification` + `GlobalErrorModal`. Both bootstraps sit **before
PersistGate** so the Firebase auth listener and the idempotent per-org role seed initialize before rehydration/app
render — this prevents a flash-of-redirect and ensures roles exist when the first permission gate resolves.
`QueryProvider` is inside Redux so queries can read auth state; ReactQueryDevtools mount only in `DEV` **and** on
desktop viewports. See [Architecture Overview → Provider Hierarchy](architecture/overview.md#provider-hierarchy) and
[Authentication Flow](stack/auth-flow.md).

### 3.2 Routing and guards (`src/modules/routes.tsx`)

Public login at `/`; protected screens nest as `AuthorizationGuard → OnboardingGuard` / `DashboardGuard →
PermissionGuard`:

- **`AuthorizationGuard`** checks `authInitialized` **before** `isAuthenticated` and renders `null` while uninitialized.
- **`OnboardingGuard` / `DashboardGuard`** settle the Firestore profile first, let org-assigned staff bypass via
  `isStaffRole`, and show a retryable `ErrorState` on a failed read instead of spinning forever.
- **`PermissionGuard`** is **fail-closed**: a denied route renders an inline "No access" state with "Go to dashboard". **No route
  passes `redirectTo`** — every bounce target is itself gated and would loop.

Notable gates: `/venues` is gated on `venues` READ (the `venues.switch` capability was retired 2026-12-12; the generic
`any` OR gate primitive remains but has no current production consumer); `/admin/roles` requires the `roles.manage`
capability **and** the `manager` role allow-list; `/analytics` requires `analytics.view` (manager-only by default, and
mirrored by its drawer entry — there is no fifth mobile bottom tab); `/onboarding` and `/admin/settings*` are
deliberately ungated; `/admin/venue` and the `*` catch-all are `replace` redirects.

> Do **not** reproduce the route table here — the canonical table is [index.md → Routes](index.md#routes).
> Guard behavior: [Routing](stack/routing.md) · [Authentication Flow → Route Guard Flow](stack/auth-flow.md#route-guard-flow).

### 3.3 State layers and data flow

| Layer | Holds | Notes |
|-------|-------|-------|
| Redux Toolkit + redux-persist | **Client state only**: `authentication` (`user`, `isAuthenticated`, `authInitialized`) and `venue` (`selectedVenueId`, `hasVenues`, `completedSteps[]`) | Persisted to localStorage; never Firestore documents |
| TanStack Query v5 | **All Firestore server state** | Components → hooks (`src/hooks/*.hooks.ts`) → typed services (`src/services/*`) → Firestore; hierarchical keys in `src/hooks/queryKeys.ts` |

Hard rules: no Firebase SDK import in components; no Firestore data in Redux; roles are cached under `['roles', roleId]`
and never mirrored into Redux. `useActiveVenue` is role-aware — owners resolve via `useVenuesByOwner`, staff via their
profile's `venueIds` + `useVenuesByIds`. "Real-time" here means **opt-in polling** (e.g. dashboard refetch intervals);
there is **no** Firestore `onSnapshot` listener. Details: [Data Flow](architecture/overview.md#data-flow),
[State Management](stack/state-management.md), [TanStack Query + Firestore](stack/tanstack-query.md).

### 3.4 Permissions and the security boundary

The catalog has **6 CRUD resources** (`venues`, `floors`, `tables`, `events`, `reservations`, `staff`) with bitmask
actions `READ=1 / CREATE=2 / UPDATE=4 / DELETE=8 / ALL=15`, plus **5 capabilities** (`dashboard.view`,
`activityLogs.view`, `floorPreview.view`, `analytics.view`, `roles.manage`) — an **11-document catalog** (29 selectable
actions). `venues.switch` was retired 2026-12-12 (pruned by migration; legacy docs may carry an inert key until then).
`analytics.view` is manager-only by default and gates `/analytics`. Roles are org-scoped seeded documents at
`<orgId>:manager|hostess|staff`; `venue_owner` is the org-admin pivot stored on `users.role`, **not** a role document.

`usePermissionGate` resolves `Redux uid → useUser(uid) → useRole(profile.roleId) → bitmask / capability`. `super_admin`
and `venue_owner` bypass; unresolved or failed reads **fail closed** through `isReady` / `isError` / `retry`. `Can`
gates UI controls, `PermissionGuard` gates routes — both fail closed.

**Firestore rules are the actual security boundary**: org isolation is enforced server-side, writes are gated by
`can(resource, bit)`, some families still use coarse `users.role` allow-lists, and reads are gated **in the app only**
by deliberate decision. `roles.manage` is an app-only capability while the rules authorize role writes by `users.role`
— a known, intentional split. See [Permissions matrix](../.ai/architecture/permissions-matrix.md),
[Roles & Permissions page](pages/permissions.md), [Phase 2 RBAC summary](phase-2-rbac-summary.md), and
[Security & Multi-Tenancy Audit](security/security-audit.md) / [Roles refactor & deploy runbook](security/roles-refactor.md).

### 3.5 Firestore configuration

`firebase.json` points rules and indexes at `.config/firebase/firestore.rules` and
`.config/firebase/firestore.indexes.json` (32 composite indexes). `.backup` / `.backup.2` copies are **historical — do
not deploy**. The hardened rules are written and emulator-verified (`npm run test:rules`), but **not yet deployed
live**; deployment is the only remaining step. See [Firestore Data Model](architecture/firestore-data-model.md),
[Indexes Visual](architecture/firestore-indexes-visual.md), and [Fix Plan](security/fix-plan.md).

## 4. Implementation status vs target-state / historical docs

Some documents intentionally disagree because they describe different points in time. Use this key:

| Concern | Doc | Role |
|---------|-----|------|
| Floor editor **target state** (full feature checklist) | [UI & Functional Spec](architecture/floor-editor-spec.md) | Canonical target-state spec |
| Floor editor **current implementation** | [Floor Canvas](pages/floor-canvas.md) | What actually ships today |
| Floor editor **original design** | [Floor Plan Editor](architecture/floor-plan-editor.md) | Historical reference only |
| Route source of truth | `src/modules/routes.tsx` via [Routes](index.md#routes) | Code + canonical table |
| Live rules deployment | [Roles Refactor](security/roles-refactor.md) | Runbook; live step still pending |

The routed floor pages are `EventFloorPage` (`/operations/events/:eventId/floors/:floorId`) and `VenueFloorEditorPage`
(`/floor-maps/floors/:floorMapId/edit`); `FloorEditorPage` still exists in source but is **not routed**.

**Still pending — never describe as implemented:**

- Live Firestore rules deployment (authored + emulator-verified; migration and deploy remain).
- Signup / self-registration UI (no route; `registerUser()` has no caller).
- `operations_feed/`; an activity-log viewer; `logActivity()` wiring. The dashboard `RecentActivityCard` is a
  **reservation-derived timeline**, not an `activity_logs` viewer.
- Reservation calendar/timeline view.
- `event_staff/`, staff roster/schedule, Redux `User` expansion.
- Remaining floor-editor features: zones, resize/rotate, undo/redo, multi-select, keyboard shortcuts, import/export,
  mobile read-only view, layer management.

Trackers: [Roadmap](roadmap.md) · [Progress](progress.md) · [Settings Progress](settingsProgress.md).

## 5. Where to look for what

| Area | Start here |
|------|------------|
| Master catalogue, route + module tables, quick start | [docs/index.md](index.md) |
| 2026-11-21 docs↔code audit record | [Documentation Audit](documentation-audit.md) |
| System design, provider tree, state separation, data flow | [Architecture Overview](architecture/overview.md) |
| Collections, relationships, indexes | [Firestore Data Model](architecture/firestore-data-model.md) · [Diagram](architecture/firestore-data-model-diagram.md) · [Indexes Visual](architecture/firestore-indexes-visual.md) |
| Feature screens and their rules/states | [Page docs](pages/) — e.g. [Venues](pages/venues.md), [Dashboard](pages/dashboard.md), [Analytics & Reports](pages/analytics-reports.md), [Reservations](pages/reservations.md), [Permissions](pages/permissions.md), [Activity Logs](pages/activity-logs.md) |
| Cross-cutting UI behaviour | [Feature docs](features/) — [Global Error Handling](features/global-error-handling.md), [Shared Page Shell](features/shared-page-shell.md), [Live Status Card](features/live-status-card.md), [Recent Activity Card](features/recent-activity-card.md) |
| Tech guides | [State Management](stack/state-management.md) · [Theme](stack/theme.md) · [Auth Flow](stack/auth-flow.md) · [Routing](stack/routing.md) · [TanStack Query](stack/tanstack-query.md) · [Forms](stack/forms.md) |
| Security, RBAC, deploy runbook | [Security Audit](security/security-audit.md) · [Fix Plan](security/fix-plan.md) · [Roles Refactor](security/roles-refactor.md) · [Phase 2 RBAC Summary](phase-2-rbac-summary.md) |
| Scope and status trackers | [Roadmap](roadmap.md) · [Progress](progress.md) · [Settings Progress](settingsProgress.md) |
| Operations and tooling | [Testing](pages/testing.md) · [Deployment](pages/deployment.md) · [Setup Guide](guides/setup.md) · [AI Ecosystem](ai-ecosystem.md) · [Graphify](graphify.md) |
| Agent knowledge base (read-only from here) | [.ai/rules](../.ai/rules/) · [Permissions matrix](../.ai/architecture/permissions-matrix.md) · [Lessons Learned](../.ai/memory/lessons-learned.md) |

## 6. Start here — navigation flow

1. **This summary** — orient yourself on product, scope, architecture, and current status.
2. Open [docs/index.md](index.md) — the master catalogue and the canonical route table.
3. Follow your lane: a screen → [page docs](pages/); routing/guards → [Routing](stack/routing.md) and
   [Auth Flow](stack/auth-flow.md); data/permissions → [Architecture Overview](architecture/overview.md#data-flow) and
   [TanStack Query](stack/tanstack-query.md); security/deploy → [Security Audit](security/security-audit.md) and
   [Roles Refactor](security/roles-refactor.md); scope → [Roadmap](roadmap.md) and [Progress](progress.md).
4. Verify any "implemented" claim against code; when in doubt about where something lives, return to
   [docs/index.md](index.md) as the **full catalogue** of everything documented.
