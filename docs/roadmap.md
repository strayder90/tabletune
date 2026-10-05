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

## Phase 4 — Staff ⏳ Mostly complete

- [x] Create `users/` Firestore collection
- [x] User service (CRUD + deactivate)
- [x] User hooks (TanStack Query hooks)
- [x] User service tests
- [x] StaffPage full CRUD (create, edit, delete, search, role/venue filters, details modal, active toggle) with Firebase integration
- [x] Create `roles/` + `permissions/` Firestore collections (camelCase) — global 15-permission catalog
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
- [ ] Staff management (invite, edit, deactivate)
- [ ] Role assignment (manager, hostess, waiter, security)
- [ ] Staff schedule/roster

## Phase 5 — Activity Logs ⏳ Partially complete

- [x] `activity_logs` Firestore collection
- [x] Activity log service + hooks
- [ ] Create `operations_feed/` Firestore collection
- [ ] Activity viewer UI
- [ ] Audit trail for reservations, tables, staff actions

## Phase F — Security Hardening ✅ (rules authored + emulator-verified; deployment to live project pending; functions ⏸)

- [ ] Firestore security rules deployed to the live Firebase project (hardened rules in
      `.config/firebase/firestore.rules` — wired + emulator-verified via `npm run test:rules`; run
      `firebase deploy --only firestore:rules` + ship the matching app build together)
- [x] Firestore indexes deployed (18 composite indexes)
- [x] Auth custom claims Cloud Function ready — **⏸ requires Blaze plan**, deferred
- [x] Database layer complete (12 collections)
- [x] All ADRs resolved (ADR-007 through ADR-015)

## 🔴 Critical Gap — No Signup Flow

The app has **no way for users to self-register**. There's no signup page, no registration form, no onboarding flow.
Every user must be manually created in Firebase Console + Firestore.

This is not tracked in any current phase. It should be addressed before Phase 2/3/4 UI work.

---

## Permissions Matrix

The full permissions matrix defining role-based access control is at [`.ai/architecture/permissions-matrix.md`](../.ai/architecture/permissions-matrix.md). Consult it before implementing any feature that involves roles, access control, or visibility logic. Phase 2 enforcement shipped on 2026-09-28 — the operator-facing summary is [Phase 2 RBAC](phase-2-rbac-summary.md) and the deploy ordering is in [Roles & Permissions refactor](security/roles-refactor.md) §5.

New gated surfaces follow the same pattern: `PermissionGuard` on the route, `Can` around the control, a `gate` on the nav entry, and `can(resource, bit)` ANDed onto the Firestore write rule. Unauthorized controls are hidden, never disabled, and every gate fails closed.

---

## Role Hierarchy (for all phases)

```
super_admin            — Platform owner, global access across all venues
└── venue_owner         — Owns 1-4 venues, full access within their venues
    └── manager        — Manages daily operations for one specific venue
        ├── hostess    — Guest seating and table assignments (per venue)
        ├── waiter     — Serves tables (per venue)
        └── security   — Entry and capacity (per venue)
```

> A `venue_owner` switches between their venues via a venue selector. Staff are assigned to exactly one venue.

## Database Conventions (Firestore, for future use)

| Concept          | Convention                | Example                                                                                  |
|------------------|---------------------------|------------------------------------------------------------------------------------------|
| Collection names | `camelCase`               | `roles`, `permissions`, `floorMaps`, `guestProfiles` (legacy exception: `activity_logs`) |
| Document fields  | `camelCase`               | `assignedTableId`, `guestCount`, `organizationId`                                        |
| Required fields  | Always present            | `venueId` (scoping field), `createdAt`, `updatedAt`, `updatedBy`                         |
| Venue type field | Identifies venue category | `type: "nightclub" \| "restaurant" \| "catering" \| "bar" \| "lounge" \| "other"`        |
