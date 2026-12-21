# Dashboard

When no event is active, the restaurant dashboard's Open Floor Map action opens
`/operations/reservations/floor/:floorId` for the active venue. It requires reservations READ and uses the
shared floor canvas and restaurant booking editor. Floor map management remains at `/floor-maps`.

## Purpose

This page describes the operations dashboard and its live-status views. It is written for developers working on dashboard aggregation and for reviewers checking the polling model and capability gates.

## Overview

`Dashboard` renders inside `DashboardLayout` after `DashboardGuard`. It shows stat cards, live status rows, recent activity, and an event-floor preview. The app index route redirects to `/operations/events`. "Live" data is refreshed by a 30-second poll, not by Firestore snapshot listeners.

| Component | Purpose |
|---|---|
| `DashboardStatCard` | Count summaries |
| `LiveStatusCard` | Derived operational status |
| `RecentActivityCard` | Reservation-derived activity feed |
| `EventFloorPreview` | Floor-map preview |

## Architecture

`useDashboardOverview` aggregates events, reservations, tables, guests, and floor maps through query hooks with `refetchInterval: DASHBOARD_POLL_INTERVAL_MS` (30,000 ms). The feed is derived from reservations/tables/guest names via `buildActivityFeed`, not read from `activity_logs`; `activityLogs.view` only gates its visibility. `useDashboardView` and `useDrawer` provide view and drawer context. `selectActiveEvent`, `computeLiveStatusRows`, and `getTodaysDayName` drive display logic.

When no event is active and a venue is selected, `RestaurantDashboard` shows service-day reservations, guests,
physically seated table occupancy and venue operating status. It uses the active floor map and service-day
timezone, including the previous date during overnight service. The floor preview follows the existing capability gate. Its table dimensions, round diameters, rotation and bounding boxes match the floor editor, including when centering the preview. The HTML preview uses the editor’s shared seat geometry and surface colors, with individual chairs or a VIP bench and operational status strokes.

## Implementation Details

1. **Entry point:** `dashboard` renders `Dashboard` inside `DashboardLayout`; the app index redirects to `/operations/events`.
2. **Components:** `DashboardHeader`, `DashboardStatCard`, `LiveStatusCard`, `RecentActivityCard`, `ActivityRow`, `EventFloorPreview`, `LiveOperationsFeedHeader`, `MobileBottomNav`, `NavigationDrawer`.
3. **Hooks / state:** `useDashboardOverview`, `useDashboardView`, `useDrawer`, `useDashboardActions`; query keys `eventKeys`, `eventFloorMapKeys`, `floorMapKeys`, `reservationKeys`, `tableKeys`, `guestKeys`.
4. **Services called:** `src/services/events.ts`, `src/services/eventFloorMaps.ts`, `src/services/floorMaps.ts`, `src/services/reservations.ts`, `src/services/tables.ts`, `src/services/guests.ts` via hooks.
5. **Collections accessed:** `events`, `eventFloorMaps`, `floorMaps`, `reservations`, `tables`, `guestProfiles`.
6. **Authorization checks:** `DashboardGuard` plus `PermissionGuard capability='dashboard.view'`; nav visibility uses `anyGate` and `isNavItemVisible`. `activityLogs.view` gates the reservation-derived feed section and `floorPreview.view` independently gates the floor preview section.
7. **Post-success behaviour:** Queries refetch every 30 seconds; cards navigate into the event floor view; no mutation is owned by the dashboard.
8. **Error handling:** `useOnboardingGate` supplies loading/error states; `ErrorState` and `getErrorMessage` surface query failures.

## Source Code References

- `src/modules/dashboard/pages/Dashboard.tsx` (`Dashboard`)
- `src/modules/dashboard/hooks/useDashboardOverview.ts` (`useDashboardOverview`)
- `src/modules/dashboard/utils/dashboardOverview.ts` (`DASHBOARD_POLL_INTERVAL_MS`, `computeLiveStatusRows`, `buildActivityFeed`)
- `src/modules/dashboard/utils/navGating.ts` (`isNavItemVisible`)

## Dependencies and Relationships

Dashboard data comes from [Events](../07-features/events.md), [Reservations](../07-features/reservations.md), and floor maps; the "recent activity" section derives from reservations and does not read [Activity Logs](../07-features/activity-logs.md). Its shell is [Shared App Shell](../07-features/shared-app-shell.md). External reference is [Pages: Dashboard](../../pages/dashboard.md).

## Important Considerations

- `dashboard.view` is a frontend capability; Firestore read rules are org-scoped and do not enforce it.
- `DASHBOARD_POLL_INTERVAL_MS` is 30,000; there is no `onSnapshot` subscription.
- `activityLogs.view` gates a reservation-derived feed (built from reservations, tables, and guest names), not an audit viewer; no dashboard query reads `activity_logs`.
- `LiveOperationsFeedHeader` exists, but the `operations_feed` collection is Planned (indexes only).
- Seeded Staff roles have `activityLogs.view: true` without a pinning test.

## Related Documentation

- [Pages: Dashboard](../../pages/dashboard.md)
- [Activity Logs](../07-features/activity-logs.md)
- [Data Lifecycle](../05-data-model/data-lifecycle.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Dashboard composition, aggregation, polling, and gates.
> **Verified against:** `src/modules/dashboard/pages/Dashboard.tsx` (`Dashboard`), `src/modules/dashboard/utils/dashboardOverview.ts` (`DASHBOARD_POLL_INTERVAL_MS`)
> **Not covered / gaps:** `operations_feed` viewer is Planned.
