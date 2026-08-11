# Feature: Recent Activity Card (Dashboard)

> Last verified: 2026-08-11

## Purpose

A paginated feed of the active event's latest reservation activity, rendered as a dashboard card in the **r2c2 grid
slot** (right column, below the LIVE STATUS card at `lg+`). Gives floor staff a readable, color-coded timeline of
what is happening right now: check-ins, new/assigned reservations, waiting parties, arrivals, and terminal states —
each with the guest's name, party size, and table. Derived entirely from live Firestore data already present in the
`useDashboardOverview` result (reservations + tables) plus a polled guest-profile lookup for display names. No new
schema, no snapshot history — it is an inference over the reservation documents' current state.

**Route:** renders inside `/dashboard` (grid child of `dashboard-active-grid`, 5th DOM child — the 2nd DOM child is
the `display:none` mobile feed heading, which occupies no grid cell — → auto-places at r2c2,
stretched beside the floor preview)
**User:** all venue staff monitoring the active event on the Dashboard
**Gate:** rendered only when `hasActiveEvent` is true (same gate as the metrics grid, LIVE STATUS card, and Floor
Preview)

## Data Flow

### Inputs (from the `useDashboardOverview` result — no extra dashboard-level queries)

| Input            | Source                                                                                        | Used by                              |
|-------------------|-----------------------------------------------------------------------------------------------|--------------------------------------|
| `reservations`    | `useReservationsByEvent(activeEvent.id, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS})`       | Feed rows, classification, timestamps |
| `tables`          | `useTablesByFloorMap(floorMapId, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS})`              | `tableLabel` resolution              |
| `guestLookup`     | `useGuestsByOrganization(activeEvent.organizationId, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS})` → `Map<guestId, "firstName lastName">` (memoized) | `guestName` resolution |

- **Polling:** all three sources poll at `DASHBOARD_POLL_INTERVAL_MS` (30_000), consistent with the rest of the
  overview chain. "Live" is up to 30s stale.
- **Guest query isolation:** `guestsQuery.isLoading` / `guestsQuery.isError` are deliberately **NOT** OR-ed into the
  overview's `isLoading` / `isError`. A slow or failed guest fetch must never block (or error) the dashboard shell —
  missing profiles simply degrade to the `"Unknown"` fallback in feed rows.
- **`useGuestsByOrganization` signature:** gained an additive, backward-compatible `options?: {refetchInterval?: number}`
  param (mirroring the other overview hooks). Polling is opt-in per call site — no existing consumer is affected.
- Feed rows are derived in the pure utils `classifyActivity` / `getActivityTime` / `buildActivityFeed`
  (`dashboardOverview.ts`), `useMemo`-cached on `[reservations, tables, guestLookup]` in `useDashboardOverview`.

## Classification Matrix

`classifyActivity(reservation)` maps each reservation status to a human-readable headline. Exactly as implemented in
`src/modules/dashboard/utils/dashboardOverview.ts`:

| Reservation status           | Title                | Status label | Tone      | Accent                                                          |
|------------------------------|----------------------|--------------|-----------|-----------------------------------------------------------------|
| `checked_in`                 | "Reservation arrived" | "Checked in" | checkedIn | orange `ACCENT_ORANGE` `#F59E0B`                              |
| `confirmed` + `tableId` + Δ(updatedAt−createdAt) ≤ 5 min | "Reservation created" | "Confirmed" | confirmed | blue `ACCENT_BLUE` `#3B82F6`                                     |
| `confirmed` + `tableId` + Δ > 5 min                     | "Table assigned"     | "Confirmed" | confirmed | blue `ACCENT_BLUE` `#3B82F6`                                     |
| `confirmed` + `tableId` null (unassigned)               | "Reservation created" | "Confirmed" | confirmed | blue `ACCENT_BLUE` `#3B82F6`                                     |
| `waiting`                    | "Waiting for table"  | "Waiting"    | waiting   | purple `ACCENT_PURPLE` `#8B5CF6`                                 |
| `pending`                    | "New reservation"    | "Pending"    | confirmed  | blue `ACCENT_BLUE` `#3B82F6`                                     |
| `arrived`                    | "Arrived"            | "Arrived"    | checkedIn  | orange `ACCENT_ORANGE` `#F59E0B`                                 |
| `cancelled` / `no_show` / `completed` | `RESERVATION_STATUS_LABELS[status]` ("Cancelled" / "No show" / "Completed") | same | muted | neutral slate (`textMuted`) — **not** spec accent colors |
| unknown status               | humanized (`snake_case` → "Snake Case") | same | muted | neutral slate (`textMuted`) |

- **Walk-in flag:** `reservation.tag === 'Walk-in'` → `isWalkIn: true`. The field remains on `DashboardActivityItem`
  and is still set by `buildActivityFeed`, but the "Walk-in" `Chip` is **no longer rendered** in the row UI.
  Independent of tone and status classification (a walk-in is a tag, not a status).
- **`DashboardActivitySeverity` is DELETED** — the old high/medium/low severity model no longer exists; the feed
  uses the four tone values above.

## Timestamp Rule

`getActivityTime(reservation)` selects the timestamp that best represents *when the activity happened*:

| Status                                        | Time used       |
|-----------------------------------------------|-----------------|
| `checked_in` / `waiting` / `arrived`          | `updatedAt` (state change) |
| `confirmed` + table assigned later (Δ > 5 min) | `updatedAt` (assignment)   |
| `confirmed` (assigned at creation / unassigned), `pending`, terminal + unknown statuses | `createdAt` |

`time` is **required** on every `DashboardActivityItem` (unlike the old optional timestamp). `formatRelativeTime`
renders `just now` / `Xm ago` / `Xh ago` / `Xd ago`; unparseable input renders no time label.

## Sorting, Cap & Pagination

- **Sort:** newest-first by the status-derived activity time (rule above); ties broken by `updatedAt` desc.
- **Cap:** `ACTIVITY_FEED_LIMIT = 50` (was 8) — the feed holds the newest 50 reservation documents; one row per
  reservation (current state only), never duplicates.
- **Pagination:** `RecentActivityCard` slices the feed at `PAGE_SIZE = 6` per page. MUI `Pagination`
  (`size='small'`, `shape='rounded'`, `aria-label='Activity pagination'`) renders **only when the feed exceeds 6
  items** (`totalPages > 1`). The active page clamps to the valid range when the feed shrinks (e.g. a 30s poll
  returns fewer items) via a render-time clamp — `safePage = Math.min(page, totalPages)`, no effect — so rows
  render immediately instead of flashing the empty state for one frame on the stale page.

## Row Anatomy & Tone Accents

Each row (`ActivityRow`) is a `role='listitem'` horizontal stack:

- **Left:** 32×32 rounded-square (`borderRadius: 1.5`) tinted icon container (`aria-hidden`) — tone-specific icon at
  18px over a `0.12` alpha tinted background:
  - checkedIn → `CheckCircleOutlined` (orange)
  - confirmed → `EventNoteOutlined` (blue)
  - waiting → `ScheduleOutlined` (purple)
  - muted → `HistoryOutlined` (neutral `textMuted`)
- **Middle (content `Stack`, `spacing: 0.5`):**
  - **Line 1 (primary):** guest name (`body2`, semibold, `text.primary`, ellipsis-truncated)
  - **Line 2:** status label on its own line (`body2`, weight 500, `text.primary`)
  - **Line 3 (detail):** `caption` in `text.secondary`, ellipsis-truncated:
    `{tableLabel} • {guestsCount} guests • {title}` — when `tableLabel` is null the segment renders **"No table
    assigned" in `error.main` red** (no table → "Table X • N guests • Title" with the red accent on the table segment)
- **Right:** `AccessTimeOutlined` (15px, `text.disabled`) + relative-time `caption` (`text.secondary`); absent when
  `formatRelativeTime` cannot parse the timestamp
- **Divider under every row:** each row `Stack` carries `borderBottom: '1px solid'` + `borderColor: 'borderPrimary'`
  (theme token `#313949` — the same divider token as `LiveStatusCard`'s list rows) with `pb: 1.25`, so even the last
  row before the pagination control is separated
- **List semantics:** `role='list'` on the rows stack, `role='listitem'` per row
- **Empty feed:** centered "No recent activity" placeholder (`body2`, `text.disabled`, `py: 3`)

**Header copy:** title "RECENT ACTIVITY" (`subtitle1`, semibold, `letterSpacing: '0.5px'`) + subtitle "Latest
updates from today" (`body2`, `text.secondary`). A `Divider` (`borderColor: 'borderPrimary'`, `mb: 2` — 16px) sits
under the header, rendered in both content states (rows and the empty placeholder).

## Fallbacks & Edge Cases

- **Missing guest profile:** `guestLookup.get(guestId) ?? 'Unknown'` — feed never blocks on guest data
- **Missing / stale table reference:** `tableLabel: null` → "No table assigned" (red accent); still rendered normally
- **Unparseable timestamp:** no relative-time label for that row (icon still renders)
- **Feed > 6 items:** pagination appears; page 1 default
- **Feed shrinks between polls:** active page clamps to the last valid page
- **No reservations:** `buildActivityFeed` returns `[]` → empty state "No recent activity"
- **Unknown reservation status:** humanized title, muted tone (defensive default)

## Known Limitations

1. **Table Changed (Free/Reserved/Occupied) activity type is DEFERRED to Phase 5.** The reservations snapshot has
   no change history, and `activity_logs` has no runtime writers yet. The real fix: wire `logActivity()` into
   reservation mutation `onSuccess` callbacks and have the feed read `activity_logs` (true event history). Until
   then the feed cannot show table status-change events.
2. **The 5-minute delta heuristic is inference, not truth.** A `confirmed` reservation with an assigned table whose
   `Δ(updatedAt − createdAt)` exceeds `ACTIVITY_ASSIGNED_DELTA_MS` (300_000) is labeled "Table assigned"; slow
   creation flows may misclassify "Reservation created" vs "Table assigned".
3. **Later reservation edits bump `updatedAt`**, so the activity time for state-change statuses drifts forward with
   any subsequent edit — the displayed "Xm ago" reflects the last edit, not the original event.
4. **Live refresh (30s poll) can reshuffle paginated page content** — rows move between pages on re-sort; the page
   clamps to the valid range but the reader may see different rows after a poll.
5. **One row per reservation (current state), never duplicates** — the feed reflects the latest state of the newest
   50 reservations, not a sequence of events.

## Dependencies

| Type       | File                                                        | Purpose                                                    |
|------------|-------------------------------------------------------------|------------------------------------------------------------|
| Component  | `components/RecentActivityCard.tsx`                         | Card shell: header, pagination (6/page), empty state       |
| Component  | `components/ActivityRow.tsx` (new)                          | Tone-coded row rendering                                    |
| Hook       | `hooks/useDashboardOverview.ts`                             | Composes reservations + tables + `guestLookup`; feeds `feedItems` |
| Hook       | `@/hooks/guests.hooks.ts` (`useGuestsByOrganization`)       | Polled guest profiles → `guestLookup` (additive `options.refetchInterval`) |
| Hook       | `@/hooks/reservations.hooks.ts` (`useReservationsByEvent`)  | Polled reservation source                                   |
| Hook       | `@/hooks/tables.hooks.ts` (`useTablesByFloorMap`)           | Table label resolution                                      |
| Utils      | `utils/dashboardOverview.ts`                                | `classifyActivity`, `getActivityTime`, `buildActivityFeed`, `ACTIVITY_FEED_LIMIT`, `ACTIVITY_ASSIGNED_DELTA_MS`, `formatRelativeTime` |
| Utils      | `@utils/mui/colorTokens`                                    | `ACCENT_BLUE`, `ACCENT_ORANGE`, `ACCENT_PURPLE`             |
| Types      | `@modules/dashboard/types.ts`                               | `DashboardActivityItem`, `DashboardActivityTone`, `ActivityRowProps`, `RecentActivityCardProps` |
| Package    | `@mui/icons-material`                                       | `CheckCircleOutlined`, `EventNoteOutlined`, `ScheduleOutlined`, `HistoryOutlined`, `AccessTimeOutlined` |

## Test Coverage

- `__tests__/utils/dashboardOverview.test.ts` — `classifyActivity` (every status, delta heuristic, walk-in flag,
  muted terminal/unknown), `getActivityTime` (state-change vs created timestamps), `buildActivityFeed` (activity-time
  sorting, tie-break, 50-item cap, table label, `"Unknown"` guest fallback)
- `__tests__/components/ActivityRow.test.tsx` — tone icon/colors, guest name as primary line, status label on its
  own line, detail line (`table • guests • activity title`), "No table assigned" red accent, relative time
- `__tests__/components/RecentActivityCard.test.tsx` — "RECENT ACTIVITY" header + subtitle, list/listitem roles,
  6-per-page pagination, page clamp, empty "No recent activity" state, header divider (both states, `borderPrimary`
  token)
- `__tests__/hooks/useDashboardOverview.test.tsx` — guest query isolation (loading/error not surfaced) and
  `guestLookup` memoization
