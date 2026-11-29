# Reservation Search Clear Affordance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add one small localized `Clear search` end adornment to every reservations search field — desktop, legacy mobile, and mobile filter sheet — so operators can clear the controlled query with one click or native keyboard activation.

**Architecture:** `ReservationSearch` already renders a CSS-switched mobile/desktop field pair plus an early-return `sheetMode` field, all driven by the same controlled `value`/`onChange` props. This change adds one module-private `renderClearSearchAdornment` helper inside `ReservationSearch.tsx` and calls it from all three `slotProps.input` objects, with the compact variant on desktop and the 44×44px touch variant on mobile and sheet. Visibility derives only from `value !== ''`; clicking calls the existing `onChange('')`, so no prop, type, state, effect, query, or page behavior changes.

**Tech Stack:** React 19 + TypeScript strict, MUI 9 (`TextField`, `InputAdornment`, `IconButton`, `useTheme`), `@mui/icons-material` (`SearchRounded`, `ClearRounded`), Vitest 4 + React Testing Library + jest-dom, npm scripts `test` / `test:coverage` / `lint` / `typecheck:prod` / `docs:drift`; Docker fallback `docker exec -w /usr/src/app react_app`.

## Global Constraints

- "**All three fields:** the desktop `TextField` (`data-testid='search-desktop'`, CSS-visible from `sm` / 600px up), the legacy mobile `TextField` (`data-testid='search-mobile'`, visible below `sm`), and the sheet `TextField` (`sheetMode`, `data-testid='reservations-sheet-search'`)." (spec §1)
- "**One shared behavior:** a single module-level helper in `src/modules/reservations/components/ReservationSearch.tsx` renders the end adornment for all three. No new file, component, prop, type, state, effect, ref, focus restoration, tooltip, or keyboard shortcut." (spec §1)
- "**Adornment:** `slotProps.input.endAdornment` = `<InputAdornment position='end'>` containing a small MUI `IconButton` with `ClearRounded`, `aria-label='Clear search'`, the muted theme color, and `onClick={() => onChange('')}`. The existing `startAdornment` search icon stays in every field." (spec §1)
- "**Two size variants:** the desktop keeps the compact shipped button (`size='small'`, `p: 0.5`, 16px icon). The legacy mobile and sheet buttons add `minWidth: 44` and `minHeight: 44` for a proper touch target while keeping the same icon, label, callback, and minimal padding." (spec §1)
- "**Visibility:** render the end adornment only when `value !== ''`, in all three fields. Whitespace-only text is clearable; an empty value shows no X anywhere." (spec §1)
- "**Native semantics:** `IconButton` supplies the `<button>` element, accessible name, theme focus indicator, and Enter/Space activation. No custom key handler and no focus/caret restoration after the controlled value clears." (spec §1)
- "**Frozen tools tree:** no structural change to the sm+ tools row — no control added or removed and no new filter instance per viewport. The legacy responsive pair remains two mounted fields separated by CSS; the sheet remains the sole filter surface below `sm`." (spec §1)
- "**No behavioral change:** search predicate, status cards, event filter, data, routing, Redux, Firestore, and state shape are unchanged." (spec §1)
- "No change to `src/modules/reservations/types.ts`; `ReservationSearchProps` keeps `value`, `onChange`, `sx`, `fullWidth`, and `sheetMode`." (spec §2)
- "No new props, exported symbols, named types, component state, effects, refs, focus restoration, tooltip, `titleAccess`, `tabIndex` override, `data-testid` on the button, or keyboard shortcut beyond native `IconButton` activation." (spec §2)
- "No commit and no push." (spec §2) Every task's verification step is `git diff --check` plus `git status --short --untracked-files=all`; no commit, push, or staging is made at any point.
- "The implementation adds no new production or test file and no new component." (spec §2)
- "The check is strict `value !== ''`: no trimming, normalization, or debounce. A whitespace-only query is still a query and can be cleared in all three fields." (spec §5)
- "Query buttons by accessible role/name inside the owning field (`within(getByTestId(...)).getByRole('button', {name: 'Clear search'})`), never by a new test id. In sheet mode use `within(screen.getByTestId('reservations-sheet-search'))`." (spec §6)
- "Extend `src/modules/reservations/__tests__/components/ReservationSearch.test.tsx` only; keep its existing 11 tests green." (spec §6)
- "No horizontal overflow appears at 360px, 768px, or 1440px; the sm+ tools tree keeps the same controls and the same single mounted filter instance per viewport." (spec §8)
- "Run the mandatory `syncing-docs-to-diff` gate on the implementation diff; its report must be `CLEARED` before handoff." (spec §7)
- "Finish with `git status --short --untracked-files=all`, `git diff --check`, and the mandatory docs-sync gate." (spec §10)
- "Change history: the original approved spec covered the desktop field only. After the user's follow-up ("actually lets also add it in a mobile version too") and selection of **both** mobile surfaces, this revision expands the same clear affordance to `search-mobile` and `reservations-sheet-search`. It supersedes every desktop-only decision, contract, test plan, and doc statement in the original; no other file was changed by this revision." (spec header)
- Preserve all pre-existing uncommitted work; change nothing else. Baseline at planning time includes modified `.ai/memory/lessons-learned.md`, `docs/architecture/firestore-data-model.md`, `docs/pages/event-floor.md`, `docs/pages/guests.md`, `docs/pages/reservations.md`, several reservations/floorEditor source and test files, deleted `src/modules/reservations/components/ReservationTabs.tsx`, and untracked specs/plans. `docs/pages/reservations.md` is already modified and must be edited additively, not replaced wholesale.
- Host `EACCES` fallback from a root-owned `.vite-temp`/cache directory: rerun Vitest as `docker exec -w /usr/src/app react_app npx vitest run src/modules/reservations/__tests__/components/ReservationSearch.test.tsx`; if a production build check is blocked the same way, use `docker exec -w /usr/src/app react_app npm run build`.
- MVP boundary: this is the approved Phase 3 Reservations UI refinement only; no calendar/timeline, new phase work, data-layer change, or speculative abstraction is in scope.

---

## File Structure

- `src/modules/reservations/components/ReservationSearch.tsx` — **Modify only**: add the module-private `renderClearSearchAdornment` helper and call it from the `slotProps.input` of all three `TextField`s (`true` touch variant for `reservations-sheet-search` and `search-mobile`, `false` compact variant for `search-desktop`). Preserve every test id, placeholder, `sx`, start search adornment, height, radius, width, and responsive display rule.
- `src/modules/reservations/__tests__/components/ReservationSearch.test.tsx` — **Modify only**: extend the existing suite with presence, click, empty-state, whitespace-only, native keyboard activation, and controlled-rerender assertions for all three surfaces; keep the existing mount, typing, tokenized-sheet, and `sx`-not-forwarded assertions green and add no new test file.
- `docs/pages/reservations.md` — **Modify only**: add the sheet-content clear-affordance sentence, replace the frozen sm+ tools-tree clarification, and replace the `ReservationSearch` components-table row. Leave all unrelated uncommitted doc edits untouched.
- `docs/superpowers/specs/2026-11-29-desktop-search-clear-button-design.md` — **Read only**: approved revised spec; implementation must not edit it.
- `docs/superpowers/plans/2026-11-29-desktop-search-clear-button.md` — **Read only during implementation**: this plan; no implementation task edits it.

No other file is created, modified, staged, committed, or pushed.

### Task 1: Shared clear adornment across all three fields (RED then GREEN)

**Files:**
- Test: `src/modules/reservations/__tests__/components/ReservationSearch.test.tsx` (modify only; extend both existing `describe` blocks)
- Modify: `src/modules/reservations/components/ReservationSearch.tsx` (module-private helper above `ReservationSearch`; three `slotProps.input` additions)

**Interfaces:**
- Consumes: `ReservationSearchProps` from `@modules/reservations/types` (`value: string`, `onChange: (value: string) => void`, optional `sx`, `fullWidth`, `sheetMode`); the existing `renderSearch` helper, `ThemeProvider`, and `fireEvent`/`within` imports in the test file.
- Produces: one module-private helper `renderClearSearchAdornment(value, onChange, theme, hasTouchTarget): React.JSX.Element | undefined` and one accessible `button` named `Clear search` per non-empty mounted field. No new exported symbol, prop, or type.

- [ ] **Step 1: Replace the entire existing test file with exactly this content**

```tsx
import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen, within} from '@testing-library/react';

import {ThemeProvider, theme as appTheme} from '@utils/mui';
import ReservationSearch from '@modules/reservations/components/ReservationSearch';
import type {ReservationSearchProps} from '@modules/reservations/types';

const defaultProps: ReservationSearchProps = {
    value: '',
    onChange: vi.fn(),
};

function renderSearch(overrides: Partial<ReservationSearchProps> = {}): ReturnType<typeof render> & {
    props: ReservationSearchProps;
} {
    const props = {...defaultProps, ...overrides};
    const view = render(
        <ThemeProvider>
            <ReservationSearch {...props} />
        </ThemeProvider>,
    );

    return {props, ...view};
}

function activateNativeButton(button: HTMLElement, key: 'Enter' | ' '): void {
    button.focus();
    fireEvent.keyDown(button, {key});
    // happy-dom does not perform the browser's native <button> keyboard click.
    // MUI IconButton is a native <button>, so no custom key handler is added.
    button.click();
    fireEvent.keyUp(button, {key});
}

describe('ReservationSearch — legacy fields', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('given the default mode, when rendered, then both legacy fields stay mounted with their test ids', () => {
        renderSearch();

        expect(screen.getByTestId('search-mobile')).toBeInTheDocument();
        expect(screen.getByTestId('search-desktop')).toBeInTheDocument();
        expect(screen.getAllByPlaceholderText('Search reservations...')).toHaveLength(2);
        expect(screen.queryByTestId('reservations-sheet-search')).not.toBeInTheDocument();
    });

    test('given the default mode, when rendered, then both responsive fields keep their legacy test ids', () => {
        renderSearch();

        expect(screen.getByTestId('search-mobile')).toHaveClass('MuiTextField-root');
        expect(screen.getByTestId('search-desktop')).toHaveClass('MuiTextField-root');
    });

    test('given either legacy field, when the operator types, then the shared onChange receives the value', () => {
        const onChange = vi.fn();
        renderSearch({onChange, value: 'Maria'});

        const mobileInput = within(screen.getByTestId('search-mobile')).getByPlaceholderText('Search reservations...');
        const desktopInput = within(screen.getByTestId('search-desktop')).getByPlaceholderText('Search reservations...');

        expect(mobileInput).toHaveValue('Maria');
        expect(desktopInput).toHaveValue('Maria');

        fireEvent.change(mobileInput, {target: {value: 'Maria S'}});
        fireEvent.change(desktopInput, {target: {value: 'John'}});

        expect(onChange).toHaveBeenNthCalledWith(1, 'Maria S');
        expect(onChange).toHaveBeenNthCalledWith(2, 'John');
    });

    test('given a non-empty value, when rendered, then exactly one clear button appears in the desktop field', () => {
        renderSearch({value: 'Maria'});

        const clearButton = within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search'});

        expect(clearButton).toBeInTheDocument();
        expect(within(screen.getByTestId('search-desktop')).getAllByRole('button', {name: 'Clear search'})).toHaveLength(1);
    });

    test('given a non-empty value, when rendered, then the mobile field has a clear button', () => {
        renderSearch({value: 'Maria'});

        expect(within(screen.getByTestId('search-mobile')).getByRole('button', {name: 'Clear search'})).toBeInTheDocument();
    });

    test('given a non-empty value, when the operator clicks the desktop clear button, then onChange receives an empty string once', () => {
        const onChange = vi.fn();
        renderSearch({onChange, value: 'Maria'});

        fireEvent.click(within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search'}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given a non-empty value, when the operator clicks the mobile clear button, then onChange receives an empty string once', () => {
        const onChange = vi.fn();
        renderSearch({onChange, value: 'Maria'});

        fireEvent.click(within(screen.getByTestId('search-mobile')).getByRole('button', {name: 'Clear search'}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given an empty value, when rendered, then no clear button exists in either legacy field or the document', () => {
        renderSearch({value: ''});

        expect(within(screen.getByTestId('search-desktop')).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(within(screen.getByTestId('search-mobile')).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(screen.queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given a whitespace-only value, when rendered, then both legacy fields keep their clear buttons', () => {
        renderSearch({value: '   '});

        expect(within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search'})).toBeInTheDocument();
        expect(within(screen.getByTestId('search-mobile')).getByRole('button', {name: 'Clear search'})).toBeInTheDocument();
    });

    test('given a whitespace-only value, when the operator clicks a legacy clear button, then onChange receives an empty string for that click', () => {
        const onChange = vi.fn();
        renderSearch({onChange, value: '   '});

        fireEvent.click(within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search'}));
        fireEvent.click(within(screen.getByTestId('search-mobile')).getByRole('button', {name: 'Clear search'}));

        expect(onChange).toHaveBeenCalledTimes(2);
        expect(onChange).toHaveBeenNthCalledWith(1, '');
        expect(onChange).toHaveBeenNthCalledWith(2, '');
    });

    test('given a non-empty value, when the operator activates the desktop clear button with Enter and Space, then onChange receives an empty string once per activation', () => {
        const onChange = vi.fn();
        renderSearch({onChange, value: 'Maria'});

        const clearButton = within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search'});
        activateNativeButton(clearButton, 'Enter');
        activateNativeButton(clearButton, ' ');

        expect(onChange).toHaveBeenCalledTimes(2);
        expect(onChange).toHaveBeenNthCalledWith(1, '');
        expect(onChange).toHaveBeenNthCalledWith(2, '');
    });

    test('given a non-empty value, when the operator activates the mobile clear button with Enter and Space, then onChange receives an empty string once per activation', () => {
        const onChange = vi.fn();
        renderSearch({onChange, value: 'Maria'});

        const clearButton = within(screen.getByTestId('search-mobile')).getByRole('button', {name: 'Clear search'});
        activateNativeButton(clearButton, 'Enter');
        activateNativeButton(clearButton, ' ');

        expect(onChange).toHaveBeenCalledTimes(2);
        expect(onChange).toHaveBeenNthCalledWith(1, '');
        expect(onChange).toHaveBeenNthCalledWith(2, '');
    });

    test('given a non-empty value, when the operator clears it and the controlled value becomes empty, then both legacy clear buttons disappear', () => {
        const onChange = vi.fn();
        const {props, rerender} = renderSearch({onChange, value: 'Maria'});

        expect(within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search'})).toBeInTheDocument();
        expect(within(screen.getByTestId('search-mobile')).getByRole('button', {name: 'Clear search'})).toBeInTheDocument();

        fireEvent.click(within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search'}));
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');

        rerender(
            <ThemeProvider>
                <ReservationSearch {...props} value='' />
            </ThemeProvider>,
        );

        expect(screen.queryByRole('button', {name: 'Clear search'})).toBeNull();
    });
});

describe('ReservationSearch — sheet mode', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('given sheetMode, when rendered, then exactly one full-width sheet field replaces the legacy pair', () => {
        const onChange = vi.fn();
        renderSearch({sheetMode: true, onChange, value: 'Maria'});

        const sheetField = screen.getByTestId('reservations-sheet-search');
        const input = within(sheetField).getByRole('textbox');

        expect(screen.queryByTestId('search-mobile')).not.toBeInTheDocument();
        expect(screen.queryByTestId('search-desktop')).not.toBeInTheDocument();
        expect(screen.getAllByPlaceholderText('Search reservations...')).toHaveLength(1);
        expect(input).toHaveValue('Maria');
        expect(sheetField).toHaveStyle({width: '100%'});

        fireEvent.change(input, {target: {value: 'Maria Schmidt'}});
        expect(onChange).toHaveBeenCalledWith('Maria Schmidt');
    });

    test('given sheetMode, when rendered, then the field keeps the compact tokenized surface without a popup', () => {
        renderSearch({sheetMode: true});
        const sheetField = screen.getByTestId('reservations-sheet-search');
        const inputRoot = sheetField.querySelector('.MuiOutlinedInput-root') as HTMLElement;
        const outline = inputRoot.querySelector('.MuiOutlinedInput-notchedOutline') as HTMLElement;
        const input = within(sheetField).getByRole('textbox');

        expect(inputRoot).toHaveStyle({
            height: '44px',
            borderRadius: '14px',
            backgroundColor: appTheme.palette.backgroundInput,
        });
        expect(outline).toHaveStyle({borderColor: appTheme.palette.borderPrimary});
        expect(input).toHaveStyle({color: appTheme.palette.text.primary, fontSize: '14px'});
        expect(sheetField.querySelector('.MuiInputAdornment-root svg')).not.toBeNull();
        expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
        expect(document.querySelector('.MuiPopover-root, .MuiMenu-root')).toBeNull();
    });

    test('given sheetMode and a page-level width sx, when rendered, then that width is not forwarded into the sheet field', () => {
        renderSearch({sheetMode: true, sx: {width: 321}});

        expect(screen.getByTestId('reservations-sheet-search')).not.toHaveStyle({width: '321px'});
    });

    test('given sheetMode and a non-empty value, when rendered, then the sheet field has a clear button', () => {
        renderSearch({sheetMode: true, value: 'Maria'});

        expect(within(screen.getByTestId('reservations-sheet-search')).getByRole('button', {name: 'Clear search'})).toBeInTheDocument();
    });

    test('given sheetMode and a non-empty value, when the operator clicks the sheet clear button, then onChange receives an empty string once', () => {
        const onChange = vi.fn();
        renderSearch({sheetMode: true, onChange, value: 'Maria'});

        fireEvent.click(within(screen.getByTestId('reservations-sheet-search')).getByRole('button', {name: 'Clear search'}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given sheetMode and an empty value, when rendered, then no clear button exists in the sheet or document', () => {
        renderSearch({sheetMode: true, value: ''});

        expect(within(screen.getByTestId('reservations-sheet-search')).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(screen.queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given sheetMode and a whitespace-only value, when rendered, then the sheet clear button is present and clears the value', () => {
        const onChange = vi.fn();
        renderSearch({sheetMode: true, onChange, value: '   '});

        const clearButton = within(screen.getByTestId('reservations-sheet-search')).getByRole('button', {name: 'Clear search'});
        expect(clearButton).toBeInTheDocument();

        fireEvent.click(clearButton);

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given sheetMode and a non-empty value, when the operator activates the sheet clear button with Enter and Space, then onChange receives an empty string once per activation', () => {
        const onChange = vi.fn();
        renderSearch({sheetMode: true, onChange, value: 'Maria'});

        const clearButton = within(screen.getByTestId('reservations-sheet-search')).getByRole('button', {name: 'Clear search'});
        activateNativeButton(clearButton, 'Enter');
        activateNativeButton(clearButton, ' ');

        expect(onChange).toHaveBeenCalledTimes(2);
        expect(onChange).toHaveBeenNthCalledWith(1, '');
        expect(onChange).toHaveBeenNthCalledWith(2, '');
    });

    test('given sheetMode, when the controlled value becomes empty after a clear, then the sheet clear button disappears', () => {
        const onChange = vi.fn();
        const {props, rerender} = renderSearch({sheetMode: true, onChange, value: 'Maria'});

        const clearButton = within(screen.getByTestId('reservations-sheet-search')).getByRole('button', {name: 'Clear search'});
        expect(clearButton).toBeInTheDocument();

        fireEvent.click(clearButton);
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');

        rerender(
            <ThemeProvider>
                <ReservationSearch {...props} value='' />
            </ThemeProvider>,
        );

        expect(within(screen.getByTestId('reservations-sheet-search')).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(screen.queryByRole('button', {name: 'Clear search'})).toBeNull();
    });
});
```

The pre-existing typing assertions are unchanged: `fireEvent.change` on both legacy inputs plus `toHaveBeenNthCalledWith(1, 'Maria S')` and `toHaveBeenNthCalledWith(2, 'John')` in the legacy typing test, and `toHaveBeenCalledWith('Maria Schmidt')` in the sheet mount test. The only old assertions changed to presence are the former mobile-absence test and the former sheet-absence test.

- [ ] **Step 2: Run the targeted test and confirm RED**

```bash
npm test -- src/modules/reservations/__tests__/components/ReservationSearch.test.tsx
```

Expected: FAIL — 11 of 22 tests fail with `Unable to find an accessible element with the role "button" and name "Clear search"` in `search-mobile` or `reservations-sheet-search`. The existing desktop presence/click tests, empty-state tests, typing regressions, tokenized-sheet test, and `sx`-not-forwarded test pass. If the host fails with `EACCES` on a root-owned `.vite-temp`/cache path, rerun the identical target inside Docker:

```bash
docker exec -w /usr/src/app react_app npx vitest run src/modules/reservations/__tests__/components/ReservationSearch.test.tsx
```

Expected Docker output: the same RED failure summary.

- [ ] **Step 3: Replace the entire existing component file with exactly this content**

```tsx
import {IconButton, InputAdornment, TextField, useTheme} from '@mui/material';
import ClearRounded from '@mui/icons-material/ClearRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

import type {ReservationSearchProps} from '@modules/reservations/types';

function renderClearSearchAdornment(
    value: ReservationSearchProps['value'],
    onChange: ReservationSearchProps['onChange'],
    theme: ReturnType<typeof useTheme>,
    hasTouchTarget: boolean,
): React.JSX.Element | undefined {
    return value !== '' ? (
        <InputAdornment position='end'>
            <IconButton
                size='small'
                aria-label='Clear search'
                onClick={() => onChange('')}
                sx={{
                    ...(hasTouchTarget ? {minWidth: 44, minHeight: 44} : {}),
                    p: 0.5,
                    color: theme.palette.textMuted,
                }}
            >
                <ClearRounded sx={{fontSize: '16px'}} />
            </IconButton>
        </InputAdornment>
    ) : undefined;
}

function ReservationSearch({
    value,
    onChange,
    sx,
    fullWidth = false,
    sheetMode = false,
}: ReservationSearchProps): React.JSX.Element {
    const theme = useTheme();

    const iconSx = {fontSize: '18px', color: theme.palette.textMuted, mr: 1.5};

    if (sheetMode) {
        return (
            <TextField
                size='small'
                placeholder='Search reservations...'
                value={value}
                onChange={(e) => onChange(e.target.value)}
                fullWidth={fullWidth}
                data-testid='reservations-sheet-search'
                sx={{
                    width: '100%',
                    '& .MuiOutlinedInput-root': {
                        height: '44px',
                        minHeight: '44px',
                        boxSizing: 'border-box',
                        borderRadius: '14px',
                        backgroundColor: theme.palette.backgroundInput,
                    },
                    '& .MuiOutlinedInput-notchedOutline': {
                        borderColor: theme.palette.borderPrimary,
                        borderRadius: '14px',
                    },
                    '&:hover .MuiOutlinedInput-notchedOutline': {borderColor: theme.palette.borderLight},
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {borderColor: theme.palette.borderFocus},
                    '& .MuiInputBase-input': {
                        color: theme.palette.text.primary,
                        fontSize: '14px',
                        '&::placeholder': {color: theme.palette.textMuted, opacity: 1},
                    },
                }}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchRoundedIcon sx={iconSx} />
                            </InputAdornment>
                        ),
                        endAdornment: renderClearSearchAdornment(value, onChange, theme, true),
                    },
                }}
            />
        );
    }

    return (
        <>
            {/* Mobile search — full width */}
            <TextField
                size='small'
                placeholder='Search reservations...'
                value={value}
                onChange={(e) => onChange(e.target.value)}
                fullWidth
                data-testid='search-mobile'
                sx={{
                    display: {xs: 'flex', sm: 'none'},
                    '& .MuiOutlinedInput-root': {
                        height: {xs: '44px', md: '42px'},
                        borderRadius: '14px',
                        backgroundColor: theme.palette.backgroundInput,
                        '& fieldset': {borderColor: theme.palette.borderPrimary},
                        '&:hover fieldset': {borderColor: theme.palette.borderLight},
                        '&.Mui-focused fieldset': {borderColor: theme.palette.borderFocus},
                    },
                    '& .MuiInputBase-input': {
                        color: theme.palette.text.primary,
                        fontSize: '14px',
                        '&::placeholder': {color: theme.palette.textMuted, opacity: 1},
                    },
                    '& input:-webkit-autofill': {
                        WebkitBoxShadow: `0 0 0 30px ${theme.palette.backgroundInput} inset !important`,
                        WebkitTextFillColor: `${theme.palette.text.primary} !important`,
                    },
                    ...(sx as Record<string, unknown>),
                }}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchRoundedIcon sx={iconSx} />
                            </InputAdornment>
                        ),
                        endAdornment: renderClearSearchAdornment(value, onChange, theme, true),
                    },
                }}
            />

            {/* Desktop search — left-aligned */}
            <TextField
                size='small'
                placeholder='Search reservations...'
                value={value}
                onChange={(e) => onChange(e.target.value)}
                data-testid='search-desktop'
                sx={{
                    display: {xs: 'none', sm: 'flex'},
                    '& .MuiOutlinedInput-root': {
                        height: {xs: '44px', md: '42px'},
                        borderRadius: '14px',
                        backgroundColor: theme.palette.backgroundInput,
                        '& fieldset': {borderColor: theme.palette.borderPrimary},
                        '&:hover fieldset': {borderColor: theme.palette.borderLight},
                        '&.Mui-focused fieldset': {borderColor: theme.palette.borderFocus},
                    },
                    '& .MuiInputBase-input': {
                        color: theme.palette.text.primary,
                        fontSize: '14px',
                        '&::placeholder': {color: theme.palette.textMuted, opacity: 1},
                    },
                    '& input:-webkit-autofill': {
                        WebkitBoxShadow: `0 0 0 30px ${theme.palette.backgroundInput} inset !important`,
                        WebkitTextFillColor: `${theme.palette.text.primary} !important`,
                    },
                    ...(sx as Record<string, unknown>),
                }}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchRoundedIcon sx={iconSx} />
                            </InputAdornment>
                        ),
                        endAdornment: renderClearSearchAdornment(value, onChange, theme, false),
                    },
                }}
            />
        </>
    );
}

export default ReservationSearch;
```

No imports change. The only additions to the pre-expansion file are the module-private helper and the three `endAdornment` lines; every field's `startAdornment`, test id, placeholder, `sx` object, height, radius, width, and responsive display rule is preserved byte-for-byte.

- [ ] **Step 4: Run the targeted test and confirm GREEN**

```bash
npm test -- src/modules/reservations/__tests__/components/ReservationSearch.test.tsx
```

Expected: PASS — `Test Files  1 passed (1)` and `Tests  22 passed (22)`, including the unchanged typing, mount/test-id, tokenized-sheet, and `sx`-not-forwarded assertions. If the host fails with `EACCES`, rerun the Docker command from Step 2 and expect the same PASS summary.

- [ ] **Step 5: Verify the diff — no commit or push**

```bash
git diff --check
git status --short --untracked-files=all
```

Expected: `git diff --check` prints nothing and exits 0. `git status --short --untracked-files=all` shows only `src/modules/reservations/components/ReservationSearch.tsx` and `src/modules/reservations/__tests__/components/ReservationSearch.test.tsx` as new modifications, plus the baseline entries listed in Global Constraints. No commit, push, or staging is made.

---

### Task 2: Document the shared localized affordance

**Files:**
- Modify: `docs/pages/reservations.md` (sheet-content paragraph at `:187-201`, frozen sm+ tools-tree paragraph at `:203-207`, `ReservationSearch` components-table row at `:215`)

**Interfaces:**
- Consumes: the exact component contract delivered in Task 1 and spec §7.
- Produces: accurate sheet-content prose, frozen-tree clarification, and components-table row; no code interface change.

- [ ] **Step 1: Add exactly this sentence to the sheet-content prose**

In `docs/pages/reservations.md`, insert the following sentence immediately after the existing sentence ending `... 12px above the event row.` in the "Mobile filter sheet (<600px)" paragraph. Do not alter any other sentence in that paragraph or any other part of the file.

```markdown
The sheet field carries the same `Clear search` end-adornment affordance as the legacy fields, with a 44×44px touch target, on that single full-width line above the event row.
```

The resulting opening of that paragraph is exactly:

```markdown
Sheet content is a flex column with `gap: 1.5` (12px), matching StaffFilters: one full-width "Search reservations..."
field (`ReservationSearch` in `sheetMode`, `data-testid="reservations-sheet-search"`) on its own line, 12px above the
event row. The sheet field carries the same `Clear search` end-adornment affordance as the legacy fields, with a
44×44px touch target, on that single full-width line above the event row. The content Box uses the standard bottom-nav
reserve as **padding**, not margin, so the reserved area keeps the sheet's `backgroundSurface` instead of exposing
`backgroundApp`: the same base object twice, first with
`pb: MOBILE_NAV_LIFT_FALLBACK` (`80px` for legacy Safari) and then with `pb: MOBILE_NAV_LIFT`
(`max(80px, calc(64px + env(safe-area-inset-bottom)))`) as the last valid declaration. The paper `maxHeight` is
unchanged; the content keeps `overflowY: 'auto'`, `minHeight: 0`, and `flex: 1` so it still clips and scrolls without
altering any other spacing or adding a gray strip below the event field. When `showEventFilter` is true, a single row
(`data-testid="reservations-filter-row"`) holds a native OS/touch `EventSelector`
(`data-testid="reservations-event-filter"`: `<select>` with real `<option>` children, labelled `Event`, disabled empty
option "Select event", options as `${name} — ${relative label}`). Both controls use the compact 44px / 14px-radius
theme tokens. When the event filter is hidden the row is omitted entirely. Filter changes apply immediately — the
browser renders the option list, and there are no Apply/Reset buttons, active dot, in-sheet captions, MUI popup menu,
or glass/backdrop-filter surface in the sheet. Stat cards stay outside the drawer and remain the status filter control;
they are not duplicated inside the sheet.
```

- [ ] **Step 2: Replace the existing sm+ tools paragraph with exactly this paragraph**

```markdown
The sm+ tools tree is frozen: the legacy `ReservationSearch` fields (one CSS-hidden per breakpoint) and the MUI
`EventSelector` render only at sm+, while the sheet is the sole filter surface below sm. Only one filter instance is
mounted per viewport — no desktop duplicate on mobile — and an open sheet holds the only visible search/event controls.
The clear affordance is a localized adornment inside each existing search field — desktop, legacy mobile, and sheet —
and is **not** a structural change to the sm+ tools tree: no control is added or removed and the number of filter
instances per viewport is unchanged.
```

Do not add a new behavior section and do not change the Search Fields, status-card filtering, event filter, sheet, data-flow, or permissions prose.

- [ ] **Step 3: Replace the existing `ReservationSearch` components-table row with exactly this row**

```markdown
| `ReservationSearch`      | `src/modules/reservations/components/ReservationSearch.tsx`      | Search field — legacy mobile/desktop fields; every field shows one small end `ClearRounded` `IconButton` only when the value is non-empty and calls `onChange('')`; the desktop variant is compact, while `search-mobile` and `reservations-sheet-search` use a 44×44px touch target; `sheetMode` renders one full-width field in the mobile sheet |
```

- [ ] **Step 4: Run docs drift check**

```bash
npm run docs:drift
```

Expected: a single stdout line beginning `0 drifts (5 checks,` and ending `files scanned)`, with exit 0. A nonzero exit or any `drift:`/`config error:` line stops the task.

- [ ] **Step 5: Verify the diff — no commit or push**

```bash
git diff --check
git status --short --untracked-files=all
```

Expected: `git diff --check` prints nothing and exits 0. `git status --short --untracked-files=all` shows `docs/pages/reservations.md` among the pre-existing modified files with only the three targeted blocks changed from this task; no new doc file appears and all unrelated uncommitted doc edits remain byte-for-byte. No commit, push, or staging is made.

---

### Task 3: Full verification, manual smoke, docs-sync gate, no commit

**Files:**
- Read/verify: `src/modules/reservations/components/ReservationSearch.tsx`, `src/modules/reservations/__tests__/components/ReservationSearch.test.tsx`, `docs/pages/reservations.md`, `docs/superpowers/specs/2026-11-29-desktop-search-clear-button-design.md`

**Interfaces:**
- Consumes: the final files from Tasks 1–2 and the command list in spec §10.
- Produces: green verification evidence, a clean diff, and a `CLEARED` docs-sync report; no code interface change.

- [ ] **Step 1: Re-run the targeted tests and coverage**

```bash
npm test -- src/modules/reservations/__tests__/components/ReservationSearch.test.tsx
npm run test:coverage -- src/modules/reservations/__tests__/components/ReservationSearch.test.tsx
```

Expected: first command PASS with `Test Files  1 passed (1)` and `Tests  22 passed (22)`. Second command exits 0; the coverage table reports `ReservationSearch.tsx` at ≥90% for `% Lines`, `% Funcs`, `% Branches`, and `% Statements` (expected 100% because both `value !== ''` branches, both `hasTouchTarget` branches, the click handler, the `sheetMode` early return, and the legacy typing path are exercised). Do not lower the repository's 85% threshold in `vitest.config.ts`. If the host reports `EACCES` on a root-owned `.vite-temp`/cache path, rerun with:

```bash
docker exec -w /usr/src/app react_app npx vitest run src/modules/reservations/__tests__/components/ReservationSearch.test.tsx
```

Expected Docker output: the same PASS summary. If a production build check is blocked by the same root-owned directory, run:

```bash
docker exec -w /usr/src/app react_app npm run build
```

Expected: Vite prints its production-build progress and `built in` line, exits 0, and reports no TypeScript error.

- [ ] **Step 2: Run lint and production typecheck**

```bash
npm run lint
npm run typecheck:prod
```

Expected: `npm run lint` exits 0 with zero errors and zero warnings (`--max-warnings 0`); `npm run typecheck:prod` exits 0 with no diagnostics.

- [ ] **Step 3: Run docs drift check**

```bash
npm run docs:drift
```

Expected: a single stdout line beginning `0 drifts (5 checks,` and ending `files scanned)`, with exit 0.

- [ ] **Step 4: Run the full suite if feasible**

```bash
npm test
```

Expected: the full Vitest suite exits 0 with every suite passing under the pre-existing working-tree baseline. If the host reports the documented `EACCES` cache error, rerun in Docker with `docker exec -w /usr/src/app react_app npx vitest run`; a Docker pass is the fallback evidence. If an unrelated pre-existing suite fails, record the exact failure and do not claim a green full suite.

- [ ] **Step 5: Manual responsive smoke on `/operations/reservations`**

At 768px and 1440px, type a query and confirm one compact muted X appears at the right of the desktop field; click it and confirm the field empties and the X disappears. At 360px, confirm the legacy mobile field shows the same X with a 44×44px touch target; open the mobile filter sheet and confirm its field shows the same X with the same touch target on the same single search line. Clear a whitespace-only query in each surface and confirm the field empties without changing results logic. Activate a clear button with Enter and with Space in each surface. Confirm no horizontal overflow at 360px, 768px, and 1440px, and that status cards, event selection, and search results behave exactly as before. No new breakpoint, tooltip, focus restoration, or keyboard shortcut is introduced.

- [ ] **Step 6: Run the mandatory `syncing-docs-to-diff` gate**

Invoke the `syncing-docs-to-diff` skill against the complete working-tree diff (this task's three files plus pre-existing changes, classified separately). Produce the required report artifact before handoff:

```
Changed code files: src/modules/reservations/components/ReservationSearch.tsx, src/modules/reservations/__tests__/components/ReservationSearch.test.tsx, docs/pages/reservations.md; plus the baseline entries from Global Constraints, classified separately
Docs updated / checked:
  - docs/pages/reservations.md — CURRENT — sheet-content sentence, frozen-tree clarification, and components row match Task 2
  - docs/index.md — NOT_APPLICABLE — routes, modules, and page ownership unchanged (spec §3)
  - docs/superpowers/specs/2026-11-29-desktop-search-clear-button-design.md — NOT_APPLICABLE — approved read-only spec
  - docs/superpowers/plans/2026-11-29-desktop-search-clear-button.md — NOT_APPLICABLE — implementation plan, read-only during implementation
Validation results:
  - links/anchors: pass — the three edited blocks add no link or anchor
  - Mermaid: pass — the three edited blocks add no diagram
  - source paths: pass — the components row points to the existing src/modules/reservations/components/ReservationSearch.tsx
  - secrets: pass — no credential key names or values introduced
  - docs:drift: pass — exit 0 with zero drift lines
  - no-source-changed: pass — gate itself edited no source files
Remaining gaps / UNKNOWN / NOT VERIFIED: none
Verdict: CLEARED
```

Expected: `Verdict: CLEARED`. A `BLOCKED` report stops the pipeline; do not hand off, merge, open a PR, or claim completion without the cleared report. Do not self-declare the verdict without running the skill.

- [ ] **Step 7: Final diff verification — no commit or push**

```bash
git diff --check
git status --short --untracked-files=all
```

Expected: `git diff --check` prints nothing and exits 0. The status output contains the baseline entries from Global Constraints plus exactly the three in-scope files (with `docs/pages/reservations.md` already modified at baseline); the approved spec and this plan remain read-only. No commit, push, or staging is made.

---

## Execution Handoff

**"Plan complete and saved to `docs/superpowers/plans/2026-11-29-desktop-search-clear-button.md`. Two execution options:**

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?"**

The orchestrator chooses the pipeline; this plan does not select one.
