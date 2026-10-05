# Tabletune — Progress Tracker

> **Always up-to-date.** This file is updated by agents whenever work completes.
> Last updated: 2026-09-20 (organization-scoped roles refactor + roles security rules)

---

## How This File Works

Each phase lists every task with a status checkbox. When an agent finishes a task, they mark it `[x]` and update the
date.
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

| Status | Task                                                                     | Notes                                                           | Completed    |
|--------|--------------------------------------------------------------------------|-----------------------------------------------------------------|--------------|
| [x]    | Create `organizations/` Firestore collection                             | Types + service + tests                                         | 2026-06-11 ✅ |
| [x]    | Create `venues/` Firestore collection                                    | Types + service + tests                                         | 2026-06-11 ✅ |
| [x]    | Create `tables/` Firestore collection                                    | Types + service + tests                                         | 2026-06-11 ✅ |
| [x]    | Create `floor_maps/` Firestore collection                                | Types + service + tests                                         | 2026-06-11 ✅ |
| [x]    | Firestore foundation (types, services, indexes, test infrastructure)     | Step 1 complete                                                 | 2026-06-11 ✅ |
| [x]    | TanStack Query hooks for table CRUD                                      | `useTables`, `useTable`, `useCreateTable`, etc.                 | 2026-06-11 ✅ |
| [x]    | TanStack Query hooks for venue sections                                  | `useVenueSections` (concept removed, no longer needed)          | 2026-06-11 ✅ |
| [x]    | Table service layer                                                      | Firebase abstraction for table operations (completed in Step 1) | 2026-06-11 ✅ |
| [x]    | Table status transitions (free → reserved → occupied → free) | Reservation-driven (ADR-009) — done at service level            | 2026-06-18 ✅ |
| [x]    | Table overview grid (visual floor layout)                                | TablesPage + EventAllTablesPage                                 | 2026-07-05 ✅ |
| [x]    | Table filtering and search                                               | Mobile full-width, desktop 300px search                         | 2026-07-05 ✅ |
| [x]    | CircularProgress loading across all operations pages                     | TablesPage, EventAllTablesPage, FloorMapsPage, EventsPage       | 2026-07-05 ✅ |
| [x]    | Table management UI (create, edit, delete)                               | UI-only — data layer complete                                   | 2026-07-06 ✅ |
| [x]    | Tests for all table hooks/services                                       | 1,662 total tests across 123 test files                         | 2026-07-05 ✅ |
| [x]    | Update `docs/pages/` with table management docs                          | Sticky headers doc updated                                      | 2026-07-06 ✅ |

### Floor Editor (full scope)

| Status | Task                                                                                       | Notes                                                                  | Completed    |
|--------|--------------------------------------------------------------------------------------------|------------------------------------------------------------------------|--------------|
| [x]    | Install react-konva + konva packages                                                       |                                                                        | 2026-06-11 ✅ |
| [x]    | Create Firestore collections (organizations, venues, tables, floor_maps)                   | 4 collections                                                          | 2026-06-11 ✅ |
| [x]    | TanStack Query hooks for floor maps + tables CRUD                                          | useFloorMaps, useTablesByMap, etc.                                     | 2026-06-11 ✅ |
| [ ]    | Create View Mode reservation popup (tap table → create reservation)                        | Click free table → reservation form; occupied table → details          |              |
| [ ]    | Create FloorEditorPage with viewport gate (≥1440px)                                        | useMediaQuery('(min-width:1440px)')                                    |              |
| [ ]    | Create Edit Mode (full canvas) and View Mode (read-only) structure                         | Two-mode architecture                                                  |              |
| [ ]    | Create FloorCanvas with react-konva Stage + Layers (Grid, Zones, Tables, Selection)        | Grid layer done (Step 3) — Zones/Tables/Selection remain               |              |
| [x]    | Create dot grid layer on react-konva Stage (Step 3)                                        | Grid bounded to 1200×800 room (~651 dots via single Shape)             | 2026-06-11 ✅ |
| [x]    | Create LibrarySidebar with table types (click to place)                                    | 180px sidebar, 4 table types with inline SVG previews                  | 2026-06-13 ✅ |
| [x]    | Create TableShape Konva components with status color coding                                | 3 statuses → 3 colors                                                  | 2026-06-13 ✅ |
| [x]    | Create drag-to-move with grid snap                                                         | snapToGrid utility, immediate Firestore persistence via useUpdateTable | 2026-06-13 ✅ |
| [x]    | Auto-create default floor map when none exists                                             | useAutoCreateFloorMap with StrictMode ref guard                        | 2026-06-13 ✅ |
| [ ]    | Create resize handles on selected tables                                                   | Corner handles for rect shapes                                         |              |
| [x]    | Create selection system (click, multi-select Ctrl+click, gold ring #d4a853)                | Gold selection ring                                                    | 2026-06-13 ✅ |
| [x]    | Create PropertiesPanel (label, capacity, shape, X, Y, W, H, rotation)                      | Full transform controls                                                | 2026-06-13 ✅ |
| [x]    | Create bounded canvas (1200×800 room, visible boundary, bounded panning)                   | Room constants in gridUtils, clampPanBounds, centering when zoomed out | 2026-06-13 ✅ |
| [x]    | Fix Stage drag conflicting with table drag (draggable toggle on drag)                      | Direct Konva mutation, onTableDragStart/onTableDragEnd signal chain    | 2026-06-13 ✅ |
| [ ]    | Create Zone overlays (BAR, STAGE, DANCE FLOOR, DJ)                                         | Colored dashed rectangles                                              |              |
| [ ]    | Create zoom controls (- / + / fit / mouse wheel)                                           | Zoom centered on cursor                                                |              |
| [ ]    | Create undo/redo stack (50 actions)                                                        | Local state only                                                       |              |
| [ ]    | Create keyboard shortcuts (Delete, Ctrl+Z/S, etc.)                                         | See spec §6                                                            |              |
| [ ]    | Create Save layout (batch write tables + map metadata)                                     | Ctrl+S, debounced                                                      |              |
| [ ]    | Create Publish map (set activeMap, deactivate others)                                      | Firestore transaction                                                  |              |
| [ ]    | Create Map selector dropdown + New Map creation                                            | Top bar, switch between maps                                           |              |
| [ ]    | Create mobile view mode (read-only canvas + table info popover)                            | Works on all screen sizes                                              |              |
| [ ]    | Create BlockedDialog for edit mode on small screens                                        | "Please use a larger screen"                                           |              |
| [ ]    | Create screen resize warning banner                                                        | Shows when resizing below 1440px while editing                         |              |
| [ ]    | Tests for all new components, hooks, and services                                          | ≥90% coverage                                                          |              |
| [ ]    | Update docs/pages/ with floor editor documentation                                         |                                                                        |              |
| [ ]    | Fix floor map lifecycle: Event page = View Mode only, floor maps created in Venue Settings | Create before Phase 3                                                  |              |

### Reference

The complete floor editor UI & functional specification is documented at `docs/architecture/floor-editor-spec.md`. This
is the canonical reference for all floor editor implementation decisions.

---

## Phase 3 — Reservations ✅ (data layer complete)

| Status | Task                                                                                    | Notes                              | Completed    |
|--------|-----------------------------------------------------------------------------------------|------------------------------------|--------------|
| [x]    | Create `events/` Firestore collection                                                   |                                    | 2026-06-18 ✅ |
| [x]    | Create `guest_profiles/` Firestore collection                                           |                                    | 2026-06-18 ✅ |
| [x]    | Create `reservations/` Firestore collection                                             |                                    | 2026-06-18 ✅ |
| [x]    | TanStack Query hooks for events                                                         | `useEvents`, `useEvent`, etc.      | 2026-06-18 ✅ |
| [x]    | TanStack Query hooks for guest profiles                                                 | Phone-based dedup (ADR-012)        | 2026-06-18 ✅ |
| [x]    | TanStack Query hooks for reservations                                                   |                                    | 2026-06-18 ✅ |
| [x]    | Reservation creation flow                                                               |                                    | 2026-06-18 ✅ |
| [x]    | Table assignment logic                                                                  |                                    | 2026-06-18 ✅ |
| [x]    | Status transitions (pending → confirmed → checked_in → completed / cancelled / no_show) |                                    | 2026-06-18 ✅ |
| [x]    | Guest information management                                                            | Staff-only (no guest self-service) | 2026-06-18 ✅ |
| [ ]    | Reservation calendar/timeline view                                                      | UI-only — remaining piece          |              |
| [x]    | Tests for all hooks/services                                                            | 1,662 total, ≥90% coverage         | 2026-07-05 ✅ |

---

## Phase 4 — Staff ⏳ In Progress

| Status | Task                                                    | Notes                                    | Completed    |
|--------|---------------------------------------------------------|------------------------------------------|--------------|
| [x]    | Create `users/` Firestore collection                    | Full profile + authorization data        | 2026-06-18 ✅ |
| [x]    | User service (`src/services/users.ts`)                  | CRUD + deactivate                        | 2026-06-18 ✅ |
| [x]    | User hooks (`src/hooks/users.hooks.ts`)                 | TanStack Query hooks                     | 2026-06-18 ✅ |
| [x]    | User service tests (`services/__tests__/users.test.ts`) | Created — 13 tests, all pass             | 2026-06-20 ✅ |
| [x]    | Create `roles/` + `permissions/` Firestore collections  | camelCase; 15-perm global catalog; defaults seeded per-org (Manager/Hostess/Staff) create-if-absent | 2026-08-17 ✅ |
| [x]    | Roles & Permissions page (`/admin/roles`)         | Full CRUD on org-scoped roles (incl. rename/re-permission of seeded defaults), read-only permission catalog, assigned-user delete guards | 2026-08-17 ✅ |
| [x]    | **Organization-scoped roles refactor**                    | Removed global `type:'system'` roles; org-owned role docs (`<orgId>:<kind>` defaults + custom); `venue_owner` = full role admin; orgId/type immutable; rules + service + queries + assignment isolated; migration script + rules tests | 2026-09-20 ✅ |
| [x]    | Roles Firestore rules (org isolation + venue_owner/manager CRUD) | `roles-rules.test.mjs` emulator suite + `roleIdIsOrgOwned` on users create/update + self-update roleId immutability — `npm run test:rules` green | 2026-09-20 ✅ |
| [ ]    | Design `event_staff/` collection                        | Staff assignment to events               |              |
| [ ]    | Expand Redux User type                                  | Add role, organizationId, venueId        |              |
| [x]    | **Phase 2 RBAC enforcement**                            | `usePermissionGate()` + `PermissionGuard` (routes) / `Can` (controls) / nav gating; six Firestore write-gate families rewritten to `can(resource, action)`; `resource-permissions-rules.test.mjs` added to `npm run test:rules`; Staff `activityLogs.view` flipped to ✅ | 2026-09-28 ✅ |
| [ ]    | Staff management (invite, edit, deactivate)             |                                          |              |
| [ ]    | Role assignment (manager, hostess, waiter, security)    |                                          |              |
| [ ]    | Staff schedule/roster                                   |                                          |              |

---

## Phase 5 — Activity ⏳ In Progress

| Status | Task                                                | Notes                              | Completed     |
|--------|-----------------------------------------------------|------------------------------------|---------------|
| [x]    | Create `activity_logs/` Firestore collection        | Append-only audit trail            | 2026-06-18 ✅ |
| [x]    | Activity log service + hooks                        | CRUD + `logActivity` helper        | 2026-06-18 ✅ |
| [ ]    | Create `operations_feed/` Firestore collection      | Live dashboard feed, ephemeral     |               |
| [ ]    | Activity viewer UI                                  |                                    |               |
| [ ]    | Live operations feed                                | Capacity alerts, staff focus items |               |
| [ ]    | Audit trail for reservations, tables, staff actions |                                    |               |
| [ ]    | Replace remaining `DB/` dummy data with Firestore   |                                    |               |
| [ ]    | Sunset `DB/` directory                              |                                    |               |

---

---

## UI Polish & Layout Consistency (2026-07-06)

| Status | Task                                            | Notes                                                                           | Completed     |
|--------|-------------------------------------------------|---------------------------------------------------------------------------------|---------------|
| [x]    | Sticky header pattern on TablesPage             | Header+tabs+Ssearch fixed, cards scroll (height: 100dvh flex layout)            | 2026-07-05 ✅ |
| [x]    | Sticky header pattern on EventsPage             | Header+tabs+filters fixed, cards scroll                                         | 2026-07-05 ✅ |
| [x]    | Sticky header pattern on FloorMapsPage          | Header+Add button fixed, content scroll                                         | 2026-07-05 ✅ |
| [x]    | Sticky header pattern on EventAllTablesPage     | Search+stats+title fixed, table cards only scroll                               | 2026-07-06 ✅ |
| [x]    | Sticky header+filters pattern on StaffPage      | Header+divider+filters fixed, cards/table scroll; burger hidden mobile          | 2026-07-06 ✅ |
| [x]    | Standard header on EventFloorPage               | Arrow+title+burger desktop, arrow+title mobile, divider, recenter button        | 2026-07-06 ✅ |
| [x]    | Standardized header font sizes across all pages | Unified `fontSize: {xs: '1.35rem', md: '1.75rem'}` on all page headers          | 2026-07-06 ✅ |
| [x]    | TablesPage header spacing aligned               | pt: {xs: 2, md: 3}, mb: 2 — matches EventAllTablesPage                          | 2026-07-06 ✅ |
| [x]    | Description text color muted to info tone       | Both TablesPage and EventAllTablesPage descriptions to `rgba(255,255,255,0.25)` | 2026-07-06 ✅ |
| [x]    | StaffPage divider constrained inside Container  | Not full-width, mb: 1.5 for spacing                                             | 2026-07-06 ✅ |
| [x]    | StaffPage burger icon removed on mobile         | `display: {xs: 'none', md: 'inline-flex'}`                                      | 2026-07-06 ✅ |

## Current Position

```
Phase 1 [✅] → Phase 2 [data ✅  UI ✅] → Phase 3 [data ✅  UI ✅] → Phase 4 [⏳] → Phase 5 [⏳] → Phase F [rules ⏸  functions ⏸]
                                                                                                          ↑
                                                                                                    You are here
```

**Key status**: All 12 Firestore collections exist. All services + hooks + tests written. Security rules are **wired and
emulator-verified** (`.config/firebase/firestore.rules` — deny-all root, org-scoped, P0/P1 pivots + org-scoped roles;
`npm run test:rules` green) but **not deployed** to the live project.
Roles & Permissions page ships full CRUD on **organization-scoped roles** (seeded defaults are per-org documents —
no global system roles) with Firestore-rule enforcement; in-app permission enforcement is still future
work.
Reservation management UI complete with form integration, table status sync, and guest management.
Remaining work is **UI-only** (floor editor full spec, activity feed) + the signup/onboarding
flow (not yet in any phase).

---

## Phase F — Security Hardening ✅ Complete (except Cloud Functions)

| Status | Task                                               | Notes                                                                                          | Completed    |
|--------|----------------------------------------------------|------------------------------------------------------------------------------------------------|--------------|
| [x]    | Deploy `firestore.rules` ready                     | Hardened rules authored in `.config/firebase/firestore.rules.backup.2` — **⏸ NOT deployed**; active file is permissive auth-only stub | 2026-06-19 ✅ |
| [x]    | Auth custom claims Cloud Function created          | `onDocumentWritten('users/{userId}')` in `.config/firebase/functions/` — **⏸ DEFERRED**        | 2026-06-19 ✅ |
| [x]    | Firestore indexes finalized                        | 18 composite indexes, zero missing                                                             | 2026-06-19 ✅ |
| [x]    | Firebase config restructured                       | `firestore.rules` + indexes moved to `.config/firebase/`                                       | 2026-06-19 ✅ |
| [x]    | Database layer complete                            | 12 production collections, all with types/services/hooks/rules/tests                           | 2026-06-19 ✅ |
| [x]    | Rules operator precedence bug fixed                | 17 rules had bare `                                                                            |              | isSuperAdmin()` — now wrapped in explicit `((checks) || isSuperAdmin())` | 2026-06-19 ✅ |
| [x]    | `hasVenueAccess()` implemented                     | New helper + applied to all 7 venue-scoped collections                                         | 2026-06-19 ✅ |
| [x]    | `getUserRole/getUserOrgId` migrated to token-first | Uses `request.auth.token.*` with get() fallback — eliminates 1-2 Firestore reads per rule eval | 2026-06-19 ✅ |
| [x]    | Guest dedup `findOrCreateGuest()` added            | Phone-based dedup at service + hook level, prevents duplicate guest profiles                   | 2026-06-19 ✅ |
| [x]    | Rules `hasAll` for reservations create fixed       | Added missing `eventId`, `guestId` to required-field validation                                | 2026-06-19 ✅ |

---

## Recent Changes (2026-09-20)

| Status | Task                                                                  | Notes                                                                                        | Completed    |
|--------|-----------------------------------------------------------------------|----------------------------------------------------------------------------------------------|--------------|
| [x]    | Organization-scoped roles refactor                                    | Global `type:'system'`/`organizationId:null` roles removed; every role is an org-owned doc (seeded defaults `roles/<orgId>:<kind>` + custom), independent per org; `AppUser.roleId` is the only assignment signal | 2026-09-20 ✅ |
| [x]    | venue_owner full role admin; manager create/edit-no-delete            | Rules + service + UI (`/admin/roles/org-1:manager/edit` fully editable); delete = venue_owner only | 2026-09-20 ✅ |
| [x]    | Roles Firestore rules block rewritten + `roleIdIsOrgOwned`            | Reads org-scoped; create venue_owner/manager + `type:'custom'`; orgId/type immutable on update; users create/update gate roleId (exists + same-org); self-update roleId immutable | 2026-09-20 ✅ |
| [x]    | Roles rules test suite                                                 | `scripts/rules-tests/roles-rules.test.mjs` (org isolation, CRUD matrix, immutability, roleId assignment) — `npm run test:rules` green | 2026-09-20 ✅ |
| [x]    | Roles migration script                                                 | `scripts/migrate-org-roles.mjs` — dry-run default; `--apply` seeds per-org defaults + rebinds `user.roleId`; `--delete-global` removes legacy system docs after reference-safety check | 2026-09-20 ✅ |
| [x]    | Role UI refresh                                                        | DEFAULT/CUSTOM badges + kind labels on RoleCard; stats split Default/Custom; Reset dialogs removed; name editable in all modes | 2026-09-20 ✅ |
| [x]    | P0 self-create pivot whitelist + P1 org-mate role enum (aside)        | `users` create self-pivot constrained; self-update pivot-immutable; org-mate create/update never super_admin — emulator-verified | 2026-09-20 ✅ |

| Status | Task                                                                  | Notes                                                                              | Completed    |
|--------|-----------------------------------------------------------------------|------------------------------------------------------------------------------------|--------------|
| [x]    | Table status simplification                                           | `TableStatus` reduced from 4 to 3 values; legacy `confirmed` → reserved fallback   | 2026-07-09 ✅ |
| [x]    | Status color update                                                   | free=gray `#969696`, reserved=blue `#3b82f6`, occupied=gold `#eab308`              | 2026-07-09 ✅ |
| [x]    | Event card desktop UI improvements                                    | Restructured layout: top row + bottom two rows, single-line title, bigger guest count, smaller category/status | 2026-07-09 ✅ |
| [x]    | Mobile drawer logout button responsive sizing                         | `minHeight: 34px` mobile / `30px` desktop, column stack on mobile                  | 2026-07-09 ✅ |
| [x]    | Reservation form prefill fix                                          | Edit prefill reads table status from table doc via `useTable`, falls back to legacy mapping | 2026-07-09 ✅ |
| [x]    | `createReservationWithTableAssignment` takes explicit `tableStatus` param | Typed as `ReservationTableAssignmentStatus`, blocks `free` status on create      | 2026-07-09 ✅ |
| [x]    | Reservation form Status dropdown uses `free/reserved/occupied`        | Matches 3-value `TableStatus` type                                                  | 2026-07-09 ✅ |
| [x]    | EventAllTablesPage stat card filters updated                          | No more `confirmed` stat — uses available/reserved/occupied/unavailable             | 2026-07-09 ✅ |

## Next Up — Highest Priority (build order)

```
 1. Signup/onboarding flow       ──  Unlocks self-service user registration
 2. Floor map creation UI ✓ (complete). Missing: integration inside Venue Settings (which is still a placeholder page)
 3. Staff management UI          ──  Phase 4 (invite, roles, deactivate)
 4. Real dashboard data          ──  Replace hardcoded DB/ with Firestore queries
 5. Activity + ops feed UI       ──  Phase 5 remaining pieces
 6. Floor editor full spec       ──  Remaining floor plan editor features
 7. Reservation calendar view    ──  Calendar/timeline view for reservations
```

**Signup flow is #1** because currently no one can self-register. Every user must be manually created in Firebase
Console + Firestore. Building signup creates the missing `users/{uid}` doc with role + orgId, which unblocks the entire
app.

> Note: Table management UI, Event scheduling UI, and reservation CRUD are now complete. Focus shifts to floor map creation from Venue Settings and staff management.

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
| ADR-014 | react-konva for Floor Plan Editor         | ✅ Resolved | `.ai/context/decisions.md` |
| ADR-015 | Floor Map Persistence Model               | ✅ Resolved | `.ai/context/decisions.md` |

---

## Agent Instructions

When you (the agent) complete a task:

1. Mark the checkbox as `[x]`
2. Add the completion date in the "Completed" column
3. Update "Last updated" at the top of this file
4. If you discovered follow-up tasks, add them to the appropriate phase

**Never remove tasks** — only mark them done. If a task is superseded, mark it done and add a note.
