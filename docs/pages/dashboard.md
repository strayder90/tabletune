# Page: Dashboard

## Purpose

Main operations overview hub for venue staff. Shows a snapshot of tonight's operations — key metrics (reservations,
guests, occupancy, VIP tables) and the live operations feed — but only when an active event exists. When no event is
active, it shows an activation banner and an empty state instead. Event and reservation management live on dedicated
pages (`/operations/events`, `/operations/reservations`), not on the Dashboard.

**Route configuration:** `src/modules/routes.tsx:53-60`

## Route

- **URL:** `/dashboard`
- **Guard:** `AuthorizationGuard` (redirects to `/` if not authenticated) → `DashboardGuard` (redirects to `/venues` if
  no `selectedVenueId` in Redux)
- **State:** Mounted after `authInitialized === true`, `isAuthenticated === true`, and a venue is selected
- **Layout:** Wrapped by `DashboardLayout` (provides `DrawerContextProvider` + `DashboardViewProvider` and renders the
  `NavigationDrawer`)

## User

All venue staff who need to monitor and manage table and event operations for the selected venue.

## Data Flow

### Inputs

- **Redux selector:** `selectUser` — displays operator's name and greeting
- **URL params:** none (dashboard has no params)
- **Data source:** `getDashboardEvents()` — currently returns `[]` (placeholder; empty state always renders until real
  data is wired)
- **Hooks:** `useDashboardActions` (logout + error state), `useDrawer` (menu drawer state), `useMemo`-cached `now` date

### Outputs

- **Redux action:** `logoutThunk` via `handleLogout` on logout
- **Navigation:** `navigate('/operations/events')` from MobileBottomNav Events tab
- **Navigation:** `navigate('/operations/reservations')` from MobileBottomNav Reservations tab
- **Navigation:** `navigate('/')` after successful logout

### Dependencies

- `dashboardEvents.ts` — `getDashboardEvents`, `getTodaysEvents`, `getDashboardMetrics`, greeting/date formatters
- `useDashboardActions` — logout + logging-out/error state
- `useDrawer` / `useDashboardView` — drawer toggle and mobile section state (providers mounted in `DashboardLayout`)
- `MobileBottomNav` — mobile-only navigation to Overview / Events / Reservations / Menu

## UI Sections

### Dashboard Header (`DashboardHeader`)

- Sticky paper card (`position: sticky`, `top: {xs: 8, md: 12}`, `zIndex: 30`)
- **Visible on tablet+ only:** `display: {xs: 'none', sm: 'block'}` — hidden on mobile (MobileBottomNav replaces it)
- **Left:** Time-based greeting ("Good morning/afternoon/evening" via `getGreeting`) + operator display name
- **Middle:** Venue name as static text (beige, `1.75rem`, semibold) — venue switching happens on `/venues`, not the header
- **Right:** Date chip with current operation date (`formatOperationsDate`) + "Log Out" button

### Overview Section

- **Title:** "Overview" (`h5`, bold)
- **Subtitle:** `{dayName} — Tonight's operations snapshot` where `dayName` is today's weekday name (e.g., "Friday")

### Activation Banner (no active event)

- Info `Alert` with title "No Active Events" and body "Set an event to active state to see its data here." rendered
  **only when there is no active event** (`!hasActiveEvent`)
- Follows the EventsPage alert pattern: `severity='info'` with explicit `InfoOutlined` icon, `borderRadius: 2`,
  `backgroundInput` background, `borderPrimary` border, 4px `primary.main` left accent bar, `AlertTitle` heading
  (semibold `text.primary`), `Typography variant='body2'` in `textMuted` for body

### Metrics Row (`DashboardStatCard`)

- 4 stat cards in a responsive grid — 1 column mobile, 2 columns tablet/desktop (`sm`–`lg`), 4 columns on `xl`
- **Rendered only when `hasActiveEvent` is true**
- Each card has: label, large value (`h4`), description, colored gradient accent bar at bottom
- Metrics computed from today's events:
  - **Reservations:** Total booked tables across today's events (primary accent)
  - **Expected Guests:** Total projected guest attendance (gold accent)
  - **Average Occupancy:** Average occupancy percentage, rounded (success accent)
  - **VIP Tables:** Total premium tables reserved (warning accent)

### Live Operations Feed (`LiveOperationsFeed`)

- Title "Live Operations Feed" + description "Real-time venue capacity and staff focus."
- **Rendered only when `hasActiveEvent` is true**
- Two-panel layout (side-by-side on desktop, stacked on mobile):
  - **Left — Club Capacity Timeline:** time slots with animated bar charts colored by occupancy tone
    (low=success, medium=warning, high=error, peak=primary)
  - **Right — Staff Focus Panel:** severity-coded items with colored dot indicators
    (high=error, medium=warning, low=muted)
- Currently receives empty `capacityPoints` and `staffFocusItems` arrays — panels render empty until data is wired

### Empty State (no active event)

- Centered column (flex, `textAlign: 'center'`, `gap: 2`)
- `EventBusyOutlined` icon (64px, `text.disabled`, opacity 0.4)
- "No data to show" heading (18px, semibold, `text.secondary`)
- "There is no current active event." caption (14px, muted, max-width 320px)
- `minHeight: {xs: '60vh', md: '55vh'}` — vertically centers the state in the viewport, most noticeable on mobile

### Mobile Bottom Navigation (`MobileBottomNav`)

- Fixed bottom bar (`position: fixed`, `zIndex: 1400`), **mobile only** (`display: {xs: 'block', sm: 'none'}`)
- 4 tabs (selected color `beige.main`, fixed 0.7rem labels):
  - **Overview** — stays on `/dashboard` (Dashboard passes `value='overview'`)
  - **Events** — `navigate('/operations/events')`
  - **Reservations** — `navigate('/operations/reservations')`
  - **Menu** — toggles the navigation drawer (`toggleDrawer`); tab shows selected while drawer is open
- All non-Overview tabs call `closeDrawer()` before navigating

## Business Rules

1. **Conditional rendering:** Stat cards and `LiveOperationsFeed` render only when `hasActiveEvent` is true
   (`todaysEvents.length > 0`); otherwise the empty state renders
2. **Activation banner:** Info alert with title "No Active Events" + body "Set an event to active state to see its
   data here." shown only when no active event; styled per the EventsPage alert pattern (theme tokens only)
3. **Today's events:** `getTodaysEvents` filters events by `category === today's weekday name` lowercased
   (e.g., `"friday"` for Friday)
4. **Metrics:** Computed only from today's events — reservations/guests/VIP summed, occupancy averaged and rounded;
   all metrics are zero when no events match (but cards are hidden anyway)
5. **Placeholder data:** `getDashboardEvents()` returns `[]` — empty state always renders until real data is wired
6. **Display name fallback chain:** `user.name` → `user.email` (before `@`) → "Operator", first letter capitalized
7. **Logout:** Dispatches `logoutThunk` via `handleLogout`; error alert on failure; button reflects "Logging out..."
8. **Mobile navigation targets:** Events → `/operations/events`, Reservations → `/operations/reservations`,
   Menu → drawer toggle, Overview → stay on dashboard

## Edge Cases

- **No active event:** Info banner + centered empty state shown; stat cards and live feed hidden
- **Active event:** Banner and empty state hidden; 4 stat cards + `LiveOperationsFeed` shown
- **Empty feed data:** `LiveOperationsFeed` renders with empty arrays — panels show headings but no bars/rows
- **Logout error:** Red `Alert` with the error message displayed below the Overview subtitle; hidden otherwise
- **Auth — not authenticated:** `AuthorizationGuard` shows nothing until `authInitialized`, then redirects to `/`
- **Auth — no venue selected:** `DashboardGuard` redirects to `/venues`
- **Auth — user missing name:** Fallback to email prefix or "Operator"
- **Mobile centering:** Empty state `minHeight` (60vh mobile / 55vh md+) keeps it centered when no active event
- **Date boundaries:** Events match today's weekday category name; events on other days don't count toward today's
  metrics

## Dependencies

| Type       | File                                    | Purpose                                                       |
|------------|-----------------------------------------|---------------------------------------------------------------|
| Page       | `Dashboard.tsx`                         | Route-level component, state orchestration                    |
| Layout     | `DashboardLayout.tsx`                   | Drawer + dashboard view providers, renders NavigationDrawer   |
| Components | `DashboardHeader.tsx`                   | Sticky header with greeting, name, date, logout               |
| Components | `DashboardStatCard.tsx`                 | Individual metric card                                        |
| Components | `LiveOperationsFeed.tsx`                | Capacity bars + staff focus panels                            |
| Components | `MobileBottomNav.tsx`                   | Mobile bottom navigation (Overview/Events/Reservations/Menu)  |
| Hooks      | `useDashboardActions.ts`                | Logout + logging-out/error state                              |
| Hooks      | `useDrawer.tsx`                         | Drawer open/close/toggle state (menu tab)                     |
| Hooks      | `useDashboardView.tsx`                  | Mobile section state provider (mounted in DashboardLayout)    |
| Utils      | `dashboardEvents.ts`                    | Today's-events filter, metrics, greeting/date formatting      |
| Styles     | `Dashboard.styles.ts`                   | `DashboardRoot` container                                     |
| Types      | `types.ts`                              | DashboardEvent, metric, MobileSection, props types            |
| Redux      | `authenticationSelectors.ts`            | `selectUser` for display name                                 |
| Redux      | `authenticationActions.ts`              | `logoutThunk` (via `useDashboardActions`)                     |
| Package    | `@mui/icons-material`                   | `EventBusyOutlined` (empty state), MobileBottomNav tab icons  |
