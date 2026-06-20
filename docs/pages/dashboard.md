# Page: Dashboard

## Purpose

Main operations hub for venue staff. Provides an overview of today's events, key metrics (reservations, guests, occupancy, VIP tables), an event management grid with filtering/search, and a live operations feed showing venue capacity timeline and staff focus items.

**Route configuration:** `src/modules/routes.tsx:23-28`

## Route

- **URL:** `/dashboard`
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated
- **State:** Mounted after `authInitialized === true` and `isAuthenticated === true`

## User

All staff who need to monitor and manage event and table operations.

## Data Flow

### Inputs
- **Redux selector:** `selectUser` — displays operator's name and greeting
- **URL params:** none (dashboard has no params)
- **Dummy data:** `DB/events/upcomingEvents.ts`, `DB/dashboard/content.ts`, `DB/dashboard/timeline.ts`
- **Local state:** `isDashboardLoading` (initial 200ms timer), `eventTab` ('upcoming' | 'all'), `searchQuery`

### Outputs
- **Redux action:** `logoutThunk` on logout
- **Navigation:** `navigate('/events/:eventId/floor')` when clicking an event card
- **Navigation:** `navigate('/')` after successful logout

### Dependencies
- `dashboardEvents.ts` — 15+ utility functions for filtering, sorting, formatting
- `useDashboardActions` — logout + event floor navigation
- Dashboard components — 5 presentational components

## UI Sections

### Dashboard Header (`DashboardHeader`)
- Sticky paper card with glassmorphism styling (blur, gradient background)
- **Left:** Time-based greeting ("Good morning/afternoon/evening") + operator display name
- **Center:** Club name in beige accent
- **Right:** Date chip with current operation date + "Log Out" button

### Metrics Row (`DashboardStatCard`)
- 4 stat cards in a responsive grid (1 col mobile, 2 col tablet, 4 col desktop)
- Each card has: label, large value, description, colored accent bar at bottom
- Metrics computed from today's events:
  - **Reservations:** Total booked tables across today's events
  - **Expected Guests:** Total projected attendance
  - **Average Occupancy:** Average percentage across events (gold accent)
  - **VIP Tables:** Total premium tables reserved (warning accent)

### Event Tabs & Search
- **Tabs:** "Upcoming Events" (default) and "View all Events"
- **Search:** `StyledSearchField` appears only in "View all Events" tab; filters events by name (case-insensitive); clears on tab switch
- `StyledSearchField` has a search icon adornment

### Events Grid (`DashboardEventsGrid` -> `UpcomingEventCard`)
- **Upcoming tab:** Curated selection of max 3 events, selected by priority: (a) today's highest priority event (live or same-day), (b) the closest future event, (c) the highest occupancy/VIP event from remaining candidates within the week we are in (7 days Monday–Sunday)
- **View all Events tab:** All events from dummy data sorted by priority
- Each card shows:
  - Event name + status chip (Live now/Scheduled/Cancelled)
  - Date range (e.g., "Fri, May 29 • 22:00 - 04:00")
  - Mini stat grid: Reservations, Expected Guests, Occupancy %, VIP Tables
  - Walk-ins chip
  - Hover effect: lift + border color change + shadow
  - Click navigates to `/events/:eventId/floor`

### Live Operations Feed (`LiveOperationsFeed`)
- Two-panel layout (side-by-side on desktop, stacked on mobile)
- **Left — Club Capacity Timeline:** 4-5 time slots with animated bar charts colored by occupancy tone (low=green, medium=yellow, high=red, peak=purple)
- **Right — Staff Focus Panel:** Severity-coded items (high=red, medium=yellow, low=gray) with colored dot indicators

## Business Rules

1. **Event priority tiers:** Live (0) > Today (1) > Tomorrow (2) > 3 days (3) > 7 days (4) > Beyond (5)
2. **Upcoming filter:** Only events with tier <= 4 (within 1 week)
3. **Upcoming tab curation:** Shows max 3 events selected in priority order: (a) today's highest priority event (live or same-day event), (b) the closest future event, (c) the highest occupancy/VIP event from remaining candidates within 7 days
4. **Display name fallback chain:** `user.name` → `user.email` (before @) → "Operator" (from `dashboardContent`)
5. **Logout:** Dispatches `logoutThunk`, shows error alert on failure, hides button text as "Logging out..."
6. **Loading:** 200ms artificial timer for skeleton transition; skeleton grid shows 4 placeholder cards
7. **Metrics:** Computed only from today's events (matching current day of week)

## Edge Cases

- **Loading:** 4 skeleton cards (MUI Skeleton) rendered for 200ms on mount; event text not visible until loading completes
- **Empty (no events):** Dashed-border paper with "No events scheduled" and "Add a new event to begin" suggestion
- **Empty (no search results):** Event grid renders no cards; no explicit "no results" message (only the empty state from `DashboardEventsGrid`)
- **Error (logout):** Red `Alert` with error message displayed above the stat cards
- **Error (general):** No global error boundary; errors in event rendering crash the grid
- **Auth — not authenticated:** `AuthorizationGuard` shows nothing until `authInitialized`, then redirects to `/`
- **Auth — user missing name:** Fallback to email prefix or "Operator"
- **Search:** Whitespace-only query returns all events; no results = empty grid (no explicit message)
- **Date boundaries:** Events on the current day match by category name (e.g., "friday" for Friday); special events don't match today's category unless it's that specific day

## Dependencies

| Type       | File                          | Purpose                                      |
|------------|-------------------------------|----------------------------------------------|
| Page       | `Dashboard.tsx`               | Route-level component, state orchestration   |
| Components | `DashboardHeader.tsx`         | Header with greeting, name, logout           |
| Components | `DashboardStatCard.tsx`       | Individual metric card                       |
| Components | `DashboardEventsGrid.tsx`     | Event grid with loading/empty states         |
| Components | `UpcomingEventCard.tsx`       | Event card with stats and click handler      |
| Components | `LiveOperationsFeed.tsx`      | Capacity bars + staff focus panel            |
| Hooks      | `useDashboardActions.ts`      | Logout + floor navigation                    |
| Utils      | `dashboardEvents.ts`          | Filtering, sorting, formatting, metrics      |
| Styles     | `Dashboard.styles.ts`         | DashboardRoot, StyledSearchField, StyledTabs |
| Types      | `types.ts`                    | DashboardEvent, metric, capacity types       |
| Data       | `DB/events/upcomingEvents.ts` | 6 dummy events                               |
| Data       | `DB/dashboard/content.ts`     | Static text labels                           |
| Data       | `DB/dashboard/timeline.ts`    | Capacity timeline + staff focus items        |
| Redux      | `authenticationSelectors.ts`  | `selectUser` for display name                |
| Redux      | `authenticationActions.ts`    | `logoutThunk`                                |
