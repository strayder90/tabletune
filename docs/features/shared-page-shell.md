# Feature: Shared Page Shell

> Last verified: 2026-12-26 (mobile navigation); 2026-11-22 (full docs↔code audit)

## Purpose

List-style dashboard pages do not build their own outer layout. They compose the shared components in
`src/modules/app/components`: `PageShell` → `PageHeader` → `PageScrollArea`, with `MobileBottomNav` as a sibling. This
keeps height, safe-area, scroll, and header rhythm consistent across pages.

## Components

| Component         | Source                                       | Responsibility                                                                                     |
|-------------------|----------------------------------------------|----------------------------------------------------------------------------------------------------|
| `PageShell`       | `src/modules/app/components/PageShell.tsx`   | Flex column, viewport height with `vh`/`dvh` fallback pair, `overflow: hidden`, radial-gradient background |
| `PageHeader`      | `src/modules/app/components/PageHeader.tsx`  | Sticky title row, optional helper, divider, optional `tools` row inside `Container maxWidth='lg'` |
| `PageScrollArea`  | `src/modules/app/components/PageScrollArea.tsx` | Flex-1 scroll region with bottom reserve for the fixed mobile nav                             |
| `MobileBottomNav` | `src/modules/dashboard/components/MobileBottomNav.tsx` | Bottom navigation, rendered as a sibling on mobile                                     |

Canonical structure:

```
PageShell
├── PageHeader (flexShrink: 0)
│   └── Container maxWidth='lg'
│       ├── title row (back arrow + h4 title + desktop-only burger)
│       ├── helper text
│       ├── Divider
│       └── tools (optional)
├── PageScrollArea (flex: 1, overflowY: auto)
│   └── Container maxWidth='lg' → page content
└── MobileBottomNav (sibling, mobile only)
```

## Mobile navigation

The bottom bar shows icons only; each button has its name as `aria-label`. Moving a finger up to scroll through a page
squeezes the bar from 56px to a narrower 48px pill, and moving it down expands it again. All tabs stay usable in both
sizes, and the space reserved for the bar stays the same.

`useCompactMobileNav` waits for 16px of vertical scrolling in either direction to avoid flicker. Returning to the top,
also because the content became too short to scroll, or opening the navigation drawer expands the bar at once. Scrolling
inside a dialog or text area leaves it alone.

## Shared Details

- **Height:** `height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}`; the second declaration is the modern
  fallback-pair value.
- **Title:** `Typography variant='h4'`, `fontWeight: 700`, `fontSize: {xs: '1.35rem', md: '1.75rem'}`.
- **Header rhythm:** title row `mb: '5px'` → helper `mb: '5px'` → divider `mb: '10px'`.
- **Helper copy:** `body1`, `rgba(255, 255, 255, 0.25)`.
- **Back arrow:** rendered only when `onBack` is supplied; default aria-label `Go back`.
- **Burger:** rendered only when `onToggleDrawer` is supplied; `display: {xs: 'none', md: 'inline-flex'}`; default
  aria-label `Open navigation`.
- **Header container padding:** `[{pt: {xs: 2, md: 3}}, {pb: 1}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]`;
  no bottom padding claim beyond `pb: 1`.
- **Scroll reserve:** `pb: {xs: MOBILE_NAV_LIFT, md: 0}` after the fallback `92px`. `MOBILE_NAV_LIFT` is
  `max(92px, calc(76px + env(safe-area-inset-bottom)))`, defined in `src/utils/layout/constants.ts`.
- **Background override:** `PageShell` accepts `background`; the default is the radial gradient above. Pages such as
  Settings pass a different background.
- **No per-page inline shell:** page docs should describe only their title, helper, tools, and content.

## Tests

| Suite                                                                     | Covers                    |
|---------------------------------------------------------------------------|---------------------------|
| `src/modules/app/components/__tests__/PageShell.test.tsx`                 | Height/background contract |
| `src/modules/app/components/__tests__/PageHeader.test.tsx`                | Header slots and props    |
| `src/modules/app/components/__tests__/PageScrollArea.test.tsx`            | Scroll and nav reserve    |

## Consumers

`AnalyticsPage`, `EventsPage`, `FloorMapsPage`, `PermissionsPage`, `ReservationsPage`, `StaffPage`, `TablesPage`, and
`VenuesPage` use the shared shell. `AnalyticsPage` places its filter bar in `PageHeader`'s `tools` slot and shows the
standard back arrow. It renders exactly one `MobileBottomNav` sibling after `PageScrollArea`, gated by `isMobile`
(`useMediaQuery(theme.breakpoints.down('sm'))`) with `value='overview'` and `isMenuActive={isDrawerOpen}`; the component
is also internally `xs:block`/`sm:none`. No new bottom reserve is introduced, so `PageScrollArea` keeps its default
reserve. Other shell consumers either render the nav without a page-level gate (the component hides it at `sm+`) or,
like `VenuesPage`, omit it and disable the reserve. Settings sub-pages use `PageShell` with different page-local headers.

## Related Docs

- [Component Architecture](../../.ai/context/component-architecture.md#standard-page-structure) — broader styling rules.
- [Documentation Index](../index.md) — page index and route table.
