# Navigation Drawer

> Sectioned right-side navigation drawer accessible from all authenticated pages in Table Tune.

## Purpose

Provides quick access to the main app sections — Dashboard, Operations, Administration, and Analytics — from any authenticated page. Replaces the old inline "Menu" placeholder section and provides a unified navigation experience across mobile and desktop.

## Trigger Points

| Platform               | Trigger                          | Behavior                     |
|------------------------|----------------------------------|------------------------------|
| **Desktop** (≥900px)   | Menu icon (☰) in DashboardHeader | Opens drawer from right side |
| **Mobile** (<600px)    | "Menu" tab in MobileBottomNav    | Opens drawer from right side |
| **Tablet** (600–900px) | Menu icon (☰) in DashboardHeader | Opens drawer from right side |

## Drawer Layout

```
┌──────────────────────────────┐
│  Good evening                │
│  Alex                        │
│  [Friday, May 30]     [X]    │
│  [Log Out]                   │
├──────────────────────────────┤
│  DASHBOARD                   │
│  • Dashboard                 │
├──────────────────────────────┤
│  OPERATIONS                  │
│  • Events Management         │
│  • Table Management          │
│  • Reservations              │
├──────────────────────────────┤
│  ADMINISTRATION              │
│  • Staff / Users             │
│  • Permissions / Roles       │
│  • Venue Settings            │
├──────────────────────────────┤
│  ANALYTICS / REPORTS         │
│  • Reports Dashboard [Coming]│
└──────────────────────────────┘
```

## Sections

### 1. Dashboard
- **Dashboard** → `/dashboard` — Main operations dashboard

### 2. Operations (Core Business Flow)
- **Events Management** → `/operations/events` — Create, edit, and manage events; assign tables
- **Table Management** → `/operations/tables` — Floor plan, availability, reserve/release, table status
- **Reservations** → `/operations/reservations` — Create reservations, view per event, assign guests

### 3. Administration (System Control)
- **Staff / Users** → `/admin/staff` — Create staff users, manage roles (Super Admin, Manager, Waiter, Host)
- **Permissions / Roles** → `/admin/permissions` — Role-based access control, UI restrictions
- **Venue Settings** → `/admin/venue` — Club name, opening hours, capacity limits, event templates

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
- **Logout**: Compact Log Out button is available at the top of the drawer
- **Responsive width**: Full-width on mobile (max 360px), 320px fixed on desktop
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
- **`useDrawer` hook** (`src/modules/dashboard/hooks/useDrawer.tsx`): Returns `isDrawerOpen`, `openDrawer`, `closeDrawer`, `toggleDrawer`
- **`DrawerContextProvider`**: Wraps all components that need drawer access

**2. Dashboard view context** — handles mobile section switching in the bottom navigation:
- **`useDashboardView` hook** (`src/modules/dashboard/hooks/useDashboardView.tsx`): Returns `mobileSection` and `setMobileSection`
- **`DashboardViewProvider`**: Wraps all components that need mobile section state
- `MobileSection` type: `'overview' | 'events' | 'operations'` — used by `MobileBottomNav` to switch between dashboard views on small screens
- When a user taps a bottom nav tab, `setMobileSection(section)` updates the view; the `Dashboard` page reads `mobileSection` and renders the corresponding content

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
| `/events/:eventId/floor`   | `EventFloorView`  | Existing |
| `/operations/events`       | `PlaceholderPage` | Phase 2  |
| `/operations/tables`       | `PlaceholderPage` | Phase 2  |
| `/operations/reservations` | `PlaceholderPage` | Phase 3  |
| `/admin/staff`             | `PlaceholderPage` | Phase 4  |
| `/admin/permissions`       | `PlaceholderPage` | Phase 4  |
| `/admin/venue`             | `PlaceholderPage` | Phase 4  |

## Future Plans

- Analytics/Reports section will be enabled when real data is available
- Route-level code splitting via `React.lazy()` for placeholder pages when they become real
- Redux UI slice for the drawer state if context becomes insufficient (e.g., if the drawer state needs to persist across route boundaries)
