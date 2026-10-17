# Page: Settings

> Last verified: 2026-10-17 (Settings hub — 10-card catalogue, per-card gating)

---

## Purpose

The Settings hub (`/admin/settings`) is the single entry point for workspace and venue configuration. It presents a
**card catalogue** of configuration destinations — Venue, Reservations, Operations, Team & Access, Notifications,
Appearance, General, Integrations, Subscription & Billing — plus a static Security reassurance card.

The hub itself is a **navigation surface, not a form**: it owns no Firestore reads or writes, no local form state, and
no dialogs. Each card either links to an existing destination (Venue → `/venues`, Team & Access → `/admin/staff`) or
carries a **Coming soon** badge when the destination is not yet built. The page replaces the old `/admin/venue`
`VenueSettings` placeholder, which is now a redirect (see [Redirect from `/admin/venue`](#redirect-from-adminvenue)).

> **Ungated entry, gated cards.** The route is deliberately **ungated** beyond the standard auth + dashboard stack —
> every operator who can open the dashboard (owner, manager, hostess, staff) may open the hub. Access control lives
> **per card** via `usePermissionGate()`, so a restricted operator simply sees fewer cards. A card's destination is
> never offered unless the operator may open it.

**Route configuration:** `src/modules/routes.tsx` (nested `admin/settings` route under `DashboardGuard` → `DashboardLayout`)

---

## Route

| Property   | Value                                                                                     |
|------------|-------------------------------------------------------------------------------------------|
| **URL**    | `/admin/settings`                                                                         |
| **Guard**  | `AuthorizationGuard` + `DashboardGuard` — venue-existence gate first (`hasVenues === null` → spinner, or ErrorState + retry on first-run query failure); redirects to `/onboarding` when no venue is selected and onboarding is incomplete, otherwise to `/venues` |
| **Permission** | **None at the route level** — the hub is ungated so every dashboard user (incl. hostess/staff) can open it. Per-card gating is applied inside the page via `usePermissionGate()` |
| **Layout** | `DashboardLayout` (provides `DrawerContextProvider` + `DashboardViewProvider`, renders the `NavigationDrawer`) |
| **Nav**    | Dashboard drawer → Administration → **Settings** (visible to all roles — no gate)          |

The old `/admin/venue` URL is retained as a redirect to `/admin/settings`:

```tsx
{path: 'admin/venue', element: <Navigate to='/admin/settings' replace />}
```

---

## Permissions (per-card gating)

Unlike other admin pages, the Settings hub does **not** use a route-level `PermissionGuard`. Instead each catalogue
entry carries an optional `gate` and the page filters the list through `isSettingsGateSatisfied()` (fail-closed, same
semantics as the drawer's nav gating — see `.ai/architecture/permissions-matrix.md`):

- **No gate** → visible to every operator who can open the dashboard.
- **`isReady === false`** → hidden (never flash an entry that may disappear once the role resolves).
- **`{kind: 'crud'}`** → `permissions.can(resource, action)`.
- **`{kind: 'any'}`** → at least one element satisfied; an empty expression denies. Capability entries may carry a
  `roles` allow-list, which is ANDed on top; bypass levels (`super_admin` / `venue_owner`) always pass.
- A **"No access"** state is never rendered on the hub — cards the operator cannot use are removed entirely.

| Card                | Destination       | Gate                                             | Badge        |
|---------------------|-------------------|--------------------------------------------------|--------------|
| Venue               | `/venues`         | `venues` READ **or** `venues.switch` capability  | —            |
| Reservations        | —                 | none — Coming soon (no destination)              | Coming soon  |
| Operations          | —                 | none — Coming soon (no destination)              | Coming soon  |
| Team & Access       | `/admin/staff`    | `staff` READ                                      | —            |
| Notifications       | —                 | none — Coming soon (no destination)              | Coming soon  |
| Appearance          | —                 | none — Coming soon (no destination)              | Coming soon  |
| General             | —                 | none — Coming soon (no destination)              | Coming soon  |
| Integrations        | —                 | none — Coming soon (no destination)              | Coming soon  |
| Subscription & Billing | —              | none — Coming soon (no destination)              | Coming soon  |
| Security (static)   | —                 | always rendered — informational, no destination  | Coming soon  |

- **Venue** reuses the **same OR expression as the `/venues` route guard** (`venues` READ bit for an owner, or the
  `venues.switch` capability for an org-assigned team member), so the card is never offered when the destination would
  deny access.
- **Team & Access** uses a plain `staff` READ gate, matching the `/admin/staff` route and drawer entry.
- Cards with **no gate** are visible to everyone; cards with **no `to`** are Coming-soon placeholders and are never
  navigable (see [Card treatment](#card-treatment)).

---

## Shell Composition

The page renders the shared three-part shell (same pattern as `PermissionsPage`):

```
PageShell (gradientDark background, dvh-height scroll-locked flex column)
├── PageHeader
│   ├── title: "Settings"
│   ├── helper: "Manage your TableTune workspace and venue."
│   └── back arrow → navigate(-1)
├── PageScrollArea (withNavReserve)  ← inner scroll container
│   └── MUI Grid (spacing {xs: 1.5, md: 2})
│       ├── 8 × half-width cards (2 per row ≥360px)
│       ├── Subscription & Billing (full width)
│       └── SecurityCard (full width)
└── MobileBottomNav (rendered only when isMobile — <600px)
```

- **PageShell** — full-height flex column with `background: theme.palette.gradientDark`; owns the scroll lock.
- **PageHeader** — title **"Settings"**, helper **"Manage your TableTune workspace and venue."**, and a back arrow
  wired to `navigate(-1)` (plain browser history, not a fixed destination).
- **PageScrollArea** — owns vertical scrolling; uses the `withNavReserve` bottom reserve so content clears the
  `MobileBottomNav` on mobile.
- **MobileBottomNav** — the `PermissionsPage` pattern: "menu" toggles the drawer (ungated), and the section tabs
  navigate to `/dashboard`, `/operations/events`, or `/operations/reservations`. Rendered only below the `sm`
  breakpoint.

### Card signature

Every catalogue card (`SettingsCard`) shares one surface and layout:

- **Translucent circular icon tile** — `borderRadius: '50%'`, background `alpha(accent, 0.12)`, with the category icon
  tinted in the resolved accent color.
- **Title** (`h6`, semibold, single-line ellipsis) with the full title exposed via the `title` attribute.
- **Description** (`body2`, muted, clamped to 2 lines).
- **Accent meta line** (`caption`, colored with the resolved accent) — e.g. "Address, contact, timezone, capacity" —
  plus a chevron on navigable cards.
- **Coming soon chip** — a small muted chip (non-focusable) shown for placeholder entries and on the Security card.

### Card treatment

| Variant     | When                                    | Behaviour                                                            |
|-------------|-----------------------------------------|----------------------------------------------------------------------|
| Navigable   | Card has a `to` destination             | Whole card is a `CardActionArea` + `Link`; hover lifts border + shadow; chevron in the meta row |
| Coming soon | Card has no `to`                        | Same layout **minus** link/chevron/hover; **not focusable**; muted "Coming soon" chip below the meta row |
| Wide        | `fullWidth` (Subscription & Billing)    | Horizontal strip at every breakpoint; chip vertically centered; no chevron |
| Security    | Static `SecurityCard`                   | Full width; shield icon; "Your data is secure and encrypted" / "We take your security and privacy seriously."; outlined **disabled** "Learn more" button + "Coming soon" chip |

- The disabled "Learn more" button and both Coming-soon chips are **informational only** — disabled buttons are removed
  from the tab order and the chip is not interactive, so neither is focusable or navigable.

### Accent tokens

Accents resolve through the existing theme palette (`resolveAccent` in `styles/Settings.styles.ts`); **no new palette
tokens were introduced**:

| Token    | Theme source            | Used by                          |
|----------|-------------------------|----------------------------------|
| `blue`   | `accentBlue`            | Venue, General                   |
| `purple` | `accentPurple`          | Reservations, Notifications      |
| `green`  | `accentGreen`           | Operations                       |
| `orange` | `accentOrange`          | Team & Access                    |
| `pink`   | `roleHostess`           | Appearance                       |
| `cyan`   | `info.main`             | Integrations                     |
| `gold`   | `goldAccent`            | Subscription & Billing           |

> **UI accent, not role semantics.** `roleHostess` (pink), `info.main` (cyan) and `goldAccent` are used purely as
> visual accents for the Appearance, Integrations, and Subscription cards respectively. They carry **no** permission
> meaning — e.g. the pink Appearance card is not hostess-restricted, and the cyan Integrations card is not an
> informational/permission signal.

---

## Responsive Behavior

| Breakpoint              | First 8 cards          | Full-width cards (Subscription, Security) |
|-------------------------|------------------------|-------------------------------------------|
| `< 360px`               | **1 column**           | Full width                                |
| `360px – 599px` (xs)    | **2 per row** (6/12)   | Full width                                |
| `600px – 899px` (sm)    | **2 per row** (6/12)   | Full width                                |
| `≥ 900px` (md)          | **2 per row** (6/12)   | Full width                                |

- The 2-column threshold is a custom `useMediaQuery('(min-width:360px)')` (`twoCol`): MUI has no 360px token, and below
  360px two half-width cards would be too cramped, so the layout falls back to a single column.
- Subscription & Billing (`fullWidth`) and the Security card **always span the full row** at every size.
- **No horizontal scroll** at any width — the grid never overflows its container.
- `isMobile = theme.breakpoints.down('sm')` (below 600px) controls only the `MobileBottomNav`; the card grid uses the
  `twoCol` media query independently.

---

## Business Rules

1. **The hub is read-only.** It performs no Firestore reads or writes of its own and stores no business data. The only
   server interaction is `usePermissionGate()`'s cached role document (`['roles', roleId]` under TanStack Query) used
   for card visibility — never Redux.
2. **Per-card gating is fail-closed.** An unresolved role hides gated cards; a settled gate read that fails surfaces a
   retryable `ErrorState` rather than a silently empty catalogue.
3. **Coming-soon cards are non-navigable and non-focusable.** They never link anywhere and expose no interactive
   elements.
4. **Navigable cards link to existing destinations only** — `/venues` and `/admin/staff`. There are no settings
   sub-routes yet.
5. **The route is ungated** so no dashboard role can be locked out of the settings surface; the card list is the only
   access-filtering layer.
6. **Back uses browser history** (`navigate(-1)`), matching the shell pattern of other admin pages.

---

## Edge Cases

| Case                         | Handling                                                                    |
|------------------------------|-----------------------------------------------------------------------------|
| Not logged in                | `AuthorizationGuard` redirects to `/`                                       |
| Venue existence unresolved   | `DashboardGuard` shows spinner, or ErrorState + retry on first-run query failure; once resolved, redirects to `/onboarding` (incomplete) or `/venues` (complete) |
| No venue selected            | `DashboardGuard` redirects to `/onboarding` or `/venues`                     |
| Role not yet resolved        | Gated cards are hidden (`isReady === false` → denied), never flashed then removed |
| Role query fails (settled)   | Full-page `ErrorState` with retry (`refetch`) instead of a dead grid         |
| Operator denied a destination| That card simply does not render — no "No access" state on the hub           |
| Old `/admin/venue` bookmark  | Redirects to `/admin/settings` with `replace` (history not polluted)         |
| Notched mobile               | Shell `PageHeader` applies the `env(safe-area-inset-top)` fallback pair; grid unaffected |
| Narrow (<360px) viewport     | Catalog collapses to a single column; full-width cards unchanged             |

---

## Redirect from `/admin/venue`

The former `VenueSettings` placeholder module (`src/modules/venueSettings/`) and its page doc
(`docs/pages/venue-settings.md`) were **removed** with the Settings hub. `/admin/venue` now renders:

```tsx
<Navigate to='/admin/settings' replace />
```

- Existing bookmarks and deep links continue to work.
- `replace` avoids adding a history entry, so Back from Settings does not bounce through the redirect.
- `/admin/venue/floors/:floorMapId/edit` (an older editor alias) remains removed; the floor editor lives only at
  `/floor-maps/floors/:floorMapId/edit`. This is unrelated to the Settings redirect.

---

## Accessibility

- **Icon tiles are `aria-hidden`** (decorative) — the card title carries the meaning.
- **Navigable cards** are real links via `CardActionArea component={Link}`, so they are keyboard-focusable and respond
  to Enter/Space. Focus lands on the card action area.
- **Coming-soon cards** expose no focusable element — no phantom tab stop on a dead card.
- **Security card** — the "Learn more" button is `disabled` (removed from the tab order) and the "Coming soon" chips are
  non-interactive; the card is purely informational.
- Text contrast comes from the shared theme tokens (`text.primary`, `textMuted`, accent colors on the tinted tile).
- The `MobileBottomNav` "Menu" entry stays ungated so a restricted operator can still reach navigation and logout.

---

## Module Structure (Actual)

```
src/modules/settings/
├── constants/
│   └── settingsCategories.ts   # SETTINGS_CATEGORIES — single source of truth for DOM order + copy
├── components/
│   ├── SettingsCard.tsx        # navigable / coming-soon / wide card variants
│   └── SecurityCard.tsx        # static full-width security strip
├── pages/
│   └── SettingsPage.tsx        # shell + grid + per-card gating + mobile bottom nav
├── styles/
│   └── Settings.styles.ts      # resolveAccent(), settingsCardSx, settingsCardHoverSx, comingSoonChipSx
├── utils/
│   └── settingsGates.ts        # isSettingsGateSatisfied() — fail-closed gate evaluation
├── types.ts                    # SettingsCategory, SettingsGate, AccentToken, SettingsCardProps
└── __tests__/                  # SettingsPage, SettingsCard, SecurityCard, settingsCategories, settingsGates
```

---

## Dependencies

| Type          | File                                                    | Purpose                                                        |
|---------------|---------------------------------------------------------|----------------------------------------------------------------|
| **Page**      | `src/modules/settings/pages/SettingsPage.tsx`           | Shell, grid, per-card gating, mobile bottom nav                 |
| **Component** | `src/modules/settings/components/SettingsCard.tsx`      | Catalogue card (navigable / coming-soon / wide)                 |
| **Component** | `src/modules/settings/components/SecurityCard.tsx`      | Static security reassurance strip                               |
| **Constants** | `src/modules/settings/constants/settingsCategories.ts`  | Catalogue data (order, copy, icons, gates, destinations)        |
| **Utils**     | `src/modules/settings/utils/settingsGates.ts`           | `isSettingsGateSatisfied()` fail-closed gate evaluation         |
| **Styles**    | `src/modules/settings/styles/Settings.styles.ts`        | Accent resolution + shared card/chip styles                     |
| **Hook**      | `src/hooks/permissions.hooks.ts`                        | `usePermissionGate()` — resolved role + `can` / `hasCapability` |
| **App shell** | `src/modules/app/components/PageShell.tsx`             | Gradient background, dvh-height scroll-locked flex column       |
| **App shell** | `src/modules/app/components/PageHeader.tsx`            | Title, helper, back arrow (`navigate(-1)`), drawer toggle       |
| **App shell** | `src/modules/app/components/PageScrollArea.tsx`        | Inner scroll container (`withNavReserve` bottom reserve)        |
| **Nav**       | `src/modules/dashboard/components/MobileBottomNav.tsx` | Mobile bottom bar (`PermissionsPage` wiring)                    |
| **Routes**    | `src/modules/routes.tsx`                               | Registers `admin/settings` + the `admin/venue` redirect         |

---

## Redirect Notes

- `/admin/venue` → `/admin/settings` (`<Navigate replace />`). The URL is kept only for backwards compatibility.
- There are **no settings sub-routes** yet; coming-soon cards have no destinations to register.