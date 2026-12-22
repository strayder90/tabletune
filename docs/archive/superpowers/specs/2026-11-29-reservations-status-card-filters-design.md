# Design Spec — Reservations Status-Card Filters

> Date: 2026-11-29
> Status: **APPROVED — ready for implementation**
> Surface: [`ReservationsPage`](../../../pages/reservations.md) at `/operations/reservations`.
> Artifact scope: this spec only. Source, test, and page-doc edits belong to the implementation task; no commit/push (§10).

## 1. Request and approved decisions

The user asked: on `/operations/reservations`, drop the tabs Upcoming / Checked in / Waiting / All and use the existing
status cards Total / Pending / Checked in / Waiting as clickable filters that replace tab functionality. Also add the
tab icons appropriately to the status cards.

Approved decisions (all confirmed; no design questions remain):

- **Mapping:** Total → current All/history filter (every status); Pending → current Upcoming predicate
  (`pending|confirmed|arrived|!status`, excluding waiting); Checked In/CARD label becomes exactly `CHECKED` →
  `checked_in`; Waiting → `waiting`.
- **Default:** Total is selected via the hook initializer `useState<TabType>('history')`.
- **Selection:** exactly one card is selected; tapping an already-selected filtered card keeps it selected; tapping
  Total shows everything. No toggle-off state.
- **Icons:** Total gets `GridViewOutlined` (from All), Pending gets `BoltOutlined` (from Upcoming), CHECKED gets
  `CheckCircleOutlined`, Waiting gets `HourglassEmptyOutlined`.
- **Style:** each card keeps its existing gradient; the selected card gains a clear primary-color outline/ring and
  stronger elevation. Unselected cards stay as today.
- **Approach:** make `StatCards` the filter control, remove `<ReservationTabs>` from the page, delete the now-unused
  `ReservationTabs.tsx`, and keep the hook's existing `activeTab`/`setActiveTab` as the single source of truth (no
  internal rename in this pass).

## 2. Scope

### In scope

1. `src/modules/reservations/components/StatCards.tsx` — add filter props, icons, selection state, click/keyboard behavior.
2. `src/modules/reservations/pages/ReservationsPage.tsx` — wire `activeTab`/`setActiveTab` into `StatCards`, remove the tabs block, update empty-state copy.
3. `src/modules/reservations/hooks/useReservationsPage.ts` — one-line initializer change from `useState<TabType>('upcoming')` to `useState<TabType>('history')` only.
4. `src/modules/reservations/components/ReservationTabs.tsx` — delete (no remaining caller).
5. `src/modules/reservations/__tests__/components/StatCards.test.tsx` and `src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx` — update/extend existing suites only.
6. `src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx` — update the default-activeTab assertion only (§6).
7. `docs/pages/reservations.md` — update the owning page doc (§7).

No new production or test file is added.

### Out of scope

- No data, query, caching, route, state-persistence, auth, or Firestore/Redux change.
- **No Firestore/schema/rules/index/route/Redux/auth/service/type/URL change.** No edit to `types.ts`, `routes.tsx`,
  services, or config; `useReservationsPage.ts` changes only the initializer above.
- No change to filtering predicates, stats computation, search semantics, hook state shape/query flow, event selection,
  dialogs, cards/table, mobile filter sheet, or permissions.
- No new component, no new breakpoint, no CSS `order`, no SASS, no styled component, no internal card rename.
- No commit and no push.

## 3. Verified current state

- Page: `src/modules/reservations/pages/ReservationsPage.tsx` (`ReservationsPage()` at :68); route at
  `src/modules/routes.tsx:226`.
- Hook: `src/modules/reservations/hooks/useReservationsPage.ts`; `TabType` at
  `src/modules/reservations/types.ts:6`; `activeTab` state at :199; filtering at :211-226; stats at :243-266.
- `src/modules/reservations/components/ReservationTabs.tsx:16-21` maps Upcoming→`BoltOutlined`, Checked In→
  `CheckCircleOutlined`, Waiting→`HourglassEmptyOutlined`, All→`GridViewOutlined`; icons render with `iconPosition='start'`.
- `src/modules/reservations/components/StatCards.tsx:15-40` has `CARD_CONFIGS` (`key`/`label`/`gradient` only) and no
  icons, click, or selected props; the page renders it at :433 and `<ReservationTabs>` immediately after at :436-441.
- Empty-state copy at `ReservationsPage.tsx:643` currently reads `Try adjusting the tab filter.`
- Tests: `src/modules/reservations/__tests__/components/StatCards.test.tsx`,
  `src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`, and
  `src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx` exist; the hook suite already covers tab
  predicates and cross-status search. Its `:338-339` assertion currently assumes the default Upcoming predicate
  (`['r-confirmed']`); the page suite's default mocked `activeTab` at `:201` is `'upcoming'`.
- `docs/pages/reservations.md` owns the page behavior: components/layout at :154-218, Tab Filtering at :312-319,
  Search at :321-338, States at :340-349. The components table at :213 has stale card labels (`Upcoming, Today's,
  Checked In, Pending`).

## 4. Exact component contract

`StatCards` gains two props and keeps `stats`:

```typescript
interface StatCardsProps {
    stats: StatsData;
    activeTab: TabType;
    onSelect: (tab: TabType) => void;
}
```

Each config maps a stats key → visible label → `TabType` value → icon:

| Stats key            | Visible label | `TabType` value | Icon                       | Cards shown                                                                 |
|----------------------|---------------|-----------------|----------------------------|-----------------------------------------------------------------------------|
| `todayReservations`  | `Total`       | `history`       | `GridViewOutlined`         | Every status (current All/history predicate)                                |
| `pending`            | `Pending`     | `upcoming`      | `BoltOutlined`             | `pending`, `confirmed`, `arrived`, missing status; excludes `waiting`         |
| `checkedIn`          | `CHECKED`     | `checked_in`    | `CheckCircleOutlined`      | `checked_in` only                                                           |
| `waitList`           | `Waiting`     | `waiting`       | `HourglassEmptyOutlined`   | `waiting` only                                                              |

- Use MUI `ButtonBase` as each card's interactive root, preserving the existing gradient Box and typography inside it.
  `onClick` calls `onSelect(cfg.tab)` with the exact mapped value; no toggle and no internal filter state.
- Set `aria-pressed={activeTab === cfg.tab}` on the button. Expose a stable `data-selected={isSelected}` hook so tests
  can assert selected styling without duplicating the theme expression.
- Keyboard activation (Enter/Space) comes from `ButtonBase`; add a visible focus ring via `&.Mui-focusVisible` /
  `:focus-visible` using `theme.palette.primary.main`. Icons are rendered with `aria-hidden` and keep the tab icons'
  compact size.
- Selected card: keep `cfg.gradient`, add a primary-color outline/ring (`2px`, `outlineOffset: 2`) and stronger elevation
  (e.g. `theme.shadows[8]`). Unselected cards keep the existing background, border, typography, and no added shadow.
- Keep the existing `Grid container spacing={{xs: 0.75, md: 1.5}}` and `size={{xs: 3, md: 3}}` cells, with a minimum
  44px touch target and no horizontal overflow at 360px.

### Page contract

- Remove the `ReservationTabs` import and the `<Box>`/`<ReservationTabs>` block at `ReservationsPage.tsx:435-441`; delete
  `src/modules/reservations/components/ReservationTabs.tsx`.
- Render `<StatCards stats={...} activeTab={activeTab} onSelect={setActiveTab} />`. The conditional stats object for the
  no-active-event case stays unchanged.
- Change the empty-state copy at :643 from `Try adjusting the tab filter.` to `Try adjusting the status filter.`

### Data flow

`activeTab` remains the single filter source of truth: card click → `setActiveTab` → hook filtering → `searchedData` →
cards/table. The hook now initializes `activeTab` with `useState<TabType>('history')`, so Total is selected from the first
render; no page effect seeds the default. Filtering and stats computation are unchanged. Search continues to bypass the
status filter and search all statuses; card counts are unchanged because stats are derived from `allDisplayData`.

## 5. Responsive and accessibility

- Mobile-first: keep the four-card row in the existing `PageHeader` tools area outside the mobile filter sheet; do not
  duplicate the control in the drawer.
- Existing breakpoints only (`xs`/`md`); no custom breakpoint, CSS order, SASS, or styled component.
- Large touch targets (≥44px), visible focus ring, native `ButtonBase` keyboard activation, `aria-pressed` state, and
  `aria-hidden` decorative icons.
- Verify no horizontal overflow at 360px, 768px, and 1440px; long labels use the existing compact/uppercase typography.

## 6. Test contract

`src/modules/reservations/__tests__/components/StatCards.test.tsx`:

- Render with `activeTab`/`onSelect`; assert the four labels (`Total`, `Pending`, `CHECKED`, `Waiting`), their numbers
  from `mockStats`, and the four exact MUI icon test ids (`GridViewOutlinedIcon`, `BoltOutlinedIcon`,
  `CheckCircleOutlinedIcon`, `HourglassEmptyOutlinedIcon`) with `aria-hidden`.
- Assert the selected card has `aria-pressed=true`, the selected `data-selected` hook, primary outline, and stronger
  shadow; every other card has `aria-pressed=false` and unchanged styling.
- Click each card and assert `onSelect` receives exactly `history`, `upcoming`, `checked_in`, `waiting` in that order.
- Click the already-selected card again and assert it stays selected with no second tab/state branch.

`src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`:

- Assert no tab list/`role="tab"` remains and no `Upcoming`/`All` tab labels render.
- Set the default mocked `activeTab` to `'history'`; assert Total is selected and that clicking a card calls the mocked
  `setActiveTab` with the mapped value. Re-render with the new `activeTab` to confirm the selected card follows hook state.
- Keep existing search, edit, wait-list, event-selector, mobile-sheet, and empty-state tests green. Add no new test file.

`src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx`:

- Update the default-activeTab assertion at `:338-339` for the `'history'` initializer (expect all three ids) or set
  `'upcoming'` explicitly before the existing single-id assertion. Leave the checked-in, waiting, history, search,
  invalid-tab, and cross-status search cases unchanged. No other hook test change.

## 7. Docs contract

Update `docs/pages/reservations.md` only:

- Components table: remove the `ReservationTabs` row; describe `StatCards` as the four clickable status filters with the
  exact labels `Total`, `Pending`, `CHECKED`, `Waiting`; fix the stale :213 labels.
- Mobile-sheet sentence at :198-199: stat cards stay outside the drawer and remain the filter control; no in-sheet duplicate.
- Purpose at :156: replace "tabbed filtering" with status-card filtering.
- Rename `Tab Filtering` (§312-319) to `Status-Card Filtering` and document the mapping table from §4, the Total default,
  and single-selection/no-toggle behavior.
- Search section (§321-338): "selected status card" replaces "active tab"; a query still searches all statuses and ignores
  the card filter.
- States (§340-349): use `Try adjusting the status filter.` for the empty-search/no-results case.
- Run the mandatory `syncing-docs-to-diff` gate on the implementation diff before handoff. `docs/index.md` needs no edit:
  routes, modules, and page ownership are unchanged.

## 8. Acceptance criteria

1. The diff is limited to the seven modified files and one deletion in §2 plus this already-created spec; no new production/test file and no new component is added.
2. `StatCards` accepts `stats`, `activeTab`, and `onSelect`; the four cards map exactly to `history`, `upcoming`, `checked_in`, `waiting` with labels `Total`, `Pending`, `CHECKED`, `Waiting` and the exact icons from §4.
3. Total is selected by default via the hook initializer `useState<TabType>('history')`; exactly one card is selected at all times and re-clicking a card never clears the filter.
4. Each card is a `ButtonBase` with `aria-pressed`, visible focus, keyboard activation, and `aria-hidden` icons; the selected card keeps its gradient and gains a primary outline plus stronger elevation; unselected cards are visually unchanged.
5. `<ReservationTabs>` is gone from the page and `ReservationTabs.tsx` is deleted; filtering, stats, search, event, dialog, and permission behavior are unchanged.
6. The empty-state copy reads `Try adjusting the status filter.`; the four-card row stays responsive with no horizontal overflow at 360px/768px/1440px and no custom breakpoint, CSS order, SASS, or styled component.
7. The three named test suites assert labels, numbers, icons, selection state, exact `onSelect` values, page-level wiring, and the updated hook default, while existing search/edit/wait-list/Event tests stay green.
8. `docs/pages/reservations.md` matches §7 and the mandatory docs-sync report for the implementation diff is `CLEARED` before handoff.
9. No Firestore/schema/rules/index/route/Redux/auth/service/type/URL change; no filtering predicate, stat, search, query, or state-shape change; no commit or push is made.

## 9. Risk flags

- Low risk: the hook initializer changes from `'upcoming'` to `'history'`; the default tab assertions in the page and hook
  test suites must be updated with it. No filtering, stats, search, or state-shape logic changes.
- `CHECKED` is intentionally shorter than the old `Checked In` card label. Other `Checked In` status text (badges, detail
  modal, unrelated page tests) stays unchanged on purpose.
- Search intentionally bypasses the status cards; operators may expect a card click to narrow an active query. Docs and
  tests must state the bypass explicitly.
- `docs/codebase/07-features/reservations.md:9,44`, `docs/pages/permissions.md:156`, and `.ai/` memory/architecture notes
  still mention `ReservationTabs`. They are outside this approved file list; the implementation docs-sync gate must check
  them and record any remaining stale reference rather than silently clearing it.

## 10. Verification and handoff

For the implementation task, from repo root:

```bash
npm test -- src/modules/reservations/__tests__/components/StatCards.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx
npm run lint
npm run typecheck:prod
npm run docs:drift
```

Manual smoke: open `/operations/reservations` at 360px, 768px, and 1440px. Confirm Total is selected, one card is always
selected, each card filters the exact statuses, search still spans every status, focus/keyboard activation works, and
there is no horizontal overflow. Finish with `git status --short --untracked-files=all`, `git diff --check`, and the
mandatory docs-sync gate. This spec task edits only this file and makes no commit/push.
