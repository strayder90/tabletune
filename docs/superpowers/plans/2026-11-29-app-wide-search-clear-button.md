# App-Wide Search Clear Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add one consistent, accessible `Clear search` end adornment to all eight in-scope search `TextField` locations (nine mounted instances) on desktop and mobile, clearing the controlled query with one native click without changing any filter behavior.

**Architecture:** A single pure helper `renderClearSearchAdornment(value, onChange, theme)` in `src/utils/mui/clearSearchAdornment.tsx` returns `undefined` for an empty value and an `InputAdornment` with a native MUI `IconButton` otherwise. Each owning field already has the controlled value, its owner callback, and `useTheme()`; every field consumes the helper through its existing `slotProps.input.endAdornment`, leaving test ids, placeholders, geometry, CSS visibility, predicates, state, and routes unchanged. Events converts its existing change handler to a string value so clearing still resets `visibleCount`; all other callers pass their existing setter or prop callback directly.

**Tech Stack:** React 19 + TypeScript strict, MUI 9 (`TextField`, `InputAdornment`, `IconButton`, `useTheme`, `Theme`), `@mui/icons-material` (`SearchRounded`, `ClearRounded`), Vitest 4 + React Testing Library + jest-dom + v8 coverage, npm scripts `lint` / `typecheck:prod` / `docs:drift`, mandatory `syncing-docs-to-diff` gate. Host `npx vitest run ...` is primary; Docker fallback `docker exec -w /usr/src/app react_app npx vitest run ...` only if `EACCES` appears.

## Global Constraints

- "**Exact inventory:** eight source `TextField` locations in seven files produce nine mounted instances: Events (1), Tables (`search-mobile` + `search-desktop`, sharing one state), Event guest search (1), `StaffFilters` (1 source field mounted twice: header bar + mobile sheet), Roles search (1), Permission catalog search (1), and Analytics Team performance search (1). No other search field is in scope." (spec §1)
- "**One shared pure helper:** `src/utils/mui/clearSearchAdornment.tsx` exports a single pure function used by all eight locations. It adds no component, no `src/utils/mui/index.ts` barrel entry, and no module-to-module import." (spec §1)
- "**Adornment:** `slotProps.input.endAdornment` receives the helper result; the existing `startAdornment` search icon stays in every field." (spec §1)
- "**Strict visibility:** the button is rendered only when `value !== ''`; whitespace-only text is non-empty and clearable; clicking clears to exactly `''`. No trimming, normalization, debounce, or custom filtering." (spec §1)
- "**Native button:** MUI `IconButton` with `aria-label='Clear search'`, a 16px `ClearRounded` icon, and `theme.palette.textMuted`. There is no custom key handler, focus management, state, effect, or ref." (spec §1)
- "**Responsive target:** `minWidth`/`minHeight` are `{xs: 44, sm: 24}` and padding is `p: 0.5`; the icon font size is `16px`. Field heights, radii, widths, placeholders, test ids, and CSS display rules are unchanged." (spec §1)
- "**No behavioral change:** predicates, sorting, pagination, route/Redux/Firestore/query keys, and all filter states are unchanged. Events pagination keeps its existing `visibleCount` reset on every search change, including clear." (spec §1)
- "No change to `src/modules/reservations/**`. Its separate local helper `src/modules/reservations/components/ReservationSearch.tsx` has a different signature and uncommitted baseline work; it is not imported, refactored, or deleted by this change." (spec §2)
- "No change to unused `src/modules/staff/components/StaffSearch.tsx` and no change to the existing cross-module import `searchFieldSx` from `@modules/permissions/styles/PermissionsPage.styles` at `src/modules/staff/components/StaffFilters.tsx:7`." (spec §2)
- "No change to `docs/index.md`, `docs/roadmap/**`, `docs/pages/reservations.md`, or any pre-existing uncommitted file." (spec §2)
- "No new field instance, `data-testid`, placeholder, geometry, CSS display rule, breakpoint, SASS, `styled()` component, theme token, tooltip, `titleAccess`, `tabIndex` override, or button test id." (spec §2)
- "No custom key handler, focus restoration, caret handling, debounce, effect, ref, component, prop, type, or Redux/Firestore/query-key change." (spec §2)
- "No staging, commit, or push at any point." (spec §2)
- "Clicking the button calls the field's existing `onChange` exactly once with `''`. The controlled value becomes `''`, so the button disappears on the next render." (spec §3)
- "One mounted field yields at most one clear button. The two Tables fields share one `searchQuery`, so both show a button for the same non-empty value and both clear when either button is clicked. The one `StaffFilters` source field is mounted in two contexts (header bar and mobile sheet); each mounted instance has its own button driven by the same `searchValue`/`onSearchChange` props." (spec §3)
- "Events: `handleSearchChange` must keep its `setVisibleCount(EVENTS_PER_PAGE)` call after conversion to `(nextValue: string) => void`, and the `TextField` must call it with `event.target.value`." (spec §3)
- "Analytics: the existing `useEffect(() => setPage(0), [search, sortKey, direction, isDesktop])` already resets pagination when `search` becomes `''`; it is not modified." (spec §3)
- "Imports are limited to `IconButton` and `InputAdornment` from `@mui/material`, `Theme` from `@mui/material/styles`, and `ClearRounded` from `@mui/icons-material/ClearRounded`. There is no React runtime import and no `size` prop on the `IconButton`." (spec §4)
- "The accessible name is exactly `Clear search` via `aria-label`." (spec §4)
- "Below `sm` the target is at least 44×44px for touch; from `sm` up it is compact at about 24×24px (`p: 0.5` and the 16px icon remain in both ranges). The responsive values live only in the helper's `sx`." (spec §4)
- "No field's `height`, `borderRadius`, `width`, `display`, `fullWidth`, label, placeholder, or `startAdornment` changes." (spec §4)
- "The helper is pure: `renderClearSearchAdornment(value, onChange, theme)` reads no hook, context, or module state. It returns `undefined` for `''`, otherwise JSX." (spec §6)
- "Tables, EventAllTables, PermissionCatalogTab, and TeamPerformanceTable pass their existing `setSearchQuery` / `setSearch` directly (both are `Dispatch<SetStateAction<string>>`, assignable to `(nextValue: string) => void`); no wrapper callback is required. `StaffFilters` and `RolesSearch` pass their existing `onSearchChange` / `onChange` props." (spec §6)
- "Update additively (add sentences/bullets, do not rewrite or delete existing statements)" the five page docs in §7. (spec §7)
- "The existing reservations helper has a different signature: it takes a fourth `hasTouchTarget: boolean` and is local to `ReservationSearch.tsx`. Do not import it, copy it with four arguments, modify it, or touch uncommitted reservation work. The new helper has exactly three parameters." (spec §8)
- "happy-dom does not apply media queries; assert the generated Emotion rules (44px base, 24px under `@media (min-width:600px)`) in the helper suite instead of relying on computed desktop styles." (spec §8)
- "Run the mandatory `syncing-docs-to-diff` gate on the implementation diff; its report must be `CLEARED` before handoff." (spec §10)
- "Committing and pushing are forbidden; the implementer must leave the working tree uncommitted." (spec §10)
- Preserve all pre-existing uncommitted work; change nothing else. Baseline at planning time includes modified `.ai/memory/lessons-learned.md`, `docs/architecture/firestore-data-model.md`, `docs/pages/event-floor.md`, `docs/pages/guests.md`, `docs/pages/reservations.md`, several reservations/floorEditor source and test files, deleted baseline artifact `src/modules/reservations/components/ReservationTabs.tsx` (removed before this plan; no current source path), and untracked specs/plans. Do not stage, add, commit, reset, or overwrite them.
- Every task ends with `git diff --check` plus `git status --short --untracked-files=all`; no commit, push, or staging is made at any point.

---

## File Structure

- `src/utils/mui/clearSearchAdornment.tsx` — **Create**: the only new production file; one exported pure function, no barrel registration.
- `src/utils/__tests__/mui/clearSearchAdornment.test.tsx` — **Create**: dedicated helper suite covering empty, non-empty, whitespace, native semantics, responsive CSS, and click callback.
- `src/modules/events/pages/EventsPage.tsx` — **Modify**: convert `handleSearchChange` to `(nextValue: string) => void`, adapt the field `onChange`, add the helper to `slotProps.input.endAdornment`.
- `src/modules/events/__tests__/EventsPage.test.tsx` — **Modify**: extend with clear-button, whitespace, and pagination-reset assertions.
- `src/modules/tables/pages/TablesPage.tsx` — **Modify**: add helper to both `search-mobile` and `search-desktop` `slotProps.input`.
- `src/modules/tables/pages/__tests__/TablesPage.test.tsx` — **Modify**: extend with per-testid scoped clear assertions for both fields.
- `src/modules/tables/pages/EventAllTablesPage.tsx` — **Modify**: add helper to the `Search guests...` field.
- `src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx` — **Modify**: extend with guest-search clear assertions.
- `src/modules/staff/components/StaffFilters.tsx` — **Modify**: add helper to the single search field; keep line 7's cross-module style import untouched.
- `src/modules/staff/__tests__/StaffFilters.test.tsx` — **Modify**: extend with `{sheetMode: false}` and `{sheetMode: true}` clear assertions.
- `src/modules/staff/pages/__tests__/StaffPage.test.tsx` — **Read/run only**: no edit; verify both mounted contexts still work.
- `src/modules/permissions/components/RolesSearch.tsx` — **Modify**: add helper to the role search field.
- `src/modules/permissions/__tests__/components/RolesSearch.test.tsx` — **Modify**: extend with clear-button assertions.
- `src/modules/permissions/components/PermissionCatalogTab.tsx` — **Modify**: add helper to `permissions-search`.
- `src/modules/permissions/__tests__/components/PermissionCatalogTab.test.tsx` — **Modify**: extend with catalog clear-button assertions.
- `src/modules/analytics/components/TeamPerformanceTable.tsx` — **Modify**: add helper to the Team performance field; keep `slotProps.htmlInput` test id untouched.
- `src/modules/analytics/__tests__/components/TeamPerformanceTable.test.tsx` — **Modify**: extend with desktop/mobile clear assertions scoped through the field root.
- `docs/pages/events.md`, `docs/pages/tables.md`, `docs/pages/staff.md`, `docs/pages/permissions.md`, `docs/pages/analytics-reports.md` — **Modify additively**: document the new affordance only.
- `docs/superpowers/specs/2026-11-29-app-wide-search-clear-button-design.md` and this plan — **Read only** during implementation.

No other file is created, modified, staged, committed, or pushed.

### Task 1: Shared clear-search adornment helper (RED → GREEN)

**Files:**
- Create: `src/utils/mui/clearSearchAdornment.tsx`
- Test: `src/utils/__tests__/mui/clearSearchAdornment.test.tsx` (new directory `src/utils/__tests__/mui/`)

**Interfaces:**
- Consumes: MUI `Theme` from `@mui/material/styles` and `theme` from `@utils/mui`.
- Produces: `renderClearSearchAdornment(value: string, onChange: (nextValue: string) => void, theme: Theme): React.JSX.Element | undefined` — used verbatim by Tasks 2–7. No default export and no barrel export.

- [ ] **Step 1: Write the failing dedicated test**

Create `src/utils/__tests__/mui/clearSearchAdornment.test.tsx` with exactly this content:

```tsx
import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';

import {ThemeProvider, theme as appTheme} from '@utils/mui';
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';

/** Only the Emotion rules generated for this element (plus their media-query prefix). */
function classCss(element: Element | null): string {
    if (!element) {
        return '';
    }

    const css = [...document.querySelectorAll('style[data-emotion]')]
        .map((tag) => tag.textContent ?? '')
        .join('\n');
    const chunks: string[] = [];

    for (const cls of Array.from(element.classList).filter((name) => name.startsWith('css-'))) {
        const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        let idx = css.indexOf(`.${escaped}{`);

        while (idx !== -1) {
            const body = css.slice(idx, css.indexOf('}', idx) + 1);
            const prefix = css.slice(Math.max(0, idx - 200), idx);
            const mediaIdx = prefix.lastIndexOf('@media');
            const media = mediaIdx !== -1 && !prefix.slice(mediaIdx).includes('}') ? prefix.slice(mediaIdx) : '';

            chunks.push(`${media}${body}`);
            idx = css.indexOf(`.${escaped}{`, idx + 1);
        }
    }

    return chunks.join('\n');
}

function renderAdornment(value: string, onChange: (nextValue: string) => void) {
    return render(
        <ThemeProvider>
            <span data-testid='adornment-host'>
                {renderClearSearchAdornment(value, onChange, appTheme)}
            </span>
        </ThemeProvider>,
    );
}

describe('renderClearSearchAdornment', () => {
    test('given an empty value, when rendered, then no button exists', () => {
        renderAdornment('', vi.fn());

        expect(screen.queryByRole('button', {name: 'Clear search'})).not.toBeInTheDocument();
    });

    test('given a non-empty value, when rendered, then one native labelled button exists in an end adornment', () => {
        renderAdornment('Maria', vi.fn());

        const button = screen.getByRole('button', {name: 'Clear search', hidden: true});

        expect(button.tagName).toBe('BUTTON');
        expect(button).toHaveAttribute('aria-label', 'Clear search');
        expect(button.closest('.MuiInputAdornment-positionEnd')).not.toBeNull();
        expect(button.querySelector('svg')).not.toBeNull();
        expect(classCss(button.querySelector('svg'))).toContain('font-size:16px');
    });

    test('given a non-empty value, when the button is clicked, then onChange receives an empty string once', () => {
        const onChange = vi.fn();
        renderAdornment('Maria', onChange);

        fireEvent.click(screen.getByRole('button', {name: 'Clear search', hidden: true}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given whitespace-only text, when rendered and clicked, then the button is present and clears to an empty string', () => {
        const onChange = vi.fn();
        renderAdornment('   ', onChange);

        fireEvent.click(screen.getByRole('button', {name: 'Clear search', hidden: true}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given a non-empty value, then the button uses muted colour and responsive 44/24px targets', () => {
        renderAdornment('Maria', vi.fn());

        const button = screen.getByRole('button', {name: 'Clear search', hidden: true});
        const css = classCss(button);

        expect(css).toContain(`color:${appTheme.palette.textMuted}`);
        expect(css).toContain('padding:4px');
        expect(css).toContain('min-width:44px');
        expect(css).toContain('min-height:44px');
        expect(css).toContain('@media (min-width:600px)');
        expect(css).toContain('min-width:24px');
        expect(css).toContain('min-height:24px');
    });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/utils/__tests__/mui/clearSearchAdornment.test.tsx`

Expected: FAIL with `Failed to resolve import "@utils/mui/clearSearchAdornment" from "src/utils/__tests__/mui/clearSearchAdornment.test.tsx"` (the helper file does not exist yet).

If the command fails with `EACCES` from a root-owned Vite cache, run instead:
`docker exec -w /usr/src/app react_app npx vitest run src/utils/__tests__/mui/clearSearchAdornment.test.tsx` and expect the same missing-import failure.

- [ ] **Step 3: Write the minimal implementation**

Create `src/utils/mui/clearSearchAdornment.tsx` with exactly this content:

```tsx
import {IconButton, InputAdornment} from '@mui/material';
import type {Theme} from '@mui/material/styles';
import ClearRounded from '@mui/icons-material/ClearRounded';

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

Do not edit `src/utils/mui/index.ts`; the helper is imported directly by path in Tasks 2–7.

- [ ] **Step 4: Run the test and coverage to verify it passes**

Run: `npx vitest run src/utils/__tests__/mui/clearSearchAdornment.test.tsx`

Expected: PASS — `Test Files  1 passed (1)`, `Tests  5 passed (5)`.

Run: `npx vitest run src/utils/__tests__/mui/clearSearchAdornment.test.tsx --coverage --coverage.include=src/utils/mui/clearSearchAdornment.tsx --coverage.reporter=text --coverage.thresholds.lines=90 --coverage.thresholds.functions=90 --coverage.thresholds.branches=90 --coverage.thresholds.statements=90`

Expected: PASS — the coverage table lists `clearSearchAdornment.tsx` with 100% Lines, Functions, Branches, and Statements (all above the 90% floors), and the command exits 0.

- [ ] **Step 5: Verify no whitespace errors and that committing is forbidden**

Run: `git diff --check`

Expected: no output and exit 0 (no whitespace errors). The two new files are untracked, so also run:
`git status --short --untracked-files=all`

Expected: `?? src/utils/mui/clearSearchAdornment.tsx` and `?? src/utils/__tests__/mui/clearSearchAdornment.test.tsx` appear alongside the pre-existing uncommitted baseline entries. Committing, staging, and pushing are forbidden — do not replace this step with a commit.

---

### Task 2: Events search field (RED → GREEN)

**Files:**
- Modify: `src/modules/events/pages/EventsPage.tsx:50` (import), `:214-220` (handler), `:334-350` (field `onChange` and `slotProps`)
- Test: `src/modules/events/__tests__/EventsPage.test.tsx` (extend after the existing `search input filters text` test at `:342-349`)

**Interfaces:**
- Consumes: `renderClearSearchAdornment(value, onChange, theme)` from Task 1, `EVENTS_PER_PAGE = 10`, `searchQuery`, `theme` from `useTheme()`.
- Produces: `handleSearchChange(nextValue: string): void` that sets `searchQuery` and resets `visibleCount`; one clear button on the Events field.

- [ ] **Step 1: Write the failing tests**

In `src/modules/events/__tests__/EventsPage.test.tsx`, insert these three tests immediately after the existing `search input filters text` test (which ends at line 349):

```tsx
    test('given typed search text, when rendered, then one native clear button clears the input', () => {
        renderEventsPage();
        const searchInput = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchInput, {target: {value: 'Test'}});

        const clearButton = screen.getByRole('button', {name: 'Clear search', hidden: true});
        expect(clearButton.tagName).toBe('BUTTON');

        fireEvent.click(clearButton);

        expect(searchInput).toHaveValue('');
        expect(screen.queryByRole('button', {name: 'Clear search'})).not.toBeInTheDocument();
    });

    test('given whitespace-only search text, when cleared, then the input becomes empty', () => {
        renderEventsPage();
        const searchInput = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchInput, {target: {value: '   '}});

        expect(screen.getByRole('button', {name: 'Clear search', hidden: true})).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Clear search', hidden: true}));

        expect(searchInput).toHaveValue('');
    });

    test('given an expanded event list, when search is typed and cleared, then visibleCount resets again', () => {
        const events = Array.from({length: 12}, (_, index) => ({
            id: `evt-${index + 1}`,
            name: `Event ${index + 1}`,
            venueId: 'dev-venue-001',
            organizationId: 'org-1',
            description: '',
            startDate: '2026-05-20T20:00:00.000Z',
            endDate: '2026-05-21T02:00:00.000Z',
            status: 'confirmed' as const,
            category: '',
            createdAt: '2026-05-01T00:00:00.000Z',
            updatedAt: '2026-05-01T00:00:00.000Z',
            floorMapSnapshotId: null,
            isActive: true,
        }));
        mockEvents.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderEventsPage();

        expect(screen.getByText('Event 10')).toBeInTheDocument();
        expect(screen.queryByText('Event 11')).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: /Load More Events/i})).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /Load More Events/i}));
        expect(screen.getByText('Event 11')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /Load More Events/i})).not.toBeInTheDocument();

        const searchInput = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchInput, {target: {value: 'Event'}});
        expect(screen.getByRole('button', {name: /Load More Events/i})).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /Load More Events/i}));
        expect(screen.queryByRole('button', {name: /Load More Events/i})).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Clear search', hidden: true}));

        expect(searchInput).toHaveValue('');
        expect(screen.getByRole('button', {name: /Load More Events/i})).toBeInTheDocument();
        expect(screen.queryByText('Event 11')).not.toBeInTheDocument();
    });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/modules/events/__tests__/EventsPage.test.tsx`

Expected: FAIL — the new tests report `Unable to find an accessible element with the role "button" and name "Clear search"` because the field has no end adornment yet; the pre-existing tests remain green.

If `EACCES` appears, run: `docker exec -w /usr/src/app react_app npx vitest run src/modules/events/__tests__/EventsPage.test.tsx` and expect the same failure.

- [ ] **Step 3: Add the import and convert the handler**

In `src/modules/events/pages/EventsPage.tsx`, add this import directly after `import {MOBILE_NAV_LIFT} from '@utils/layout/constants';`:

```tsx
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';
```

Then replace the existing handler block:

```tsx
    const handleSearchChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            setSearchQuery(e.target.value);
            setVisibleCount(EVENTS_PER_PAGE);
        },
        []
    );
```

with:

```tsx
    const handleSearchChange = useCallback(
        (nextValue: string): void => {
            setSearchQuery(nextValue);
            setVisibleCount(EVENTS_PER_PAGE);
        },
        []
    );
```

- [ ] **Step 4: Wire the field to the helper**

In the same file, replace the field's `onChange` and `slotProps` block:

```tsx
                        <TextField
                            value={searchQuery}
                            onChange={handleSearchChange}
                            placeholder='Search events...'
                            slotProps={{
                                input: {
                                    startAdornment: (
                                        <SearchRoundedIcon
                                            sx={(theme) => ({
                                                fontSize: '18px',
                                                color: theme.palette.textMuted,
                                                mr: 2.5,
                                            })}
                                        />
                                    ),
                                },
                            }}
```

with:

```tsx
                        <TextField
                            value={searchQuery}
                            onChange={(event) => handleSearchChange(event.target.value)}
                            placeholder='Search events...'
                            slotProps={{
                                input: {
                                    startAdornment: (
                                        <SearchRoundedIcon
                                            sx={(theme) => ({
                                                fontSize: '18px',
                                                color: theme.palette.textMuted,
                                                mr: 2.5,
                                            })}
                                        />
                                    ),
                                    endAdornment: renderClearSearchAdornment(searchQuery, handleSearchChange, theme),
                                },
                            }}
```

Keep the field's `sx` block below this snippet unchanged.

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/modules/events/__tests__/EventsPage.test.tsx`

Expected: PASS — all pre-existing tests plus the three new tests pass (`Test Files  1 passed (1)`).

If `EACCES` appears, run: `docker exec -w /usr/src/app react_app npx vitest run src/modules/events/__tests__/EventsPage.test.tsx` and expect PASS.

- [ ] **Step 6: Verify no whitespace errors and that committing is forbidden**

Run: `git diff --check`

Expected: no output and exit 0. Committing, staging, and pushing are forbidden — do not replace this step with a commit.

---

### Task 3: Tables responsive search fields (RED → GREEN)

**Files:**
- Modify: `src/modules/tables/pages/TablesPage.tsx:43` (import), `:276-285` (mobile `slotProps`), `:315-324` (desktop `slotProps`)
- Test: `src/modules/tables/pages/__tests__/TablesPage.test.tsx` (extend after the existing `search filters events on mobile` test at `:744-777`)

**Interfaces:**
- Consumes: `renderClearSearchAdornment(value, onChange, theme)` from Task 1, shared `searchQuery` / `setSearchQuery`, `theme` from `useTheme()`.
- Produces: one clear button in each field for the same non-empty value; clearing either field sets the shared value to `''`.

- [ ] **Step 1: Write the failing tests**

In `src/modules/tables/pages/__tests__/TablesPage.test.tsx`, change line 2 from:

```tsx
import {render, screen, fireEvent} from '@testing-library/react';
```

to:

```tsx
import {render, screen, fireEvent, within} from '@testing-library/react';
```

Then insert these three tests immediately after the existing `search filters events on mobile` test (which ends at line 777):

```tsx
    test('given a mobile query, when its clear button is clicked, then both responsive fields become empty', () => {
        setMatchMedia(true);
        renderComponent();

        const mobileField = screen.getByTestId('search-mobile');
        const desktopField = screen.getByTestId('search-desktop');
        const mobileInput = mobileField.querySelector('input') as HTMLInputElement;
        const desktopInput = desktopField.querySelector('input') as HTMLInputElement;

        fireEvent.change(mobileInput, {target: {value: 'VIP'}});

        const mobileClear = within(mobileField).getByRole('button', {name: 'Clear search', hidden: true});
        const desktopClear = within(desktopField).getByRole('button', {name: 'Clear search', hidden: true});

        expect(mobileInput).toHaveValue('VIP');
        expect(desktopInput).toHaveValue('VIP');

        fireEvent.click(mobileClear);

        expect(mobileInput).toHaveValue('');
        expect(desktopInput).toHaveValue('');
        expect(within(mobileField).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(within(desktopField).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(desktopClear.tagName).toBe('BUTTON');
    });

    test('given a desktop query, when its clear button is clicked, then both responsive fields become empty', () => {
        renderComponent();

        const mobileField = screen.getByTestId('search-mobile');
        const desktopField = screen.getByTestId('search-desktop');
        const mobileInput = mobileField.querySelector('input') as HTMLInputElement;
        const desktopInput = desktopField.querySelector('input') as HTMLInputElement;

        fireEvent.change(desktopInput, {target: {value: 'Summer'}});

        expect(mobileInput).toHaveValue('Summer');
        expect(desktopInput).toHaveValue('Summer');
        expect(within(mobileField).getAllByRole('button', {name: 'Clear search', hidden: true})).toHaveLength(1);

        fireEvent.click(within(desktopField).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(mobileInput).toHaveValue('');
        expect(desktopInput).toHaveValue('');
        expect(within(mobileField).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given empty and whitespace-only values, then each field shows a button only for the non-empty value', () => {
        renderComponent();

        const mobileField = screen.getByTestId('search-mobile');
        const desktopField = screen.getByTestId('search-desktop');
        const desktopInput = desktopField.querySelector('input') as HTMLInputElement;

        expect(within(mobileField).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(within(desktopField).queryByRole('button', {name: 'Clear search'})).toBeNull();

        fireEvent.change(desktopInput, {target: {value: '   '}});

        fireEvent.click(within(mobileField).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(mobileField.querySelector('input')).toHaveValue('');
        expect(desktopInput).toHaveValue('');
    });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/modules/tables/pages/__tests__/TablesPage.test.tsx`

Expected: FAIL — the new tests report `Unable to find an accessible element with the role "button" and name "Clear search"` inside `search-mobile`/`search-desktop`; the existing tests remain green.

If `EACCES` appears, run: `docker exec -w /usr/src/app react_app npx vitest run src/modules/tables/pages/__tests__/TablesPage.test.tsx` and expect the same failure.

- [ ] **Step 3: Add the import**

In `src/modules/tables/pages/TablesPage.tsx`, add this import directly after `import {formatDateMedium} from '@utils/date-utils';`:

```tsx
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';
```

- [ ] **Step 4: Wire the mobile field**

Replace the mobile field's `slotProps` block:

```tsx
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position='start'>
                                        <SearchRounded sx={(theme: Theme) => ({fontSize: '18px', color: theme.palette.textMuted, mr: 1.5})} />
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />

                    {/* Desktop search — left-aligned, normal width */}
```

with:

```tsx
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position='start'>
                                        <SearchRounded sx={(theme: Theme) => ({fontSize: '18px', color: theme.palette.textMuted, mr: 1.5})} />
                                    </InputAdornment>
                                ),
                                endAdornment: renderClearSearchAdornment(searchQuery, setSearchQuery, theme),
                            },
                        }}
                    />

                    {/* Desktop search — left-aligned, normal width */}
```

- [ ] **Step 5: Wire the desktop field**

Replace the desktop field's `slotProps` block (the final one before the tab header):

```tsx
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position='start'>
                                        <SearchRounded sx={(theme: Theme) => ({fontSize: '18px', color: theme.palette.textMuted, mr: 1.5})} />
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />

                    {/* Upcoming / All Events tabs */}
```

with:

```tsx
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position='start'>
                                        <SearchRounded sx={(theme: Theme) => ({fontSize: '18px', color: theme.palette.textMuted, mr: 1.5})} />
                                    </InputAdornment>
                                ),
                                endAdornment: renderClearSearchAdornment(searchQuery, setSearchQuery, theme),
                            },
                        }}
                    />

                    {/* Upcoming / All Events tabs */}
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `npx vitest run src/modules/tables/pages/__tests__/TablesPage.test.tsx`

Expected: PASS — all pre-existing tests plus the three new tests pass.

If `EACCES` appears, run: `docker exec -w /usr/src/app react_app npx vitest run src/modules/tables/pages/__tests__/TablesPage.test.tsx` and expect PASS.

- [ ] **Step 7: Verify no whitespace errors and that committing is forbidden**

Run: `git diff --check`

Expected: no output and exit 0. Committing, staging, and pushing are forbidden — do not replace this step with a commit.

---

### Task 4: EventAllTables guest search field (RED → GREEN)

**Files:**
- Modify: `src/modules/tables/pages/EventAllTablesPage.tsx:48` (import), `:740-749` (`slotProps`)
- Test: `src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx` (extend after `clearing the search restores all tables` at `:840-855`)

**Interfaces:**
- Consumes: `renderClearSearchAdornment(value, onChange, theme)` from Task 1, `searchQuery` / `setSearchQuery`, `theme` from `useTheme()`.
- Produces: one clear button on the guest search field that restores all tables when clicked.

- [ ] **Step 1: Write the failing tests**

In `src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx`, insert these two tests immediately after the existing `clearing the search restores all tables` test (which ends at line 855):

```tsx
    test('given a guest query, when its clear button is clicked, then the field empties and all tables return', () => {
        renderComponent();
        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: 'John'}});

        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();

        const clearButton = screen.getByRole('button', {name: 'Clear search', hidden: true});
        expect(clearButton.tagName).toBe('BUTTON');

        fireEvent.click(clearButton);

        expect(searchInput).toHaveValue('');
        expect(screen.queryByRole('button', {name: 'Clear search'})).not.toBeInTheDocument();
        expect(screen.getByText('Table 01')).toBeInTheDocument();
    });

    test('given whitespace-only guest search, when its clear button is clicked, then the field becomes empty', () => {
        renderComponent();
        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: '   '}});

        expect(screen.getByRole('button', {name: 'Clear search', hidden: true})).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Clear search', hidden: true}));

        expect(searchInput).toHaveValue('');
        expect(screen.queryByRole('button', {name: 'Clear search'})).not.toBeInTheDocument();
    });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx`

Expected: FAIL — the new tests report `Unable to find an accessible element with the role "button" and name "Clear search"`; existing tests remain green.

If `EACCES` appears, run: `docker exec -w /usr/src/app react_app npx vitest run src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx` and expect the same failure.

- [ ] **Step 3: Add the import**

In `src/modules/tables/pages/EventAllTablesPage.tsx`, add this import directly after `import TableCard from '@modules/tables/components/TableCard';`:

```tsx
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';
```

- [ ] **Step 4: Wire the guest search field**

Replace the guest field's `slotProps` block:

```tsx
                                    slotProps={{
                                        input: {
                                            startAdornment: (
                                                <InputAdornment position='start'>
                                                    <SearchRounded sx={(theme: Theme) => ({fontSize: '18px', color: theme.palette.textMuted, mr: 1.5})} />
                                                </InputAdornment>
                                            ),
                                        },
                                    }}
```

with:

```tsx
                                    slotProps={{
                                        input: {
                                            startAdornment: (
                                                <InputAdornment position='start'>
                                                    <SearchRounded sx={(theme: Theme) => ({fontSize: '18px', color: theme.palette.textMuted, mr: 1.5})} />
                                                </InputAdornment>
                                            ),
                                            endAdornment: renderClearSearchAdornment(searchQuery, setSearchQuery, theme),
                                        },
                                    }}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx`

Expected: PASS — all pre-existing tests plus the two new tests pass.

If `EACCES` appears, run: `docker exec -w /usr/src/app react_app npx vitest run src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx` and expect PASS.

- [ ] **Step 6: Verify no whitespace errors and that committing is forbidden**

Run: `git diff --check`

Expected: no output and exit 0. Committing, staging, and pushing are forbidden — do not replace this step with a commit.

---

### Task 5: StaffFilters search field in both mount contexts (RED → GREEN)

**Files:**
- Modify: `src/modules/staff/components/StaffFilters.tsx:1` helper import after the MUI imports, `:237-245` (`slotProps`)
- Test: `src/modules/staff/__tests__/StaffFilters.test.tsx` (extend before its final closing `});` at `:398`)
- Verify only (no edit): `src/modules/staff/pages/__tests__/StaffPage.test.tsx`

**Interfaces:**
- Consumes: `renderClearSearchAdornment(value, onChange, theme)` from Task 1, `searchValue` / `onSearchChange` props, `theme` from `useTheme()`.
- Produces: one clear button per mounted `StaffFilters` instance; both `{sheetMode: false}` and `{sheetMode: true}` use the same source field and callback.

- [ ] **Step 1: Write the failing tests**

In `src/modules/staff/__tests__/StaffFilters.test.tsx`, insert these three tests immediately before the final test `when the bar renders, then its root exposes the staff-filters test id` (which starts at line 390):

```tsx
    test('given the default bar and a non-empty search, when the clear button is clicked, then onSearchChange receives an empty string', () => {
        // GIVEN the desktop/tablet mount of the shared filter bar
        const onSearchChange = vi.fn();
        renderFilters({searchValue: 'Maria', onSearchChange});

        // WHEN the operator clicks the field's clear button
        const field = screen.getByTestId('staff-filters');
        const clearButton = within(field).getByRole('button', {name: 'Clear search', hidden: true});

        expect(clearButton.tagName).toBe('BUTTON');

        fireEvent.click(clearButton);

        // THEN the single live search state receives the empty value
        expect(onSearchChange).toHaveBeenCalledTimes(1);
        expect(onSearchChange).toHaveBeenCalledWith('');
        expect(screen.getByTestId('search-input')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('Search users...')).toBeInTheDocument();
    });

    test('given sheet mode and a non-empty search, when the clear button is clicked, then onSearchChange receives an empty string', () => {
        // GIVEN the mobile sheet mount of the same filter field
        const onSearchChange = vi.fn();
        renderSheetFilters({searchValue: 'Maria', onSearchChange});

        // WHEN the operator clicks the sheet's clear button
        const field = screen.getByTestId('staff-filters');
        const clearButton = within(field).getByRole('button', {name: 'Clear search', hidden: true});

        expect(within(field).getAllByRole('button', {name: 'Clear search', hidden: true})).toHaveLength(1);

        fireEvent.click(clearButton);

        // THEN the caller receives the empty value exactly once
        expect(onSearchChange).toHaveBeenCalledTimes(1);
        expect(onSearchChange).toHaveBeenCalledWith('');
        expect(within(screen.getByTestId('staff-filter-row')).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given empty and whitespace-only search values, then the button follows the strict value predicate in both modes', () => {
        // GIVEN an empty controlled value in the default bar
        const onSearchChange = vi.fn();
        const {rerender} = render(
            <ThemeProvider>
                <StaffFilters {...defaultProps} searchValue='' onSearchChange={onSearchChange} />
            </ThemeProvider>,
        );

        // THEN no clear button is mounted
        expect(within(screen.getByTestId('staff-filters')).queryByRole('button', {name: 'Clear search'})).toBeNull();

        // WHEN the value becomes whitespace-only in the same mount
        rerender(
            <ThemeProvider>
                <StaffFilters {...defaultProps} searchValue='   ' onSearchChange={onSearchChange} />
            </ThemeProvider>,
        );

        // THEN the button is present and clears to an empty string
        fireEvent.click(within(screen.getByTestId('staff-filters')).getByRole('button', {name: 'Clear search', hidden: true}));
        expect(onSearchChange).toHaveBeenCalledTimes(1);
        expect(onSearchChange).toHaveBeenCalledWith('');

        // WHEN the sheet mount receives an empty value
        renderSheetFilters({searchValue: ''});

        // THEN its field has no clear button either
        expect(within(screen.getAllByTestId('staff-filters')[1]).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/modules/staff/__tests__/StaffFilters.test.tsx`

Expected: FAIL — the new tests report `Unable to find an accessible element with the role "button" and name "Clear search"` for both default and sheet mounts; existing tests remain green.

If `EACCES` appears, run: `docker exec -w /usr/src/app react_app npx vitest run src/modules/staff/__tests__/StaffFilters.test.tsx` and expect the same failure.

- [ ] **Step 3: Add the helper import**

In `src/modules/staff/components/StaffFilters.tsx`, add this import directly after the existing `import {searchFieldSx} from '@modules/permissions/styles/PermissionsPage.styles';` line. Do not change that line 7 import:

```tsx
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';
```

- [ ] **Step 4: Wire the single source field**

Replace the `slotProps` block of the `Search users...` field:

```tsx
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position='start'>
                                    <SearchRounded sx={{fontSize: '18px', color: theme.palette.textMuted, mr: 1.5}} />
                                </InputAdornment>
                            ),
                        },
                    }}
```

with:

```tsx
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position='start'>
                                    <SearchRounded sx={{fontSize: '18px', color: theme.palette.textMuted, mr: 1.5}} />
                                </InputAdornment>
                            ),
                            endAdornment: renderClearSearchAdornment(searchValue, onSearchChange, theme),
                        },
                    }}
```

No `sheetMode` branch is added: both mounts render this same field.

- [ ] **Step 5: Run the owning and verification suites**

Run: `npx vitest run src/modules/staff/__tests__/StaffFilters.test.tsx src/modules/staff/pages/__tests__/StaffPage.test.tsx`

Expected: PASS — all existing `StaffFilters` and `StaffPage` tests stay green and the three new `StaffFilters` tests pass. `StaffPage.test.tsx` is not edited.

If `EACCES` appears, run: `docker exec -w /usr/src/app react_app npx vitest run src/modules/staff/__tests__/StaffFilters.test.tsx src/modules/staff/pages/__tests__/StaffPage.test.tsx` and expect PASS.

- [ ] **Step 6: Verify no whitespace errors and that committing is forbidden**

Run: `git diff --check`

Expected: no output and exit 0. Committing, staging, and pushing are forbidden — do not replace this step with a commit.

---

### Task 6: Roles search and permission catalog search (RED → GREEN)

**Files:**
- Modify: `src/modules/permissions/components/RolesSearch.tsx:6` (import), `:26-34` (`slotProps`)
- Modify: `src/modules/permissions/components/PermissionCatalogTab.tsx:10` (import), `:84-92` (`slotProps`)
- Test: `src/modules/permissions/__tests__/components/RolesSearch.test.tsx` (full replacement)
- Test: `src/modules/permissions/__tests__/components/PermissionCatalogTab.test.tsx` (extend before final `});` at `:131`)

**Interfaces:**
- Consumes: `renderClearSearchAdornment(value, onChange, theme)` from Task 1, `value`/`onChange` props in `RolesSearch`, local `search`/`setSearch` in `PermissionCatalogTab`, `theme` from `useTheme()`.
- Produces: one clear button in each Permissions tab search field; both clear through their existing callback.

- [ ] **Step 1: Write the failing tests**

Replace `src/modules/permissions/__tests__/components/RolesSearch.test.tsx` with exactly this content:

```tsx
import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import RolesSearch from '@/modules/permissions/components/RolesSearch';

function renderSearch(value: string, onChange = vi.fn()) {
    render(
        <ThemeProvider>
            <RolesSearch value={value} onChange={onChange} />
        </ThemeProvider>,
    );

    return onChange;
}

describe('RolesSearch', () => {
    test('renders a single search input', () => {
        renderSearch('');

        expect(screen.getByTestId('search-input')).toBeInTheDocument();
    });

    test('shows the current value', () => {
        renderSearch('host');

        expect(screen.getByPlaceholderText('Search roles...')).toHaveValue('host');
    });

    test('fires onChange when the user types', () => {
        const onChange = renderSearch('');

        fireEvent.change(screen.getByPlaceholderText('Search roles...'), {target: {value: 'do'}});

        expect(onChange).toHaveBeenCalledWith('do');
    });

    test('given an empty value, when rendered, then no clear button exists', () => {
        renderSearch('');

        expect(within(screen.getByTestId('search-input')).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given a non-empty value, when rendered, then one native labelled clear button exists', () => {
        renderSearch('host');

        const field = screen.getByTestId('search-input');
        const clearButton = within(field).getByRole('button', {name: 'Clear search', hidden: true});

        expect(clearButton.tagName).toBe('BUTTON');
        expect(within(field).getAllByRole('button', {name: 'Clear search', hidden: true})).toHaveLength(1);
    });

    test('given a non-empty value, when the clear button is clicked, then onChange receives an empty string once', () => {
        const onChange = renderSearch('host');

        fireEvent.click(within(screen.getByTestId('search-input')).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given whitespace-only text, when cleared, then onChange receives an empty string', () => {
        const onChange = renderSearch('   ');

        fireEvent.click(within(screen.getByTestId('search-input')).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });
});
```

In `src/modules/permissions/__tests__/components/PermissionCatalogTab.test.tsx`, insert these three tests immediately before the final `});` (after the `tolerates defensive catalog edges` test at line 130):

```tsx
    test('given an empty catalog search, when rendered, then no clear button exists', () => {
        renderTab();

        expect(within(screen.getByTestId('permissions-search')).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given a catalog query, when its clear button is clicked, then the field is empty and all groups return', () => {
        renderTab();
        const field = screen.getByTestId('permissions-search');
        const input = within(field).getByPlaceholderText('Search permissions...');

        fireEvent.change(input, {target: {value: 'staff'}});
        expect(screen.queryByTestId('perm-row-reservations')).not.toBeInTheDocument();

        fireEvent.click(within(field).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(input).toHaveValue('');
        expect(screen.getByTestId('perm-row-reservations')).toBeInTheDocument();
        expect(within(field).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given whitespace-only catalog text, when cleared, then the field becomes empty and rows stay visible', () => {
        renderTab();
        const field = screen.getByTestId('permissions-search');
        const input = within(field).getByPlaceholderText('Search permissions...');

        fireEvent.change(input, {target: {value: '   '}});
        expect(screen.queryByText('No permissions match your search.')).not.toBeInTheDocument();
        expect(within(field).getByRole('button', {name: 'Clear search', hidden: true})).toBeInTheDocument();

        fireEvent.click(within(field).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(input).toHaveValue('');
        expect(within(field).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(screen.getByTestId('perm-row-staff')).toBeInTheDocument();
    });
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/modules/permissions/__tests__/components/RolesSearch.test.tsx src/modules/permissions/__tests__/components/PermissionCatalogTab.test.tsx`

Expected: FAIL — the new tests report `Unable to find an accessible element with the role "button" and name "Clear search"` inside `search-input` and `permissions-search`; existing tests remain green.

If `EACCES` appears, run: `docker exec -w /usr/src/app react_app npx vitest run src/modules/permissions/__tests__/components/RolesSearch.test.tsx src/modules/permissions/__tests__/components/PermissionCatalogTab.test.tsx` and expect the same failure.

- [ ] **Step 3: Wire RolesSearch**

In `src/modules/permissions/components/RolesSearch.tsx`, add this import directly after `import {searchFieldSx} from '@/modules/permissions/styles/PermissionsPage.styles';`:

```tsx
import {renderClearSearchAdornment} from '@/utils/mui/clearSearchAdornment';
```

Then replace its `slotProps` block:

```tsx
            slotProps={{
                input: {
                    startAdornment: (
                        <InputAdornment position='start'>
                            <SearchRoundedIcon sx={iconSx} />
                        </InputAdornment>
                    ),
                },
            }}
```

with:

```tsx
            slotProps={{
                input: {
                    startAdornment: (
                        <InputAdornment position='start'>
                            <SearchRoundedIcon sx={iconSx} />
                        </InputAdornment>
                    ),
                    endAdornment: renderClearSearchAdornment(value, onChange, theme),
                },
            }}
```

- [ ] **Step 4: Wire PermissionCatalogTab**

In `src/modules/permissions/components/PermissionCatalogTab.tsx`, add this import directly after `import {SectionCard, searchFieldSx} from '@/modules/permissions/styles/PermissionsPage.styles';`:

```tsx
import {renderClearSearchAdornment} from '@/utils/mui/clearSearchAdornment';
```

Then replace its search field's `slotProps` block:

```tsx
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchRoundedIcon sx={{fontSize: '18px', color: theme.palette.textMuted, mr: 1.5}} />
                            </InputAdornment>
                        ),
                    },
                }}
```

with:

```tsx
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchRoundedIcon sx={{fontSize: '18px', color: theme.palette.textMuted, mr: 1.5}} />
                            </InputAdornment>
                        ),
                        endAdornment: renderClearSearchAdornment(search, setSearch, theme),
                    },
                }}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run src/modules/permissions/__tests__/components/RolesSearch.test.tsx src/modules/permissions/__tests__/components/PermissionCatalogTab.test.tsx`

Expected: PASS — all pre-existing tests plus the four new Permissions tests pass.

If `EACCES` appears, run: `docker exec -w /usr/src/app react_app npx vitest run src/modules/permissions/__tests__/components/RolesSearch.test.tsx src/modules/permissions/__tests__/components/PermissionCatalogTab.test.tsx` and expect PASS.

- [ ] **Step 6: Verify no whitespace errors and that committing is forbidden**

Run: `git diff --check`

Expected: no output and exit 0. Committing, staging, and pushing are forbidden — do not replace this step with a commit.

---

### Task 7: Analytics Team performance search field (RED → GREEN)

**Files:**
- Modify: `src/modules/analytics/components/TeamPerformanceTable.tsx:22` (import), `:197-206` (`slotProps`)
- Test: `src/modules/analytics/__tests__/components/TeamPerformanceTable.test.tsx` (extend before final `});` at `:113`)

**Interfaces:**
- Consumes: `renderClearSearchAdornment(value, onChange, theme)` from Task 1, local `search` / `setSearch`, `theme` from `useTheme()`.
- Produces: one clear button on the Team performance field in both desktop and mobile viewports; no change to `slotProps.htmlInput`.

- [ ] **Step 1: Write the failing tests**

In `src/modules/analytics/__tests__/components/TeamPerformanceTable.test.tsx`, insert these three tests immediately before the final `});` (after the desktop pagination test at line 112):

```tsx
    test('given search text, when the clear button is clicked, then the input empties and all rows return', () => {
        renderTable(baseRows);
        const input = screen.getByTestId('analytics-team-search');
        const field = input.closest('.MuiTextField-root') as HTMLElement;

        fireEvent.change(input, {target: {value: 'alice'}});
        expect(screen.queryByText('Bob')).not.toBeInTheDocument();

        fireEvent.click(within(field).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(input).toHaveValue('');
        expect(screen.getByText('Bob')).toBeInTheDocument();
        expect(within(field).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given a mobile viewport, when search text is present, then the clear button is native and clears the field', () => {
        setViewport(375);
        renderTable(baseRows);
        const input = screen.getByTestId('analytics-team-search');
        const field = input.closest('.MuiTextField-root') as HTMLElement;

        fireEvent.change(input, {target: {value: 'bob'}});
        const clearButton = within(field).getByRole('button', {name: 'Clear search', hidden: true});

        expect(clearButton.tagName).toBe('BUTTON');

        fireEvent.click(clearButton);

        expect(input).toHaveValue('');
        expect(screen.getByText('Alice')).toBeInTheDocument();
    });

    test('given empty and whitespace-only searches, then the clear button follows the strict predicate', () => {
        renderTable(baseRows);
        const input = screen.getByTestId('analytics-team-search');
        const field = input.closest('.MuiTextField-root') as HTMLElement;

        expect(within(field).queryByRole('button', {name: 'Clear search'})).toBeNull();

        fireEvent.change(input, {target: {value: '   '}});
        fireEvent.click(within(field).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(input).toHaveValue('');
        expect(within(field).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/modules/analytics/__tests__/components/TeamPerformanceTable.test.tsx`

Expected: FAIL — the new tests report `Unable to find an accessible element with the role "button" and name "Clear search"` inside the Team performance field root; existing tests remain green.

If `EACCES` appears, run: `docker exec -w /usr/src/app react_app npx vitest run src/modules/analytics/__tests__/components/TeamPerformanceTable.test.tsx` and expect the same failure.

- [ ] **Step 3: Add the helper import**

In `src/modules/analytics/components/TeamPerformanceTable.tsx`, add this import directly after `import type {AnalyticsTeamRow} from '@modules/analytics/types';`:

```tsx
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';
```

- [ ] **Step 4: Wire the Team performance field**

Replace its `slotProps` block, preserving `htmlInput` exactly:

```tsx
                        slotProps={{
                            htmlInput: {'data-testid': 'analytics-team-search'},
                            input: {
                                startAdornment: (
                                    <InputAdornment position='start'>
                                        <SearchRoundedIcon sx={searchIconSx} />
                                    </InputAdornment>
                                ),
                            },
                        }}
```

with:

```tsx
                        slotProps={{
                            htmlInput: {'data-testid': 'analytics-team-search'},
                            input: {
                                startAdornment: (
                                    <InputAdornment position='start'>
                                        <SearchRoundedIcon sx={searchIconSx} />
                                    </InputAdornment>
                                ),
                                endAdornment: renderClearSearchAdornment(search, setSearch, theme),
                            },
                        }}
```

Do not touch the `React.useEffect(() => setPage(0), [search, sortKey, direction, isDesktop]);` block.

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/modules/analytics/__tests__/components/TeamPerformanceTable.test.tsx`

Expected: PASS — all pre-existing tests plus the three new tests pass.

If `EACCES` appears, run: `docker exec -w /usr/src/app react_app npx vitest run src/modules/analytics/__tests__/components/TeamPerformanceTable.test.tsx` and expect PASS.

- [ ] **Step 6: Verify no whitespace errors and that committing is forbidden**

Run: `git diff --check`

Expected: no output and exit 0. Committing, staging, and pushing are forbidden — do not replace this step with a commit.

---

### Task 8: Additive page documentation

**Files:**
- Modify: `docs/pages/events.md`, `docs/pages/tables.md`, `docs/pages/staff.md`, `docs/pages/permissions.md`, `docs/pages/analytics-reports.md`
- Read only: `docs/superpowers/specs/2026-11-29-app-wide-search-clear-button-design.md`

**Interfaces:**
- Consumes: the field inventory in spec §5 and behavior contract in spec §3/§4.
- Produces: documented clear affordance on all five pages; no other doc changed.

- [ ] **Step 1: Add Events documentation**

In `docs/pages/events.md`, under `### Search` (after the bullet `- Filters events by name, venue, and dateTime`), append exactly:

```markdown
- A muted `ClearRounded` `IconButton` named `Clear search` appears in the field's end adornment only while the value is
  non-empty; whitespace-only text is clearable, and clicking clears to `''`. The button is native (`Enter`/`Space` work),
  44x44px below `sm` and compact from `sm`, with no new field, test id, or keyboard shortcut. The shared search-change
  path still resets `visibleCount` to `EVENTS_PER_PAGE`, so clearing restores the "Load More Events" pagination state.
```

- [ ] **Step 2: Add Tables documentation**

In `docs/pages/tables.md`, append this sentence after the existing `### Filtering` paragraph that ends with ``responsive: full-width on `xs`, 300px from `sm` up.``:

```markdown
Both mounted fields share one query and now carry the same end-adornment `Clear search` `IconButton` (muted
`ClearRounded`, `aria-label='Clear search'`, 44x44px below `sm` / compact from `sm`); it renders only for a non-empty
value, clears to `''`, and clearing either field clears both because they share state. Field geometries, test ids,
placeholder, and CSS display rules are unchanged.
```

In the same file, append this sentence after the ``| `Table List` | Guest search, grid/list switch, four clickable stat filters, label-sorted `TableCard` grid/stack |`` row in the `Tabs and controls` table section:

```markdown
The `Search guests...` field uses the same shared clear affordance: a labelled native `IconButton` in the end
adornment, visible only while the query is non-empty, clearing to `''` on click without changing table filtering rules.
```

- [ ] **Step 3: Add Staff documentation**

In `docs/pages/staff.md`, append this sentence after the existing ``- **Search:** Compact `TextField` ...`` bullet in `### Filter Bar (StaffFilters) — Desktop/Tablet (sm+)`:

```markdown
  The field's end adornment adds one muted `Clear search` `IconButton` while the value is non-empty (whitespace counts);
  clicking it sends `''` to the same `onSearchChange` prop. The 44x44px touch target below `sm` and compact `sm+` size
  come from the shared helper, and the field keeps its `search-input` test id and `Search users...` placeholder.
```

In the same file, append this sentence after the existing `- The sheet mounts StaffFilters with sheetMode: Search stays a full-width field on its own, ...` bullet in `### Mobile Filter Sheet (<sm)`:

```markdown
- The sheet instance uses that same source field, so its clear button behaves identically to the desktop bar's: it
  appears only for a non-empty `searchValue`, clears through `onSearchChange`, and adds no second field or new test id.
```

- [ ] **Step 4: Add Permissions documentation**

In `docs/pages/permissions.md`, append this sentence after the Roles-tab toolbar bullet in UI Section 4:

```markdown
  Its search field carries the shared `Clear search` end adornment (native `IconButton`, muted `ClearRounded`, 44px
  touch target below `sm`): shown only for a non-empty value, clearing to `''` through the existing `onChange`.
```

In the same file, append this sentence after the UI Section 5 sentence ending `Search filters across groups.`:

```markdown
  The `permissions-search` field uses the same clear affordance: one labelled end button for a non-empty query that
  clears to `''` and restores all groups, with no change to the catalog data or filter predicate.
```

- [ ] **Step 5: Add Analytics documentation**

In `docs/pages/analytics-reports.md`, append this sentence to the end of item 4 (`Team performance ... Both views reset to page 1 on search/sort/filter changes.`):

```markdown
 The Team performance search field also has the shared `Clear search` end adornment on both desktop and mobile: one
 native, muted icon button while the query is non-empty (whitespace included), clearing to `''` on click. It is scoped
 through the `analytics-team-search` input's field root, and the existing page reset on search change is unchanged.
```

- [ ] **Step 6: Run the docs drift check**

Run: `npm run docs:drift`

Expected: PASS — exit 0 with no drift report for the five edited page docs. If a path mapping is reported as stale, fix only the statement just added in the owning page doc and rerun; do not edit `docs/index.md`, roadmap docs, or reservations docs.

- [ ] **Step 7: Verify no whitespace errors and that committing is forbidden**

Run: `git diff --check`

Expected: no output and exit 0. Committing, staging, and pushing are forbidden — do not replace this step with a commit.

---

### Task 9: Full verification and handoff (no commit)

**Files:**
- Read only: all files changed by Tasks 1–8 (verify the diff, do not edit unrelated baseline work).

**Interfaces:**
- Consumes: the completed helper, eight consumer fields, owning tests, and five page docs from Tasks 1–8.
- Produces: a verification record with green gates, a `CLEARED` docs-sync report, and an uncommitted working tree.

- [ ] **Step 1: Run every targeted suite in one command**

Run: `npx vitest run src/utils/__tests__/mui/clearSearchAdornment.test.tsx src/modules/events/__tests__/EventsPage.test.tsx src/modules/tables/pages/__tests__/TablesPage.test.tsx src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx src/modules/staff/__tests__/StaffFilters.test.tsx src/modules/staff/pages/__tests__/StaffPage.test.tsx src/modules/permissions/__tests__/components/RolesSearch.test.tsx src/modules/permissions/__tests__/components/PermissionCatalogTab.test.tsx src/modules/analytics/__tests__/components/TeamPerformanceTable.test.tsx`

Expected: PASS — `Test Files  9 passed (9)` and all tests green, including every pre-existing test in those files.

If `EACCES` appears, run the same argument list prefixed with `docker exec -w /usr/src/app react_app ` (i.e. `docker exec -w /usr/src/app react_app npx vitest run <the same nine paths>`) and expect the same PASS result.

- [ ] **Step 2: Re-run helper coverage**

Run: `npx vitest run src/utils/__tests__/mui/clearSearchAdornment.test.tsx --coverage --coverage.include=src/utils/mui/clearSearchAdornment.tsx --coverage.reporter=text --coverage.thresholds.lines=90 --coverage.thresholds.functions=90 --coverage.thresholds.branches=90 --coverage.thresholds.statements=90`

Expected: PASS — `clearSearchAdornment.tsx` shows 100% Lines / Functions / Branches / Statements and the thresholds check exits 0.

- [ ] **Step 3: Run lint, production typecheck, and docs drift**

Run: `npm run lint`

Expected: PASS — no ESLint errors or warnings (`--max-warnings 0`).

Run: `npm run typecheck:prod`

Expected: PASS — `tsc -p tsconfig.json --noEmit` exits 0 with no diagnostics.

Run: `npm run docs:drift`

Expected: PASS — exit 0 with no drift for the five edited page docs and no unrelated doc changes.

- [ ] **Step 4: Run the mandatory docs-sync gate**

Invoke the `syncing-docs-to-diff` skill against the complete implementation diff (helper + 8 consumers + owning tests + 5 page docs). Apply only doc updates that the diff requires and that stay inside the five allowed page docs. Re-run the gate after any fix.

Expected: the gate report is `CLEARED`. Do not hand off to reviewer/tester/validator while the report is anything else.

- [ ] **Step 5: Hand off to reviewer, tester, and validator**

Follow `.ai/orchestration/execution-flow.md`: reviewer checks the diff against the spec's acceptance criteria, tester confirms the targeted suites and coverage evidence, validator confirms gates and docs-sync `CLEARED`. Any remediation reruns Task 9 Steps 1–4 and the docs-sync gate before completion.

Expected: reviewer, tester, and validator records all reference this spec/plan and the `CLEARED` docs-sync report; no source/test/doc file outside the File Structure list is changed.

- [ ] **Step 6: Final diff verification — committing is forbidden**

Run: `git diff --check`

Expected: no output and exit 0.

Run: `git status --short --untracked-files=all`

Expected: only the files listed in File Structure appear as modified/added beyond the pre-existing uncommitted baseline; no staged entries appear. Committing and pushing are forbidden: do not run `git add`, `git commit`, or `git push`. Leave the working tree uncommitted.

---

## Self-Review

**1. Spec coverage:** every spec requirement maps to a task — §1 inventory and shared helper → Tasks 1–7; §2 out-of-scope constraints → Global Constraints and Task 8 (only the five allowed docs); §3 behavior contract and Events `visibleCount` reset → Task 2; §4 exact helper API, imports, responsive/a11y values → Task 1; §5 field inventory → Tasks 2–7; §6 data/state flow (`setSearchQuery`/`setSearch` passed directly, no wrapper state/effect) → Tasks 2–7; §7 docs impact → Task 8; §8 risks (test scoping, analytics input test id, reservations helper, baseline) → Global Constraints and the task test snippets; §9 acceptance criteria → Tasks 1–9; §10 verification plan → Task 9. **Spec coverage gaps: none.**

**2. Placeholder scan:** no `TBD`, `TODO`, "implement later", "fill in details", "add appropriate error handling", "write tests for the above", or "similar to Task N" appears. Every code-modifying step includes the complete code/content to write, every test step includes actual test code, and every verification step includes an exact command plus expected output. Each template commit step was replaced by an explicit `git diff --check` step with the statement that committing is forbidden. **Placeholder findings: none.**

**3. Type consistency:** `renderClearSearchAdornment(value: string, onChange: (nextValue: string) => void, theme: Theme): React.JSX.Element | undefined` is defined once in Task 1 and called with exactly three arguments in Tasks 2–7. `handleSearchChange(nextValue: string): void` from Task 2 is passed to the helper and adapted from `event.target.value`. `setSearchQuery` / `setSearch` (`Dispatch<SetStateAction<string>>`) are passed directly and are assignable to the `onChange` parameter. Test ids stay `search-mobile`, `search-desktop`, `search-input`, `permissions-search`, and `analytics-team-search` (the last on the `<input>`); no new test id or exported symbol is introduced. **Type inconsistencies: none.**

Authoring-only note: this spec and plan were written without running any test, lint, typecheck, or docs command, and without staging, committing, or pushing.
