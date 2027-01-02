# Navigation Drawer

> Sectioned right-side navigation drawer accessible from all authenticated pages in Table Tune.

## Purpose

Provides quick access to the main app sections — Dashboard, Operations, Administration, and Analytics — from any
authenticated page. Replaces the old inline "Menu" placeholder section and provides a unified navigation experience
across mobile and desktop.

## Trigger Points

| Platform               | Trigger                          | Behavior                     |
|------------------------|----------------------------------|------------------------------|
| **Desktop** (≥900px)   | Menu icon (☰) in DashboardHeader | Opens drawer from right side |
| **Mobile** (<600px)    | "Menu" tab in MobileBottomNav    | Opens drawer from right side |
| **Tablet** (600–900px) | Menu icon (☰) in DashboardHeader | Opens drawer from right side |

## Drawer Layout

```
┌──────────────────────────────┐
│  Good evening                │  ← fixed header
│  Alex Ash             [X]    │
│  [Email · alex@venue.com]    │
│  [Calendar · Date]           │
│  [Shield · Manager]          │
│  [Shop · Bella Vista]        │
├──────────────────────────────┤
│  ▾ Dashboard                │  ← scrollable section cards
│  • Dashboard                 │
│  • Venues                    │
│  • Floors                    │
├──────────────────────────────┤
│  ▾ Operations                │
│  • Events                   │
│  • Tables                    │
│  • Reservations              │
├──────────────────────────────┤
│  ▾ Administration            │
│  • Staff / Users             │
│  • Roles & Permissions       │
│  • Settings                  │
├──────────────────────────────┤
│  ▾ Analytics / Reports       │
│  • Analytics & Reports       │
├──────────────────────────────┤
│  Pricing                   › │  ← only the main owner
├──────────────────────────────┤
│  Contact Support           › │  ← both open a page, no accordion
├──────────────────────────────┤
│  Free trial: 24 days left    │  ← only the owner, only in a trial
│  [EN]            [Log Out]   │  ← fixed footer
└──────────────────────────────┘
```

## Sections

`super_admin` sees one section instead, Administration with **Overview**, **Requests**, **Customers** and **Support**, and no Contact Support. See
[Administration](administration.md). The sections below are for everyone else.

### 1. Dashboard

- **Dashboard** → `/dashboard` — Main operations dashboard
- **Venues** → `/venues` — Venue selection hub (table-only; the onboarding wizard lives at `/onboarding`)
- **Floors** → `/floor-maps` — Floor map creation, editing, and gateway to floor editor

### 2. Operations (Core Business Flow)

- **Events** → `/operations/events` — Create, edit, and manage events; assign tables
- **Tables** → `/operations/tables` — Centralized table catalog. Lists all tables across all floor maps with capacity, shape, floor map association, and status. Quick actions for renames and capacity changes without entering the floor editor. Provides a bird's-eye view of the entire table inventory.
- **Reservations** → `/operations/reservations` — Create reservations, view per event, assign guests

### 3. Administration (System Control)

- **Staff / Users** → `/admin/staff` — Create staff users, manage roles (Manager, Hostess, Staff)
- **Roles & Permissions** → `/admin/roles` — Role-based access control, UI restrictions
- **Settings** → `/admin/settings` — Settings hub: account, security and general (**ungated entry** so it is visible to every role)

### 4. Analytics / Reports

- **Analytics & Reports** → `/analytics` — Reservation activity trends, bookings by staff and event, and team
  performance for the active venue. Gated on the `analytics.view` capability (Manager by default); roles without it
  never see the entry or the section. Figures are aggregated in memory from the existing reservation, event, and user
  reads — see [Analytics & Reports](analytics-reports.md).
- **Mobile:** there is still no fifth `MobileBottomNav` tab; `/analytics` uses the standard four-section bottom bar
  (Overview / Events / Reservations / Menu) on mobile. Reach this page through Menu → drawer → Analytics & Reports.

### Pricing and Contact Support

Two single rows under the sections (`DrawerPageLink`). One click opens the page, there is no accordion.

- **Pricing** opens [`/pricing`](settings-billing.md). Only the main owner, who registered the organization, sees it. A second
  owner, managers, hostesses, staff and custom roles don't.
- **Contact Support** opens [`/support`](support.md). It has no gate, so every role sees it.

## Permissions (Phase 2 RBAC)

Every entry is filtered through `usePermissionGate()` before rendering. An entry the signed-in role may not open is
**removed from the list** — it is never shown disabled — and a section whose entries are all filtered away is dropped
entirely (an orphaned section title with nothing under it reads as a rendering bug). While the role is still resolving
(`isReady === false`) entries are treated as hidden, which is fail-closed and avoids a menu that loses rows a moment
after it opens.

| Entry                | Gate                                                             |
|----------------------|------------------------------------------------------------------|
| Dashboard            | `dashboard.view` capability                                     |
| Venues               | `venues` READ                                                   |
| Floors               | `floors` READ                                                   |
| Events               | `events` READ                                                   |
| Tables               | `tables` READ                                                   |
| Reservations         | `reservations` READ                                             |
| Staff / Users        | `staff` READ                                                    |
| Roles & Permissions  | `roles.manage` capability                                       |
| Settings             | **no gate** — the hub is visible to every role; per-card destinations are gated on the page |
| Analytics & Reports  | `analytics.view` capability — the same gate as the `/analytics` route   |
| Pricing              | `isMainOwner` — the same as the `/pricing` route |
| Contact Support      | **no gate** — everybody may ask for help |

- `crudReadGate(resource)` (in `src/modules/dashboard/utils/navGating.ts`) is the shorthand for a READ gate; every gated
  destination is a page the user must be able to READ, so READ is the correct bit. The union also carries
  `{kind:'capability'}` and non-READ actions for future entries.
- **`venues.switch` retired (2026-12-12):** the Venues entry now uses `crudReadGate('venues')` (READ only), matching the
  route. The generic `anyGate`/OR mechanism remains available as a primitive but has no current production nav consumer.
  See [Roles & Permissions](permissions.md#the-or-gate-any-expression).
- The **mobile bottom bar** mirrors these gates: Overview = `dashboard.view`, Events = `events` READ, Reservations =
  `reservations` READ, and **Menu is deliberately ungated** — hiding it would leave a restricted operator with no way
  to reach the rest of the app or to log out.
- Hiding an entry is a UI affordance, not the security boundary: the destination itself is gated by `PermissionGuard`,
  and writes are refused by the Firestore rules. See [Phase 2 RBAC summary](../phase-2-rbac-summary.md).

## Behavior

- **Opens on trigger**: Clicking the menu icon (desktop) or Menu tab (mobile) opens the drawer
- **Closes on navigation**: Selecting any nav item navigates to the route and closes the drawer
- **Closes on backdrop**: Clicking outside the drawer or pressing Escape closes it
- **Active state**: The current route has a gradient highlight when its section is expanded.
- **Sections**: Each visible section is a collapsible card with a header icon and an expanded-state indicator. Every time
  the drawer opens, only the section containing the current page is expanded, including on its subpages. Moving to a page
  in another section expands that one instead. Pages outside the menu fall back to Dashboard.
- **Language**: The small button in the fixed footer (`LanguageSelect`) shows the flag and code of the chosen language and opens a list upwards with English, German, Serbian
  and Turkish, each with its flag (`LanguageFlag`, drawn as SVG because Windows has no emoji flags). The selection is saved
  for the signed-in user on this device and defaults to English. Translations are pending, so selecting a language
  does not change the app's displayed text yet.
- **Logout**: The fixed footer contains the language button and the gradient Log Out button.
- **Free trial**: Above both, the owner sees "Free trial: 24 days left" (`TrialStatus`), as a warning in the last 7 days.
  Nobody else sees it, and it is gone once a plan is active.
- **Responsive width**: On mobile the drawer uses up to 90% of the viewport, capped at 360px. On larger screens it is 350px wide.
- **Scrollable nav**: On small screens, the navigation section scrolls independently while header and footer remain
  fixed (wrapped in `<Box sx={{flex: 1, overflowY: 'auto'}}>`)
- **Greeting**: Dynamic greeting (Good morning/afternoon/evening) based on time of day
- **Person** (`DrawerPerson`): first and last name, email, date, role and current venue (`useActiveVenue`), with a line below.
  `useSignedInPerson` takes the rest from the profile. A custom role shows its own name. Without a name in the profile, the part of the email before the `@` stands in

## Technical Implementation

### Components

| Component          | File                                                    | Role                                                            |
|--------------------|---------------------------------------------------------|-----------------------------------------------------------------|
| `DashboardLayout`  | `src/modules/dashboard/layout/DashboardLayout.tsx`      | Route layout wrapper; owns DrawerContext + DashboardViewContext |
| `NavigationDrawer` | `src/modules/dashboard/components/NavigationDrawer.tsx` | The drawer UI with sections                                     |
| `DrawerPerson`     | `src/modules/dashboard/components/DrawerPerson.tsx`     | The fixed header: greeting, name, email, date, role, venue, close |
| `PlaceholderPage`  | `src/modules/dashboard/pages/PlaceholderPage.tsx`       | Reusable placeholder for future features                        |

### Context

`DashboardLayout` wraps all authenticated routes with two context providers:

**1. Drawer context** — handles the navigation drawer open/close state:

- **`useDrawer` hook** (`src/modules/dashboard/hooks/useDrawer.tsx`): Returns `isDrawerOpen`, `openDrawer`,
  `closeDrawer`, `toggleDrawer`
- **`DrawerContextProvider`**: Wraps all components that need drawer access

The look of the bar is `BottomBar`. `MobileBottomNav` fills it for the team, and `AdministrationPage` for the admin of TableTune.

**2. The bottom bar of a phone** — the layout draws it, next to the pages and not inside them. It therefore stays in its place while one page
makes way for the next, while a page loads and when one fails. **A page never draws it itself.**

- `getMobileSection(pathname)` finds the tab that lights up. A page without a tab lights up none
  (Users, Roles, Settings, Floors, Tables, Analytics, restaurant schedule and floor), so nothing is highlighted there.
- A tab hidden by permissions is never replaced by another highlighted tab. **Menu** is highlighted only while the drawer is open.
- `useMobileNavHandler` handles taps: it closes the drawer and navigates, or toggles the drawer for Menu. A tap on the page that is
  already open does nothing, and neither does a tap on Events under an open event form, so nothing typed is lost.
- `useHiddenBottomBar(isHidden)` is for a page that needs the place of the bar for a while, like the booking form of the Scheduler.
- The administration pages have a bar of their own, so their layout gets `hasOwnBottomBar`.

### Scroll Behavior

- Drawer paper uses `overflow: hidden` with `display: flex, flexDirection: column`
- Navigation sections scroll independently between the header and footer.
- Header (`DrawerHeaderBox`) and footer (`DrawerFooterBox`) remain fixed at top and bottom

### Styled Components

| Component         | File                                                      |
|-------------------|-----------------------------------------------------------|
| `DrawerHeaderBox` | `src/modules/dashboard/styles/NavigationDrawer.styles.ts` |
| `DrawerSection` | `src/modules/dashboard/styles/NavigationDrawer.styles.ts` |
| `DrawerSectionHeader` | `src/modules/dashboard/styles/NavigationDrawer.styles.ts` |
| `DrawerFooterBox` | `src/modules/dashboard/styles/NavigationDrawer.styles.ts` |

### Routes

All new routes are under the `DashboardLayout` wrapper:

| Path                       | Component         | Phase    |
|----------------------------|-------------------|----------|
| `/dashboard`               | `Dashboard`       | Existing |
| `/floor-maps`              | `FloorMapsPage`   | Existing |
| `/operations/events/:eventId/floors/:floorId` | `EventFloorPage` | Existing |
| `/operations/events`       | `EventsPage`      | Phase 2  |
| `/operations/tables`       | `TablesPage`      | Phase 2  |
| `/operations/reservations` | `ReservationsPage` | Phase 3  |
| `/admin/staff`             | `StaffPage`       | Existing |
| `/admin/roles`             | `PermissionsPage` | Phase 4  |
| `/admin/settings`          | `SettingsPage`    | Phase 2  |
| `/analytics`               | `AnalyticsPage`   | 2026-11  |
| `/admin/venue`             | Redirect → `/admin/settings` | — |

## Future Plans

- Route-level code splitting via `React.lazy()` for placeholder pages when they become real
- Redux UI slice for the drawer state if context becomes insufficient (e.g., if the drawer state needs to persist across
  route boundaries)
