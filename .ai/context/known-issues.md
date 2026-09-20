## Known Issues & Technical Debt

> Last verified: 2026-08-11

## Firestore Security — P0 / P1 (from `docs/security/security-audit.md`, verified 2026-08-11)

- **(P0 — ACTIVE) `users` self-create (register) pivot is unconstrained → privilege escalation + cross-tenant RW/D**:
  The `users` **create** path lets a registering user write any `role`/`organizationId`/`venueIds` onto their own
  `users/{uid}` doc (only `uid == userId` is required). Because `getUserRole()`/`getUserOrgId()`
  (`fns.getUserRole/getUserOrgId`) read `users/{uid}`, a register-time forged `role: 'super_admin'` + arbitrary
  `organizationId`/`venueIds` escalates to `super_admin`/global pivot → bypasses **every** org-scope check →
  cross-tenant read/write/delete. The update path is pivot **add-only** (safe); the **create path is the hole**
  (create/update asymmetry). Fix = whitelist creatable pivot fields (never `role`/`organizationId`/`venueIds`) +
  restrict org-mate creates to the non-super role enum. **P0 — fix plan: `docs/security/fix-plan.md`.**
- **(P1 — ACTIVE) org-mate create can mint arbitrary role**: the `venue_owner`/`manager` create branch for org-mates
  constrains org scope but not `role` — an org-mate can be minted with `super_admin`. Add role-enum constraint.
- Rules + indexes are **camelCase** and the hardened 469-line ruleset is **wired** (`firebase.json` →
  `.config/firebase/firestore.rules`, indexes `firestore.indexes.json`) — the older "177-byte stub / snake_case"
  claims in `.ai` are **stale and corrected 2026-08-11** (see `.ai/rules/firebase-rules.md`). Deployment push still
  unverified/no CI step.

## Missing

- **Route-level code splitting** — All routes eagerly loaded. No `React.lazy()` + `Suspense`.
- **(RESOLVED) Dashboard module tests** — `src/modules/dashboard/__tests__/` now present (hooks, utils, components, pages, layout).
- **Error boundary** — No error boundary wrapping anywhere in the app.

## SASS Violations

- `_base.scss` uses `@use '../abstracts/colors.scss'` with `.scss` extension (omit it). Entirely commented out — dead code, no runtime effect. Cleanup planned.
- `_base.scss` sets `overflow: hidden` on `body` globally (currently commented out with the rest of the file).
- **(RESOLVED) `_login.scss` violations** — `_login.scss` deleted from `src/sass/` (deep MUI class targets, hardcoded `#6247AA`/`#fff`, `transition: all` no longer present).
- **(RESOLVED) `_authorization-layout.scss`** — deleted from `src/sass/` (`!important` no longer present).
- Duplicate breakpoint definitions in `_size.scss` and `_breakpoints.scss`.
- `style.css` and `style.css.map` **still exist on disk** in `src/sass/` (untracked — git-ignored via `src/sass/*.css` + `src/sass/*.css.map` in `.gitignore`). Not committed.

## Code Style

- **(RESOLVED 2026-08-09) `React.FC` on `TabletuneRouter`** — 0 occurrences of `React.FC` remain in `src/`; `TabletuneRouter` and `App` are function declarations.
- **(RESOLVED 2026-08-09) `ImportMetaEnv` location** — `src/firebase/types.ts` is now an empty stub (`export {}`); the real declaration lives in `src/types/env.d.ts`.
- `ReservationFormDialog` status field uses `free|reserved|occupied` form values (table-status UX), mapped to `ReservationStatus` lifecycle values (`completed|confirmed|arrived|checked_in`) on write. Intentional design — reflects table status, not reservation lifecycle.
- **(RESOLVED 2026-08-01) `ACTIVE_RESERVATION_STATUSES` divergence** — `src/services/reservations.ts` previously
  listed `['pending', 'confirmed', 'arrived', 'checked_in']` (used for duplicate-table validation queries) while
  `src/modules/dashboard/utils/dashboardOverview.ts` added `waiting`. The service constant now includes `waiting`
  (`['pending', 'confirmed', 'arrived', 'checked_in', 'waiting']`), matching the dashboard's — waiting guests count
  toward dashboard metrics (Reservations / Expected Guests) and feed items, and duplicate-table validation treats a
  waiting reservation as active. Fixed in `src/services/reservations.ts` (ACTIVE_RESERVATION_STATUSES export).

## Cross-Event Contamination

- **(RESOLVED) `eventFloorMapId` overwrite on shared tables — Fixed ADR-017.** Table documents no longer have event-specific fields. `createEventWithSnapshot()` no longer batch-updates table documents. Tables are pure structural objects.

## Schema Debt

- **(RESOLVED) `status` and `currentReservationId` removed from Table interface.** Schema cleanup complete per ADR-009/ADR-017. Table documents are pure structural objects. Status derived from reservations.

## Build

- **Docker permissions issue:** `npm run build` fails with `EACCES: permission denied` writing `dist/sw.js` (vite-plugin-pwa). Not a code defect — Docker volume ownership issue. Workaround: run build outside Docker or fix volume permissions.

## Knowledge Base

- Knowledge-base drift is mitigated by `npm run docs:drift` (see `.ai/workflows/docs-drift-check.md`) + single-source rule (`.ai/README.md`).
