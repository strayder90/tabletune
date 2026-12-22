# Design Spec — Pagination for Staff and Event Tables

> Date: 2026-11-29
> Status: **APPROVED — ready for implementation** (planner, architect, and designer approved the recommended design; the user pre-approved it and said to continue/adjust as needed)
> Surfaces: `/admin/staff` and `/operations/tables/events/2X61pd4IeT6lS0kc3EWJ/manage` (Table List tab only)
> Artifact scope: this spec and its paired plan only. Source, test, and page-doc edits belong to implementation; no staging, commit, or push.

## 1. Request and purpose

The user asked to add pagination to `/admin/staff` and `/operations/tables/events/2X61pd4IeT6lS0kc3EWJ/manage`, displaying **10 cards/items per page**. The recommended design was pre-approved; no design questions remain open.

Purpose: keep long staff and table inventories operable on mobile without changing what the pages fetch, filter, sort, count, or write. Pagination is page-local presentation state: it slices an already-filtered array for display only. It does not change Firestore queries, Redux, routes, permissions, TanStack Query keys, or any field/filter contract.

## 2. Scope

### In scope

1. `src/modules/staff/pages/StaffPage.tsx` — page-local pagination for the mobile `StaffCard` stack and the sm+ `StaffTable`, plus page resets on the three filters.
2. `src/modules/tables/pages/EventAllTablesPage.tsx` — page-local pagination for the Table List tab's grid/list `TableCard` layouts, plus page resets on guest search, stat-card filters, and the view toggle.
3. The two owning test files listed in §5 — additive tests only; all existing tests stay green.
4. Additive updates in `docs/pages/staff.md` and `docs/pages/tables.md`.
5. This spec and `docs/superpowers/plans/2026-11-29-pagination-staff-and-event-tables.md` (authored here; read-only during implementation).

### Out of scope

- No shared pagination component, hook, utility, barrel export, or module-to-module import. No Redux or URL/search-param state.
- No change to `StaffCard`, `StaffTable`, `StaffFilters`, `TableCard`, `FloorCanvas`, `renderClearSearchAdornment`, or `src/utils/mui/clearSearchAdornment.tsx`.
- No change to label sorting, filter predicates, header counts, routes, RBAC, Firestore rules, Redux slices, query keys, or data hooks.
- No change to the Floor Plan tab, dialogs/modals, empty/error/loading states, field counts, test ids, placeholders, or existing responsive rules.
- No new source or test file, no new `data-testid`, and no other docs.
- No staging, commit, push, reset, or stash at any point; commits are left to an external process.

## 3. Baseline and evidence

- Staff: `users` at `src/modules/staff/pages/StaffPage.tsx:65-69`; `staffMembers` mapping at `:121-141`; `filteredStaff` at `:189-210`; filter state at `:78-83`; mobile/desktop render branch at `:511-524` (`StaffTable` at `:521`); `StaffFilters` mounts at `:457-466` and `:557-568`.
- Events: `tables` at `src/modules/tables/pages/EventAllTablesPage.tsx:138`; `filteredTables` at `:483-516`; filter state at `:253-263`; Table List scroll area at `:843-912` (grid `:887-896`, list `:897-907`); stat filter at `:521-523`; guest search at `:716-751`; view toggle at `:753-781`.
- Closest in-repo pattern: `src/modules/dashboard/components/RecentActivityCard.tsx:7-18` and `:50-61` — 1-based `Pagination`, `Math.max(1, Math.ceil(...))`, render-time clamp, and conditional rendering only when there is more than one page.
- Existing tests to extend: `src/modules/staff/pages/__tests__/StaffPage.test.tsx:857-991` and `:1843-2110`; `src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx:614-667`, `:678-887`, `:888-905`. The Event test file has pre-existing uncommitted clear-search edits; preserve them exactly and append only.

## 4. Locked design contract

### 4.1 State and derivation (both pages)

- **Approach A only:** a module-level `const PAGE_SIZE = 10;` in each page file and a page-local `const [page, setPage] = useState(1);`. Nothing is extracted, exported, persisted, or shared.
- 1-based MUI `Pagination`, matching `RecentActivityCard`.
- `totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))`.
- Render-time clamp: `const safePage = Math.min(page, totalPages);`. **No effect** clamps the page. The clamp must happen during render so a shrinking collection shows the last valid page immediately instead of flashing an empty slice for one frame.
- Both the display slice and the `Pagination page` prop use `safePage`: `filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)`.
- The slice is for display only. Header counts and all predicates continue to use the full filtered array (`staffMembers.length` for Staff, `filteredTables.length` for EventAllTables).

### 4.2 Markup (both pages)

Rendered only when `totalPages > 1`, inside the already-existing scroll/list area, after the card stack/table or after the grid/list branch:

```tsx
{totalPages > 1 ? (
    <Box sx={{display: 'flex', justifyContent: 'center', mt: 2}}>
        <Pagination
            size='small'
            shape='rounded'
            count={totalPages}
            page={safePage}
            onChange={(_event, newPage) => setPage(newPage)}
            aria-label='Staff pagination'
            sx={{
                '& .MuiPaginationItem-page, & .MuiPaginationItem-previousNext': {
                    minWidth: {xs: 44, sm: 26},
                    minHeight: {xs: 44, sm: 'auto'},
                },
            }}
        />
    </Box>
) : null}
```

- The `aria-label` is `Staff pagination` on `/admin/staff` and `Event tables pagination` on the event tables page. No `data-testid`.
- The responsive `sx` above is required **verbatim on both elements**. It uses only the two slot selectors `.MuiPaginationItem-page` and `.MuiPaginationItem-previousNext`. Do not target `.MuiPaginationItem-root`, `.MuiPagination-sizeSmall`, `.MuiPagination-ul`, or ellipsis; do not add height, padding, margin, borderRadius, or color overrides. Ellipsis stays compact.
- Touch targets are 44×44 below `sm` and 26px wide / natural height from `sm`, giving operators a thumb-sized mobile control without inflating the desktop toolbar.

### 4.3 Staff-specific behavior

- Mobile (`<sm`): the existing `StaffCard` stack renders **10 cards per page**; there is no table-to-card conversion and no new responsive branch.
- Desktop/tablet (`sm+`): the existing `StaffTable` renders **10 rows per page**. It is still a table, not a card list.
- Pagination lives inside the existing `PageScrollArea`, after the mobile stack or the table.
- Header helper stays exactly ``Manage users - ${staffMembers.length} user(s)`` (including the existing singular/plural branch); it never reports the page size.
- Reset page to `1` through page-local wrapper callbacks on: search typing, search clear (both desktop bar and mobile sheet `StaffFilters` mounts), role filter, and venue filter. Do **not** reset on dialog open/close.

### 4.4 EventAllTables-specific behavior

- Table List tab: both grid and list modes render **10 `TableCard`s per page** from `pagedTables`. Pagination sits inside the existing Table List scroll `Container`, after the grid/list branch.
- The Floor Plan tab is untouched and renders no pagination.
- Header count stays exactly ``All Tables (${filteredTables.length})``.
- Reset page to `1` through page-local callbacks on: guest search typing and clear-adornment click, stat-card filter clicks (including toggle-off back to `all`), and grid/list view toggle. Do **not** reset on tab changes or on the sort menu's no-op option clicks.

## 5. File-by-file change map

| File | Change |
|------|--------|
| `src/modules/staff/pages/StaffPage.tsx` | Add `Pagination` import, `PAGE_SIZE`, `page` state, `totalPages`/`safePage`/`pagedStaff`, three reset wrappers, both filter mounts' callbacks, and the conditional Pagination block. |
| `src/modules/tables/pages/EventAllTablesPage.tsx` | Add `Pagination` import, `PAGE_SIZE`, `page` state, `totalPages`/`safePage`/`pagedTables`, search/filter/view reset wiring, and the conditional Pagination block. |
| `src/modules/staff/pages/__tests__/StaffPage.test.tsx` | Append a `pagination` describe block: hide ≤10, show at 11+, page-2 contents, clamp, search/clear/role/venue resets, mobile cards vs desktop rows, unchanged count. |
| `src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx` | Append a `pagination` describe block: hide ≤10, show at 11+, 10 cards in grid/list, page-2 contents, clamp, search/clear/stat/view resets, no reset on tab/sort, unchanged count, Floor Plan unaffected. Add `within` to the existing RTL import. |
| `docs/pages/staff.md` | Additive pagination note in the header and a short "Pagination" subsection under Layout; mention hidden state and clamp under States/Edge Cases. |
| `docs/pages/tables.md` | Additive pagination note in the header and a "Pagination (Table List tab)" subsection under Tabs and controls; note the Floor Plan tab is unaffected. |

## 6. Data and state flow

1. Data hooks fetch the full collection exactly as today.
2. Existing memoized filtering/sorting produces `filteredStaff` or `filteredTables` (full array).
3. `totalPages` derives from that full array length; `safePage` clamps local `page` during render.
4. Only the slice `pagedStaff`/`pagedTables` is mapped to cards/rows.
5. A filter or view change calls a page-local wrapper that writes the filter state **and** `setPage(1)` in the same event handler — no `useEffect`, no ref, no external store.
6. A Pagination click calls `setPage(newPage)` directly; the next render re-clamps if the filtered array changed size in between.

Why no effect clamp: an effect would render the stale page once before correcting it, producing an empty list flash when a filter removes the current page. Render-time clamping matches the approved `RecentActivityCard` pattern.

## 7. Accessibility and responsive behavior

- Each `Pagination` is a labeled navigation landmark (`aria-label` values in §4.2); page buttons keep MUI's native `Go to page N` / `page N` accessible names and `aria-current`.
- No new test ids; tests query by role/name and existing placeholders/test ids.
- Mobile slot sizing uses only the two approved selectors so previous/next and numbered buttons are thumb-sized while the ellipsis remains compact.
- Existing 44px mobile filter triggers, card/row layouts, nav reserve, and breakpoint display rules are untouched.

## 8. Test strategy

- Tests are written first and observed red before implementation in each owning test file.
- Staff fixtures build N local users with sequential `PageN User` names and alternating `venue-1`/`venue-2` assignment so filter-reset tests are deterministic.
- Event fixtures build N local tables with zero-padded `Table NN` labels and canvas coordinates; an optional reservation helper attaches guest `John Doe` to the first table for search-reset coverage.
- Coverage must be ≥90% lines/functions/branches/statements for both changed page sources.
- Full verification: targeted Vitest, coverage, lint, `typecheck:prod`, `docs:drift`, mandatory `syncing-docs-to-diff` **CLEARED**, reviewer/tester/validator, `git diff --check`.

## 9. Documentation impact

Only the two page docs listed in §5 receive additive notes. The spec and plan are implementation inputs and are not edited during implementation. Docs must describe the reset triggers, the 10-item page size, the render-time clamp, the exact aria labels, and the fact that counts still reflect the full filtered collection.

## 10. Risks and anti-patterns

- **Stale page after filtering:** solved by wrapper callbacks; never by an effect or by resetting inside a child component.
- **Accidental global abstraction:** rejected by the approved contract; duplicate the tiny const/state/sx in the two pages on purpose.
- **Wrong slice source:** always slice `filteredStaff`/`filteredTables`, never `staffMembers`/`tables`, or filters would appear broken.
- **Header drift:** never swap `staffMembers.length`/`filteredTables.length` for paged lengths.
- **Over-styled pagination:** the approved `sx` is exhaustive; extra slot selectors or color/height overrides are regressions.
- **Baseline churn:** the working tree already contains unrelated uncommitted edits (including three removed comments in the Event test file); implementation must not modify, revert, or restage them.

## 11. Acceptance criteria

1. `/admin/staff` shows no pagination at ≤10 users and a centered, labeled pagination at 11+.
2. Desktop shows 10 table rows/page; mobile shows 10 cards/page; both page correctly to page 2.
3. Staff search typing/clear in both mounts, role, and venue resets page to 1; dialog open/close does not.
4. The event Table List tab shows no pagination at ≤10 tables and 10 cards/page in both grid and list modes at 11+.
5. Guest search typing/clear, stat filters (including toggle-off), and view toggle reset page to 1; tab changes and sort clicks do not.
6. Shrinking the filtered collection across a page boundary clamps during render with no empty flash.
7. Both header counts remain full-collection counts; Floor Plan and all existing states are unchanged.
8. Both Pagination elements carry the exact approved responsive `sx` and their distinct aria labels; no new test id.
9. Targeted tests, coverage ≥90%, lint, typecheck, docs drift, docs-sync CLEARED, and review gates pass; `git diff --check` is clean; no commit/push is made.

## 12. Verification plan (authoring-only)

Commands are for the implementing agent; **this spec/plan were authored without running any test, lint, typecheck, or docs command**.

- Targeted tests (host): `npx vitest run src/modules/staff/pages/__tests__/StaffPage.test.tsx src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx`
- Docker fallback if `EACCES`: `docker exec -w /usr/src/app react_app npx vitest run src/modules/staff/pages/__tests__/StaffPage.test.tsx src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx`
- Coverage ≥90% for both changed page sources, then `npm run lint`, `npm run typecheck:prod`, `npm run docs:drift`.
- Mandatory Docs-Sync gate against the implementation diff must report `CLEARED` before reviewer/tester/validator sign off.
- Final `git diff --check` must be clean. No `git add`, `git commit`, `git push`, `git reset`, or `git stash`; commits are the external process's responsibility.
