# Dashboard Data Contract (Live Feed)

> Last verified: 2026-12-26

> Source of truth: `src/modules/dashboard/` (pages, hooks, utils, components) + `src/hooks/*.hooks.ts`. The dashboard is the live operations view: 4 metric cards, a 6-row LIVE STATUS card, a read-only floor preview, and a recent-activity feed, all live.

## Live data

- Events (`useCurrentEvents`: those that started in the last three days or start later, without drafts), floor maps (`useFloorMap`, both paths), reservations (`useReservationsByEvent`) and tables (`useTablesByFloorMap`) are live through `useLiveQuery`: a change by anybody shows at once. Guest names come with the bookings (`guestName`, through `useBookingGuests`); a profile is read only for a booking without a name.
- The legacy `eventFloorMaps` query (`useEventFloorMap`) is not live: a snapshot never changes.
- `Dashboard.tsx` calls `useReservationsByEvent` itself too. Both share one listener.
- `DASHBOARD_TICK_MS = 30_000` (`src/modules/dashboard/utils/dashboardOverview.ts`) only redraws relative times, such as "5m ago". It reads nothing.

## When something is not known

- `useDashboardOverview` returns `unknown: {bookings, tables}` and `retry`. A read that failed is unknown, never empty: its numbers are a dash (`hideUnknown`), there is no floor preview without the tables' bookings, and no feed without the bookings.
- The restaurant side does the same when the events or the bookings of tonight's event are missing. Its own bookings and guests stay on the screen.

## Layout Grid (Dashboard.tsx)

- Metrics grid (`dashboard-metrics-grid`): `gridTemplateColumns: 'repeat(2, minmax(0, 1fr))'` at **ALL** breakpoints (2×2).
- Active grid (`dashboard-active-grid`): `xs: '1fr'` / `lg: 'minmax(0, 2fr) minmax(0, 1fr)'`.
  - 1st DOM child — r1c1: metrics grid (`alignSelf: 'stretch'`)
  - 2nd DOM child: mobile feed heading (`dashboard-feed-header-mobile`, `display: {xs: 'block', sm: 'none'}`, NO
    `gridColumn`, `minWidth: 0`) — at `sm+` it is `display: none`, generates no box, and CSS auto-placement skips it,
    so the four rendered children place exactly as before; at `xs` it stacks between the metrics grid and LIVE STATUS
  - 3rd DOM child (2nd *rendered*) — r1c2: LIVE STATUS (`alignSelf: 'stretch'`, auto-placed)
  - 4th DOM child — r2c1: floor preview (`gridColumn: '1'`, explicit)
  - 5th DOM child (4th *rendered*) — r2c2: Recent Activity (auto-placed, `alignSelf: 'stretch'`)

## LIVE STATUS Rows (`computeLiveStatusRows`)

| id                      | Label                | Value                                                                           | Progress              |
|-------------------------|----------------------|---------------------------------------------------------------------------------|-----------------------|
| `current-event`         | Current Event        | active event name                                                               | —                     |
| `arrived-reservations`  | Arrived Reservations | checked-in count / **ALL** event reservations (every status, no tableId filter) | ratio (clamped 0–100) |
| `walk-ins`              | Walk-ins             | reservations with `tag === 'Walk-in'` ∩ active statuses                         | —                     |
| `waiting-list`          | Waiting List         | reservations with `status === 'waiting'`                                        | —                     |
| `vip-occupied`          | VIP Tables Occupied  | on-floor-map `vip_booth` count with `'reserved'`/`'occupied'` status / on-floor-map `vip_booth` total | — |
| `tables-occupied`       | Tables Occupied      | **strict** `'occupied'` only / on-floor-map table count                         | ratio (clamped 0–100) |

- Zero denominators render `—` (no progress value). Ratios clamp 0–100.
- Returns `[]` when there is no active event (`selectCurrentEvent` in `src/utils/operations.ts`: the confirmed event that runs now, otherwise the next one).

## On-Floor-Map Table Filter

`getOnFloorMapTables(tables, canvasWidth, canvasHeight)` in `src/modules/floorEditor/utils/tableUtils.ts`:

- Positioned only: `positionX !== null && positionY !== null` (ghost/unplaced tables excluded).
- AND the table's AABB box intersects the canvas rectangle `[0, canvasWidth] × [0, canvasHeight]`.
- Round tables are **center-anchored** (Konva Circle at x/y = center); all other shapes top-left anchored.
- Canvas dims ≤ 0 (unknown) → falls back to positioned-only.
- Rotation ignored (matches editor `clampToRoomBounds`).
- Used as the denominator for Tables Occupied + VIP + Average Occupancy, and by `EventFloorPreview` + `EventAllTablesPage` stats — keeps every count in sync with what the canvas renders.

## Activity Feed (`buildActivityFeed`)

- `ACTIVITY_FEED_LIMIT = 50` — feed capped at 50 items.
- `ACTIVITY_ASSIGNED_DELTA_MS = 300_000` — confirmed reservation whose table was assigned later (Δ(updatedAt − createdAt) > 300s) flips from "Reservation created" to "Table assigned".
- `classifyActivity` matrix (`DashboardActivityTone = 'checkedIn' | 'confirmed' | 'waiting' | 'muted'` — replaces the removed `DashboardActivitySeverity`):

| status                                  | title / statusLabel                  | tone      |
|-----------------------------------------|--------------------------------------|-----------|
| `checked_in`                            | 'Reservation arrived' / 'Checked in' | checkedIn |
| `confirmed` + tableId + Δ ≤ 300s        | 'Reservation created' / 'Confirmed'  | confirmed |
| `confirmed` + Δ > 300s (assigned later) | 'Table assigned' / 'Confirmed'       | confirmed |
| `confirmed` + null tableId              | 'Reservation created' / 'Confirmed'  | confirmed |
| `waiting`                               | 'Waiting for table' / 'Waiting'      | waiting   |
| `pending`                               | 'New reservation' / 'Pending'        | confirmed |
| `arrived`                               | 'Arrived' / 'Arrived'                | checkedIn |
| `cancelled` / `no_show` / `completed`   | label / label (muted)                | muted     |
| unknown                                 | humanized status                     | muted     |

- `isTableAssignedLater(reservation)` — `tableId !== null && Δ > ACTIVITY_ASSIGNED_DELTA_MS`. Shared by `classifyActivity` and `getActivityTime` so headline and timestamp derive from the same rule.
- `getActivityTime(reservation)` — state-change statuses (`checked_in`, `waiting`, `arrived`) and confirmed-with-later-assignment use `updatedAt`; everything else uses `createdAt`.
- Feed sorted newest-first by activity time, tie-broken by `updatedAt`, capped at 50.
- **Business rule: one feed row per reservation (current state)** — the feed is built from the reservations array, never duplicated per status change. **All statuses appear, including terminal ones (muted).**

## RecentActivityCard / ActivityRow

- `PAGE_SIZE = 6` (`RecentActivityCard.tsx`).
- Render-time clamp: `safePage = Math.min(page, totalPages)` (no effect — avoids empty-state flash when the feed shrinks across a page boundary).
- Pagination hidden when `totalPages <= 1` (≤ 6 items).
- Header: 'RECENT ACTIVITY' + 'Latest updates from today'. Header divider: `Divider` (`borderColor: 'borderPrimary'`, `mb: 2` — 16px) under the header, rendered in both content states. Empty state: 'No recent activity'.
- `ActivityRow` 3-line layout:
  1. guestName (primary, weight 600)
  2. statusLabel (own line, weight 500)
  3. caption `{tableLabel ?? 'No table assigned'} • {N} guests • {title}` — `error.main` (red) when table is unassigned
- Per-row divider: `borderBottom: 1px solid borderPrimary` (every row carries its own divider so the last row before pagination is separated).
- `TONE_CONFIG` icons + rgba tints: checkedIn = CheckCircleOutlined + `rgba(245,158,11,.12)`; confirmed = EventNoteOutlined + `rgba(59,130,246,.12)`; waiting = ScheduleOutlined + `rgba(139,92,246,.12)`; muted = HistoryOutlined + `rgba(148,163,184,.12)`.

## Guests

- `useBookingGuests(orgId, reservations)` reads only the guests of the event's reservations.
- `guestLookup` = `Map<guestId, "firstName lastName">` built in `useDashboardOverview`.
- **Guests loading/error are deliberately EXCLUDED** from the returned `isLoading`/`isError` — a slow/failed guest fetch must never block or error the dashboard shell; missing profiles degrade to guestName `'Unknown'`.
- A changed guest name is not live: other devices see it after the next read. **Phase-5 idea:** embed `guestName` on the reservation document at write time.

## Walk-in

- Walk-in chip **removed from the UI**. The `isWalkIn` field (`reservation.tag === 'Walk-in'`) is **retained** in `DashboardActivityItem` + `buildActivityFeed` for future use. LIVE STATUS still counts walk-ins (`tag === 'Walk-in'` ∩ active statuses).
