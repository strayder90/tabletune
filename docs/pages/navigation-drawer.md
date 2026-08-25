# Navigation Drawer

> Last verified: 2026-08-16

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
│  Alex                        │
│  [Friday, May 30]     [X]    │
│  [Log Out]                   │
├──────────────────────────────┤
│  DASHBOARD                   │  ← scrollable section
│  • Dashboard                 │     (flex: 1, overflowY: auto)
│  • Venues                    │
│  • Floors                    │
├──────────────────────────────┤
│  OPERATIONS                  │
│  • Events                   │
│  • Tables                    │
│  • Reservations              │
├──────────────────────────────┤
│  ADMINISTRATION              │
│  • Staff / Users             │
│  • Roles & Permissions       │
│  • Venue Settings            │
├──────────────────────────────┤
│  ANALYTICS / REPORTS         │
│  • Reports Dashboard [Coming]│
├──────────────────────────────┤
│  TableTune v1.0 2026         │  ← fixed footer
└──────────────────────────────┘
```

## Sections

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
- **Roles & Permissions** → `/admin/permissions` — Role-based access control, UI restrictions
- **Venue Settings** → `/admin/venue` — Floor maps management, venue configuration

### 4. Analytics / Reports (Future)

- **Reports Dashboard** — Disabled, coming in a future phase
    - Revenue per event
    - Occupancy rate
    - Most booked tables
    - Staff performance
    - Peak hours

## Behavior

- **Opens on trigger**: Clicking the menu icon (desktop) or Menu tab (mobile) opens the drawer
- **Closes on navigation**: Selecting any nav item navigates to the route and closes the drawer
- **Closes on backdrop**: Clicking outside the drawer or pressing Escape closes it
- **Active state**: The currently active route is highlighted in the drawer
- **Logout**: Contained gradient button at the top of the drawer, with start icon (`LogoutRounded`)
  - **Sizing:** `minHeight: {xs: 34, sm: 30}`, `px: 1.5` — larger touch target on mobile
  - **Stack:** Logout button + date chip are wrapped in an unconditional `Stack direction='column'` — date chip `alignSelf: 'flex-start'`, Log Out button full width (`width: '100%'`) below the chip
  - **Styling:** `gradientPrimary` background with shadow retained on both default and hover states
- **Section dividers**: A `Divider` (`mx: 2`, `my: 1`, `color: 'text.disabled'`, `border: '0.1px solid'`) renders above every section, including Dashboard — all four sections use identical dividers
- **Responsive width**: Full-width on mobile (max 360px), 320px fixed on desktop
- **Scrollable nav**: On small screens, the navigation section scrolls independently while header and footer remain
  fixed (wrapped in `<Box sx={{flex: 1, overflowY: 'auto'}}>`)
- **Greeting**: Dynamic greeting (Good morning/afternoon/evening) based on time of day

## Technical Implementation

### Components

| Component          | File                                                    | Role                                                            |
|--------------------|---------------------------------------------------------|-----------------------------------------------------------------|
| `DashboardLayout`  | `src/modules/dashboard/layout/DashboardLayout.tsx`      | Route layout wrapper; owns DrawerContext + DashboardViewContext |
| `NavigationDrawer` | `src/modules/dashboard/components/NavigationDrawer.tsx` | The drawer UI with sections                                     |
| `PlaceholderPage`  | `src/modules/dashboard/pages/PlaceholderPage.tsx`       | Reusable placeholder for future features                        |

### Context

`DashboardLayout` wraps all authenticated routes with two context providers:

**1. Drawer context** — handles the navigation drawer open/close state:

- **`useDrawer` hook** (`src/modules/dashboard/hooks/useDrawer.tsx`): Returns `isDrawerOpen`, `openDrawer`,
  `closeDrawer`, `toggleDrawer`
- **`DrawerContextProvider`**: Wraps all components that need drawer access

**2. Dashboard view context** — handles mobile section switching in the bottom navigation:

- **`useDashboardView` hook** (`src/modules/dashboard/hooks/useDashboardView.tsx`): Returns `mobileSection` and
  `setMobileSection`
- **`DashboardViewProvider`**: Wraps all components that need mobile section state
- `MobileSection` type: `'overview' | 'events' | 'operations'` — used by `MobileBottomNav` to switch between dashboard
  views on small screens
- When a user taps a bottom nav tab, `setMobileSection(section)` updates the view; the `Dashboard` page reads
  `mobileSection` and renders the corresponding content

### Scroll Behavior

- Drawer paper uses `overflow: hidden` with `display: flex, flexDirection: column`
- Navigation sections wrapped in `<Box sx={{flex: 1, overflowY: 'auto', px: 1}}>` — scrolls independently
- Header (`DrawerHeaderBox`) and footer (`DrawerFooterBox`) remain fixed at top and bottom

### Styled Components

| Component         | File                                                      |
|-------------------|-----------------------------------------------------------|
| `DrawerHeaderBox` | `src/modules/dashboard/styles/NavigationDrawer.styles.ts` |
| `NavSectionTitle` | `src/modules/dashboard/styles/NavigationDrawer.styles.ts` |

### Routes

All new routes are under the `DashboardLayout` wrapper:

| Path                       | Component         | Phase    |
|----------------------------|-------------------|----------|
| `/dashboard`               | `Dashboard`       | Existing |
| `/floor-maps`              | `FloorMapsPage`   | Existing |
| `/events/:eventId/floor`   | `EventFloorView`  | Existing |
| `/operations/events`       | `EventsPage`      | Phase 2  |
| `/operations/tables`       | `TablesPage`      | Phase 2  |
| `/operations/reservations` | `ReservationsPage` | Phase 3  |
| `/admin/staff`             | `StaffPage`       | Existing |
| `/admin/permissions`       | `PermissionsPage` | Phase 4  |
| `/admin/venue`             | `VenueSettings`   | Phase 2  |

## Future Plans

- Analytics/Reports section will be enabled when real data is available
- Route-level code splitting via `React.lazy()` for placeholder pages when they become real
- Redux UI slice for the drawer state if context becomes insufficient (e.g., if the drawer state needs to persist across
  route boundaries)
