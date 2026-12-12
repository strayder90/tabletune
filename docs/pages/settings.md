# Page: Settings

> Last verified: 2026-11-26 (3-card self-service hub + one card per row below 600px + Account / Security / General sub-routes)

---

## Purpose

The Settings hub (`/admin/settings`) is the entry point for self-service account configuration. It presents a **card
catalogue** that contains exactly **three** cards — **Account**, **Security**, and **General** — each navigating to a
dedicated sub-page. On mobile (<600px) the cards stack **one per row** so every title, description, and meta line stays
fully readable.

The hub itself remains a **navigation surface, not a form**: it owns no Firestore reads or writes, no local form state,
and no dialogs. Each card links to a sibling sub-route under the same `DashboardGuard → DashboardLayout` stack.

> **Ungated entry, self-service destinations.** The hub route and all three sub-routes are deliberately **ungated**
> beyond the standard auth + dashboard stack — every operator who can open the dashboard (owner, manager, hostess,
> staff) may open the hub and manage their **own** account. There is no permission bit to check for a self-service
> surface, so none of the three cards carries a gate. The per-card gate machinery is retained (see
> [Card catalogue](#card-catalogue)) for the categories that are parked until a later phase.

**Route configuration:** `src/modules/routes.tsx` (`admin/settings` + its three sibling sub-routes under
`DashboardGuard` → `DashboardLayout`)

---

## Route

| Property   | Value                                                                                     |
|------------|-------------------------------------------------------------------------------------------|
| **URLs**   | `/admin/settings` (hub) · `/admin/settings/account` · `/admin/settings/security` · `/admin/settings/general` |
| **Guard**  | `AuthorizationGuard` + `DashboardGuard` — venue-existence gate first (`hasVenues === null` → spinner, or ErrorState + retry on first-run query failure); redirects to `/onboarding` when no venue is selected and onboarding is incomplete, otherwise to `/venues`. Org-assigned staff (`manager` / `hostess` / `staff`) skip the owner-centric gate and are admitted directly |
| **Permission** | **None at the route level** — the hub and all three sub-routes are ungated so every dashboard user (incl. hostess/staff) can manage their own account |
| **Layout** | `DashboardLayout` (provides `DrawerContextProvider` + `DashboardViewProvider`, renders the `NavigationDrawer`) |
| **Nav**    | Dashboard drawer → Administration → **Settings** (visible to all roles — no gate)          |

The four URLs are **siblings** inside the `DashboardGuard → DashboardLayout` group, i.e. outside the `dashboard.view`
guarded group. `/admin/venue` is retained as a redirect to `/admin/settings` (see
[Redirect from `/admin/venue`](#redirect-from-adminvenue)).

---

## Card Catalogue

`SETTINGS_CATEGORIES` (`src/modules/settings/constants/settingsCategories.ts`) is the single source of truth for the
catalogue order, copy, icons, accents, and destinations. For this MVP it exports exactly three entries:

| Card         | Destination                 | Gate        | Accent   |
|--------------|-----------------------------|-------------|----------|
| Account      | `/admin/settings/account`   | none        | `purple`  |
| Security     | `/admin/settings/security`  | none (navigable — not the static strip) | `orange` |
| General      | `/admin/settings/general`   | none        | `blue`    |

- All three cards are **navigable and ungated** — every operator manages their own profile, so there is no card the
  hub needs to hide. The per-card gating pipeline is still wired (see [Business Rules](#business-rules)) so re-enabling
  a gated card in a later phase needs no code change beyond uncommenting its entry.
- The **General** card is the former "Coming soon" placeholder, now a live, navigable card.

### Parked categories (commented out, preserved)

Eight former categories are **commented out in `settingsCategories.ts`** — kept verbatim (icon, copy, accent, and the
gate expressions for the gated ones) so a later phase re-enables each with a single uncomment plus its icon back in the
import list. They are **not** part of `SETTINGS_CATEGORIES` and do **not** render:

| Parked entry             | Destination it would target | Gate it specifies                          |
|--------------------------|-----------------------------|--------------------------------------------|
| Venue                    | `/venues`                   | `venues` READ (venues.switch retired 2026-12-12) |
| Reservations             | —                           | none (coming-soon placeholder)             |
| Operations               | —                           | none (coming-soon placeholder)             |
| Team & Access            | `/admin/staff`              | `staff` READ                                |
| Notifications            | —                           | none (coming-soon placeholder)             |
| Appearance               | —                           | none (coming-soon placeholder)             |
| Integrations             | —                           | none (coming-soon placeholder)             |
| Subscription & Billing   | —                           | none (coming-soon placeholder, `fullWidth`) |

> **No destination is lost.** Commenting out Venue and Team & Access removes their links from the *hub* only —
> `/venues` and `/admin/staff` stay reachable from the Administration drawer.

> **`SecurityCard` is no longer rendered.** The static informational `SecurityCard` component ("Your data is secure and
> encrypted" / "Coming soon" / disabled "Learn more") **stops rendering** on the hub — its "Coming soon" chip was no
> longer true and it duplicated the new navigable Security card. The component file and its test are **kept** in the
> repo for future reuse (a branded security strip); only the render was removed from `SettingsPage`.

---

## Shell Composition

The hub renders the shared three-part shell (same pattern as `PermissionsPage`) with the
`gradientDark` background:

```
PageShell (gradientDark background)
├── PageHeader (title "Settings", helper, onBack={navigate(-1)}, burger toggle)
├── PageScrollArea
│   └── Grid container (spacing {xs: 1.5, md: 2}) → one SettingsCard per visible category,
│       Grid item size {xs: 12, sm: 6, md: 6} (full-width `size={12}` for `fullWidth` entries)
└── MobileBottomNav (rendered only below the `sm` breakpoint)
```

- **PageHeader** — title "Settings", helper "Manage your TableTune workspace and venue."; `onBack` is wired to
  `navigate(-1)` (plain browser history, not a fixed destination).
- **PageScrollArea** — owns vertical scrolling.
- **MobileBottomNav** — "menu" toggles the drawer; the section tabs navigate to `/dashboard`, `/operations/events`,
  or `/operations/reservations`. Rendered only below the `sm` breakpoint.

### Card signature

Every catalogue card (`SettingsCard`) shares one surface and layout:

- **Translucent circular icon tile** — `borderRadius: '50%'`, background `alpha(accent, 0.12)`, category icon tinted
  in the resolved accent color.
- **Title** (`h6`, semibold, single-line ellipsis) with the full title exposed via the `title` attribute.
- **Description** (`body2`, muted, clamped to 2 lines).
- **Accent meta line** (`caption`, colored with the resolved accent) — e.g. "Name, phone, email, role, venues" — plus a
  chevron on navigable cards.
- **Coming soon chip** — shown only for a placeholder entry (no `to`). None of the three shipped cards shows it.

### Card treatment

| Variant     | When                                    | Behaviour                                                            |
|-------------|-----------------------------------------|----------------------------------------------------------------------|
| Navigable   | Card has a `to` destination             | Whole card is a `CardActionArea` + `Link`; hover lifts border + shadow; chevron in the meta row |
| Coming soon | Card has no `to`                        | Same layout **minus** link/chevron/hover; **not focusable**; muted "Coming soon" chip |
| Wide        | `fullWidth` (Subscription & Billing, parked) | Horizontal strip at every breakpoint; chip vertically centered; no chevron |

All three shipped cards are **navigable**. The coming-soon and wide variants remain implemented for the parked entries.

### Accent tokens

Accents resolve through the existing theme palette (`resolveAccent` in `styles/Settings.styles.ts`); no new palette
tokens were introduced. Only three tokens are exercised by the shipped catalogue:

| Token    | Theme source   | Used by           |
|----------|----------------|-------------------|
| `purple` | `accentPurple` | Account           |
| `orange` | `accentOrange` | Security          |
| `blue`   | `accentBlue`   | General           |

`green` (`accentGreen`), `pink` (`roleHostess`), `cyan` (`info.main`), and `gold` (`goldAccent`) remain defined in the
token vocabulary and are used only by the parked entries. Accents are **UI-only** and carry no permission meaning.

---

## Responsive Behavior

| Breakpoint              | Shipped cards                                       |
|-------------------------|-----------------------------------------------------|
| `< 600px` (xs)          | **1 card per row** (12/12)                          |
| `600px – 899px` (sm)    | **2 per row** (6/12)                                |
| `≥ 900px` (md)          | **2 per row** (6/12)                                |

- The grid uses semantic MUI Grid v2 breakpoints (`size={{xs: 12, sm: 6, md: 6}}`): one full-width card per row on
  mobile, two per row from tablet up. No custom 360px media query remains.
- A `fullWidth` card always spans the full row at every size — the slot is retained (currently no shipped card uses it).
- **No horizontal scroll** at any width.
- `isMobile = theme.breakpoints.down('sm')` (below 600px) controls only the `MobileBottomNav`; it does not affect the
  card grid.

---

## Business Rules

1. **The hub is read-only.** It performs no Firestore reads or writes of its own and stores no business data. The only
   server interaction is `usePermissionGate()`'s cached role document (used for card visibility) — never Redux.
2. **Per-card gating is retained but currently inert.** `SETTINGS_CATEGORIES` filters through `isSettingsGateSatisfied`
   fail-closed: an unresolved role hides gated cards, a settled gate read that fails surfaces a retryable `ErrorState`,
   and a card with no `gate` is always visible. All three shipped cards are ungated, so nothing is filtered today; the
   machinery exists for the parked gated entries.
3. **The shipped cards are self-service and ungated.** Account, Security, and General are visible to every operator who
   can open the dashboard, matching their ungated routes.
4. **Navigable cards link to real destinations** — `/admin/settings/account`, `/admin/settings/security`, and
   `/admin/settings/general`. Cards with **no `to`** (coming-soon placeholders) are never navigable.
5. **The route is ungated** so no dashboard role can be locked out of the settings surface.
6. **Back uses browser history** (`navigate(-1)`), matching the shell pattern of other admin pages.
7. **The sub-routes are siblings of the hub**, not nested children — they live directly under
   `DashboardGuard → DashboardLayout` alongside `/admin/settings`.

---

## States

- **Loading (gate unresolved):** `PageHeader` + `LoadingSpinner` while `permissions.isReady` is false.
- **Error (settled gate read fails):** full-page `ErrorState` with retry (`permissions.retry`) instead of a dead grid.
- **Default:** the catalogue grid with the three cards.

---

## Edge Cases

| Case                         | Handling                                                                    |
|------------------------------|-----------------------------------------------------------------------------|
| Not logged in                | `AuthorizationGuard` redirects to `/`                                       |
| Venue existence unresolved   | `DashboardGuard` shows spinner, or ErrorState + retry on first-run query failure; once resolved, redirects to `/onboarding` (incomplete) or `/venues` (complete) |
| No venue selected            | `DashboardGuard` redirects to `/onboarding` or `/venues`                     |
| Role not yet resolved        | `usePermissionGate` is not ready → hub shows the spinner (no card flash)     |
| Role query fails (settled)   | Full-page `ErrorState` with retry instead of a dead grid                     |
| Old `/admin/venue` bookmark  | Redirects to `/admin/settings` with `replace` (history not polluted)         |
| Notched mobile               | Shell `PageHeader` applies the `env(safe-area-inset-top)` fallback pair      |
| Mobile viewport (<600px)     | Catalogue shows one full-width card per row, including at 360px                 |

---

## Redirect from `/admin/venue`

The former `VenueSettings` placeholder module (`src/modules/venueSettings/`) and its page doc
(`docs/pages/venue-settings.md`) were removed with the Settings hub. `/admin/venue` now renders
`<Navigate to='/admin/settings' replace />`:

- Existing bookmarks and deep links continue to work.
- `replace` avoids adding a history entry, so Back from Settings does not bounce through the redirect.
- `/admin/venue/floors/:floorMapId/edit` (an older editor alias) remains removed; the floor editor lives only at
  `/floor-maps/floors/:floorMapId/edit`. Unrelated to the Settings redirect.

---

## Accessibility

- **Icon tile and icon are `aria-hidden`** — the card title carries the meaning.
- **Navigable cards** are a `CardActionArea` + `Link`, so each card is a single focusable, activatable target with the
  title/description/meta as its accessible name.
- **Coming-soon cards** (parked entries only) are not focusable and expose no interactive elements.
- The shell reuses the shared `PageHeader` (labelled burger, back affordance) and `MobileBottomNav` patterns used by
  the other admin pages.

---

## Dependencies

| Type       | File                                                    | Purpose                                                          |
|------------|---------------------------------------------------------|------------------------------------------------------------------|
| **Page**   | `src/modules/settings/pages/SettingsPage.tsx`           | Shell, grid, per-card gating, mobile bottom nav                   |
| **Component** | `src/modules/settings/components/SettingsCard.tsx`   | Catalogue card (navigable / coming-soon / wide)                   |
| **Component** | `src/modules/settings/components/SecurityCard.tsx`   | Static security strip — **kept in repo, not rendered on the hub** |
| **Constants** | `src/modules/settings/constants/settingsCategories.ts` | Catalogue data (order, copy, icons, gates, destinations); 8 entries commented out |
| **Utils**  | `src/modules/settings/utils/settingsGates.ts`           | `isSettingsGateSatisfied()` fail-closed gate evaluation           |
| **Styles** | `src/modules/settings/styles/Settings.styles.ts`        | Accent resolution + shared card/chip/field/section styles         |
| **Hook**   | `src/hooks/permissions.hooks.ts`                        | `usePermissionGate()` — resolved role + `can` / `hasCapability`   |
| **App shell** | `src/modules/app/components/PageShell.tsx`          | Shell background + height (hub passes `gradientDark`)             |
| **App shell** | `src/modules/app/components/PageHeader.tsx`         | Title, helper, back affordance, drawer toggle                     |
| **App shell** | `src/modules/app/components/PageScrollArea.tsx`     | Scrollable catalogue area                                         |
| **App shell** | `src/modules/app/components/ErrorState.tsx`         | Retryable failure state for the gate read                         |
| **App shell** | `src/modules/app/components/LoadingSpinner.tsx`     | Spinner while the gate resolves                                   |
| **Nav**    | `src/modules/dashboard/components/MobileBottomNav.tsx`  | Mobile bottom nav                                                 |
| **Routes** | `src/modules/routes.tsx`                                | `admin/settings` + the three sibling sub-routes + `/admin/venue` redirect |

---

## Sub-pages

| Route                       | Page                  | Doc                                                  |
|-----------------------------|-----------------------|------------------------------------------------------|
| `/admin/settings/account`   | `AccountSettingsPage` | [Settings — Account](settings-account.md)            |
| `/admin/settings/security`  | `SecuritySettingsPage`| [Settings — Security](settings-security.md)          |
| `/admin/settings/general`   | `GeneralSettingsPage` | [Settings — General](settings-general.md)            |

All three are **self-service and ungated**, render as **siblings of the hub** inside
`DashboardGuard → DashboardLayout`, and share the `SettingsSectionCard` titled-section pattern (see each page doc).
