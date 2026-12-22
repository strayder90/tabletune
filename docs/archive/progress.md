# Tabletune — Progress Tracker

> **Always up-to-date.** This file is updated by agents whenever work completes.
> Last updated: 2026-12-17 editor table selection no longer blinks red (static blue ring; red pulse kept on event floor); 2026-11-21 (full docs↔code audit; see [Documentation Audit](documentation-audit.md)); 2026-11-29 app-wide clear-search implementation and test recount; 2026-11-29 pagination implementation, audit-test remediation and post-remediation full-suite recount; 2026-11-29 table/reservation header and stat-card polish with full-suite recount; 2026-11-29 red selection highlight with full-suite recount; 2026-11-29 test/doc drift remediation with re-verified 231-file / 4505-test green suite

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

## Phase 2 — Tables ✅ Complete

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
| [x]    | Tests for all table hooks/services                                       | Table hook/service suites present; repo-wide 211 test files (2026-11-20) | 2026-07-05 ✅ |
| [x]    | Update `docs/pages/` with table management docs                          | Sticky headers doc updated                                      | 2026-07-06 ✅ |

### Floor Editor (full scope)

| Status | Task                                                                                       | Notes                                                                  | Completed    |
|--------|--------------------------------------------------------------------------------------------|------------------------------------------------------------------------|--------------|
| [x]    | Install react-konva + konva packages                                                       |                                                                        | 2026-06-11 ✅ |
| [x]    | Create Firestore collections (organizations, venues, tables, floor_maps)                   | 4 collections                                                          | 2026-06-11 ✅ |
| [x]    | TanStack Query hooks for floor maps + tables CRUD                                          | useFloorMaps, useTablesByMap, etc.                                     | 2026-06-11 ✅ |
| [x]    | Create View Mode reservation popup (tap table → create reservation)                        | `ReservationFormDialog`; `EventFloorPage` is view/manage (add/details/edit table routes) | 2026-11-20 ✅ |
| [x]    | Create FloorEditorPage + routed editor pages                                               | `FloorEditorPage` (event variant, not in `routes.tsx`); routed editors are `VenueFloorEditorPage` (`/floor-maps/floors/:floorMapId/edit`) and `EventFloorPage` (`/operations/events/:eventId/floors/:floorId`) | 2026-11-20 ✅ |
| [ ]    | Create FloorEditorPage viewport gate (≥1440px) + BlockedDialog + resize warning            | Only a mobile block at the `sm` breakpoint today; no 1440px gate, `BlockedDialog`, or resize banner |              |
| [x]    | Create Edit Mode (full canvas) and View Mode (read-only) structure                         | Two-mode architecture via the preview toggle                           | 2026-11-20 ✅ |
| [~]    | Create FloorCanvas with react-konva Stage + Layers (Grid, Zones, Tables, Selection)        | Grid + Table layers and selection ring done; Zones layer missing       | 2026-11-20   |
| [x]    | Create dot grid layer on react-konva Stage (Step 3)                                        | Grid bounded to 1200×800 room (~651 dots via single Shape)             | 2026-06-11 ✅ |
| [x]    | Create LibrarySidebar with table types (click to place)                                    | 180px sidebar, 4 table types with inline SVG previews; click-to-place only (no drag-from-sidebar) | 2026-06-13 ✅ |
| [x]    | Create TableShape Konva components with status color coding                                | 3 statuses → 3 colors                                                  | 2026-06-13 ✅ |
| [x]    | Create drag-to-move with grid snap                                                         | snapToGrid utility, immediate Firestore persistence via useUpdateTable | 2026-06-13 ✅ |
| [~]    | Auto-create default floor map when none exists                                             | `useAutoCreateFloorMap` exists but its create write is commented out — auto-create is disabled; maps are created from `/floor-maps` | 2026-11-20   |
| [ ]    | Create resize handles on selected tables                                                   | Corner handles for rect shapes                                         |              |
| [~]    | Create selection system (click, multi-select Ctrl+click, gold ring #d4a853)                | Single selection + gold ring done; Ctrl+click multi-select missing     | 2026-11-20   |
| [x]    | Create PropertiesPanel (label, capacity, shape, X, Y, W, H)                                | Transform controls; `rotation` is rendered by `TableShape` but has no panel control (see Rotation UI) | 2026-06-13 ✅ |
| [x]    | Create bounded canvas (1200×800 room, visible boundary, bounded panning)                   | Room constants in gridUtils, clampPanBounds, centering when zoomed out | 2026-06-13 ✅ |
| [x]    | Fix Stage drag conflicting with table drag (draggable toggle on drag)                      | Direct Konva mutation, onTableDragStart/onTableDragEnd signal chain    | 2026-06-13 ✅ |
| [ ]    | Create Zone overlays (BAR, STAGE, DANCE FLOOR, DJ)                                         | Colored dashed rectangles                                              |              |
| [x]    | Create zoom controls (- / + / fit / mouse wheel)                                           | Top toolbar zoom out/in/fit + wheel zoom via `useCanvasZoom`           | 2026-11-20 ✅ |
| [ ]    | Create undo/redo stack (50 actions)                                                        | Top-bar Undo/Redo buttons exist but are disabled                       |              |
| [~]    | Create keyboard shortcuts (Delete, Ctrl+Z/S, etc.)                                         | Escape exits preview only; Delete / Ctrl+Z / Ctrl+S missing             | 2026-11-20   |
| [~]    | Create Save layout (batch write tables + map metadata)                                     | Save invalidates queries and flips the Saved/Saving/Unsaved indicator; no batch write | 2026-11-20   |
| [~]    | Create Publish map (set activeMap, deactivate others)                                      | Activate/Deactivate on `/floor-maps` toggles the target map's `activeMap`; no cross-map deactivate transaction | 2026-11-20   |
| [~]    | Create Map selector dropdown + New Map creation                                            | New Map creation exists on `/floor-maps`; no in-editor map selector    | 2026-11-20   |
| [ ]    | Create rotation UI                                                                         | `TableShape` renders `rotation`; no rotation control in `PropertiesPanel` |              |
| [ ]    | Create copy/paste + context menu                                                           |                                                                        |              |
| [ ]    | Create import/export layout                                                                | Top-bar Import/Export buttons exist but are disabled                    |              |
| [ ]    | Create mobile view mode (read-only canvas + table info popover)                            | Editor blocks below `sm`; no dedicated mobile read-only canvas/info popover |              |
| [ ]    | Create BlockedDialog for edit mode on small screens                                        | "Please use a larger screen"                                           |              |
| [ ]    | Create screen resize warning banner                                                        | Shows when resizing below 1440px while editing                         |              |
| [ ]    | Create seating/venue-feature elements                                                      | LibrarySidebar lists Basic Shapes + Venue Features as locked "coming soon" placeholders |              |
| [ ]    | Create layer management / grouping / templates                                             | No layer panel, grouping, or template management                       |              |
| [x]    | Tests for floor editor components, hooks, and utils                                        | 22 suites under `src/modules/floorEditor/__tests__`                     | 2026-11-20 ✅ |
| [x]    | Update docs/pages/ with floor editor documentation                                         | `floor-canvas`, `floor-editor-topbar`, `floor-editor-statusbar`, `floor-editor-properties-panel` | 2026-11-20 ✅ |
| [~]    | Fix floor map lifecycle: Event page = view/manage, floor maps created in Venue Settings    | Event page is view/manage; maps are created on `/floor-maps`; Venue Settings hosting is missing | 2026-11-20   |

### Reference

The complete floor editor UI & functional specification is documented at `docs/architecture/floor-editor-spec.md`. This
is the canonical reference for all floor editor implementation decisions.

---

## Phase 3 — Reservations ✅ Complete (calendar/timeline view pending)

| Status | Task                                                                                    | Notes                              | Completed    |
|--------|-----------------------------------------------------------------------------------------|------------------------------------|--------------|
| [x]    | Create `events/` Firestore collection                                                   |                                    | 2026-06-18 ✅ |
| [x]    | Create `guestProfiles/` Firestore collection                                           |                                    | 2026-06-18 ✅ |
| [x]    | Create `reservations/` Firestore collection                                             |                                    | 2026-06-18 ✅ |
| [x]    | TanStack Query hooks for events                                                         | `useEvents`, `useEvent`, etc.      | 2026-06-18 ✅ |
| [x]    | TanStack Query hooks for guest profiles                                                 | Phone-based dedup (ADR-012)        | 2026-06-18 ✅ |
| [x]    | TanStack Query hooks for reservations                                                   |                                    | 2026-06-18 ✅ |
| [x]    | Reservation creation flow                                                               |                                    | 2026-06-18 ✅ |
| [x]    | Table assignment logic                                                                  |                                    | 2026-06-18 ✅ |
| [x]    | Status transitions (pending → confirmed → checked_in → completed / cancelled / no_show) |                                    | 2026-06-18 ✅ |
| [x]    | Guest information management                                                            | Staff-only (no guest self-service) | 2026-06-18 ✅ |
| [ ]    | Reservation calendar/timeline view                                                      | UI-only — remaining piece          |              |
| [x]    | Tests for all hooks/services                                                            | Reservation hook/service suites present | 2026-07-05 ✅ |

---

## Phase 4 — Staff ⏳ Mostly complete

| Status | Task                                                    | Notes                                    | Completed    |
|--------|---------------------------------------------------------|------------------------------------------|--------------|
| [x]    | Create `users/` Firestore collection                    | Full profile + authorization data        | 2026-06-18 ✅ |
| [x]    | User service (`src/services/users.ts`)                  | CRUD + deactivate                        | 2026-06-18 ✅ |
| [x]    | User hooks (`src/hooks/users.hooks.ts`)                 | TanStack Query hooks                     | 2026-06-18 ✅ |
| [x]    | User service tests (`services/__tests__/users.test.ts`) | Test suite present                       | 2026-06-20 ✅ |
| [x]    | Create `roles/` + `permissions/` Firestore collections  | camelCase; 15-perm global catalog; defaults seeded per-org (Manager/Hostess/Staff) create-if-absent | 2026-08-17 ✅ |
| [x]    | Roles & Permissions page (`/admin/roles`)         | Full CRUD on org-scoped roles (incl. rename/re-permission of seeded defaults), read-only permission catalog, assigned-user delete guards | 2026-08-17 ✅ |
| [x]    | **Organization-scoped roles refactor**                    | Removed global `type:'system'` roles; org-owned role docs (`<orgId>:<kind>` defaults + custom); `venue_owner` = full role admin; orgId/type immutable; rules + service + queries + assignment isolated; migration script + rules tests | 2026-09-20 ✅ |
| [x]    | Roles Firestore rules (org isolation + venue_owner/manager CRUD) | `roles-rules.test.mjs` emulator suite + `roleIdIsOrgOwned` on users create/update + self-update roleId immutability — `npm run test:rules` green | 2026-09-20 ✅ |
| [ ]    | Design `event_staff/` collection                        | Staff assignment to events               |              |
| [ ]    | Expand Redux User type                                  | Add role, organizationId, venueId        |              |
| [x]    | **Phase 2 RBAC enforcement**                            | `usePermissionGate()` + `PermissionGuard` (routes) / `Can` (controls) / nav gating; six Firestore write-gate families rewritten to `can(resource, action)`; `resource-permissions-rules.test.mjs` added to `npm run test:rules`; Staff `activityLogs.view` flipped to ✅ | 2026-09-28 ✅ |
| [x]    | Staff management (invite, edit, deactivate)             | `StaffPage` full CRUD: create via Firebase Auth account + `users/{uid}` doc (session-preserving Identity Toolkit sign-up), edit, delete, search, role/venue filters, details modal, active toggle; 8 test suites under `src/modules/staff` | 2026-11-20 ✅ |
| [x]    | Role assignment                                         | Simplified vocabulary `venue_owner \| manager \| hostess \| staff`; staff hold one or more `venueIds`; role docs are org-scoped | 2026-11-20 ✅ |
| [ ]    | Staff schedule/roster                                   |                                          |              |

---

## Phase 5 — Activity ⏳ Data layer complete, UI/wiring open

| Status | Task                                                | Notes                              | Completed     |
|--------|-----------------------------------------------------|------------------------------------|---------------|
| [x]    | Create `activity_logs/` Firestore collection        | Append-only audit trail            | 2026-06-18 ✅ |
| [x]    | Activity log service + hooks                        | Reads + create/delete helpers + `logActivity` | 2026-06-18 ✅ |
| [ ]    | Create `operations_feed/` Firestore collection      | Live dashboard feed, ephemeral     |               |
| [ ]    | Activity viewer UI                                  | No dedicated log viewer route exists; the dashboard has a derived `RecentActivityCard`, not an `activity_logs` viewer |               |
| [ ]    | Live operations feed                                | Capacity alerts, staff focus items |               |
| [ ]    | Audit trail for reservations, tables, staff actions | `logActivity()` has zero production call sites — not wired |               |
| [x]    | Replace remaining `DB/` dummy data with Firestore   | Dashboard reads Firestore via TanStack Query; no `DB/` imports remain | 2026-11-20 ✅ |
| [x]    | Sunset `DB/` directory                              | Directory absent from the repo     | 2026-11-20 ✅ |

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
Phase 1 [✅] → Phase 2 [✅] → Phase 3 [✅ calendar ⏳] → Phase 4 [⏳ 3 open] → Phase 5 [data ✅  UI ⏳] → Phase F [rules ✅ verified / ⏸ live deploy; functions ⏸]
                                                                                                                        ↑
                                                                                                                  You are here
```

**Key status**: All 12 Firestore collections exist with services, hooks, and tests (231 `*.test.ts(x)` files under `src/`
and 235 files under `src/**/__tests__/`, incl. 4 non-test helpers, recounted 2026-11-29 after the app-wide clear-search
helper suite and pagination tests (no new test file); previously 230/234 on 2026-11-28; no passing-test count claimed
here). The permission catalog seed is idempotent — existing docs are never overwritten
and stale ids are pruned only by migration scripts (2026-10-28). Security rules are **authored, wired, and emulator-verified**
(`.config/firebase/firestore.rules`, `npm run test:rules`, 4 suites) but **not deployed** to the live project. Cloud
Functions source exists at `.config/firebase/functions/src/index.ts`; deferred (Blaze plan).
**Settings MVP shipped 2026-10-18** — Account / Security / General sub-pages + hub; 8 non-destination cards parked.
Canonical tracker: `docs/settingsProgress.md`. Dashboard gained `activityLogs.view` + `floorPreview.view` capability
gating (2026-10-26). Analytics & Reports (`/analytics`) shipped 2026-11-21 with a new `analytics.view` capability
(manager-only by default) and a gated drawer entry; it derives all figures in memory from existing reads.
Staff management (create/edit/delete/search/filters/details/active toggle) and role assignment are complete with the
`venue_owner | manager | hostess | staff` vocabulary. Phase 4 remains open only on `event_staff/`, the Redux `User`
expansion, and staff schedule/roster.
Floor maps have create/edit/delete + activate/deactivate and the editor covers the canvas, table shapes/status colors,
drag-snap, properties, library, zoom, floor settings, and preview. Remaining editor work is listed in the table above.
Phase 5 has the data layer only: `activity_logs` service/hooks/tests exist, but there is no dedicated log viewer route,
`operations_feed/`, and `logActivity()` is not called from production code. The dashboard's `RecentActivityCard` is a
derived reservations timeline, not an audit-log viewer. The reservation calendar/timeline view is still missing.
Signup/self-registration remains the top gap.

---

## Phase F — Security Hardening ⏳ Rules authored + emulator-verified; live deploy pending; functions deferred

| Status | Task                                               | Notes                                                                                          | Completed    |
|--------|----------------------------------------------------|------------------------------------------------------------------------------------------------|--------------|
| [x]    | Harden + emulator-verify `firestore.rules`         | Authored in `.config/firebase/firestore.rules`, wired in `firebase.json`; `npm run test:rules` green (4 suites) | 2026-06-19 ✅ |
| [ ]    | Deploy hardened rules to the live Firebase project | Run `node scripts/migrate-role-bitmasks.mjs` (dry-run then `--apply`), then `firebase deploy --only firestore:rules` with the matching app build |              |
| [x]    | Auth custom claims Cloud Function created          | Source exists at `.config/firebase/functions/src/index.ts` — **⏸ DEFERRED** (Blaze plan)        | 2026-06-19 ✅ |
| [x]    | Firestore indexes finalized                        | 32 composite indexes in `.config/firebase/firestore.indexes.json`                              | 2026-11-21 ✅ |
| [x]    | Firebase config restructured                       | `firestore.rules` + indexes moved to `.config/firebase/`                                       | 2026-06-19 ✅ |
| [x]    | Database layer complete                            | 12 production collections, all with types/services/hooks/rules/tests                           | 2026-06-19 ✅ |
| [x]    | Rules operator precedence bug fixed                | 17 rules had bare `\|\| isSuperAdmin()` — now wrapped as `((checks) \|\| isSuperAdmin())` | 2026-06-19 ✅ |
| [ ]    | `hasVenueAccess()` helper — NOT implemented        | No such helper in `.config/firebase/firestore.rules`; venue scoping is done per-collection via `get(.../users/$(request.auth.uid))` lookups. Claim removed 2026-11-21 | — ❌ never shipped |
| [ ]    | `getUserRole`/`getUserOrgId` token-first — NOT implemented | Rules use `get(.../users/$(request.auth.uid))` only — there is no `request.auth.token.*`, so the 1–2 reads per rule-eval saving was never shipped. Claim removed 2026-11-21 | — ❌ never shipped |
| [x]    | Guest dedup `findOrCreateGuest()` added            | Phone-based dedup at service + hook level, prevents duplicate guest profiles                   | 2026-06-19 ✅ |
| [x]    | Rules `hasAll` for reservations create fixed       | Added missing `eventId`, `guestId` to required-field validation                                | 2026-06-19 ✅ |

---

## Recent Changes (2026-11-29)

| Status | Task                                        | Notes                                                                                                                                                                                                                                   | Completed    |
|--------|---------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|
| [x]    | App-wide clear-search affordance             | One shared `renderClearSearchAdornment` helper wired through existing `slotProps.input.endAdornment` at eight source locations / nine mounted instances (Events, Tables ×2, EventAllTables, StaffFilters ×2 mounts, Roles, permission catalog, analytics Team performance). Strict `value !== ''`, whitespace non-empty, clears to `''`; no field/control count, test id, placeholder, label, predicate, or responsive display rule changed. Post-remediation full-suite reruns, including reservations pagination, verified 231 test files / 4505 passing tests (2026-11-29; 23 Staff/event-table pagination and remediation tests plus 18 reservations pagination tests; no new test file). | 2026-11-29 ✅ |
| [x]    | Pagination for Staff and event tables        | `/admin/staff` and the `/operations/tables/events/:eventId/manage` Table List tab now show 10 users/cards per page with a centered labeled control; header counts, filters, sort, floor plan, routes, queries, and responsive card/table layouts are unchanged. Post-remediation full suite verified 231 test files / 4505 passing tests (2026-11-29; 23 added pagination tests plus 18 reservations pagination tests, no new test file). | 2026-11-29 ✅ |
| [x]    | Pagination for `/operations/reservations`     | The Reservations page now shows 10 mobile `ReservationCard`s or desktop `ReservationTable` rows per page with a centered, labeled `Reservation pagination` control; search typing/clear, status-card picks and event picks return to page 1, while detail lookups, stats and filters still use the full result set. Full suite verified 231 test files / 4505 passing tests (2026-11-29; 18 added reservations pagination tests, no new test file). | 2026-11-29 ✅ |
| [x]    | Reservations stat-card reorder + Pending default | `/operations/reservations` top cards now read `Pending` → `Waiting` → `CHECKED` → `Total` (Total last/rightmost) with `Pending` selected on load (`'upcoming'`); the first list is pending-family only, all four counts stay full-set, search still spans every status, and pagination/detail lookup are unchanged. Direct detail URLs for non-pending bookings are an accepted first-load limitation. Three existing suites updated; no new test file, so 231 test files / 4505 passing tests remain unchanged. | 2026-11-29 ✅ |
| [x]    | Table/reservation header and stat-card polish       | `EventAllTablesPage` stat cards now read `Reserved` → `Available` → `Occupied` → `Total` with `Reserved` selected first; the `All Tables (N)`/sort row and Floor Plan zoom pill are removed, and Re-center moves into the ready/loading headers; `EventFloorPage` concurrently adopts the same subtitle and header spacing. `ReservationFloorPlanPage` drops the Reserved/Occupied legend and zoom toolbar; both Re-center buttons use `aria-label='recenter floor map'` → `fitToScreen()`, with wheel/touch canvas gestures unchanged. Full suite verified 231 test files / 4505 passing tests (2026-11-29; no new test file). | 2026-11-29 ✅ |
| [x]    | Floor highlight and chrome polish        | `TableShape` now draws a static high-contrast red ring (`#F87171`) plus a body-matching overlay pulsing from opacity 0.2 to 0.6; `AssignTablePage` drops its legend/zoom toolbar for one header recenter button, and the `EventAllTablesPage` view switch hides below `sm`. Status colors, properties-panel swatches, selection/navigation and canvas gestures are unchanged. Existing suites updated; no new test file, so the full suite remains 231 test files / 4505 passing tests (2026-11-29). | 2026-11-29 ✅ |
| [x]    | Stop red blinking on editor table selection | `TableShape` now splits selection by mode: the venue editor (`previewMode=false`) renders a static, non-red primary-blue ring (`#5B8CFF`) with no body overlay and no `Konva.Tween`, so clicking a table never blinks red. The event-floor operational surfaces (`previewMode=true` + `tableClickable=true`: `EventFloorPage`, `EventAllTablesPage`, `ReservationFloorPlanPage`) keep the red ring and pulsing overlay unchanged. `isSelected` → `PropertiesPanel` semantics, drag/preview behavior and `onTableClick` are intact. `TableShape` tests rewritten for the two modes; architecture spec, floor-canvas page doc, feature hub and this tracker updated. | 2026-12-17 ✅ |

## Recent Changes (2026-11-21)

| Status | Task                                                           | Notes                                                                                                          | Completed    |
|--------|----------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|--------------|
| [x]    | Analytics & Reports dashboard (`/analytics`)                    | Gated on `analytics.view`; drawer entry replaces the "Reports Dashboard — Coming soon" placeholder; no new collection/index/aggregate | 2026-11-21 ✅ |
| [x]    | Permission catalog growth 11 → 12 docs (29 → 30 actions)       | `analytics.view` added to `roleCatalog.ts`, `CapabilityKey`, and the role-bitmask migration (manager-only default) | 2026-11-21 ✅ |

## Recent Changes (2026-10-18 → 2026-10-28)

| Status | Task                                                           | Notes                                                                                                          | Completed    |
|--------|----------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|--------------|
| [x]    | Settings MVP — Account / Security / General                    | Hub + three self-service sub-routes, auth-service account mutations, stored-only preferences; 8 cards parked    | 2026-10-18 ✅ |
| [x]    | Dashboard capability gating                                    | `activityLogs.view` + `floorPreview.view` added to the dashboard gate; see `docs/phase-2-rbac-summary.md`        | 2026-10-26 ✅ |
| [x]    | Permissions seed fix                                           | `ensurePermissions()` never overwrites existing docs; stale ids left to migration scripts (`src/services/permissions.ts`) | 2026-10-28 ✅ |
| [x]    | Docs reconciled with code                                      | Phase trackers, route/module tables, activity-log page, testing gaps, known issues, repo intelligence           | 2026-11-20 ✅ |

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
 1. Signup/onboarding flow       ──  Unlocks self-service user registration (`registerUser()` has no UI caller)
 2. Activity + ops feed UI       ──  Phase 5: wire `logActivity()`, then build viewer + `operations_feed/`
 3. Settings closeout            ──  Re-enable Venue + Team & Access cards, forgot-password link (L18 policy still open)
 4. Deploy hardened rules        ──  Run bitmask migration, then `firebase deploy --only firestore:rules`
 5. Floor editor full spec       ──  Remaining floor plan editor features (viewport gate, zones, undo/redo, …)
 6. Reservation calendar view    ──  Calendar/timeline view for reservations
 7. Event staff + roster         ──  `event_staff/` collection and staff schedule
 8. Redux `User` expansion       ──  Role/org/venue fields (currently only `uid/email/name`)
```

**Signup flow is #1** because `registerUser()` has no UI caller: self-registration is unavailable. Today accounts are
created by staff at `/admin/staff` (Firebase Auth + `users/{uid}` doc) or manually in Firebase Console + Firestore.
A real signup page/route would create the identity doc itself and unblock the owner onboarding ladder.

> Note: Table management, event scheduling, reservation CRUD, staff management and floor map creation are complete.
> The floor-map table still lacks a home inside Venue Settings (that page is still a placeholder).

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
