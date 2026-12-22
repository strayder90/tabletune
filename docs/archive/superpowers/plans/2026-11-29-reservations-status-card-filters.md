# Reservations Status-Card Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `/operations/reservations` tab strip with four clickable gradient status cards that drive the existing `activeTab` filter, with `CHECKED` as the exact third label.

**Architecture:** `useReservationsPage` keeps `activeTab`/`setActiveTab` as the only filter state; `StatCards` becomes a controlled `ButtonBase` filter group that calls `onSelect` with existing `TabType` values, and `ReservationsPage` wires it directly while the tabs component is removed. No data, query, routing, or state-shape changes are introduced.

**Tech Stack:** React 19 + TypeScript strict, MUI 9 (`ButtonBase`, `Grid`, `Box`, `Typography`, `@mui/icons-material`), Vitest 4 + React Testing Library + jest-dom, npm scripts `lint` / `typecheck:prod` / `docs:drift`.

## Global Constraints

- Approved spec (read-only source of truth): `docs/superpowers/specs/2026-11-29-reservations-status-card-filters-design.md`, status `APPROVED — ready for implementation`. Do not edit it.
- MVP phase: Phase 3 — Reservations (`docs/roadmap.md`); this is a UI refinement of the completed reservations page, not Phase 4/5 work.
- Exact mapping: Total → `history` / `GridViewOutlined`; Pending → `upcoming` / `BoltOutlined`; `CHECKED` → `checked_in` / `CheckCircleOutlined`; Waiting → `waiting` / `HourglassEmptyOutlined`. Default is Total via `useState<TabType>('history')`.
- Selection: exactly one card selected; re-click keeps the filter; no toggle-off; search still bypasses the card filter.
- StatCards contract: `stats`, `activeTab: TabType`, `onSelect: (tab: TabType) => void`; `ButtonBase`, `aria-pressed`, `data-selected`, focus-visible ring, `aria-hidden` icons, selected primary outline + stronger elevation; gradients, responsive grid, and typography unchanged; ≥44px touch target.
- Page contract: render `<StatCards stats={...} activeTab={activeTab} onSelect={setActiveTab} />`, remove `ReservationTabs`, empty copy exactly `Try adjusting the status filter.`
- Keep the existing local `StatCardsProps`/`StatCardConfig` interfaces in `StatCards.tsx` (pre-existing pattern); do not edit `src/modules/reservations/types.ts` because the approved spec forbids a type change.
- Responsive contract: existing `xs`/`md` breakpoints only; no SASS, `styled()`, CSS `order`, custom breakpoint, or in-sheet duplicate; verify 360px/768px/1440px with no horizontal overflow.
- Tests: update only `StatCards.test.tsx`, `ReservationsPage.test.tsx`, and `useReservationsPage.test.tsx`; add no test file, component, or page. Changed component files need ≥90% coverage in all four metrics; do not lower the 85% global threshold in `vitest.config.ts`.
- Docs: update only `docs/pages/reservations.md` per spec §7; the mandatory `syncing-docs-to-diff` report must be `CLEARED` before handoff.
- No Firestore/schema/rules/index/route/Redux/auth/service/type/URL/filter-predicate/stat/search/state-shape change; no commit and no push.
- Preserve all pre-existing uncommitted diffs from earlier tasks; do not revert, restage, or overwrite them.
- Vitest commands below use `npx vitest run <paths>`. `npm test -- <paths>` is the npm-script equivalent. If the host fails with `EACCES` on root-owned `node_modules/.cache`, rerun the identical arguments inside Docker: `docker exec -w /usr/src/app react_app npx vitest run <paths>`.

---

## Scope

**In scope**

1. `src/modules/reservations/hooks/useReservationsPage.ts` — one initializer change: `'upcoming'` → `'history'`.
2. `src/modules/reservations/components/StatCards.tsx` — filter props, exact config mapping/icons, `ButtonBase`, `aria-pressed`, `data-selected`, selected outline/elevation, focus ring.
3. `src/modules/reservations/pages/ReservationsPage.tsx` — wire `activeTab`/`setActiveTab` into `StatCards`, delete the tabs block/import, change empty copy.
4. `src/modules/reservations/components/ReservationTabs.tsx` — delete.
5. The three named existing test suites — targeted updates only; no new test file.
6. `docs/pages/reservations.md` — targeted sections per spec §7.
7. Full verification, coverage report, manual responsive smoke, and the mandatory docs-sync gate.

**Out of scope**

- No new production/test/page/component file, no new breakpoint, no CSS `order`, no SASS, no `styled()`.
- No edit to `src/modules/reservations/types.ts`, `src/modules/routes.tsx`, services, config, `.ai/`, the approved spec, earlier specs/plans, `docs/index.md`, or any doc other than `docs/pages/reservations.md`.
- No change to filtering predicates, stats computation, search semantics/bypass, hook state shape/query flow, event selection, dialogs, cards/table, mobile filter sheet, permissions, or URL behavior.
- Other `Checked In` status text (badges, detail modal, unrelated tests) stays unchanged on purpose.
- No commit, push, branch, or worktree operation.

## Assumptions

- The approved spec resolves all design questions; no further product decision is needed.
- Current source was verified: hook initializer at `useReservationsPage.ts:199`; hook default assertion at `useReservationsPage.test.tsx:338-339`; `StatCards.tsx:5-40` has only `key`/`label`/`gradient`; `ReservationTabs.tsx:16-21` supplies the four icons; page renders cards at `:433` and tabs at `:435-441`; empty copy at `:643`; page test default `activeTab` at `:201`, card-label assertion at `:336`, and tab-interaction test at `:1653-1680`.
- MUI icon test ids (`GridViewOutlinedIcon`, `BoltOutlinedIcon`, `CheckCircleOutlinedIcon`, `HourglassEmptyOutlinedIcon`) are generated by `@mui/material/SvgIcon/createSvgIcon` in test builds, and `SvgIcon` sets `aria-hidden="true"` when no `titleAccess` is supplied.
- `@testing-library/user-event` is not installed; this repo's suites use `fireEvent` for clicks, which is sufficient for the controlled `ButtonBase` `onClick` assertions.
- `ThemeProvider` is exported from `@utils/mui` with the app theme used for `primary.main` and `shadows[8]` assertions.
- `docs/pages/reservations.md` already has pre-existing uncommitted changes from earlier tasks; every docs edit below is a targeted replacement that leaves unrelated lines byte-for-byte untouched.

## Acceptance Criteria

1. The implementation diff is limited to the seven files plus one deletion in Scope; no new production/test file and no new component is added. Pre-existing uncommitted work remains untouched.
2. `StatCards` accepts exactly `stats`, `activeTab: TabType`, and `onSelect: (tab: TabType) => void`; the four cards map exactly to `history`/`GridViewOutlined`, `upcoming`/`BoltOutlined`, `checked_in`/`CheckCircleOutlined`, `waiting`/`HourglassEmptyOutlined` with labels `Total`, `Pending`, `CHECKED`, `Waiting`.
3. Total is selected by default via `useState<TabType>('history')`; exactly one card is selected at all times and re-clicking a selected card calls `onSelect` with the same value and never clears the filter.
4. Each card is a `ButtonBase` with `aria-pressed`, `data-selected`, ≥44px touch target, `aria-hidden` icon, visible focus-visible ring, and native keyboard activation; the selected card keeps its gradient and gains a `2px` primary outline with `outlineOffset: 2` plus `theme.shadows[8]`; unselected cards are visually unchanged.
5. `<ReservationTabs>` is gone from the page and `ReservationTabs.tsx` is deleted; filtering, stats, search, event, dialog, and permission behavior are unchanged.
6. Empty-state copy reads exactly `Try adjusting the status filter.`; the four-card row stays responsive with no horizontal overflow at 360px/768px/1440px and no custom breakpoint, CSS `order`, SASS, or styled component.
7. The three named test suites assert labels, numbers, icons, selection state/style, exact `onSelect` values, page-level wiring, tab removal, and the updated hook default while existing search/edit/wait-list/Event/mobile-sheet tests stay green.
8. `docs/pages/reservations.md` matches spec §7, all verification commands pass, changed component files report ≥90% coverage in all four metrics, and the mandatory docs-sync report is `CLEARED` before handoff.
9. No Firestore/schema/rules/index/route/Redux/auth/service/type/URL/filter-predicate/stat/search/state-shape change; no commit or push is made.

## Impact Map

| Path | Change |
|------|--------|
| `src/modules/reservations/hooks/useReservationsPage.ts` | **Modify** — line 199 initializer only. |
| `src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx` | **Modify** — default assertion at `:338-339` only. |
| `src/modules/reservations/components/StatCards.tsx` | **Modify** — props, config icons/tabs, `ButtonBase` root, selection styling. |
| `src/modules/reservations/__tests__/components/StatCards.test.tsx` | **Modify** — replace existing suite with the exact suite in Task 2; no new file. |
| `src/modules/reservations/pages/ReservationsPage.tsx` | **Modify** — line 48 import, `:433-441` render block, line 643 copy. |
| `src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx` | **Modify** — `:201`, `:336`, insert one empty-state test before `:1289`, replace `:1653-1680`. |
| `src/modules/reservations/components/ReservationTabs.tsx` | **Delete** — no remaining caller after Task 3. |
| `docs/pages/reservations.md` | **Modify** — purpose, mobile-sheet sentence, components table, hook row, filtering section, search paragraph, states list. |
| `docs/superpowers/specs/2026-11-29-reservations-status-card-filters-design.md` | **Read only** — approved spec. |
| `src/modules/reservations/types.ts`, `src/modules/routes.tsx`, services, config, `.ai/**`, `docs/index.md` | **Verified no change** — spec §2 excludes them; docs-sync gate confirms. |

**Risk flags**

| Risk | Level | Why / mitigation |
|------|-------|------------------|
| Default filter flips from Upcoming to Total | Medium | Hook and page default assertions are updated in Tasks 1 and 3; the full suite protects all other tab-predicate and cross-status search cases. |
| Page suite has broad tab/card coupling | Medium | Replace only the four exact blocks listed in Task 3; line 336 changes because the card label is now `CHECKED`, not because status badges changed. |
| `CHECKED` is intentionally shorter | Low | Only the stat-card label changes; other `Checked In` status text stays unchanged per spec §9. |
| Search bypass may surprise operators | Low | Hook j/j2 tests remain unchanged; docs explicitly state that a query searches every status and ignores the selected card. |
| Stale `ReservationTabs` references outside the approved file list | Medium | Spec §9 flags docs/codebase and permissions docs; grep also finds `.ai/` notes and a comment in `PermissionsTabs.tsx`. The docs-sync gate must triage/record them without editing out-of-scope files. |
| Pre-existing uncommitted work | Medium | Targeted replacements only; final status must show earlier diffs unchanged plus this task's exact additions/deletion. |
| Host Vitest cache permissions | Low | Use the documented Docker fallback command with identical test paths when `EACCES` occurs. |

## File structure and task order

1. **Task 1** — RED hook default assertion, then GREEN one-line initializer change.
2. **Task 2** — RED `StatCards` suite, then GREEN controlled `ButtonBase` card component.
3. **Task 3** — RED page suite updates, then GREEN page wiring/tabs removal/copy change.
4. **Task 4** — Delete `ReservationTabs.tsx` and verify no source references remain.
5. **Task 5** — Update `docs/pages/reservations.md` only.
6. **Task 6** — Full verification, coverage, manual responsive smoke, mandatory `CLEARED` docs-sync gate; no commit.

---

### Task 1: Hook default initializer and hook test (RED then GREEN)

**Files:**
- Test: `src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx` (modify `:338-339` only)
- Modify: `src/modules/reservations/hooks/useReservationsPage.ts` (line 199 only)

**Interfaces:**
- Consumes: the existing fixture in test `j. tab filtering and search over reservations` (`confirmed`, `checkedIn`, `waiting`) and the existing `useState<TabType>` in the hook.
- Produces: default `activeTab === 'history'` for the page and all later tests; no new export, type, state field, or predicate change.

- [ ] **Step 1: Replace the two-line default-tab assertion in the hook test at `:338-339` with exactly this block**

```ts
        // default history card + empty search shows every status
        expect(result.current.searchedData.map((r) => r.id)).toEqual(['r-confirmed', 'r-checked', 'r-waiting']);
```

- [ ] **Step 2: Run the targeted hook test and confirm RED**

```bash
npx vitest run src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx
```

Expected: FAIL in `j. tab filtering and search over reservations` — the default initializer is still `'upcoming'`, so the received array is `['r-confirmed']` instead of all three ids. All other hook tests remain green. If the host reports `EACCES`, rerun as `docker exec -w /usr/src/app react_app npx vitest run src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx`.

- [ ] **Step 3: Apply exactly this one-line replacement at `useReservationsPage.ts:199`**

```ts
-    const [activeTab, setActiveTab] = useState<TabType>('upcoming');
+    const [activeTab, setActiveTab] = useState<TabType>('history');
```

Do not change filtering, stats, search, query, or any other hook line.

- [ ] **Step 4: Run the targeted hook test and confirm GREEN**

```bash
npx vitest run src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx
```

Expected: PASS, including the unchanged checked-in, waiting, history, search, invalid-tab, and cross-status search cases. No commit.

---

### Task 2: StatCards filter control (RED then GREEN)

**Files:**
- Test: `src/modules/reservations/__tests__/components/StatCards.test.tsx` (replace entire existing file)
- Modify: `src/modules/reservations/components/StatCards.tsx` (replace entire existing file)

**Interfaces:**
- Consumes: `StatsData`/`TabType` from `@modules/reservations/types`, `ThemeProvider`/`theme` from `@utils/mui`, and the four gradient strings already in `StatCards.tsx`.
- Produces: `StatCards({stats, activeTab, onSelect})`; each `ButtonBase` calls `onSelect(cfg.tab)` with `history`/`upcoming`/`checked_in`/`waiting` and exposes `aria-pressed` plus `data-selected`; later tasks rely on these exact values.

- [ ] **Step 1: Replace the entire existing `StatCards.test.tsx` with exactly this file content**

```tsx
import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';

import {ThemeProvider, theme as appTheme} from '@utils/mui';
import StatCards from '@modules/reservations/components/StatCards';
import type {StatsData, TabType} from '@modules/reservations/types';

const mockStats: StatsData = {
    todayReservations: 5,
    checkedIn: 8,
    pending: 3,
    waitList: 2,
    history: 10,
};

function renderStatCards(activeTab: TabType = 'history', onSelect = vi.fn()) {
    return {
        onSelect,
        ...render(
            <ThemeProvider>
                <StatCards stats={mockStats} activeTab={activeTab} onSelect={onSelect} />
            </ThemeProvider>,
        ),
    };
}

function cardButtons(): HTMLElement[] {
    return screen.getAllByRole('button');
}

describe('StatCards', () => {
    test('renders all 4 stat cards with the exact labels', () => {
        renderStatCards();

        expect(screen.getByText('Total')).toBeInTheDocument();
        expect(screen.getByText('Pending')).toBeInTheDocument();
        expect(screen.getByText('CHECKED')).toBeInTheDocument();
        expect(screen.getByText('Waiting')).toBeInTheDocument();
        expect(screen.queryByText('Checked In')).not.toBeInTheDocument();
    });

    test('displays correct numbers from stats prop', () => {
        renderStatCards();

        expect(screen.getByText('5')).toBeInTheDocument();
        expect(screen.getByText('8')).toBeInTheDocument();
        expect(screen.getByText('3')).toBeInTheDocument();
        expect(screen.getByText('2')).toBeInTheDocument();
    });

    test('renders the exact mapped icon for each card with aria-hidden', () => {
        renderStatCards();

        const icons = [
            'GridViewOutlinedIcon',
            'BoltOutlinedIcon',
            'CheckCircleOutlinedIcon',
            'HourglassEmptyOutlinedIcon',
        ];

        for (const icon of icons) {
            expect(screen.getByTestId(icon)).toHaveAttribute('aria-hidden', 'true');
        }
    });

    test('marks only the active card as selected with primary outline and stronger elevation', () => {
        renderStatCards('history');
        const [total, pending, checked, waiting] = cardButtons();

        expect(total).toHaveAttribute('aria-pressed', 'true');
        expect(total).toHaveAttribute('data-selected', 'true');
        expect(total).toHaveStyle({
            minHeight: '44px',
            outline: `2px solid ${appTheme.palette.primary.main}`,
            outlineOffset: '2px',
            boxShadow: appTheme.shadows[8],
        });

        for (const card of [pending, checked, waiting]) {
            expect(card).toHaveAttribute('aria-pressed', 'false');
            expect(card).toHaveAttribute('data-selected', 'false');
            expect(card).not.toHaveStyle({outline: `2px solid ${appTheme.palette.primary.main}`});
            expect(card).not.toHaveStyle({boxShadow: appTheme.shadows[8]});
        }
    });

    test('clicks map to the exact tab values and re-clicking a selected card keeps it selected', () => {
        const onSelect = vi.fn();
        const view = renderStatCards('history', onSelect);
        const [total, pending, checked, waiting] = cardButtons();

        fireEvent.click(total);
        fireEvent.click(pending);
        fireEvent.click(checked);
        fireEvent.click(waiting);

        expect(onSelect.mock.calls.map(([tab]) => tab)).toEqual([
            'history',
            'upcoming',
            'checked_in',
            'waiting',
        ]);

        // Simulate the parent applying the last selection, then click again.
        view.rerender(
            <ThemeProvider>
                <StatCards stats={mockStats} activeTab='waiting' onSelect={onSelect} />
            </ThemeProvider>,
        );
        const waitingAgain = cardButtons()[3];

        fireEvent.click(waitingAgain);

        expect(waitingAgain).toHaveAttribute('aria-pressed', 'true');
        expect(onSelect).toHaveBeenLastCalledWith('waiting');
        expect(onSelect).toHaveBeenCalledTimes(5);
        expect(cardButtons().filter((card) => card.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
    });
});
```

- [ ] **Step 2: Run the targeted StatCards test and confirm RED**

```bash
npx vitest run src/modules/reservations/__tests__/components/StatCards.test.tsx
```

Expected: FAIL — `CHECKED` is not rendered (`Checked In` is), no icon test ids exist, `aria-pressed`/`data-selected` are absent, and `onSelect` is never called. The two number assertions may still pass. If the host reports `EACCES`, rerun as `docker exec -w /usr/src/app react_app npx vitest run src/modules/reservations/__tests__/components/StatCards.test.tsx`.

- [ ] **Step 3: Replace the entire existing `StatCards.tsx` with exactly this file content**

```tsx
import type {JSX} from 'react';
import {Box, ButtonBase, Grid, Typography} from '@mui/material';
import {
    BoltOutlined,
    CheckCircleOutlined,
    GridViewOutlined,
    HourglassEmptyOutlined,
} from '@mui/icons-material';

import type {StatsData, TabType} from '@modules/reservations/types';

interface StatCardsProps {
    stats: StatsData;
    activeTab: TabType;
    onSelect: (tab: TabType) => void;
}

interface StatCardConfig {
    key: keyof StatsData;
    label: string;
    tab: TabType;
    icon: JSX.Element;
    gradient: string;
}

const CARD_CONFIGS: StatCardConfig[] = [
    {
        key: 'todayReservations',
        label: 'Total',
        tab: 'history',
        icon: <GridViewOutlined aria-hidden sx={{fontSize: 16}} />,
        gradient:
            'linear-gradient(135deg, rgba(91, 140, 255, 0.15) 0%, rgba(91, 140, 255, 0.05) 100%)',
    },
    {
        key: 'pending',
        label: 'Pending',
        tab: 'upcoming',
        icon: <BoltOutlined aria-hidden sx={{fontSize: 16}} />,
        gradient:
            'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(245, 158, 11, 0.05) 100%)',
    },
    {
        key: 'checkedIn',
        label: 'CHECKED',
        tab: 'checked_in',
        icon: <CheckCircleOutlined aria-hidden sx={{fontSize: 16}} />,
        gradient:
            'linear-gradient(135deg, rgba(76, 175, 80, 0.15) 0%, rgba(76, 175, 80, 0.05) 100%)',
    },
    {
        key: 'waitList',
        label: 'Waiting',
        tab: 'waiting',
        icon: <HourglassEmptyOutlined aria-hidden sx={{fontSize: 16}} />,
        gradient:
            'linear-gradient(135deg, rgba(139, 92, 246, 0.15) 0%, rgba(139, 92, 246, 0.05) 100%)',
    },
];

function StatCards({stats, activeTab, onSelect}: StatCardsProps): JSX.Element {
    return (
        <Grid container spacing={{xs: 0.75, md: 1.5}} sx={{mb: {xs: 1.5, md: 2.5}}}>
            {CARD_CONFIGS.map((cfg) => {
                const isSelected = activeTab === cfg.tab;

                return (
                    <Grid key={cfg.key} size={{xs: 3, md: 3}}>
                        <ButtonBase
                            onClick={() => onSelect(cfg.tab)}
                            aria-pressed={isSelected}
                            data-selected={isSelected}
                            sx={(theme) => ({
                                display: 'block',
                                width: '100%',
                                minHeight: 44,
                                borderRadius: {xs: 1.5, md: 2.5},
                                outline: isSelected ? `2px solid ${theme.palette.primary.main}` : 'none',
                                outlineOffset: isSelected ? 2 : 0,
                                boxShadow: isSelected ? theme.shadows[8] : 'none',
                                '&.Mui-focusVisible, &:focus-visible': {
                                    outline: `2px solid ${theme.palette.primary.main}`,
                                    outlineOffset: 2,
                                },
                            })}
                        >
                            <Box
                                sx={{
                                    p: {xs: 0.75, md: 1.5},
                                    borderRadius: {xs: 1.5, md: 2.5},
                                    background: cfg.gradient,
                                    border: '1px solid rgba(91, 140, 255, 0.15)',
                                    textAlign: 'center',
                                }}
                            >
                                <Box sx={{display: 'flex', justifyContent: 'center', mb: 0.25}}>
                                    {cfg.icon}
                                </Box>
                                <Typography
                                    variant='h5'
                                    sx={{
                                        fontWeight: 700,
                                        fontSize: {xs: '1rem', md: '1.5rem'},
                                        color: 'text.primary',
                                        lineHeight: 1.1,
                                        mb: 0.1,
                                    }}
                                >
                                    {stats[cfg.key]}
                                </Typography>
                                <Typography
                                    variant='caption'
                                    sx={{
                                        color: 'rgba(255,255,255,0.4)',
                                        fontWeight: 500,
                                        fontSize: {xs: '0.55rem', md: '0.7rem'},
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.3px',
                                        display: 'block',
                                        whiteSpace: {xs: 'nowrap', md: 'normal'},
                                    }}
                                >
                                    {cfg.label}
                                </Typography>
                            </Box>
                        </ButtonBase>
                    </Grid>
                );
            })}
        </Grid>
    );
}

export default StatCards;
```

- [ ] **Step 4: Run the targeted StatCards test and confirm GREEN**

```bash
npx vitest run src/modules/reservations/__tests__/components/StatCards.test.tsx
```

Expected: all five tests PASS. If the host reports `EACCES`, rerun as `docker exec -w /usr/src/app react_app npx vitest run src/modules/reservations/__tests__/components/StatCards.test.tsx`.

- [ ] **Step 5: Verify StatCards coverage**

```bash
npx vitest run --coverage --coverage.include='src/modules/reservations/components/StatCards.tsx' src/modules/reservations/__tests__/components/StatCards.test.tsx
```

Expected: the `StatCards.tsx` row shows ≥90% for lines, functions, branches, and statements. Record the four printed values in the handoff. Do not edit `vitest.config.ts`. No commit.

---

### Task 3: ReservationsPage wiring and tab removal (RED then GREEN)

**Files:**
- Test: `src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx` (four exact edits)
- Modify: `src/modules/reservations/pages/ReservationsPage.tsx` (import, render block, empty copy)

**Interfaces:**
- Consumes: `StatCards({stats, activeTab, onSelect})` from Task 2 and the mocked hook fields `activeTab`/`setActiveTab`.
- Produces: a page with no `role="tab"`/`tablist`, a selected card driven by hook state, and `setActiveTab` called with `checked_in`/`waiting` from card clicks.

- [ ] **Step 1: Replace the default mocked `activeTab` at `ReservationsPage.test.tsx:201` with exactly this line**

```ts
    activeTab: 'history' as const,
```

- [ ] **Step 2: Replace the card-label assertion at `:336` with exactly this line**

```ts
        expect(screen.getAllByText('CHECKED').length).toBeGreaterThanOrEqual(1);
```

Do not change other `Checked In` status-text assertions.

- [ ] **Step 3: Insert this exact test immediately before the closing `});` at `:1289`**

```tsx
    test('no-results status filter empty copy says status filter', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            selectedEventId: 'evt-1',
            isGeneralMode: false,
            searchedData: [],
            allDisplayData: [mockReservation] as unknown as ReservationDisplayData[],
            searchQuery: '',
        });

        renderReservationsPage();

        expect(screen.getByText('No reservations found')).toBeInTheDocument();
        expect(screen.getByText('Try adjusting the status filter.')).toBeInTheDocument();
        expect(screen.queryByText('Try adjusting the tab filter.')).not.toBeInTheDocument();
    });
```

- [ ] **Step 4: Replace the existing tab-interaction test at `:1653-1680` with exactly this block**

```tsx
    test('given a status-card filter, then cards stay outside the sheet and follow hook state on both viewports', async () => {
        const setActiveTab = vi.fn();
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            isMobile: true,
            activeTab: 'history',
            setActiveTab,
        });
        const view = renderReservationsPage();
        const sheet = await openSheet();

        expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
        expect(screen.queryByRole('tab', {name: /Upcoming/})).not.toBeInTheDocument();
        expect(screen.queryByRole('tab', {name: /All/})).not.toBeInTheDocument();
        expect(within(sheet).queryByRole('button', {name: /Waiting/})).not.toBeInTheDocument();
        expect(screen.getByText('Total')).toBeInTheDocument();

        const totalCard = screen.getByText('Total').closest('button') as HTMLElement;
        expect(totalCard).toHaveAttribute('aria-pressed', 'true');

        fireEvent.click(within(sheet).getByRole('button', {name: 'Close filters'}));
        await waitFor(() => expect(sheet.closest('[role="presentation"]')).toHaveAttribute('aria-hidden', 'true'));

        fireEvent.click(screen.getByRole('button', {name: /CHECKED/}));
        expect(setActiveTab).toHaveBeenCalledWith('checked_in');

        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            activeTab: 'checked_in',
            setActiveTab,
        });
        act(() => view.rerender(pageElement()));
        await waitFor(() => expect(screen.queryByTestId('reservations-filters-sheet')).not.toBeInTheDocument());

        expect(screen.getByRole('button', {name: /CHECKED/})).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', {name: /Total/})).toHaveAttribute('aria-pressed', 'false');

        fireEvent.click(screen.getByRole('button', {name: /Waiting/}));
        expect(setActiveTab).toHaveBeenLastCalledWith('waiting');
    });
```

Note: while the sheet is open MUI marks the app root `aria-hidden`, so RTL role queries exclude the cards; use the text/DOM query for the pre-close `totalCard` assertion. The role-based card assertions after the sheet closes remain unchanged.

- [ ] **Step 5: Run the targeted page test and confirm RED**

```bash
npx vitest run src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx
```

Expected: FAIL in `renders event selector and stat cards when not loading` (`CHECKED` missing), in the new empty-copy test (`Try adjusting the tab filter.` still rendered), and in the new card-filter test (`aria-pressed` absent, no `CHECKED` button, `setActiveTab` not called from cards). If the host reports `EACCES`, rerun as `docker exec -w /usr/src/app react_app npx vitest run src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`.

- [ ] **Step 6: Remove the tabs import at `ReservationsPage.tsx:48`**

```ts
-import ReservationTabs from '@modules/reservations/components/ReservationTabs';
```

- [ ] **Step 7: Replace the card render plus tabs block at `:432-441` with exactly this block**

```tsx
                        {/* Stat Cards */}
                        <StatCards
                            stats={!selectedEventId && !hasActiveEvent ? {todayReservations: 0, checkedIn: 0, pending: 0, waitList: 0, history: 0} : stats}
                            activeTab={activeTab}
                            onSelect={setActiveTab}
                        />
```

The conditional stats object is unchanged; only the props and removal of `<Box><ReservationTabs … /></Box>` differ.

- [ ] **Step 8: Replace the empty-state copy at `:643` with exactly this line**

```tsx
                                        : 'Try adjusting the status filter.'}
```

- [ ] **Step 9: Run the targeted page test and confirm GREEN**

```bash
npx vitest run src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx
```

Expected: all tests in the file PASS, including search, edit, wait-list, event-selector, mobile-sheet, and empty-state tests. No commit.

---

### Task 4: Delete the unused tabs component

**Files:**
- Delete: `src/modules/reservations/components/ReservationTabs.tsx`

**Interfaces:**
- Consumes: Task 3's page with no `ReservationTabs` import or JSX.
- Produces: no production source reference to `ReservationTabs`; docs references are handled in Tasks 5-6.

- [ ] **Step 1: Delete the file**

```bash
rm src/modules/reservations/components/ReservationTabs.tsx
```

Expected: file removed; no other file is touched by this step.

- [ ] **Step 2: Verify no source reference remains**

```bash
grep -R "ReservationTabs" src || true
```

Expected: no output. Documentation and `.ai/` references are deliberately still present here; they are triaged by the docs-sync gate in Task 6.

- [ ] **Step 3: Re-run the three affected suites**

```bash
npx vitest run src/modules/reservations/__tests__/components/StatCards.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx
```

Expected: all tests PASS. If the host reports `EACCES`, rerun as `docker exec -w /usr/src/app react_app npx vitest run src/modules/reservations/__tests__/components/StatCards.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx`.

---

### Task 5: Update the owning page doc

**Files:**
- Modify: `docs/pages/reservations.md` (seven targeted sections only)

**Interfaces:**
- Consumes: implemented component/page behavior from Tasks 1-4 and spec §7.
- Produces: accurate status-card documentation; no new doc file and no edit to `docs/index.md`.

- [ ] **Step 1: Replace the `#### Purpose` text at `:156-157` with exactly this text**

```md
Full reservations management page with auto-selected event, status-card filtering, search, stat cards, and read-only detail
modal.
```

- [ ] **Step 2: Replace the two-line mobile-sheet sentence at `:198-199` with exactly this text**

```md
or glass/backdrop-filter surface in the sheet. Stat cards stay outside the drawer and remain the status filter control;
they are not duplicated inside the sheet.
```

- [ ] **Step 3: In the Components table at `:205-217`, delete this exact row**

```md
| `ReservationTabs`        | `src/modules/reservations/components/ReservationTabs.tsx`        | Upcoming / Checked In / Waiting / All tabs                                          |
```

- [ ] **Step 4: In the same Components table, replace this exact `StatCards` row**

```md
| `StatCards`              | `src/modules/reservations/components/StatCards.tsx`              | 4 compact gradient cards (Upcoming, Today's, Checked In, Pending)                 |
```

with exactly:

```md
| `StatCards`              | `src/modules/reservations/components/StatCards.tsx`              | 4 compact gradient cards and the status filter control: `Total`, `Pending`, `CHECKED`, `Waiting` |
```

- [ ] **Step 5: In the Hook table at `:293-298`, replace this exact row**

```md
| `useReservationsPage` | `src/modules/reservations/hooks/useReservationsPage.ts` | Orchestrates all data fetching, auto-selects event, manages tab/search/modal state, computes stats |
```

with exactly:

```md
| `useReservationsPage` | `src/modules/reservations/hooks/useReservationsPage.ts` | Orchestrates all data fetching, auto-selects event, manages status-card/search/modal state, computes stats |
```

- [ ] **Step 6: Replace the whole `### Tab Filtering` section at `:312-319` with exactly this section**

```md
### Status-Card Filtering

The four `StatCards` are the only status filter control; each button maps a card to the existing hook tab value and calls
`setActiveTab` with that value. Exactly one card is selected at all times (`aria-pressed`), `Total` is the default via
`useState<TabType>('history')`, and clicking an already-selected card keeps it selected — there is no toggle-off state.

| Stats key           | Card label | `TabType` value | Icon                     | Cards shown                                                                |
|---------------------|------------|-----------------|--------------------------|----------------------------------------------------------------------------|
| `todayReservations` | `Total`    | `history`       | `GridViewOutlined`       | Every status (no status filter — internal value `history`)                  |
| `pending`           | `Pending`  | `upcoming`      | `BoltOutlined`           | `pending`, `confirmed`, `arrived`, missing status; excludes `waiting`        |
| `checkedIn`         | `CHECKED`  | `checked_in`    | `CheckCircleOutlined`    | `checked_in` only                                                          |
| `waitList`          | `Waiting`  | `waiting`       | `HourglassEmptyOutlined` | `waiting` only                                                             |
```

- [ ] **Step 7: Replace the first paragraph of `### Search Fields` at `:323-326` with exactly this text**

```md
Search matches across **all reservations of the selected event regardless of the selected status card**. While a query
is present, every status is considered (`pending`, `confirmed`, `arrived`, `checked_in`, `waiting`, `cancelled`,
`no_show`, `completed`) and the card filter is ignored — typing a guest name finds the reservation even if it would sit
behind a different card. The status-card filter applies only when the search box is empty.
```

Keep the following `Fields matched:` list and the remaining search paragraphs at `:328-338` unchanged.

- [ ] **Step 8: Replace the two empty-state bullets at `:346-348` with exactly these bullets**

```md
  - Search active: "Try adjusting your search query." — the search already spans every status, so changing status cards
    cannot surface new results; only a different query can.
  - Search empty: "Try adjusting the status filter." — the selected card's statuses have no reservations.
```

- [ ] **Step 9: Verify the docs diff and drift checker**

```bash
git diff -- docs/pages/reservations.md
npm run docs:drift
```

Expected: only the seven targeted sections above change; the pre-existing wait-list Event dropdown, phone/email contact-row, role-aware org, and other earlier-task documentation remains byte-for-byte intact. `npm run docs:drift` exits clean. No commit.

---

### Task 6: Full verification and mandatory Docs-Sync gate

**Files:**
- Read/verify only: all modified/deleted files, the three test suites, and the final git status.

**Interfaces:**
- Consumes: GREEN hook/component/page, deleted tabs component, and updated owning page doc from Tasks 1-5.
- Produces: verification evidence, ≥90% coverage report for changed component files, manual smoke result, and a `CLEARED` docs-sync report before handoff.

- [ ] **Step 1: Re-run the three targeted suites together**

```bash
npx vitest run src/modules/reservations/__tests__/components/StatCards.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx
```

Expected: PASS with all new assertions active. If the host reports `EACCES`, rerun as `docker exec -w /usr/src/app react_app npx vitest run src/modules/reservations/__tests__/components/StatCards.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx`.

- [ ] **Step 2: Measure coverage for the three changed source files**

```bash
npx vitest run --coverage \
  --coverage.include='src/modules/reservations/components/StatCards.tsx' \
  --coverage.include='src/modules/reservations/pages/ReservationsPage.tsx' \
  --coverage.include='src/modules/reservations/hooks/useReservationsPage.ts' \
  src/modules/reservations/__tests__/components/StatCards.test.tsx \
  src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx \
  src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx
```

Expected: all three test suites PASS; each of the three source rows reports ≥90% for lines, functions, branches, and statements. Record the actual twelve percentages in the handoff. If the host reports `EACCES`, prepend `docker exec -w /usr/src/app react_app` to the same command. Do not change coverage thresholds.

- [ ] **Step 3: Run the full suite**

```bash
npx vitest run
```

Expected: all suites PASS; no previously green search/edit/wait-list/Event/mobile-sheet test regresses. If the host reports `EACCES`, rerun as `docker exec -w /usr/src/app react_app npx vitest run`.

- [ ] **Step 4: Run static and docs checks**

```bash
npm run lint
npm run typecheck:prod
npm run docs:drift
git diff --check
git status --short --untracked-files=all
```

Expected: zero ESLint warnings/errors; clean TypeScript production typecheck; clean docs-drift; `git diff --check` prints nothing. Status shows this task's `M` for the hook, hook test, `StatCards.tsx`, `StatCards.test.tsx`, `ReservationsPage.tsx`, `ReservationsPage.test.tsx`, and `docs/pages/reservations.md`; `D` for `ReservationTabs.tsx`; plus all pre-existing uncommitted files from earlier tasks (`docs/architecture/firestore-data-model.md`, `docs/pages/event-floor.md`, `docs/pages/guests.md`, `docs/pages/reservations.md`, `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx`, `src/modules/floorEditor/components/ReservationFormDialog.tsx`, `docs/superpowers/plans/2026-11-29-mobile-contact-fields.md`, `docs/superpowers/specs/2026-11-29-mobile-contact-fields-design.md`, `docs/superpowers/specs/2026-11-29-reservations-status-card-filters-design.md`, and this plan file) unchanged in content except for the intentional `docs/pages/reservations.md` additions. No staged files and no commit.

- [ ] **Step 5: Manual smoke at three widths**

Open `/operations/reservations` at 360px, 768px, and 1440px. At every width confirm: Total is selected on first render; exactly one of Total/Pending/CHECKED/Waiting is selected; clicking each card filters the exact statuses from spec §4; re-clicking the selected card keeps it selected; search still spans all statuses and ignores the card filter; the four icons are visible and decorative; Tab/Enter/Space reaches and activates each card with a visible focus ring; the cards stay outside the mobile filter sheet; there is no horizontal overflow. Confirm the empty state reads `Try adjusting the status filter.` Record the result in the handoff.

- [ ] **Step 6: Run the mandatory `syncing-docs-to-diff` gate (blocking)**

Run the `syncing-docs-to-diff` skill against the full diff (unstaged + staged + untracked), following `.ai/skills/syncing-docs-to-diff/SKILL.md`. Verify that `docs/pages/reservations.md` owns the new behavior, that `docs/index.md` needs no edit because routes/modules/page ownership are unchanged, and that the gate changed no source files. The gate must triage and record these remaining `ReservationTabs` references flagged by spec §9 and found by grep, without editing them in this task because they are outside the approved file list: `docs/codebase/07-features/reservations.md:9,44`; `docs/pages/permissions.md:156` (an intentional analogy to the permissions view switcher); `.ai/memory/module-map.md:96`; `.ai/memory/repository-intelligence.md:121,273`; `.ai/architecture/directory-structure.md:101`; `.ai/architecture/module-architecture.md:124`; `src/modules/permissions/components/PermissionsTabs.tsx:13`.

Expected: written sync report verdict `CLEARED` with those out-of-scope references recorded. If the verdict is `BLOCKED` because of an in-scope omission, fix only `docs/pages/reservations.md`, re-run `npm run docs:drift`, and re-run the gate. Do not report completion while the report is `BLOCKED`.

- [ ] **Step 7: Handoff**

Report: targeted and full test results; the actual coverage percentages for `StatCards.tsx`, `ReservationsPage.tsx`, and `useReservationsPage.ts`; lint/typecheck/docs-drift results; `git diff --check` output; manual smoke result; final `git status --short --untracked-files=all`; and the `CLEARED` docs-sync verdict with recorded out-of-scope references. Confirm no commit or push was made and that prior-task diffs remain untouched.

## Self-review against spec

- §1 approved decisions and §4 exact contract: Tasks 1-3 implement the mapping, icons, labels, default, selection, styling, and page wiring with exact code.
- §2 in/out scope: Tasks 1-6 cover all seven modified files plus the deletion; no type, route, service, config, or new component/test file is added.
- §3 verified current state: line anchors used in Tasks 1-5 match the files read before planning.
- §5 responsive and accessibility: Task 2 supplies `ButtonBase`, `aria-pressed`, `data-selected`, `aria-hidden`, 44px target, focus ring, and unchanged grid; Task 6 smoke covers 360px/768px/1440px.
- §6 test contract: Task 1 updates only the hook default assertion; Task 2 replaces only the StatCards suite; Task 3 replaces only four exact page-test blocks; no other suite is touched.
- §7 docs contract: Task 5 applies every listed documentation change; Task 6 runs the blocking docs-sync gate and records §9 references.
- §8 acceptance criteria and §10 verification/handoff: Tasks 1-6 and the Global Constraints cover all nine criteria and every listed command, including the no-commit rule.
- Placeholder scan: every code-changing step contains the full replacement code or exact one-line diff; every verification step contains an exact command and expected result.
- Type consistency: `TabType`, `activeTab`, `setActiveTab`, `onSelect`, and the four mapped values are spelled identically in Task 1, Task 2, Task 3, and the Task 5 mapping table; no type or state-shape edit is introduced.
