## Known Issues & Technical Debt

> Last verified: 2026-11-20; 2026-12-25 (whole-app bug hunt)

## Firestore Security — P0 / P1 (from `docs/security/security-audit.md`)

- **(✅ RESOLVED 2026-09-20 — P0) `users` self-create (register) pivot is unconstrained → privilege escalation +
  cross-tenant RW/D**: FIXED in `.config/firebase/firestore.rules`. Self-create now accepts only (a) a plain identity
  doc with NO `role`/`organizationId`/`venueIds` keys (register writes `{uid,email,createdAt}`), or (b) the
  owner-bootstrap exception (`organizationId == auth.uid && role == 'venue_owner'`, `venueIds` empty-only). A second
  P0 vector was found + fixed in the same pass: self-update was "add-only" (could ADD `role:'super_admin'` to a
  register doc with no role) — it is now strictly pivot-IMMUTABLE (role/org/venueIds can be neither added, changed,
  nor removed). Verified via Firestore rules emulator: 29/29 assertions pass (`npm run test:rules`).
- **(✅ RESOLVED 2026-09-20 — P1) org-mate create can mint arbitrary role**: the org-mate create branch now requires
  `request.resource.data.role in ['venue_owner','manager','hostess','staff']`; org-mate update requires
  `role != 'super_admin'` and freezes the org. `super_admin` can no longer be minted via create or update.
- Rules + indexes are **camelCase** and the hardened ruleset is **wired** (`firebase.json` →
  `.config/firebase/firestore.rules`, indexes `firestore.indexes.json`) and **emulator-verified** with
  `npm run test:rules` — the older "177-byte stub / snake_case" claims in `.ai` are **stale and corrected**
  (see `.ai/rules/firebase-rules.md`). The ruleset is **NOT deployed** to the live Firebase project: the manual
  `firebase deploy --only firestore:rules` step is still outstanding (no CI step).

## Missing

- **(RESOLVED 2026-12-25) Route-level code splitting and error boundary** — `lazy()` pages in `routes.tsx`, `AppErrorBoundary` in `TabletuneRouter`.
- **(RESOLVED) Dashboard module tests** — `src/modules/dashboard/__tests__/` now present (hooks, utils, components, pages, layout).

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

## RBAC Batch — Deferred Findings (accepted, not fixed)

Recorded by the Phase-2 RBAC audit remediation (C1, H2–H6, M7–M9, M11, L15, L16 were fixed in the same pass; M13 was fixed
alongside H5). These were deliberately **not** code-fixed — each needs a product or security-policy decision, or a
change larger than the MVP scope. Cause + suggested fix only; no workaround is in place.

- **L14 — `PermissionGuard` misuse branches render `null` (blank screen, no recovery affordance).**
  `src/modules/authorization/components/PermissionGuard.tsx:75-86`. `any={[]}` (an OR over nothing) and `any` mixed with
  `resource`/`capability` both `return null`. Fail-closed and correct, but in production that is a blank page with no
  "Go back", and the only diagnostic (`console.error`) is stripped from the prod bundle. **Suggested fix:** render the same
  retryable `ErrorState` a genuine denial uses, with a developer-only message for the misuse cases.

- **L17 — `plainFloorPath` preserves only `?highlight`; every other search param is dropped.**
  `src/modules/floorEditor/pages/EventFloorPage.tsx:217-224`, used by the denied-URL redirect (`:248`), both
  modal-close navigations (`:320`, `:324`) and the check-in success navigation (`:338`). A deep link carrying a
  second param (e.g. a floor-filter or a date-range query) loses it on close. **Suggested fix:** rebuild the search
  params from `searchParams` with only `highlight` removed, instead of reconstructing from `get('highlight')` alone.

- **L18 — two unwritten decisions on the seeded `staff` role and the `staff` write gate.**
  (a) `src/modules/permissions/constants/roleCatalog.ts:328` grants the seeded `staff` role `activityLogs.view: true` —
  a new capability grant with no test pinning it. (b) `.config/firebase/firestore.rules:243` replaced
  `roleIn(['venue_owner','manager'])` with `can('staff', 2)`, so any role mask carrying `staff: CREATE` — including a
  **custom** hostess role — can now create org-mate user docs. Latent (the seeded `hostess` mask is `staff: READ`), but
  it is a policy decision nobody has made. **Suggested fix:** confirm (a) is intended and add a test; for (b) add an
  explicit `scripts/rules-tests/` case for a mask-granted non-owner hostess, and decide whether user-doc create stays
  mask-gated or keeps a role allow-list on top.

- **M10 — `setHasVenues` writes owner-onboarding state from a staff member's venues, and the reset branch is unreachable.**
  `src/modules/venues/hooks/useVenuesQuery.ts:46-50` dispatches `setHasVenues(assigned.length > 0)` for a staff user;
  `src/redux/venue/VenueSlice.ts` uses that flag to auto-complete (`completedSteps = [1,2,3,4]`) or reset owner onboarding.
  But `useVenuesByIds([])` is **disabled** (`src/hooks/venues.hooks.ts:54`) so `data === undefined` and the dispatch is
  skipped entirely — an unassigned hostess keeps `hasVenues: true` and a full onboarding checklist, and the dashboard
  renders with empty widgets and no explanation. **Suggested fix:** dispatch the reset when the staff branch is
  *resolved-and-empty* (profile loaded, `venueIds` empty), independently of whether the query ran.

- **(RESOLVED 2026-12-25) M12 — any signed-in person could create a venue in an organization of their own.** The first-venue
  branch now needs an account without a role or an owner's (`isOwnerOrNewAccount` in the rules).

## Tables / Reservations Interaction

- **(RESOLVED) M — free-table click could silently edit the previous party's reservation.** A free table opens a clean form.

## Routing / Visibility Guards

- **(RESOLVED 2026-12-25) L19 — `EventVisibilityGuard` read a waiting or failed event as a hidden one** and sent people to the
  events list. It now redirects only after an answered read. It still shows a spinner before that, on purpose, and
  list ↔ edit of an event still remounts `EventsPage` because the edit route has its own UPDATE guard.

## Knowledge Base

- Knowledge-base drift is mitigated by `npm run docs:drift` (see `.ai/workflows/docs-drift-check.md`) + single-source rule (`.ai/README.md`).
