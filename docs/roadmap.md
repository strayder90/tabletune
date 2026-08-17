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
- [x] Create `roles/` + `permissions/` Firestore collections (camelCase) — global 15-permission catalog; 4 system roles
      seeded data-driven from `SYSTEM_ROLE_CATALOG`, create-if-absent (never overwritten)
- [x] Roles & Permissions page (`/admin/permissions`) — custom role CRUD, system role reset to defaults, read-only
      permission catalog, assigned-user delete guards. **Definitions only — no in-app or Firestore-rule enforcement.**
- [ ] Design `event_staff/` collection
- [ ] Expand Redux User type (add role, organizationId, venueId)
- [ ] Build role-based UI — hide/show actions per permissions matrix (definitions are managed on `/admin/permissions`;
      in-app enforcement still future)
- [ ] Staff management (invite, edit, deactivate)
- [ ] Role assignment (manager, hostess, waiter, security)
- [ ] Staff schedule/roster

## Phase 5 — Activity Logs ⏳ Partially complete

- [x] `activity_logs` Firestore collection
- [x] Activity log service + hooks
- [ ] Create `operations_feed/` Firestore collection
- [ ] Activity viewer UI
- [ ] Audit trail for reservations, tables, staff actions

## Phase F — Security Hardening ✅ (indexes deployed; rules authored, deployment pending; functions ⏸)

- [ ] Firestore security rules deployed (hardened rules in `.config/firebase/firestore.rules.backup.2`; active file is permissive auth-only stub)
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

The full permissions matrix defining role-based access control is at [`.ai/architecture/permissions-matrix.md`](../.ai/architecture/permissions-matrix.md). Consult it before implementing any feature that involves roles, access control, or visibility logic.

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

| Concept          | Convention                | Example                                                                           |
|------------------|---------------------------|-----------------------------------------------------------------------------------|
| Collection names | `camelCase`               | `roles`, `permissions`, `floorMaps`, `guestProfiles` (legacy exception: `activity_logs`) |
| Document fields  | `camelCase`               | `assignedTableId`, `guestCount`, `organizationId`                                 |
| Required fields  | Always present            | `venueId` (scoping field), `createdAt`, `updatedAt`, `updatedBy`                  |
| Venue type field | Identifies venue category | `type: "nightclub" \| "restaurant" \| "catering" \| "bar" \| "lounge" \| "other"` |
