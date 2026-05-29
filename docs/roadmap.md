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

## Phase 2 — Tables ⏳ Next

- [ ] Table CRUD (create, read, update, delete)
- [ ] Table statuses (available, reserved, occupied, cleaning, maintenance)
- [ ] Table overview grid (visual floor layout)
- [ ] Table filtering and search
- [ ] Firestore integration for table data
- [ ] Service layer for table operations

## Phase 3 — Reservations ⏳ Not started

- [ ] Reservation creation flow
- [ ] Table assignment logic
- [ ] Status transitions (pending → confirmed → seated → completed / cancelled)
- [ ] Reservation calendar/timeline view
- [ ] Guest information management
- [ ] Firestore integration for reservation data

## Phase 4 — Staff ⏳ Not started

- [ ] Staff management (invite, edit, deactivate)
- [ ] Role assignment (manager, hostess, waiter, security)
- [ ] Permission-based views and actions
- [ ] Staff schedule/roster

## Phase 5 — Activity Logs ⏳ Not started

- [ ] `activity_logs` Firestore collection
- [ ] Log creation service
- [ ] Activity viewer UI
- [ ] Audit trail for reservations, tables, staff actions

---

## Role Hierarchy (for all phases)

```
super_admin          — Platform owner, global access across all clubs
└── club_owner       — Owns a nightclub, full access within their club
    └── manager      — Manages daily operations, reservations, staff
        ├── hostess  — Manages guest seating and table assignments
        ├── waiter   — Serves tables, updates order status
        └── security — Manages entry, capacity monitoring
```

## Database Conventions (Firestore, for future use)

| Concept | Convention | Example |
|---|---|---|
| Collection names | `snake_case` | `activity_logs`, `table_reservations` |
| Document fields | `camelCase` | `assignedTableId`, `guestCount` |
| Required fields | Always present | `clubId`, `createdAt`, `updatedAt`, `updatedBy` |
