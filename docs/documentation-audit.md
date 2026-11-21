# Documentation Audit — 2026-11-21

> Scope: full `docs/` tree compared against the current codebase. Docs-only changes; no source, rules, config, or test
> files were modified by this audit.

## 1. Scope and Method

| Item | Measured before edits |
|------|----------------------:|
| Markdown docs | 55 |
| Documentation lines | ~19,650 |
| Source files | 503 |
| Test files | 211 |
| Status markers (`[ ]`, `[~]`, `⏳`, `❌`, `TODO`, `pending`) | 302 |
| Completed markers (`✅`) | 389 |

Checks performed:

- Route table in `docs/index.md` compared line-by-line with `src/modules/routes.tsx` — all routes matched.
- Firebase deployment source of truth read from `firebase.json`: active rules are
  `.config/firebase/firestore.rules`; active indexes are `.config/firebase/firestore.indexes.json`.
- Active rules/index config compared against historical `.backup` / `.backup.2` files.
- Firestore index count derived from the JSON config: **32** indexes, not the 18 claimed in several docs.
- Floor-editor status reconciled against `EventFloorPage`, `FloorCanvas`, `ReservationFormDialog`, and dashboard polling
  hooks: reservation popup is implemented; rotation/resize/zones/undo/multi-select are not; "real-time" is polling, not
  `onSnapshot`.
- Global error handling, `TablesPage`, `EventAllTablesPage`, and the shared page shell were verified in source before new
  docs were written.
- Mechanical sweep produced broken-link, missing-path, duplicate-line, heading, and status-marker reports under
  `/tmp/opencode/doc-audit/`.
- Final checks: custom Markdown link/path sweep, `npm run docs:drift`, `npm run lint`, `npm run typecheck:prod`, and
  `git diff --stat`.

## 2. Authoritative Sources

| Concern | Source of truth |
|---------|-----------------|
| Routes and guards | `src/modules/routes.tsx` + `docs/index.md#routes` |
| Firebase rules | `firebase.json` → `.config/firebase/firestore.rules` |
| Firestore indexes | `.config/firebase/firestore.indexes.json` |
| Current floor-canvas behavior | `docs/pages/floor-canvas.md` + source components |
| Target-state floor-editor checklist | `docs/architecture/floor-editor-spec.md` |
| Original floor-editor rationale | `docs/architecture/floor-plan-editor.md` (historical) |
| Progress | `docs/progress.md` + `docs/roadmap.md` |
| Shared shell/header behavior | `docs/features/shared-page-shell.md` + `src/modules/app/components` |

`.backup` and `.backup.2` rules files are historical and explicitly marked **DO NOT DEPLOY**. They are not the active
ruleset.

## 3. Verified Findings

### Corrected

- Active hardened Firestore rules were repeatedly described as an inactive backup; corrected in
  `firestore-data-model.md`, `database-implementation-roadmap.md`, and `security-audit.md`.
- The `guestProfiles` vs `guest_profiles` deployment blocker was described as unresolved; both active config files now
  use `guestProfiles`.
- Composite index count was stale at 18 in several docs; the config has 32.
- `src/redux/types.ts` no longer exists; the Redux auth types live in `src/redux/authentication/types.ts`.
- `src/hooks/roles.hooks.test.ts` and `src/utils/permission.test.ts` are under `__tests__/` subdirectories.
- `docs/architecture/floor-editor-spec.md` marked the reservation popup as unimplemented and real-time updates as fully
  missing; both statuses are now accurate.
- `docs/pages/events.md` used a repository-root path for the component-architecture anchor; it is now a relative link.
- `GlobalErrorModal`, tables operations, and the shared page shell had implemented code but no dedicated docs.

### Kept intentionally

- The repeated "Full enforcement story" link in six page docs is a deliberate navigation aid from standalone pages to
  `docs/phase-2-rbac-summary.md`; it is not duplicated enforcement content.
- Floor-editor "Related Docs" link blocks in the topbar/statusbar/properties-panel docs are short navigation lists, not
  duplicated specifications.
- The "Ungated" wording in the three settings sub-pages is page-local context, not a repeated design spec.
- Historical implementation plans keep their original task text where it documents a removed feature (Add Role
  blueprint) or a pending deployment (live rules deploy, rollback plan, coverage re-run, manual smoke).
- Historical snake_case collection names in original code samples are labeled as such rather than silently rewritten.

### Still open (not documentation errors)

- Hardened rules are local/emulator-verified but **not deployed** to the live Firebase project.
- Staged test-project deployment and a documented rollback plan remain pending.
- Signup/onboarding UI, `operations_feed/`, activity-log wiring, reservation calendar, `event_staff/`, staff roster,
  Redux User expansion, and several floor-editor features remain genuinely unimplemented.
- The dashboard `RecentActivityCard` is a derived reservations timeline, not an `activity_logs` viewer.
- `npm run lint` currently reports **0 errors and 2 warnings** in `src/services/permissions.ts`
  (`padding-line-between-statements`). No source changes were made to resolve them.
- Test coverage and manual UI smoke were not re-run in this docs-only audit.

## 4. Duplicate Decisions

| Duplicate cluster | Decision |
|-------------------|----------|
| Data-flow diagrams in `index.md` and `architecture/overview.md` | Removed from `index.md`; kept canonical diagrams in `overview.md#data-flow` |
| 18-index tables in `firestore-data-model.md`, `firestore-indexes-visual.md`, `firestore-foundation.md`, `firestore-data-model-diagram.md` | Kept one authoritative 32-row table in `firestore-data-model.md#part-6-required-firestore-composite-indexes`; visual page reduced to relationship overview; foundation page links to canonical table; diagram page labeled as original plan |
| Shared `PageShell` / `PageHeader` / header-rhythm blocks repeated across page docs | Extracted to `docs/features/shared-page-shell.md`; page docs keep only page-specific title/helper/tools values |
| "Full enforcement story" links | Kept as intentional standalone-page navigation |
| Floor-editor link blocks | Kept as short related-docs lists |
| Settings "Ungated" lines | Kept as page-local permission context |

## 5. Exact Change Log

### New files

| File | Edits |
|------|-------|
| `docs/documentation-audit.md` | This audit: scope, verified findings, authority map, duplicate decisions, exact change log, final verification |
| `docs/pages/tables.md` | New page doc for `TablesPage` and `EventAllTablesPage`: routes/guards, event picker filters and states, per-event list/floor tabs, reservation surfaces, source map |
| `docs/features/global-error-handling.md` | New doc for the root-level permission-denied modal: runtime flow, trigger rules, files, tests, known limitations |
| `docs/features/shared-page-shell.md` | New canonical doc for `PageShell` / `PageHeader` / `PageScrollArea` / `MobileBottomNav`; extracted from duplicated page blocks |

### Modified files

| File | Edits |
|------|-------|
| `.ai/rules/module-rules.md` | Replaced stale `src/redux/types.ts` with `src/redux/authentication/types.ts` |
| `docs/architecture/firestore-data-model.md` | Active hardened rules instead of backup; active `guestProfiles` naming note; authoritative 32-index table; Redux path fix (2 locations) |
| `docs/architecture/firestore-data-model-diagram.md` | Added 2026-11-21 note: planning names and original 11 indexes, current config has 32 |
| `docs/architecture/firestore-indexes-visual.md` | Rewrote as relationship overview; removed duplicated 18-index tables/appendix; points to canonical 32-index table |
| `docs/architecture/floor-editor-spec.md` | Marked as canonical target-state spec; reservation popup now implemented; real-time status corrected to polling/partial; properties-panel styles path fixed; links audit |
| `docs/architecture/floor-plan-editor.md` | Added scope note: historical design reference, not implementation source of truth |
| `docs/architecture/overview.md` | Removed duplicated route table; real-time claim changed to opt-in polling; points to canonical route table |
| `docs/database-implementation-roadmap.md` | Added 2026-11-21 status/naming note; active rules and resolved `guestProfiles` blocker; 32 indexes; implemented collection names in status list |
| `docs/features/roles-add-role-blueprint.md` | Fixed test path to `src/hooks/__tests__/roles.hooks.test.ts` |
| `docs/index.md` | Last-verified date and audit link; removed duplicated data-flow diagrams; added Tables, Global Error Handling, Shared Page Shell, and Documentation Health entries |
| `docs/pages/event-floor.md` | Added scope note distinguishing routed page, canvas internals, and target-state spec |
| `docs/pages/events.md` | Relative link to component-architecture info-alert anchor; shared-shell reference replaces duplicated header-rhythm text |
| `docs/pages/firestore-foundation.md` | Fixed broken links; replaced duplicated 18-index table with canonical links; updated names to implemented `floorMaps` / `guestProfiles`; 32-index file-map comment |
| `docs/pages/floor-canvas.md` | Fixed broken links; added scope note: current implementation, canonical target spec, historical design doc |
| `docs/pages/guests.md` | `guestProfiles` collection name with planning-name note; verification date |
| `docs/pages/permissions.md` | Replaced duplicated shell block with `Shared Page Shell` reference plus page-specific header values |
| `docs/pages/reservations.md` | Replaced duplicated shell block with `Shared Page Shell` reference plus page-specific header values |
| `docs/pages/staff.md` | Replaced duplicated shell/header block with `Shared Page Shell` reference plus page-specific header values |
| `docs/pages/venues.md` | Shared-shell reference; removed duplicated header-rhythm line |
| `docs/progress.md` | Audit date/link; `guestProfiles` name; 32-index count; RecentActivityCard vs viewer nuance in two places |
| `docs/roadmap.md` | 32-index count |
| `docs/security/2026-09-21-roles-permissions-bitmask-refactor.md` | Historical plan status note; Tasks 1–10 checked off; `DeleteRoleDialog` marked removed; Task 11 statuses annotated with lint/coverage/manual-smoke caveats and re-verification evidence |
| `docs/security/roles-refactor.md` | Fixed test path to `src/utils/__tests__/permission.test.ts` |
| `docs/security/security-audit.md` | Replaced stale `security-evidence.md` link with `firebase.json` + active rules as source of truth |

## 6. Final Verification

| Check | Result |
|-------|--------|
| Markdown link/path sweep | 0 broken links, 0 missing anchors, 0 unresolved absolute `/docs/...` links |
| `npm run docs:drift` | 0 drifts (5 checks, 20 files scanned) |
| `npm run lint` | 0 errors, 2 pre-existing warnings in `src/services/permissions.ts` |
| `npm run typecheck:prod` | clean |
| Status markers after edits | 260 pending/⏳/❌/TODO markers; 498 ✅ markers (down from 302 / 389; historical plan tasks checked off) |
| Git working tree | 24 modified docs/knowledge files + 4 new docs; no source, rules, config, or test files changed |
| Final diff stat (tracked modifications) | 257 insertions, 409 deletions; new files add 409 lines |
