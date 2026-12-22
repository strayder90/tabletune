# Design Spec — Reservations Stat-Card Reorder & Pending Default

> Date: 2026-11-29
> Status: **APPROVED — ready for implementation**
> Surface: `ReservationsPage` at `/operations/reservations`.
> Artifact scope: this spec file only. Source, test, and page-doc edits belong to the implementation task; no commit/push.
> Baseline: the existing reservations pagination work is accepted and must be preserved unchanged.

## 1. Context & decision

The four top stat cards currently render in `CARD_CONFIGS` order: Total, Pending, CHECKED, Waiting. The hook initializes
`activeTab` to `'history'` (Total), so the list opens showing every status. The user asked to reorder the cards to
**Pending, Waiting, CHECKED, Total** (Total rightmost/last) and make **Pending** the default selected card.

Approved minimal decision: "default selected = Pending" means the active filter tab initializes to `'upcoming'`, so the
first render filters the list to pending-family statuses (`pending`, `confirmed`, `arrived`, missing status; `waiting`
excluded). The direct/bookmarked detail-URL edge case in §5 is explicitly accepted. No other behavior changes.

## 2. Scope / allowlist

Implementation touches exactly these files (plus this already-created spec); no new production or test file:

1. `src/modules/reservations/components/StatCards.tsx` — reorder the four **whole** objects in `CARD_CONFIGS` (:26–59)
   to: Pending (`pending` / `Pending` / `upcoming` / `BoltOutlined` / amber), Waiting (`waitList` / `Waiting` / `waiting`
   / `HourglassEmptyOutlined` / purple), CHECKED (`checkedIn` / `CHECKED` / `checked_in` / `CheckCircleOutlined` /
   green), Total (`todayReservations` / `Total` / `history` / `GridViewOutlined` / blue). Move objects unchanged: no
   edit to any `key`, `label`, `tab`, `icon`, `gradient`, prop, `Grid`, CSS, `aria-pressed`, `data-selected`, or count.
2. `src/modules/reservations/hooks/useReservationsPage.ts:199` — `useState<TabType>('history')` →
   `useState<TabType>('upcoming')`; this single line only. Keep `TabType`, predicates, stats (derived from
   `allDisplayData`), and search semantics untouched.
3. Tests — edit existing suites only, no new test file:
   - `src/modules/reservations/__tests__/components/StatCards.test.tsx` — positional destructuring
     `[total,pending,checked,waiting]` → `[pending,waiting,checked,total]`; click expectation array
     `['history','upcoming','checked_in','waiting']` → `['upcoming','waiting','checked_in','history']`; rerender Waiting
     index `3` → `1`; add an explicit DOM-order assertion over `cardButtons()` (labels in order Pending, Waiting,
     CHECKED, Total). Direct renders stay controlled by the explicit `activeTab` prop; no component-local default.
   - `src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx` — default-tab test (~326–362): initial
     `searchedData` becomes only `['r-confirmed']` (pending-family match); add explicit
     `expect(result.current.activeTab).toBe('upcoming')`. Leave all later tab, search, and invalid-tab cases unchanged.
   - `src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx` — mock `defaultMockData.activeTab: 'history'`
     → `'upcoming'` (~201); default-selection test (~1670–1709) asserts Pending selected by default (and Total not
     selected) instead of Total, retaining the outside-sheet, click-mapping, and rerender assertions. Leave the
     18-test pagination `describe` block (~1793+) intact.
4. Docs are owned by Docs-Writer in a later task (§7), not by this spec task.

## 3. Non-goals

- No detail-lookup change; `ReservationsPage.tsx:120–122` stays exactly as-is.
- No new component, hook, utility, shared code, prop, or API; no rename of cards or tab values.
- No Redux, URL, route, RBAC/auth, Firestore, query, service, or type change.
- No styling change: no CSS/SASS, `Grid`, gradient, breakpoint, touch-target, or `sx` edit.
- No pagination change of any kind (accepted baseline preserved); no clear-search change; search still spans all statuses.
- No stage, commit, push, reset, stash, or clean; leave git history untouched.

## 4. Acceptance criteria

1. The implementation diff is limited to the three source/test files in §2 items 1–3; this spec task changes only this
   spec file.
2. `CARD_CONFIGS` renders exactly four cards in DOM order Pending → Waiting → CHECKED → Total; each object is identical
   to its current definition apart from its position (same key, label, tab, icon, gradient).
3. `activeTab` initializes to `'upcoming'`; the first render filters the list to pending-family statuses and exactly one
   card (Pending) is selected via `aria-pressed`/`data-selected`. Stats remain derived from `allDisplayData` and unchanged.
4. Filtering predicates, stats, search, pagination, detail lookup, event selection, dialogs, and mobile-sheet behavior
   are unchanged; the pagination test block is untouched.
5. The three named suites assert the new order, click values, hook default, and page default selection; `npm test` on
   those suites, `npm run lint`, and `npm run typecheck:prod` pass.
6. The mandatory `syncing-docs-to-diff` gate is run on the implementation diff and returns `CLEARED` before implementation
   handoff; no commit or push is made.

## 5. Side effects & accepted trade-offs

- On first load the list excludes waiting, checked-in, completed, cancelled, and no-show reservations; the operator must
  select another card to view them. Intentional consequence of the Pending default.
- A direct/bookmarked URL to a **non-pending** reservation's details (e.g. `.../r-waiting/details`) will not open on first
  load: detail lookup reads `searchedData`, which is tab-filtered by the new default. Accepted; do not change detail
  lookup or seed the tab from the URL. Selecting the matching card surfaces the detail.
- Total is now rightmost/last, but its `history` value still means "all statuses" (no status filter) — position only.
- Search continues to bypass the tab filter, so a query can surface non-pending rows while Pending is selected; unchanged.

## 6. Test strategy

Update the three existing suites per §2 only; add no new test file. `StatCards.test.tsx` covers DOM order and click→tab
mapping with the reordered indices; the hook suite covers the `upcoming` default and pending-family initial list; the page
suite covers Pending's default selection without altering card controls or pagination coverage. Verify with:

```bash
npm test -- src/modules/reservations/__tests__/components/StatCards.test.tsx src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx
npm run lint
npm run typecheck:prod
```

## 7. Docs ownership

Docs-Writer (later task) owns `docs/pages/reservations.md`: header attribution if it names the default/order; component
order table (~222) reordered to Pending, Waiting, CHECKED, Total; Status-Card Filtering section (~321–332) changing the
default statement to Pending via `useState<TabType>('upcoming')` and presenting the mapping table in the new order;
empty-state note (~379–382) only if it names the default card. The historical artifacts
`docs/superpowers/specs/2026-11-29-reservations-status-card-filters-design.md` and
`docs/superpowers/plans/2026-11-29-reservations-status-card-filters.md` are read-only records: triage them during
docs-sync, do not rewrite them. The docs-sync report must be `CLEARED` before implementation completion.

## 8. Self-review

Checked for placeholders/TODOs, internal contradictions, ambiguity, and scope: none found. Requirements are explicit, the
allowlist is closed, the accepted trade-off is stated once, and pagination baseline plus read-only docs are preserved.
