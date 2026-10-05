# Page: Venue Settings

> Last verified: 2026-09-28 (Phase 2 RBAC gating)

> Placeholder page — venue configuration is not yet implemented. Floor map management lives on its own page at
> `/floor-maps` (see [floor-maps.md](./floor-maps.md)).
> Last updated: 2026-08-19

---

## Purpose

`/admin/venue` is a **placeholder** route registered for future venue settings/configuration (venue name, type,
address, opening hours, capacity, etc.). It renders a static shell built from the shared app shell components
(`PageShell` / `PageHeader` / `PageScrollArea`) with no data fetching, no state, and no business logic. The old
standalone layout (`pageContainerSx`, `backButtonSx`, outlined "Back to Dashboard" button) was removed — the page now
uses the same shell architecture as the other admin/content pages.

---

## Route

| Property   | Value                                                                            |
|------------|----------------------------------------------------------------------------------|
| **URL**    | `/admin/venue`                                                                   |
| **Guard**  | `AuthorizationGuard` — redirects to `/` if not authenticated                     |
| **Guard**  | `DashboardGuard` — venue-existence gate first (`hasVenues === null` → spinner, or ErrorState+retry on first-run query failure); redirects to `/onboarding` when no venue is selected and onboarding is incomplete, otherwise to `/venues` |
| **Permission** | `PermissionGuard resource='venues' action={UPDATE}` (Phase 2) — a role without the `venues` UPDATE bit gets the inline "No access" state, and the drawer entry is hidden by the same gate |
| **Layout** | `DashboardLayout` (provides `DrawerContextProvider` + `DashboardViewProvider`, renders the `NavigationDrawer`) |
| **Phase**  | Future (not in current MVP scope)                                                |

> **Note:** Floor map management is **not** part of this page. It was implemented as its own route (`/floor-maps`,
> `src/modules/floors/pages/FloorMapsPage.tsx`) with its own page doc — `docs/pages/floor-maps.md`.

---

## UI

### Shell Architecture

The page renders the shared three-part shell (same pattern as `PermissionsPage` / other shell-based pages):

1. **`PageShell`** — full-height flex column, `background: theme.palette.gradientDark`
2. **`PageHeader`** — title "Venue Settings", back arrow, drawer toggle
3. **`PageScrollArea withNavReserve={false}`** — inner scroll container wrapping the content card

### Scroll Model

`PageShell` locks scrolling: `height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}` (dvh fallback pair) +
`overflow: hidden` — **no document scroll**. The `PageScrollArea` child owns vertical scrolling (`flex: 1`,
`overflowY: 'auto'`).

### PageHeader

- **Title:** "Venue Settings" (`h4`, semibold, responsive `fontSize: {xs: '1.35rem', md: '1.75rem'}`)
- **Back arrow:** `ArrowBackRounded` icon, `aria-label='Go back'` → `navigate('/dashboard')`
- **Drawer toggle:** `MenuOutlined` icon, `aria-label='Open navigation'`, `display: {xs: 'none', md: 'inline-flex'}`
  (visible `md`+ only)
- **Safe-area top:** the Container's `pt` emits a fallback pair — `pt: {xs: 2, md: 3}` then
  `pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}`. On notched phones the header top padding grows by the
  inset; on desktop `env()` resolves to `0`, so it stays 16px/24px. `md: 3` is re-declared so the calc never leaks to
  `md`+.

### PageScrollArea (`withNavReserve={false}`)

No bottom-nav padding reserve because **this route renders no `MobileBottomNav`** — the mobile bottom bar is a
`Dashboard`-level component and is absent on `/admin/venue`. With `withNavReserve={false}` the inner area gets no
`MOBILE_NAV_LIFT` padding (`pb: 0` at `xs`), so content can scroll to the true bottom edge.

### Content Card

A centered card (`Box` with `contentCardSx` — `maxWidth: 960`, `mx: 'auto'`, responsive padding, `borderRadius: 3`,
`1px solid` `borderPrimary` border, `backgroundSurface`) holding a single body copy line:

> "Venue settings and configuration will appear here."

No other content. No queries, no mutations, no dialogs, no local state.

### Module Structure (Actual)

```
src/modules/venueSettings/
├── pages/
│   └── VenueSettings.tsx          # shell page — PageShell + PageHeader + PageScrollArea + placeholder card
├── styles/
│   └── VenueSettings.styles.ts    # contentCardSx only (pageContainerSx and backButtonSx removed)
└── __tests__/
    └── pages/VenueSettings.test.tsx
```

---

## Business Rules

1. **No functional rules yet** — the page is a placeholder; there is nothing to configure.
2. **Back to dashboard** navigates via the `PageHeader` back arrow (`aria-label='Go back'`); the old outlined "Back to
   Dashboard" button was removed as part of shell standardization.
3. **Drawer toggle** is `md`+ only — hidden on mobile (no hamburger on small screens).

---

## Edge Cases

| Case            | Handling                                                                        |
|-----------------|---------------------------------------------------------------------------------|
| Not logged in   | `AuthorizationGuard` redirects to `/`                                           |
| Venue existence unresolved | `DashboardGuard` shows spinner, or ErrorState + retry on first-run query failure; once resolved, redirects to `/onboarding` (onboarding incomplete) or `/venues` (complete) |
| No venue        | `DashboardGuard` redirects to `/onboarding` (onboarding incomplete) or `/venues` (complete) |
| Notched mobile  | `PageHeader` `pt` fallback pair grows by `env(safe-area-inset-top)`; scroll area unaffected |
| Mobile          | No `MobileBottomNav` on this route → `withNavReserve={false}`, no lift padding; title scales down (`fontSize: {xs: '1.35rem', md: '1.75rem'}`) |

---

## Dependencies

| Type            | File                                                | Purpose                                                |
|-----------------|-----------------------------------------------------|--------------------------------------------------------|
| **Page**        | `src/modules/venueSettings/pages/VenueSettings.tsx` | Shell page component                                   |
| **App shell**   | `src/modules/app/components/PageShell.tsx`          | Gradient background, dvh-height scroll-locked flex column |
| **App shell**   | `src/modules/app/components/PageHeader.tsx`         | Title, back arrow (`/dashboard`), drawer toggle, safe-area top padding |
| **App shell**   | `src/modules/app/components/PageScrollArea.tsx`     | Inner scroll container (`withNavReserve={false}` — no bottom-nav reserve) |
| **Hook**        | `src/modules/dashboard/hooks/useDrawer.tsx`         | Drawer open/close/toggle (toggle icon in `PageHeader`, `md`+) |
| **Styles**      | `src/modules/venueSettings/styles/VenueSettings.styles.ts` | `contentCardSx` (card is `PageScrollArea` content) |
| **Routes**      | `src/modules/routes.tsx`                            | Registers `admin/venue` with `VenueSettings` (wrapped by `DashboardGuard` → `DashboardLayout`) |
| **Floor maps**  | `src/modules/floors/pages/FloorMapsPage.tsx`        | Actual floor map management lives here, not on this page |

---

## Future Work (not implemented)

- Venue info card (name, type, address)
- Opening hours, capacity limits, event templates
- Any actual venue configuration CRUD