# Tabletune — Roadmap

> Feature priority phases and planned architecture. This defines what to build and when. Do not skip ahead.

## Phase 1 — Foundation ✅ Complete

- [x] Firebase project setup and configuration
- [x] Firebase Authentication (email/password)
- [x] Redux Toolkit store with auth slice
- [x] Redux Persist (localStorage)
- [x] Route guards (AuthorizationGuard)
- [x] Auth state bootstrap (AuthStateBootstrap)
- [x] MUI 9 dark theme system
- [x] Login page (AuthorizationPage)
- [x] Dashboard page (placeholder data)
- [x] Event Floor View (placeholder route)
- [x] Test infrastructure (Vitest, RTL, coverage at 90%+)

## Phase 2 — Tables ✅ Complete

- [x] Table CRUD service + tests
- [x] Table statuses (free, reserved, occupied) — simplified from 4 to 3 values
- [x] Table overview grid (visual floor layout)
- [x] Table filtering and search
- [x] Firestore integration for table data
- [x] Service layer for table operations
- [x] Table management UI (create, edit, delete)

## Phase 3 — Reservations ✅ UI Complete

- [x] Reservation creation flow
- [x] Table assignment logic
- [x] Status transitions (pending → confirmed → checked_in → completed / cancelled / no_show)
- [x] Reservation form dialog with table status dropdown (free/reserved/occupied)
- [x] Table status sync on reservation status change
- [x] Guest information management
- [x] Firestore integration for reservation data
- [x] Reservation prefill from table document on edit
- [ ] Reservation calendar/timeline view — UI remaining

## Phase 4 — Staff ⏳ Core complete (event_staff + roster open)

- [x] Create `users/` Firestore collection
- [x] User service (CRUD + deactivate)
- [x] User hooks (TanStack Query hooks)
- [x] User service tests
- [x] StaffPage full CRUD (create, edit, delete, search, role/venue filters, details modal, active toggle) with Firebase integration
- [x] Create `roles/` + `permissions/` Firestore collections (camelCase) — 12-doc permission catalog (6 CRUD resources +
      6 capability flags; 30 selectable actions)
- [x] Roles & Permissions page (`/admin/roles`) — full CRUD on org-scoped roles (create/edit/delete), rename +
      re-permission of seeded defaults, read-only permission catalog, assigned-user delete guards.
- [x] **Organization-scoped roles refactor (2026-09-20)** — eliminated the global `type:'system'`/`organizationId:null`
      roles. Manager/Hostess/Staff are seeded **per organization** as independent docs (`roles/<orgId>:<kind>`);
      `venue_owner` gets full role admin in its own org; isolation enforced by Firestore rules (reads/CRUD ±
      orgId/type immutability + `roleIdIsOrgOwned` on assignment), migration script, rules tests. See
      `docs/security/roles-refactor.md`.
- [x] **Role-based UI + permission enforcement (Phase 2, 2026-09-28)** — `usePermissionGate()` resolves
      `roleId → role doc → bitmask`; `PermissionGuard` gates routes (venues / floors / events / tables / reservations /
      staff / `roles.manage` / `dashboard.view` / venue settings), `Can` gates controls, and the drawer + mobile bottom
      bar filter entries by the same gate. Six Firestore write-gate families (`users`/staff, `venues`, `tables`,
      `events`, `floorMaps`, `reservations`) now ask `can(resource, action)` on top of their unchanged tenant
      predicates; reads stay org-scoped by decision. All three seeded roles carry both dashboard capabilities.
      Product summary: `docs/phase-2-rbac-summary.md`.
- [ ] Design `event_staff/` collection
- [ ] Expand Redux User type (add role, organizationId, venueId)
- [x] Staff management (create, edit, delete, search, role/venue filters, details, active toggle) — `StaffPage` + Firebase Auth account creation; 7 test suites | 2026-11-20 ✅
- [x] Role assignment — vocabulary `venue_owner | manager | hostess | staff`; staff hold `venueIds: string[]`; org-scoped role docs + `roleId` on `AppUser` | 2026-11-20 ✅
- [ ] Staff schedule/roster

## Phase 5 — Activity Logs ⏳ Data layer complete, UI/wiring open

- [x] `activity_logs` Firestore collection
- [x] Activity log service + hooks
- [ ] Create `operations_feed/` Firestore collection
- [ ] Activity viewer UI
- [ ] Audit trail for reservations, tables, staff actions — `logActivity()` (`src/services/activityLogs.ts`) has zero production call sites; dashboard recent activity is derived from the live reservations snapshot, not logs
- [x] Replace `DB/` dummy data with Firestore — dashboard reads via TanStack Query; no `DB/` imports remain | 2026-11-20 ✅
- [x] Sunset `DB/` directory — absent from repo | 2026-11-20 ✅

## Phase F — Security Hardening ✅ (rules authored + emulator-verified; deployment to live project pending; functions ⏸)

- [ ] Firestore security rules deployed to the live Firebase project (hardened rules in
      `.config/firebase/firestore.rules` — wired + emulator-verified via `npm run test:rules`). Before deploying,
      dry-run then apply `node scripts/migrate-role-bitmasks.mjs --apply`; then ship
      `firebase deploy --only firestore:rules` together with the matching app build
- [x] Firestore indexes deployed (32 composite indexes)
- [x] Auth custom claims Cloud Function ready — **⏸ requires Blaze plan**, deferred
- [x] Database layer complete (12 collections)
- [x] All ADRs resolved (ADR-007 through ADR-015)

## Out-of-Sequence Addition — Analytics & Reports (2026-11-21, user-approved) ✅

Reporting was added **outside the numbered phase order** with explicit user approval. It is not a new phase, and the
phase list above is not rewritten to pretend it was planned there.

- [x] `/analytics` read-only page for the active venue — four summary cards, three charts, and a sortable/searchable
      team-performance table (desktop table / mobile cards)
- [x] Date presets (`thisWeek`, `lastWeek`, `thisMonth`, `lastMonth`) plus validated custom ranges; event filter across
      all venue events; six explicit page states
- [x] In-memory aggregation from the existing reservation, event, and user reads — no new Firestore collection, index,
      aggregate, or Cloud Function. Client-side date filtering is an accepted MVP limitation
- [x] Additive Guests section (2026-11-21) — *Top Guests*, *Guest Tag Mix*, and *Repeat vs One-time Guests* charts join
      the existing org-scoped guest roster to the already-filtered reservations; it reuses the same hook, filters, and
      theme tokens, with no new collection, index, aggregate, Cloud Function, capability, route, or dependency
- [x] `analytics.view` capability added to the catalog (11 → 12 docs, 29 → 30 actions) and backfilled manager-only by
      `scripts/migrate-role-bitmasks.mjs`; the route and drawer entry use the existing capability gate, with no fifth
      mobile bottom tab

Product details and limitations: [Analytics & Reports](pages/analytics-reports.md). Capability defaults:
[Permissions](pages/permissions.md#default-role-definitions-authoritative-catalog).

## 🔴 Critical Gap — No Signup Flow

There is still **no self-service signup flow**: `registerUser()` exists in
`src/modules/authorization/services/authService.ts`, but no `/signup` route, registration form, or onboarding UI calls
it. Every user must currently be created by staff in-app (`/admin/staff`) or manually in Firebase Console + Firestore.

This gap is not tracked in a numbered phase — it remains the top product gap before further role/venue onboarding work.

---

## Permissions Matrix

The full permissions matrix defining role-based access control is at [`.ai/architecture/permissions-matrix.md`](../.ai/architecture/permissions-matrix.md). Consult it before implementing any feature that involves roles, access control, or visibility logic. Phase 2 enforcement shipped on 2026-09-28 — the operator-facing summary is [Phase 2 RBAC](phase-2-rbac-summary.md) and the deploy ordering is in [Roles & Permissions refactor](security/roles-refactor.md) §5.

New gated surfaces follow the same pattern: `PermissionGuard` on the route, `Can` around the control, a `gate` on the nav entry, and `can(resource, bit)` ANDed onto the Firestore write rule. Unauthorized controls are hidden, never disabled, and every gate fails closed.

---

## Role Hierarchy (for all phases)

```
super_admin            — Platform owner, cross-org bypass
└── venue_owner         — Owns 1-4 venues, full role admin within their org
    └── manager        — Manages daily operations for assigned venues
        ├── hostess    — Guest seating and table assignments
        └── staff      — General venue/floor staff
```

> A `venue_owner` switches between venues via a venue selector. Staff carry `venueIds: string[]` on the Firestore
> `AppUser` document (one or more venues); `AppUser.role` holds the system role and optional `roleId` points to an
> org-owned custom role document. Seeded role docs are per-organization (`<orgId>:<kind>`), never global.

## Database Conventions (Firestore, for future use)

| Concept          | Convention                | Example                                                                                  |
|------------------|---------------------------|------------------------------------------------------------------------------------------|
| Collection names | `camelCase`               | `roles`, `permissions`, `floorMaps`, `guestProfiles` (legacy exception: `activity_logs`) |
| Document fields  | `camelCase`               | `assignedTableId`, `guestCount`, `organizationId`                                        |
| Required fields  | Always present            | `venueId` (scoping field), `createdAt`, `updatedAt`, `updatedBy`                         |
| Venue type field | Identifies venue category | `type: "nightclub" \| "restaurant" \| "catering" \| "bar" \| "lounge" \| "other"`        |
