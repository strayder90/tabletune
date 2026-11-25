---
name: replicating-native-mobile-filters
description: Use when replicating the Analytics or Staff mobile filter dropdown on another page: a bottom sheet native OS picker, a 'match styles' or compact tokens request, or replacing a MUI Select for mobile usability.
---

# Replicating Native Mobile Filters

## Overview
This pattern is a **native OS picker** — `<TextField select>` + `slotProps.select.native` + real `<option>`s + locally copied compact tokens — never glass/blur/portal. Source of truth: `src/modules/analytics/components/AnalyticsFilterBar.tsx`, `src/modules/staff/components/StaffFilters.tsx`.

## Verify First (mandatory gate)
Resolve before editing, else stop and ask:
- **Target page**: exact file/module (never assume "ReservationsPage").
- **Mode**: sheet native, desktop MUI, or both.
- **Scope**: which existing filters/options to mirror. "Same styles" = styles only — no new filters/sheets/active dots.

Ambiguous "another page"/"same styles" = ask; never invent. Preserve target options, labels/copy, callbacks, state ownership.

## Quick Reference
| Aspect | Mobile native (sheet) | Desktop (unchanged) |
|---|---|---|
| Control | `TextField select size='small'`, `slotProps.select.native: true`, `inputProps['data-testid']`, `inputLabel.shrink: true`, real `<option value=''>...` | MUI `Select`/`MenuItem`, `renderValue`, `displayEmpty`, minWidths, Add User |
| Tokens | local `sheetNativeFieldSx(theme)`: root `flex:'1 1 0'`, `minWidth:0`; input 44px/radius14/`backgroundInput`; borders `borderPrimary`/hover `borderLight`/focus `borderFocus`; text.primary 14px; label `textMuted`→`text.primary` | untouched |
| Analytics | `useNativeSelect = true` default; `analyticsFilterFieldSx` outer `backgroundApp`, input 44xs/42md; desktop passes `false` + `MenuItem` | untouched |
| Row/A11y | one `data-testid='staff-filter-row'` flex row (`gap:1.5`, `width:'100%'`, `minWidth:0`); Search outside; one instance per viewport; no Add User in sheet; real labels/`<option>`s, keep ids/testids | keep existing |
| Forbidden | `MenuProps`, portal/paper, glass/`backdropFilter`, `MuiSelect-icon`, cross-module private sx imports | — |

## Implementation Recipe
1. Read both source files **and** target; skip broad docs.
2. Copy the sx helper locally; never import another module's private sx.
3. Native controls in sheet path only; freeze desktop MUI.
4. Delete dead popup/Menu code in the changed path.
5. Preserve target callbacks, state owner, options, labels/copy, empty values verbatim; invent no placeholder text or active dots.
6. Test native selects, row, one-instance rule, desktop path; run `npm run lint && npm run typecheck:prod` and `npm run docs:drift`.
7. Run docs-sync on the diff before completion.

## Code Example (Staff sheet)
```tsx
<TextField
    select size='small' id='staff-venue-filter' label='Venue'
    value={venueFilter}
    onChange={(e) => onVenueFilterChange(e.target.value)}
    slotProps={{
        select: {native: true, inputProps: {'data-testid': 'staff-venue-filter'}},
        inputLabel: {shrink: true},
    }}
    sx={sheetNativeFieldSx}
>
    <option value=''>All Venues</option>
    {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
</TextField>
```

## Common Mistakes
| Mistake | Fix |
|---|---|
| "Glass"/backdropFilter/portal | Native OS picker; no glass code exists |
| Invent filters/sheets or assume ReservationsPage | Verify-first; ask |
| "Tokens only" treated as full sheet UX | Confirm scope |
| Import sx from analytics/staff | Copy locally |
| Desktop changed or controls duplicated | Freeze desktop; one instance |
| Copy/state rewritten | Preserve target semantics |

## When NOT to use
Desktop-only changes, generic MUI styling, non-filter pickers, unresolved target/mode/scope.
