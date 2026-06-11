# Tabletune — Progress Tracker

> **Always up-to-date.** This file is updated by agents whenever work completes.
> Last updated: 2026-06-11

---

## How This File Works

Each phase lists every task with a status checkbox. When an agent finishes a task, they mark it `[x]` and update the date.
Tasks are grouped by phase and ordered by dependency (build the foundation before the features).

**Status legend:** `[ ]` = pending, `[x]` = done, `[~]` = in progress

---

## Phase 1 — Foundation ✅ Complete

| Status | Task                                                | Notes                                               | Completed |
|--------|-----------------------------------------------------|-----------------------------------------------------|-----------|
| [x]    | Firebase project setup and configuration            |                                                     | ✅         |
| [x]    | Firebase Authentication (email/password)            |                                                     | ✅         |
| [x]    | Redux Toolkit store with auth slice                 |                                                     | ✅         |
| [x]    | Redux Persist (localStorage)                        |                                                     | ✅         |
| [x]    | Route guards (AuthorizationGuard)                   |                                                     | ✅         |
| [x]    | Auth state bootstrap (AuthStateBootstrap)           |                                                     | ✅         |
| [x]    | MUI 9 dark theme system                             |                                                     | ✅         |
| [x]    | Login page (AuthorizationPage)                      |                                                     | ✅         |
| [x]    | Dashboard page (placeholder data)                   |                                                     | ✅         |
| [x]    | Event Floor View (placeholder route)                |                                                     | ✅         |
| [x]    | Test infrastructure (Vitest, RTL, coverage at 90%+) |                                                     | ✅         |
| [x]    | Firestore Data Model — decisions resolved           | ADR-007 → ADR-013                                   | ✅         |
| [x]    | Firestore Data Model — schema documented            | `docs/architecture/firestore-data-model.md`         | ✅         |
| [x]    | Firestore Data Model — diagram created              | `docs/architecture/firestore-data-model-diagram.md` | ✅         |

---

## Phase 2 — Tables ⏳ Next

| Status | Task                                                                     | Notes                                           | Completed |
|--------|--------------------------------------------------------------------------|-------------------------------------------------|-----------|
| [ ]    | Create `organizations/` Firestore collection                             |                                                 |           |
| [ ]    | Create `venues/` Firestore collection                                    |                                                 |           |
| [ ]    | Create `venue_sections/` Firestore collection                            |                                                 |           |
| [ ]    | Create `tables/` Firestore collection                                    |                                                 |           |
| [ ]    | TanStack Query hooks for table CRUD                                      | `useTables`, `useTable`, `useCreateTable`, etc. |           |
| [ ]    | TanStack Query hooks for venue sections                                  | `useVenueSections`                              |           |
| [ ]    | Table service layer                                                      | Firebase abstraction for table operations       |           |
| [ ]    | Table status transitions (free → reserved → confirmed → occupied → free) | Reservation-driven (ADR-009)                    |           |
| [ ]    | Table overview grid (visual floor layout)                                |                                                 |           |
| [ ]    | Table filtering and search                                               |                                                 |           |
| [ ]    | Table management UI (create, edit, delete)                               |                                                 |           |
| [ ]    | Tests for all new hooks/services/components                              | ≥90% coverage                                   |           |
| [ ]    | Update `docs/pages/` with table management docs                          |                                                 |           |

---

## Phase 3 — Reservations

| Status | Task                                                                                    | Notes                              | Completed |
|--------|-----------------------------------------------------------------------------------------|------------------------------------|-----------|
| [ ]    | Create `events/` Firestore collection                                                   |                                    |           |
| [ ]    | Create `guest_profiles/` Firestore collection                                           |                                    |           |
| [ ]    | Create `reservations/` Firestore collection                                             |                                    |           |
| [ ]    | TanStack Query hooks for events                                                         | `useEvents`, `useEvent`, etc.      |           |
| [ ]    | TanStack Query hooks for guest profiles                                                 | Phone-based dedup (ADR-012)        |           |
| [ ]    | TanStack Query hooks for reservations                                                   |                                    |           |
| [ ]    | Reservation creation flow                                                               |                                    |           |
| [ ]    | Table assignment logic                                                                  |                                    |           |
| [ ]    | Status transitions (pending → confirmed → checked_in → completed / cancelled / no_show) |                                    |           |
| [ ]    | Guest information management                                                            | Staff-only (no guest self-service) |           |
| [ ]    | Reservation calendar/timeline view                                                      |                                    |           |
| [ ]    | Tests for all new hooks/services/components                                             | ≥90% coverage                      |           |

---

## Phase 4 — Staff

| Status | Task                                                 | Notes                                    | Completed |
|--------|------------------------------------------------------|------------------------------------------|-----------|
| [ ]    | Create `users/` Firestore collection                 | Full profile + authorization data        |           |
| [ ]    | Design `event_staff/` collection                     | Staff assignment to events               |           |
| [ ]    | Expand Redux User type                               | Add role, organizationId, venueId        |           |
| [ ]    | Build role-based UI                                  | Hide/show actions per permissions matrix |           |
| [ ]    | Staff management (invite, edit, deactivate)          |                                          |           |
| [ ]    | Role assignment (manager, hostess, waiter, security) |                                          |           |
| [ ]    | Staff schedule/roster                                |                                          |           |
| [ ]    | Tests for all new hooks/services/components          | ≥90% coverage                            |           |

---

## Phase 5 — Activity

| Status | Task                                                | Notes                              | Completed |
|--------|-----------------------------------------------------|------------------------------------|-----------|
| [ ]    | Create `activity_logs/` Firestore collection        | Append-only audit trail            |           |
| [ ]    | Create `operations_feed/` Firestore collection      | Live dashboard feed, ephemeral     |           |
| [ ]    | Log creation service                                | Automatic logging on key actions   |           |
| [ ]    | Activity viewer UI                                  |                                    |           |
| [ ]    | Live operations feed                                | Capacity alerts, staff focus items |           |
| [ ]    | Audit trail for reservations, tables, staff actions |                                    |           |
| [ ]    | Replace remaining `DB/` dummy data with Firestore   |                                    |           |
| [ ]    | Sunset `DB/` directory                              |                                    |           |
| [ ]    | Tests for all new hooks/services/components         | ≥90% coverage                      |           |

---

## ADR Log (Architectural Decisions)

| #       | Decision                                  | Status     | File                       |
|---------|-------------------------------------------|------------|----------------------------|
| ADR-007 | Manual Organization Onboarding            | ✅ Resolved | `.ai/context/decisions.md` |
| ADR-008 | Events as a Firestore Collection          | ✅ Resolved | `.ai/context/decisions.md` |
| ADR-009 | Reservation-Driven Table Status           | ✅ Resolved | `.ai/context/decisions.md` |
| ADR-010 | Separate Activity Log and Operations Feed | ✅ Resolved | `.ai/context/decisions.md` |
| ADR-011 | Reservation `eventId` as Single Field     | ✅ Resolved | `.ai/context/decisions.md` |
| ADR-012 | Guest Profile Auto-Dedup by Phone         | ✅ Resolved | `.ai/context/decisions.md` |
| ADR-013 | Event Status Values                       | ✅ Resolved | `.ai/context/decisions.md` |

---

## Agent Instructions

When you (the agent) complete a task:
1. Mark the checkbox as `[x]`
2. Add the completion date in the "Completed" column
3. Update "Last updated" at the top of this file
4. If you discovered follow-up tasks, add them to the appropriate phase

**Never remove tasks** — only mark them done. If a task is superseded, mark it done and add a note.
