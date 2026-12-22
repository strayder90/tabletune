---
name: replicating-native-mobile-filters
description: Use when replicating the Analytics, Staff, or Reservations mobile filter dropdown on another page: a bottom sheet native OS picker, a 'match styles' or compact tokens request, or replacing a MUI Select for mobile usability.
---

# Replicating Native Mobile Filters

## Overview
Native OS picker: `TextField select` + `slotProps.select.native` + real `<option>`s + local compact tokens; never glass/blur/MUI popup. Final pattern: `reservations/pages/ReservationsPage.tsx`; also `analytics/components/AnalyticsFilterBar.tsx`, `staff/components/StaffFilters.tsx` under `src/modules/`.

## Verify First (mandatory gate)
Resolve before editing, else stop and ask:
- **Target**: exact page/module; never assume "ReservationsPage".
- **Mode**: sheet native, desktop MUI, or both.
- **Scope**: filters/options to mirror; "same styles" = styles only, no new filters/sheets/active dots.
- **Trigger copy**: `Filters` only — no helper caption (e.g. "Search, role and venue"), active dot, or sheet header caption ("Role and venue apply instantly..."); confirm wording if requested.

## Quick Reference
| Aspect | Mobile sheet | Desktop (frozen) |
|---|---|---|
| Trigger | 44px outlined `Filters` Button: left title + Tune/chevron icons; no caption/dot; same height as the icon-and-label Add button on mobile (preferred: Reservations + Staff) | header bar |
| Header | page title (`Reservation Filters`) via paper `data-testid='reservations-filters-sheet'` + `aria-labelledby='reservations-filters-title'`; trigger stays `Filters` | — |
| Body | flex column `gap:1.5`: full-width Search + inline native Event row; omit row when filter hidden | unchanged |
| Clearance | `pb` fallback pair `MOBILE_NAV_LIFT_FALLBACK` → `MOBILE_NAV_LIFT` on `backgroundSurface` Box; not `mb` (gray strip); paper `maxHeight` unchanged | — |
| Control | `TextField select`, `slotProps.select.native`, `inputProps['data-testid']`, `inputLabel.shrink`, real `<option value=''>` with closed-control copy (`Select event`, not `Select an event`) | MUI `Select`/`MenuItem`, `renderValue`, `displayEmpty` |
| Tokens | local `sheetNativeFieldSx(theme)`: 44px/14px radius, `backgroundInput`, borders Primary/Light/Focus, 14px text, `textMuted`→`text.primary`, `minWidth:0` | untouched |
| Row/A11y | one `<page>-filter-row` (full width, `gap:1.5`), Search outside, one instance/viewport, no Add User; keep labels/ids | keep existing |
| Forbidden | MUI popup/`MenuProps`/portal, glass/`backdropFilter`, `MuiSelect-icon`, cross-module sx imports | — |

## Implementation Recipe
1. Read sources + target; copy sx locally.
2. Add `native`/`sheetMode` props with early returns; freeze desktop callers and CSS-hidden fields; one instance per viewport.
3. Delete dead popup/Menu code; preserve target callbacks, state owner, options, copy.
4. Reset sheet `open` on breakpoint exit **and** when success view is unavailable (loading/error/venue-error/dialog): Drawer unmounts without `onClose`, leaving `open=true` + focus trap on recovery. Never clear page search/selection.
5. Regression-test: open → toggle each early-return state → recover → assert closed; assert native select/no popup and desktop freeze.
6. Verify: lint, typecheck:prod, targeted/full tests (new tests per `.ai/rules/testing-rules.md`), docs:drift, docs-sync `CLEARED`.

## Code Example (Reservations sheet body)
```tsx
<Box sx={[
    {bgcolor: 'backgroundSurface', p: 2, pb: MOBILE_NAV_LIFT_FALLBACK, flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5},
    {bgcolor: 'backgroundSurface', p: 2, pb: MOBILE_NAV_LIFT, flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5},
] as SxProps<Theme>}>
    <ReservationSearch value={searchQuery} onChange={setSearchQuery} fullWidth sheetMode />
    {showEventFilter && (
        <Box data-testid='reservations-filter-row' sx={{display: 'flex', gap: 1.5, width: '100%', minWidth: 0}}>
            <EventSelector events={selectorEvents} selectedEventId={selectedEventId} onChange={setSelectedEventId} native />
        </Box>
    )}
</Box>
```

## Common Mistakes
| Mistake | Fix |
|---|---|
| `mb` for clearance | `pb` fallback pair; keep `maxHeight` |
| `open` true after early return | Reset on unavailable states; test recovery |
| Helper caption/active dot | 44px trigger; confirm wording |
| Invented filters/target, rewritten copy/state | Verify-first; preserve semantics |

## When NOT to use
Desktop-only changes, generic MUI styling, non-filter pickers, unresolved target/mode/scope.
