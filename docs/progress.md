# Tabletune — Progress Tracker

> **Always up-to-date.** This file is updated by agents whenever work completes.
> Last updated: 2026-06-13 (Bounded canvas + drag-viewport conflict fix complete. Floor editor spec documented.)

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
| [ ]    | Table status transitions (free → reserved → confirmed → occupied → free) | Reservation-driven (ADR-009)                                    |              |
| [ ]    | Table overview grid (visual floor layout)                                |                                                                 |              |
| [ ]    | Table filtering and search                                               |                                                                 |              |
| [ ]    | Table management UI (create, edit, delete)                               |                                                                 |              |
| [ ]    | Tests for all new hooks/services/components                              | ≥90% coverage                                                   |              |
| [ ]    | Update `docs/pages/` with table management docs                          |                                                                 |              |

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
| [x]    | Create TableShape Konva components with status color coding                                | 4 statuses → 4 colors                                                  | 2026-06-13 ✅ |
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
The complete floor editor UI & functional specification is documented at `docs/architecture/floor-editor-spec.md`. This is the canonical reference for all floor editor implementation decisions.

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
