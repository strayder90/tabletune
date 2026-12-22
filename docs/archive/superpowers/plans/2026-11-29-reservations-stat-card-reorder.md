# Reservations Stat-Card Reorder & Pending Default Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorder the four `/operations/reservations` stat cards to Pending → Waiting → CHECKED → Total and open the page with Pending selected.

**Architecture:** The existing `CARD_CONFIGS` array is the single source of card DOM order; `useReservationsPage.activeTab` remains the only status-filter state. Move the four whole config objects unchanged and flip the hook initializer from `history` to `upcoming`. No component, prop, styling, data, query, or state-shape change is introduced.

**Tech Stack:** React 19 + TypeScript strict, MUI 9 (`ButtonBase`, `Grid`, `Box`, `Typography`, MUI icons), Vitest 4 + React Testing Library + jest-dom; npm scripts `lint`, `typecheck:prod`, `docs:drift`.

## Global Constraints

- Approved spec (read-only source of truth): `docs/superpowers/specs/2026-11-29-reservations-stat-card-reorder-design.md`, status `APPROVED — ready for implementation`. Do not edit it.
- MVP phase: Phase 3 — Reservations (`docs/roadmap.md`). This is a UI refinement of the completed reservations page, not Phase 4/5 work.
- Exact new visual order: Pending, Waiting, CHECKED, Total (Total last/rightmost). Four-across at `xs` and `md`; order is DOM-driven by the array, not CSS `order`.
- Exact config move: `pending`/`Pending`/`upcoming`/`BoltOutlined`/amber → `waitList`/`Waiting`/`waiting`/`HourglassEmptyOutlined`/purple → `checkedIn`/`CHECKED`/`checked_in`/`CheckCircleOutlined`/green → `todayReservations`/`Total`/`history`/`GridViewOutlined`/blue.
- Move each object unchanged: no edit to `key`, `label`, `tab`, `icon`, `gradient`, props, `Grid`, CSS/`sx`, `aria-pressed`, `data-selected`, counts, or touch target.
- Default selection: `useState<TabType>('upcoming')` only at `useReservationsPage.ts:199`; `TabType`, predicates, `allDisplayData`-derived stats, and search semantics stay untouched.
- Accepted trade-off: direct details deep links to non-pending reservations will not open on first load because lookup uses tab-filtered `searchedData`. Do not change `ReservationsPage.tsx:120–122` or seed the tab from the URL.
- Tests: modify only the three named existing suites; add no test file. Changed source files must report ≥90% in all four coverage metrics; do not lower the 85% global threshold in `vitest.config.ts`.
- Docs: Docs-Writer owns `docs/pages/reservations.md` in a later task. Historical spec/plan artifacts are read-only records; docs-sync triages stale `docs/codebase/07-features/reservations.md:44`.
- Preserve accepted baseline: prior reservations pagination work and lesson-logging remain untouched.
- No stage, commit, push, reset, stash, clean, branch, or worktree operation. External commits are accepted; leave git history untouched.
- If host Vitest fails with `EACCES`, rerun the identical arguments via Docker: `docker exec -w /usr/src/app react_app npx vitest run ...`.

---

## Request Intent

On `/operations/reservations`, put Pending first as the default selected filter, then Waiting, CHECKED, and Total last. Keep the change minimal: this is a reorder plus one initializer flip, not a redesign.

## Scope

**In scope**

1. `src/modules/reservations/components/StatCards.tsx` — reorder the four whole `CARD_CONFIGS` objects only.
2. `src/modules/reservations/hooks/useReservationsPage.ts` — line 199 initializer only: `history` → `upcoming`.
3. `src/modules/reservations/__tests__/components/StatCards.test.tsx` — positional indices, click-value array, rerender index, and explicit DOM-order assertion.
4. `src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx` — default-tab assertion plus direct `activeTab` assertion.
5. `src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx` — default mock active tab and default-selection assertions only.
6. Verification: targeted Vitest, scoped ≥90% coverage, lint, typecheck, docs drift, whitespace check, and full suite via Docker.
7. Handoff: Docs-Writer updates `docs/pages/reservations.md`; orchestrator runs the final mandatory Docs-Sync gate.

**Out of scope**

- No new component, hook, utility, shared code, prop, type, route, or test file.
- No styling work: no CSS/SASS, `styled()`, `sx`, gradient, breakpoint, Grid, or touch-target edit. `frontend-design` is intentionally skipped because this is a pure reorder of existing entries.
- No Redux, URL, route, RBAC/auth, Firestore, query, service, or index change.
- No pagination or clear-search change; the 18-test pagination `describe` block (~`1793–2177`) stays byte-for-byte intact.
- No change to filtering predicates, stats computation, search bypass, event selection, dialogs, cards/table, mobile sheet, or detail lookup.
- No edit to source/test files outside the five implementation files, to any doc other than the Docs-Writer task on `docs/pages/reservations.md`, or to historical spec/plan artifacts.
- No commit, push, or git-history mutation.

## Assumptions

- The approved spec is present and authoritative; the user's single design question is already answered with "Keep it minimal"; no further product decision is needed.
- Verified current locations: `StatCards.tsx:26–59` (`CARD_CONFIGS`), `useReservationsPage.ts:199` (initializer), `StatCards.test.tsx:69/91/98–103/111`, `useReservationsPage.test.tsx:326–362`, `ReservationsPage.test.tsx:201` and `:1670–1709`, pagination block `:1793–2177`.
- `activeTab` is returned by `useReservationsPage` and `TabType` already includes `upcoming`; no type change is required.
- `@testing-library/user-event` is not installed; these existing suites use `fireEvent` for `ButtonBase` clicks. Do not add a dependency.
- The page suite mocks `useReservationsPage`, so changing `defaultMockData.activeTab` to `upcoming` is spec alignment and may already pass before the hook source change; the genuinely RED assertions are the component DOM-order/click expectations and the hook default assertion.
- No new test file is expected: Vitest test-file count stays at the 231-file baseline and the full-suite baseline is 4488 tests before this change.
- `docs/pages/reservations.md` currently states `Total` default and the old order; updating that is Docs-Writer's job, not the coder's.
- Prior reservations pagination work and lesson-logging are accepted baseline and must survive unchanged.

## Acceptance Criteria

1. The coder's source/test diff is limited to the five files in Scope items 1–5; no new production or test file is added, and pre-existing work is untouched.
2. `CARD_CONFIGS` renders exactly four cards in DOM order Pending → Waiting → CHECKED → Total; every object is identical to its current definition apart from position.
3. `activeTab` initializes to `upcoming`; the first list render contains only pending-family statuses from the existing fixture (`['r-confirmed']`), and exactly one card (Pending) is selected through the unchanged `aria-pressed`/`data-selected` logic.
4. Stats still come from `allDisplayData`; tab predicates, search-all-status behavior, pagination, detail lookup, event selection, dialogs, and mobile-sheet behavior are unchanged. The accepted non-pending deep-link limitation is not mitigated in code.
5. `StatCards.test.tsx` asserts DOM label order `['Pending', 'Waiting', 'CHECKED', 'Total']`, click values `['upcoming', 'waiting', 'checked_in', 'history']`, and the re-clicked Waiting card at index 1; existing label, icon, and count assertions remain.
6. `useReservationsPage.test.tsx` asserts `activeTab === 'upcoming'` and initial `searchedData === ['r-confirmed']`; all later tab, search, and invalid-tab cases remain unchanged.
7. `ReservationsPage.test.tsx` uses `activeTab: 'upcoming'` in `defaultMockData`, asserts Pending selected and Total not selected by default, and retains outside-sheet, click-mapping, rerender, and all pagination assertions untouched.
8. Targeted tests pass; scoped coverage is ≥90% in lines/functions/branches/statements for `StatCards.tsx`, `useReservationsPage.ts`, and `ReservationsPage.tsx`; lint, typecheck, docs drift, `git diff --check`, and the full Docker suite pass with 231 test files / 4488 tests.
9. Documentation for the modified feature is handled by Docs-Writer in `docs/pages/reservations.md` (header attribution if needed, component-order table ~`222`, Status-Card Filtering ~`321–332`, empty-state note ~`379–382` if needed); historical spec/plan artifacts remain read-only and stale `docs/codebase/07-features/reservations.md:44` is triaged by docs-sync.
10. No new component/page/hook exists, so no new test file is required; the final mandatory `syncing-docs-to-diff` report is `CLEARED` before handoff, and no commit or push is made.

## Impact Map / Impacted Modules/Files

| Path | Change |
|------|--------|
| `src/modules/reservations/components/StatCards.tsx` | **Modify** — reorder four whole `CARD_CONFIGS` objects only (`:26–59`). |
| `src/modules/reservations/hooks/useReservationsPage.ts` | **Modify** — line 199 initializer `history` → `upcoming` only. |
| `src/modules/reservations/__tests__/components/StatCards.test.tsx` | **Modify** — `[pending, waiting, checked, total]`, new click array, Waiting index `1`, DOM-order assertion. |
| `src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx` | **Modify** — default list `['r-confirmed']` + direct `activeTab` assertion. |
| `src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx` | **Modify** — `:201` mock value + `:1670–1709` default-selection assertions; pagination block intact. |
| `src/modules/reservations/pages/ReservationsPage.tsx` | **Verified no change** — detail lookup and pagination stay as-is. |
| `src/modules/reservations/types.ts`, `src/modules/routes.tsx`, services, query keys, Redux, `.ai/**`, config | **Verified no change** — spec §3 excludes them. |
| `docs/superpowers/specs/2026-11-29-reservations-stat-card-reorder-design.md` | **Read only** — approved design. |
| `docs/superpowers/plans/2026-11-29-reservations-stat-card-reorder.md` | **Created by planner** — this plan; no other doc edited by planner. |
| `docs/pages/reservations.md` | **Docs-Writer task** — order/default documentation only. |
| `docs/codebase/07-features/reservations.md:44` | **Docs-sync triage** — stale `ReservationTabs` mention; do not edit outside docs-sync decision. |

## Risk Flags

| Risk | Level | Why |
|------|-------|-----|
| First-render list changes from all statuses to pending-family only | Medium | Intentional default flip; hook test pins `['r-confirmed']` and the accepted deep-link side effect is documented, not fixed. |
| Positional test coupling in `StatCards.test.tsx` | Medium | Four indices and the click-value array must move together; the explicit DOM-order assertion prevents a silent revert. |
| Page suite mocks the hook | Low | Its default-selection update is not source-dependent RED; treat it as required spec alignment and rely on the hook suite for the real default. |
| Pagination baseline regression | Medium | The 18-test `describe` block is large; restrict edits to `:201` and `:1670–1709` and verify the full suite count stays 4488. |
| Docs drift from current `Total` default copy | Medium | Docs-Writer owns `docs/pages/reservations.md`; docs-sync must triage stale historical artifacts without rewriting them. |
| Host Vitest cache permissions | Low | Known Docker `EACCES` issue; use the exact Docker fallback command rather than changing config. |
| Git-history mutation | Low | No stage/commit/push/reset/stash/clean; verify with `git status --short` and `git diff --check` only. |

## Step-by-Step Implementation Order (TDD)

### Task 1: RED batch — update the three existing suites first

**Files:** the three test files listed in Scope items 3–5. No source file is edited in this task.

- [ ] **Step 1:** In `StatCards.test.tsx`, change positional destructuring from `[total, pending, checked, waiting]` to `[pending, waiting, checked, total]` at both selection and click tests.
- [ ] **Step 2:** Change the click expectation array to `['upcoming', 'waiting', 'checked_in', 'history']` and change the rerendered Waiting lookup from index `3` to index `1`.
- [ ] **Step 3:** Add an explicit assertion that the four `cardButtons()` labels in DOM order are Pending, Waiting, CHECKED, Total; leave label, icon, and count assertions unchanged.
- [ ] **Step 4:** In `useReservationsPage.test.tsx` test `j` (~`326–362`), change the default comment/expectation to the pending-family list `['r-confirmed']` and add `expect(result.current.activeTab).toBe('upcoming')`; leave later tab/search/invalid-tab cases unchanged.
- [ ] **Step 5:** In `ReservationsPage.test.tsx`, change `defaultMockData.activeTab` at `:201` to `upcoming`; in the default-selection test (~`1670–1709`) use the Pending default, assert Pending selected and Total not selected, and keep the outside-sheet, click-mapping, and rerender assertions.
- [ ] **Step 6:** Run the targeted Vitest command (Verification §1). Expected RED: `StatCards` order/click assertions and the hook default assertion fail against the old source. The page test may already pass because the hook is mocked; do not edit page source to force RED.

### Task 2: GREEN — minimal source changes

**Files:** `StatCards.tsx` and `useReservationsPage.ts` only.

- [ ] **Step 1:** In `StatCards.tsx:26–59`, move the four existing objects into the locked order Pending → Waiting → CHECKED → Total without changing any object contents or surrounding render code.
- [ ] **Step 2:** In `useReservationsPage.ts:199`, replace initializer value `history` with `upcoming`; change no other character in the hook.
- [ ] **Step 3:** Re-run the targeted Vitest command (Verification §1). Expected PASS for all three suites, including label/icon/count, search, pagination, and click-mapping assertions.
- [ ] **Step 4:** Confirm no new file was added and no out-of-scope source/test file changed.

### Task 3: Verification and handoff

- [ ] **Step 1:** Run scoped coverage (Verification §2); require ≥90% in all four metrics for each of the three included source files.
- [ ] **Step 2:** Run lint, typecheck, docs drift, and whitespace check (Verification §3–§6). Docs drift is run after Docs-Writer's `docs/pages/reservations.md` update; any stale historical reference is triaged by docs-sync, not silently rewritten by the coder.
- [ ] **Step 3:** Run the full suite via Docker (Verification §7); expect 231 test files / 4488 tests passing and no new test file.
- [ ] **Step 4:** Hand docs edits to Docs-Writer and the final Docs-Sync gate to the orchestrator. Do not stage, commit, push, reset, stash, or clean.

## Verification Commands

1. Targeted tests (host; Docker fallback if `EACCES`):

```bash
npx vitest run src/modules/reservations/__tests__/components/StatCards.test.tsx src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx
```

2. Scoped coverage (≥90% per file, all four metrics; no threshold config edit):

```bash
npx vitest run src/modules/reservations/__tests__/components/StatCards.test.tsx src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx --coverage --coverage.include=src/modules/reservations/components/StatCards.tsx --coverage.include=src/modules/reservations/hooks/useReservationsPage.ts --coverage.include=src/modules/reservations/pages/ReservationsPage.tsx --coverage.thresholds.perFile --coverage.thresholds.lines=90 --coverage.thresholds.functions=90 --coverage.thresholds.branches=90 --coverage.thresholds.statements=90
```

3. Lint:

```bash
npm run lint
```

4. Production typecheck:

```bash
npm run typecheck:prod
```

5. Docs drift:

```bash
npm run docs:drift
```

6. Whitespace / git-history safety:

```bash
git diff --check
git status --short
```

7. Full suite via Docker (expected 231 files / 4488 tests):

```bash
docker exec -w /usr/src/app react_app npx vitest run
```

8. Docker fallback for any host Vitest `EACCES` failure (same arguments, e.g. targeted run):

```bash
docker exec -w /usr/src/app react_app npx vitest run src/modules/reservations/__tests__/components/StatCards.test.tsx src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx
```

## Execution Proposal / Handoff Notes

- Recommended stage sequence: planner (this plan) → coder RED test edits → coder GREEN source edits → targeted tests + scoped coverage → Docs-Writer `docs/pages/reservations.md` → orchestrator Docs-Sync `CLEARED` → reviewer/tester/validator → no commit.
- Handoff note: the only behavior changes are array position and initial `activeTab`; if a reviewer sees styling, lookup, pagination, search, or data-layer edits, reject them as scope creep.
- **Docs-Writer owns documentation updates** in `docs/pages/reservations.md`; historical spec/plan artifacts remain read-only and stale `docs/codebase/07-features/reservations.md:44` is handled by docs-sync triage.
- **The orchestrator owns the final Docs-Sync gate**; implementation is not complete until the report is `CLEARED`.
- No execution choice is requested here: user constraints require plan-only output and untouched git history.
