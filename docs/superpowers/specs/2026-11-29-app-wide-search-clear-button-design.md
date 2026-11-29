# Design Spec — App-Wide Search Clear Button Consistency

> Date: 2026-11-29
> Status: **APPROVED — ready for implementation**
> Surface: every application search/filter `TextField` except the reservations module, on `/operations/events`,
> `/operations/tables`, `/operations/tables/events/2X61pd4IeT6lS0kc3EWJ/manage`, `/admin/staff` (header bar and mobile
> filter sheet), `/admin/roles` (role search and permission catalog search), and the `/analytics` Team performance
> section. Desktop and mobile versions of each field get the same affordance.
> Artifact scope: this spec only. Source, test, and page-doc edits belong to the implementation task; no staging,
> commit, or push.

## 1. Request and purpose

The user asked: "All over the application where I have this Search filter field, implement this button in both desktop
and mobile versions." The referenced behavior is the small `X` clear button already shipped on reservation search:
a muted `ClearRounded` icon inside the field's end adornment that clears the controlled query with one tap. All
recommendations were pre-approved; the implementation must not break existing behavior.

Purpose: make clear-query behavior consistent across the app so an operator never has to select-all/backspace in a
search field, on either a desktop or a mobile viewport. The affordance is a local end adornment inside each existing
field. It does not add a control to the page tools row, does not add a second field instance, and does not change what
a search matches.

Approved decisions (all confirmed; no design questions remain open):

- **Exact inventory:** eight source `TextField` locations in seven files produce nine mounted instances: Events (1),
  Tables (`search-mobile` + `search-desktop`, sharing one state), Event guest search (1), `StaffFilters` (1 source
  field mounted twice: header bar + mobile sheet), Roles search (1), Permission catalog search (1), and Analytics
  Team performance search (1). No other search field is in scope.
- **One shared pure helper:** `src/utils/mui/clearSearchAdornment.tsx` exports a single pure function used by all eight
  locations. It adds no component, no `src/utils/mui/index.ts` barrel entry, and no module-to-module import.
- **Adornment:** `slotProps.input.endAdornment` receives the helper result; the existing `startAdornment` search icon
  stays in every field.
- **Strict visibility:** the button is rendered only when `value !== ''`; whitespace-only text is non-empty and
  clearable; clicking clears to exactly `''`. No trimming, normalization, debounce, or custom filtering.
- **Native button:** MUI `IconButton` with `aria-label='Clear search'`, a 16px `ClearRounded` icon, and
  `theme.palette.textMuted`. There is no custom key handler, focus management, state, effect, or ref.
- **Responsive target:** `minWidth`/`minHeight` are `{xs: 44, sm: 24}` and padding is `p: 0.5`; the icon font size is
  `16px`. Field heights, radii, widths, placeholders, test ids, and CSS display rules are unchanged.
- **No behavioral change:** predicates, sorting, pagination, route/Redux/Firestore/query keys, and all filter states
  are unchanged. Events pagination keeps its existing `visibleCount` reset on every search change, including clear.

## 2. Scope

### In scope

1. `src/utils/mui/clearSearchAdornment.tsx` — create the shared pure helper described in §4.
2. `src/utils/__tests__/mui/clearSearchAdornment.test.tsx` — create its dedicated suite with ≥90% coverage.
3. The eight source locations listed in §5, each adding one `endAdornment` line through the existing
   `slotProps.input` object. No other source change is needed except the Events `handleSearchChange` signature change
   in §6.
4. The owning test files listed in §10 — extend them, keeping all existing tests green.
5. Additive doc updates in the five page docs listed in §7.
6. This spec at `docs/superpowers/specs/2026-11-29-app-wide-search-clear-button-design.md` and the plan at
   `docs/superpowers/plans/2026-11-29-app-wide-search-clear-button.md` (authored here; read-only during implementation).

### Out of scope

- No change to `src/modules/reservations/**`. Its separate local helper
  `src/modules/reservations/components/ReservationSearch.tsx` has a different signature and uncommitted baseline
  work; it is not imported, refactored, or deleted by this change.
- No change to unused `src/modules/staff/components/StaffSearch.tsx` and no change to the existing cross-module import
  `searchFieldSx` from `@modules/permissions/styles/PermissionsPage.styles` at `src/modules/staff/components/StaffFilters.tsx:7`.
- No change to `docs/index.md`, `docs/roadmap/**`, `docs/pages/reservations.md`, or any pre-existing uncommitted file.
- No new field instance, `data-testid`, placeholder, geometry, CSS display rule, breakpoint, SASS, `styled()` component,
  theme token, tooltip, `titleAccess`, `tabIndex` override, or button test id.
- No custom key handler, focus restoration, caret handling, debounce, effect, ref, component, prop, type, or Redux/
  Firestore/query-key change.
- No staging, commit, or push at any point.

## 3. UX and behavior contract

- Visibility is exactly `value !== ''`. An empty query renders no button anywhere in the document. A whitespace-only
  query (`'   '`) is a non-empty value and renders a button.
- Clicking the button calls the field's existing `onChange` exactly once with `''`. The controlled value becomes `''`,
  so the button disappears on the next render. The callback receives the raw empty string, not `undefined` or a
  normalized value.
- One mounted field yields at most one clear button. The two Tables fields share one `searchQuery`, so both show a
  button for the same non-empty value and both clear when either button is clicked. The one `StaffFilters` source
  field is mounted in two contexts (header bar and mobile sheet); each mounted instance has its own button driven by
  the same `searchValue`/`onSearchChange` props.
- Typing, filtering, sorting, pagination, and empty-state behavior are unchanged. Clearing is equivalent to typing an
  empty string into that field, except that Events also resets pagination because its existing change handler does so.
- Events: `handleSearchChange` must keep its `setVisibleCount(EVENTS_PER_PAGE)` call after conversion to
  `(nextValue: string) => void`, and the `TextField` must call it with `event.target.value`.
- Analytics: the existing `useEffect(() => setPage(0), [search, sortKey, direction, isDesktop])` already resets
  pagination when `search` becomes `''`; it is not modified.
- No focus or caret restoration is added. The user taps the button and can immediately type again in the field.

## 4. Responsive and accessibility contract

`src/utils/mui/clearSearchAdornment.tsx` must export exactly this signature and render exactly this tree:

```tsx
export function renderClearSearchAdornment(
    value: string,
    onChange: (nextValue: string) => void,
    theme: Theme,
): React.JSX.Element | undefined {
    return value !== '' ? (
        <InputAdornment position='end'>
            <IconButton
                aria-label='Clear search'
                onClick={() => onChange('')}
                sx={{
                    minWidth: {xs: 44, sm: 24},
                    minHeight: {xs: 44, sm: 24},
                    p: 0.5,
                    color: theme.palette.textMuted,
                }}
            >
                <ClearRounded sx={{fontSize: '16px'}} />
            </IconButton>
        </InputAdornment>
    ) : undefined;
}
```

Imports are limited to `IconButton` and `InputAdornment` from `@mui/material`, `Theme` from `@mui/material/styles`, and
`ClearRounded` from `@mui/icons-material/ClearRounded`. There is no React runtime import and no `size` prop on the
`IconButton`.

- The button is a native `<button>` from MUI `IconButton`; Enter/Space activation is browser-native and must not be
  reimplemented. The accessible name is exactly `Clear search` via `aria-label`.
- Below `sm` the target is at least 44×44px for touch; from `sm` up it is compact at about 24×24px (`p: 0.5` and the
  16px icon remain in both ranges). The responsive values live only in the helper's `sx`.
- Color is `theme.palette.textMuted`, consistent with every existing search icon in scope.
- No field's `height`, `borderRadius`, `width`, `display`, `fullWidth`, label, placeholder, or `startAdornment` changes.
  The end adornment is inside the existing `MuiInputBase-root`, so no layout overflow is introduced at 360px, 768px,
  or 1440px.

## 5. Exact field inventory

| # | Route / surface | Source location | Field locator | Mounts | State owner |
|---|-----------------|-----------------|---------------|--------|-------------|
| 1 | `/operations/events` | `src/modules/events/pages/EventsPage.tsx` inline search field in `tools` (near `:334`) | placeholder `Search events...`; no `data-testid` | 1 | `searchQuery` via `handleSearchChange` |
| 2 | `/operations/tables` | `src/modules/tables/pages/TablesPage.tsx` mobile field (near `:249`) | `data-testid='search-mobile'`, `display: {xs: 'flex', sm: 'none'}` | 1 | shared `searchQuery` / `setSearchQuery` |
| 3 | `/operations/tables` | `src/modules/tables/pages/TablesPage.tsx` desktop field (near `:288`) | `data-testid='search-desktop'`, `display: {xs: 'none', sm: 'flex'}` | 1 | shared `searchQuery` / `setSearchQuery` |
| 4 | `/operations/tables/events/2X61pd4IeT6lS0kc3EWJ/manage` | `src/modules/tables/pages/EventAllTablesPage.tsx` `Table List` guest search (near `:715`) | placeholder `Search guests...` | 1 | `searchQuery` / `setSearchQuery` |
| 5 | `/admin/staff` header bar and `<sm` filter sheet | `src/modules/staff/components/StaffFilters.tsx` search field (near `:227`) | `data-testid='search-input'`, placeholder `Search users...` | 2 (props `sheetMode: false` and `true`) | `searchValue` / `onSearchChange` props |
| 6 | `/admin/roles` Roles tab | `src/modules/permissions/components/RolesSearch.tsx` (near `:14`) | `data-testid='search-input'`, `aria-label='Search roles'` | 1 | `value` / `onChange` props |
| 7 | `/admin/roles` Permissions tab | `src/modules/permissions/components/PermissionCatalogTab.tsx` (near `:76`) | `data-testid='permissions-search'`, `aria-label='Search permissions'` | 1 | local `search` / `setSearch` |
| 8 | `/analytics` Team performance | `src/modules/analytics/components/TeamPerformanceTable.tsx` (near `:170`) | `data-testid='analytics-team-search'` on the `<input>` via `slotProps.htmlInput` | 1 | local `search` / `setSearch` |

Totals: 8 source locations, 7 files, 9 mounted instances (Tables contributes 2 fields; `StaffFilters` contributes 2
mount contexts). No reservations field, no `StaffSearch.tsx`, and no other search field is included.

## 6. Data and state flow

- The helper is pure: `renderClearSearchAdornment(value, onChange, theme)` reads no hook, context, or module state. It
  returns `undefined` for `''`, otherwise JSX. Each caller already has all three inputs (`useTheme()` or `theme`
  callback parameter, the controlled value, and the owner's setter/handler).
- Consumption is via the existing `slotProps.input` object: add `endAdornment: renderClearSearchAdornment(...)` next
  to the existing `startAdornment`. Events uses its inline search `TextField`; the helper's own `InputAdornment` means
  no new import of `InputAdornment` is needed in `EventsPage.tsx`.
- `EventsPage.tsx` only changes the handler signature:
  `(e: React.ChangeEvent<HTMLInputElement>) => { setSearchQuery(e.target.value); setVisibleCount(EVENTS_PER_PAGE); }`
  becomes `(nextValue: string): void => { setSearchQuery(nextValue); setVisibleCount(EVENTS_PER_PAGE); }`, and the
  field's `onChange` becomes `(event) => handleSearchChange(event.target.value)`. The helper receives
  `handleSearchChange` directly so clearing resets `visibleCount` through the same path as typing.
- Tables, EventAllTables, PermissionCatalogTab, and TeamPerformanceTable pass their existing `setSearchQuery` /
  `setSearch` directly (both are `Dispatch<SetStateAction<string>>`, assignable to `(nextValue: string) => void`);
  no wrapper callback is required. `StaffFilters` and `RolesSearch` pass their existing `onSearchChange` / `onChange`
  props.
- No new state, effect, ref, reducer, query key, Firestore read/write, route change, or props/type change is introduced.

## 7. Documentation impact

Update additively (add sentences/bullets, do not rewrite or delete existing statements) in:

- `docs/pages/events.md` — `### Search` and the `Load More` note: strict clear behavior and preserved pagination reset.
- `docs/pages/tables.md` — `### Filtering` and the `EventAllTablesPage` `Table List` row: both responsive fields and
  the guest search clear affordance.
- `docs/pages/staff.md` — `### Filter Bar (StaffFilters)` and `### Mobile Filter Sheet`: the same one-source field in
  both mount contexts.
- `docs/pages/permissions.md` — UI Sections 4 and 5: role search and catalog search clear buttons.
- `docs/pages/analytics-reports.md` — item 4, Team performance: desktop/mobile clear button and unchanged page reset.

No index, roadmap, reservations doc, architecture doc, memory file, or pre-existing uncommitted doc is touched.

## 8. Risks and mitigations

- **Duplicate role-name buttons:** `IconButton` has no `data-testid`; tests must query by role/name inside the owning
  field (`within(...).getByRole('button', {name: 'Clear search', hidden: true})`), never with a global `getByRole` where
  two fields are mounted. Tables has two mounted fields; StaffPage mounts two `StaffFilters` instances.
- **Analytics test id is on the input:** `analytics-team-search` is attached via `slotProps.htmlInput`, not the field
  root. Scope with `screen.getByTestId('analytics-team-search').closest('.MuiTextField-root')` before calling `within`.
- **Events has no field test id:** scope by placeholder or use the single global clear-button query on that page.
- **Strict predicate:** whitespace-only must still show the button; do not introduce `.trim()` in the visibility test.
  Filtering predicates themselves keep their existing trim behavior.
- **Existing reservations helper has a different signature:** it takes a fourth `hasTouchTarget: boolean` and is local
  to `ReservationSearch.tsx`. Do not import it, copy it with four arguments, modify it, or touch uncommitted reservation
  work. The new helper has exactly three parameters.
- **Baseline work:** the repo has unrelated uncommitted changes (reservations, floorEditor, several docs). Do not
  stage, reset, overwrite, or include them in this change.
- **Responsive CSS in tests:** happy-dom does not apply media queries; assert the generated Emotion rules (44px base,
  24px under `@media (min-width:600px)`) in the helper suite instead of relying on computed desktop styles.

## 9. Acceptance criteria

- [ ] The shared helper exists at the exact path/API in §4, has a dedicated test suite at ≥90% coverage, and is not
      exported from `src/utils/mui/index.ts`.
- [ ] All eight source locations in §5 call the helper through `slotProps.input.endAdornment`; no field gains a new
      test id, placeholder, geometry rule, or display rule.
- [ ] Each non-empty field renders exactly one native `button` named `Clear search`; empty fields render none;
      whitespace-only fields render one.
- [ ] Clicking any button calls that field's existing change callback once with `''`, and the controlled value becomes
      empty so the button disappears.
- [ ] Tables' two fields clear together from either button; Staff header and sheet contexts each clear through the
      same props; Events retains its `visibleCount` reset; Analytics retains its page reset.
- [ ] Owning test files are extended and all targeted suites pass, with all pre-existing tests still green.
- [ ] Five page docs are updated additively; no forbidden file is touched.
- [ ] `npm run lint`, `npm run typecheck:prod`, `npm run docs:drift`, the mandatory `syncing-docs-to-diff` gate
      (`CLEARED`), and `git diff --check` all succeed. No commit or push is made.

## 10. Verification plan

Authoring-only note: this spec and its plan were written without running tests. Implementation verification is:

1. Host-first targeted tests (Docker fallback `docker exec -w /usr/src/app react_app npx vitest run ...` **only** when
   `EACCES` appears):
   - `npx vitest run src/utils/__tests__/mui/clearSearchAdornment.test.tsx`
   - `npx vitest run src/modules/events/__tests__/EventsPage.test.tsx`
   - `npx vitest run src/modules/tables/pages/__tests__/TablesPage.test.tsx`
   - `npx vitest run src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx`
   - `npx vitest run src/modules/staff/__tests__/StaffFilters.test.tsx src/modules/staff/pages/__tests__/StaffPage.test.tsx`
   - `npx vitest run src/modules/permissions/__tests__/components/RolesSearch.test.tsx src/modules/permissions/__tests__/components/PermissionCatalogTab.test.tsx`
   - `npx vitest run src/modules/analytics/__tests__/components/TeamPerformanceTable.test.tsx`
2. Helper coverage (≥90% lines/functions/branches/statements, expected 100%):
   `npx vitest run src/utils/__tests__/mui/clearSearchAdornment.test.tsx --coverage --coverage.include=src/utils/mui/clearSearchAdornment.tsx --coverage.reporter=text --coverage.thresholds.lines=90 --coverage.thresholds.functions=90 --coverage.thresholds.branches=90 --coverage.thresholds.statements=90`
3. Full gates: `npm run lint`, `npm run typecheck:prod`, `npm run docs:drift`.
4. Mandatory `syncing-docs-to-diff` gate on the implementation diff; report must be `CLEARED` before handoff.
5. Reviewer, tester, and validator handoff per `.ai/orchestration/execution-flow.md`.
6. Finish with `git diff --check` and `git status --short --untracked-files=all`. Committing and pushing are forbidden;
   the implementer must leave the working tree uncommitted.
