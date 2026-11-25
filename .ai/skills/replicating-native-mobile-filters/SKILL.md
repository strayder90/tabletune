---
name: replicating-native-mobile-filters
description: Use when replicating the Analytics, Staff, or Reservations mobile filter dropdown on another page: a bottom sheet native OS picker, a 'match styles' or compact tokens request, or replacing a MUI Select for mobile usability.
---

# Replicating Native Mobile Filters

## Overview
A **native OS picker** — `TextField select` + `slotProps.select.native` + real `<option>`s + locally copied compact tokens, never glass/blur/portal. References: `analytics/components/AnalyticsFilterBar.tsx`, `staff/components/StaffFilters.tsx`, `reservations/pages/ReservationsPage.tsx` (final compact pattern) under `src/modules/`.

## Verify First (mandatory gate)
Resolve before editing, else stop and ask:
- **Target page**: exact file/module (never assume "ReservationsPage").
- **Mode**: sheet native, desktop MUI, or both.
- **Scope**: which filters/options to mirror. "Same styles" = styles only — no new filters/sheets/active dots.
- **Trigger copy**: a helper caption was added then deliberately dropped; if requested, confirm exact wording first.

Preserve target options, labels/copy, callbacks, state ownership.

## Quick Reference
| Aspect | Mobile native (sheet) | Desktop (unchanged) |
|---|---|---|
| Trigger | 44px outlined `Button` (same height as primary action), left-aligned `Filters` title + Tune/chevron icons; no helper caption, no active dot — preferred for Reservations and Staff | existing header filter bar |
| Sheet header | page-specific title (e.g. `Reservation Filters`) via `aria-labelledby` on the drawer paper; trigger label stays `Filters` | — |
| Sheet body | flex column `gap: 1.5` (12px): full-width Search then inline native Event row; omit the row when the filter is hidden | unchanged |
| Bottom clearance | `pb` fallback pair `[MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT]` on the `backgroundSurface` content Box; never `mb` (gray strip above the bar); keep paper `maxHeight` | — |
| Control | `TextField select size='small'`, `slotProps.select.native: true`, `inputProps['data-testid']`, `inputLabel.shrink: true`, real `<option value=''>`; empty option uses closed-control copy (`Select event`), not menu-only `Select an event` | MUI `Select`/`MenuItem`, `renderValue`, `displayEmpty`, minWidths |
| Tokens | local `sheetNativeFieldSx(theme)`: root `flex:'1 1 0'`, `minWidth:0`; input 44px/radius14/`backgroundInput`; borders `borderPrimary`/hover `borderLight`/focus `borderFocus`; 14px text, `textMuted`→`text.primary` | untouched |
| Row/A11y | one named `<page>-filter-row` flex row (`gap:1.5`, `width:'100%'`, `minWidth:0`); Search outside; one instance per viewport; no Add User in sheet; real labels/`<option>`s, keep ids/testids | keep existing |
| Forbidden | MUI popup/`MenuProps`/portal, glass/`backdropFilter`, `MuiSelect-icon`, cross-module private sx imports | — |

## Implementation Recipe
1. Read source files **and** target; skip broad docs.
2. Copy the sx helper locally; never import another module's private sx.
3. Add strategy props `native` (EventSelector) / `sheetMode` (ReservationSearch, StaffFilters) with early returns; freeze desktop callers, never collapse CSS-hidden desktop/mobile fields; one visible filter instance per viewport.
4. Delete dead popup/Menu code in the changed path; preserve target callbacks, state owner, options, labels/copy, empty values verbatim.
5. Reset UI-only sheet `open` on breakpoint exit **and** whenever the success view is unavailable (loading, error, venue-error, dialog open): the Drawer unmounts without `onClose`, leaving `open=true` and a focus trap on recovery. Never clear the page's search/selection values on reset.
6. Regression-test: open sheet → toggle each early-return state → recover → assert closed; assert native select/no popup and desktop freeze.
7. Verify: `npm run lint && npm run typecheck:prod`, targeted/full tests + >=90% coverage on changed files, `npm run docs:drift`, mandatory docs-sync `CLEARED`.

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
| Glass/backdropFilter/MUI popup | Native OS picker |
| `mb` for bottom clearance | `pb` fallback pair on surface Box; keep `maxHeight` |
| `open` left true after early return | Reset on all unavailable states; test recovery |
| Menu-only placeholder in native option | Match closed-control copy |
| Helper caption or active dot invented | Compact 44px trigger; confirm requested copy |
| New filters/sheets, assumed target, rewritten copy/state | Verify-first; preserve target semantics |
| Desktop changed or controls duplicated | Strategy props + early returns; one instance |
| sx imported from another module | Copy locally |

## When NOT to use
Desktop-only changes, generic MUI styling, non-filter pickers, unresolved target/mode/scope.
