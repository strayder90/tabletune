# Feature: LIVE STATUS Card (Dashboard)

> Last verified: 2026-08-14

## Purpose

A compact six-row operations snapshot for the currently active event, rendered as a dashboard card in the
**r1c2 grid slot** (right of the metrics grid at `lg+`). Gives floor staff an at-a-glance read of live event
pressure: reservation load, table utilization, VIP inventory, walk-ins, and waiting list — all derived from data
already present in the `useDashboardOverview` result. No new network queries, no schema changes (the direct
reservation subscription dedupes via the overview chain's shared query key).

**Route:** renders inside `/dashboard` (grid child of `dashboard-active-grid`, 3rd DOM child (2nd *rendered* — the
mobile feed heading `dashboard-feed-header-mobile` is `display:none` at `sm+` and occupies no grid cell) →
auto-places at r1c2, stretched beside the metrics grid)
**User:** all venue staff monitoring the active event on the Dashboard
**Gate:** rendered only when `hasActiveEvent` is true (same gate as the metrics grid, Recent Activity card, and
Floor Preview)

## Data Flow

### Inputs (from the `useDashboardOverview` result + one deduped direct reservation subscription — no new network queries)

> **Note on `reservations`:** `useDashboardOverview` does not expose raw reservations, so the Dashboard page
> subscribes to `useReservationsByEvent(activeEvent.id, {refetchInterval: 30_000})` directly — **the same query key
> the overview chain already uses** (`reservationKeys.byEvent`), so TanStack dedupes the cache and no extra network
> traffic is added. All six rows are derived in the pure util `computeLiveStatusRows` (`dashboardOverview.ts`),
> `useMemo`-cached on `[activeEvent, tables, statusMap, reservationsData, floorMap]` in `pages/Dashboard.tsx` — `floorMap` is a
> dependency because its `canvasWidth`/`canvasHeight` drive the on-floor-map filter for the Tables Occupied and VIP rows.

| Input             | Source                                            | Used by rows                       |
|--------------------|---------------------------------------------------|-------------------------------------|
| `activeEvent`      | `selectActiveEvent` over `useEventsByVenue`       | Current Event                      |
| `reservations`     | `useReservationsByEvent(activeEvent.id, {refetchInterval: 30_000})` — all statuses | Arrived Reservations, Walk-ins, Waiting List |
| `tables`           | `useTablesByFloorMap(floorMapId, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS})` | Tables Occupied, VIP Tables Occupied |
| `statusMap`        | `useTableStatusMap(reservations)` (reservation-derived, upgrade-only precedence) | Tables Occupied, VIP Tables Occupied |

Refresh cadence inherited from the overview chain: **every** overview input polls at `DASHBOARD_POLL_INTERVAL_MS`
(30_000) — events, the floor map (both the direct `floorMapSnapshotId` path and the legacy original-map path),
tables, and reservations. "Live" is up to 30s stale, matching the existing metrics cards. The legacy
`useEventFloorMap` snapshot query is **not** polled — it reads an immutable, guaranteed-miss snapshot (legacy path).

## Row Semantics + Exact Derivation Formulas

Let `ACTIVE = ['pending','confirmed','arrived','checked_in','waiting']`
(`ACTIVE_RESERVATION_STATUSES`, `src/modules/dashboard/utils/dashboardOverview.ts:14`),
`BOOKED = ['reserved','occupied']`, and `status(id) = statusMap[id] ?? 'free'`.

| Row                     | Display      | Derivation formula (over the overview inputs)                                                                                      |
|-------------------------|--------------|-------------------------------------------------------------------------------------------------------------------------------------|
| **Current Event**       | event name  | `activeEvent.name`                                                                                                                  |
| **Arrived Reservations** | `n / total` + blue bar | `n = reservations.filter(r => r.status === 'checked_in').length` — checked-in count only (`arrived` NOT included) |
|                         |              | `total = reservations.length` — ALL event reservations, every status incl. `cancelled`/`no_show`/`waiting`/`completed`, no `tableId` filter (denominator decision below) |
|                         |              | bar `= clamp(round(n / total * 100), 0, 100)`; row renders `—` when `total === 0`                                                 |
| **Walk-ins**            | count        | `reservations.filter(r => r.tag === 'Walk-in' && ACTIVE.includes(r.status)).length`                                                 |
| **Waiting List**        | count        | `reservations.filter(r => r.status === 'waiting').length` — exact pattern of `useReservationsPage` stats `waitList` (`useReservationsPage.ts:223`) |
| **VIP Tables Occupied** | `b / v`      | `v = getOnFloorMapTables(tables, canvasWidth, canvasHeight).filter(t => t.shape === 'vip_booth').length`; `b = getOnFloorMapTables(tables, canvasWidth, canvasHeight).filter(t => t.shape === 'vip_booth' && BOOKED.includes(status(t.id))).length` — booked = `reserved` OR `occupied`; no progress bar |
| **Tables Occupied**     | `b / total` + orange bar | `b = getOnFloorMapTables(tables, canvasWidth, canvasHeight).filter(t => status(t.id) === 'occupied').length` — **strict** `occupied` only, `reserved` NOT counted, and the numerator is computed over the **same canvas-visible set** as the denominator (`dashboardOverview.ts` filters `canvasTables` before counting); `total = getOnFloorMapTables(tables, canvasWidth, canvasHeight).length` — **tables on the canvas** only (positioned AND whose box intersects `[0,canvasWidth]×[0,canvasHeight]`; excludes unplaced/null-position ghost tables AND positioned-but-off-canvas tables the floor page clips); bar `= clamp(round(b / total * 100), 0, 100)` |

Bar colors: blue = `primary` accent (Arrived Reservations), orange = warning accent (Tables Occupied) — consistent
with the status color scheme used on the floor preview (reserved = blue stroke, occupied = orange stroke).

**Canonical row order:** Current Event → Arrived Reservations → Walk-ins → Waiting List → VIP Tables Occupied →
Tables Occupied.

## Denominator Decision (Arrived Reservations row)

**Chosen: ALL event reservations** (`reservations.length` — every status, no `tableId` filter).

Candidates evaluated:

| Candidate                        | Verdict | Rationale                                                                                              |
|----------------------------------|---------|---------------------------------------------------------------------------------------------------------|
| (a) ALL event reservations       | ✅ **chosen** | Same unit as the numerator (reservations); answers "share of the event's total reservation load is checked in"; independent of the floor map — an unassigned reservation still counts |
| (b) ACTIVE reservations only     | ❌ rejected | Denominator would shrink as reservations complete/cancel, inflating the share without any real change; the row reads progress against the **full** event load, not the active subset |
| (c) Floor-map seating capacity (sum of `table.capacity`) | ❌ rejected | Mixed units — numerator counts reservation *parties*, capacity counts *individual guests* (a party of 4 vs a party of 1 both count as 1 reservation); capacity says nothing about reservation volume |
| (d) `tables.length`              | ❌ rejected | Already used by the Tables Occupied row; conflates tables with reservation load and ignores unassigned reservations |
| (e) `event.capacity?.max`        | ❌ rejected | Optional Event field (`capacity?: {min?, max?}`, `firestore.ts:210`); service defaults it to `null` (`events.ts:102`); form fields optional — may be undefined for most events. Sparse, static, admin-entered. |

The example `40 / 150` = 40 checked-in reservations of 150 total reservations for the event. The numerator is the
strict `checked_in` subset — `arrived` (seated but not yet checked in) is intentionally **not** counted.

**Unit consistency (documented):** numerator and denominator are the same unit — reservations. The denominator
includes `cancelled`/`no_show`/`waiting`/`completed` reservations, so the share reflects progress against the full
event load, not just the live subset.

**Fallback behavior:** when there are zero reservations (`reservations.length === 0`) the row renders `—` (no
progress bar), never divides by zero. `event.capacity?.max` is **not** used as a fallback — keeping the derivation
single-source (MVP-first, no speculative branches).

## Semantics Verdicts

### Tables Occupied = `occupied`-only (strict)

**Confirmed: strict `occupied` set** (`statusMap[id] === 'occupied'`); `reserved` tables are **not** counted.

- The LIVE card is an **instantaneous current-state snapshot**: a `reserved` table is not yet seated, so it is not
  "occupied" right now. Counting it would overstate what is physically in use this instant.
- **Intentional metrics divergence (designed, not a bug):** this row uses a **different set** than the Average
     Occupancy metric (`dashboardOverview.ts:83-85`), which counts the `BOOKED` (`reserved`+`occupied`) set. The LIVE
  card answers "what is occupied right now"; the metric cards answer "aggregate load over the event" (the Reservations
  metric uses `ACTIVE`, Average Occupancy uses `BOOKED`). The same split applies to the LIVE Arrived Reservations
  row (`checked_in`-only vs the metric card's `ACTIVE` count).
- **VIP Tables Occupied** is the exception — it counts the `BOOKED` set directly (see below), mirroring the VIP
  Tables metric card's count exactly (no complement math).

### VIP Tables Occupied = booked VIP / total VIP

**Confirmed.** "Occupied" = VIP booths currently booked. `vip_booth` shape + `statusMap`; free tables default via
`statusMap[id] ?? 'free'`, booked = `BOOKED` (`reserved` OR `occupied`) status. The numerator is the exact `BOOKED`
subset — the same count the VIP Tables metric card shows. Edge: `v === 0` (no VIP booths) → render `—`, no division.

### Walk-in double-count — keep (scoped to checked-in)

A walk-in is a **tag** (`ReservationTag` includes `'Walk-in'`, `firestore.ts:194`), not a status. A walk-in
reservation that is `checked_in` appears in **both** the Arrived Reservations numerator and the Walk-ins row. **This is
acceptable and expected** — the rows answer different questions (checked-in count vs tag breakdown). The LIVE
Arrived Reservations numerator is deliberately **not** the same set as the Reservations metric card (which counts all
active statuses): the LIVE row answers "how many of the event's reservations are checked in right now", the metric
card answers "aggregate active load". Divergence is designed. This is category overlap, not data duplication.

**Walk-ins row filter:** counts `tag === 'Walk-in'` **∩ active status** (not all walk-in-tagged docs, including
cancelled/no-show) — the card is a live-state snapshot, and a cancelled walk-in is not a current walk-in. Walk-ins
with a non-`checked_in` active status still appear in the Walk-ins row but **not** in the Arrived Reservations numerator.

## Business Rules

1. **Gate:** card renders only when `hasActiveEvent` (`activeEvent !== null`); hidden with the other active-event
   sections otherwise
2. **Placement:** 3rd DOM child (2nd rendered) of `dashboard-active-grid`; auto-places at r1c2 at `lg+` (row-major
   sparse, per the existing grid comment in `Dashboard.tsx`); the 2nd DOM child, the mobile-only feed heading, is
   `display:none` at `sm+`. Wrapper has `alignSelf: 'stretch'`; stacks after the metrics grid in DOM order below `lg`
3. **Zero denominators:** `reservations.length === 0` or `getOnFloorMapTables(tables, canvasWidth, canvasHeight).length === 0` or `v === 0` → render `—` (no
   progress bar), never divide by zero
4. **Bar clamping:** `clamp(numerator / denominator * 100, 0, 100)` — the checked-in numerator is a strict subset
   of all reservations and `occupied` ⊆ tables on the canvas (both numerator and denominator of the Tables Occupied row
   derive from `getOnFloorMapTables`), so ratios naturally stay ≤ 100%; clamp is a defensive guard, raw
   counts still shown
5. **Intentional divergence (designed):** the LIVE Arrived Reservations numerator (`checked_in`) and Tables Occupied
   (`occupied`-only) deliberately use **different sets** than `computeDashboardMetrics` (Reservations metric =
   `ACTIVE`; Average Occupancy = `BOOKED`). The LIVE card is an instantaneous current-state snapshot; the metric
   cards measure aggregate load. VIP Tables Occupied is the one row that directly mirrors `computeDashboardMetrics`:
   it counts the same `BOOKED` (`reserved`/`occupied`) set and `statusMap[id] ?? 'free'` defaults as the VIP Tables
   metric card.
6. **No new data, opt-in polling only:** every row derives from the existing `useDashboardOverview` result plus a
   direct `useReservationsByEvent` subscription in `Dashboard.tsx` that reuses the overview chain's query key
   (deduped — no new network queries or schema changes). The shared hooks (`useEventsByVenue`, `useFloorMap`,
   `useTablesByFloorMap`) gained an additive, backward-compatible `options?: {refetchInterval?: number}` param
   (mirroring `useReservationsByEvent`); `useDashboardOverview` threads `DASHBOARD_POLL_INTERVAL_MS` (30_000) through
   the live sources. Polling is opt-in per call site — no existing consumer is affected

## Assumptions

- Arrived Reservations denominator = ALL event reservations (every status incl. `cancelled`/`no_show`/`waiting`/`completed`,
  no `tableId` filter) — reservation changes re-derive the row
- Tables Occupied denominator = tables on the canvas from the live floor map (positioned within the canvas bounds —
  `positionX`/`positionY` non-null AND the table's box intersects `[0,canvasWidth]×[0,canvasHeight]`; unplaced ghost
  tables and positioned-but-off-canvas tables are excluded), matching the floor preview's rendered set; a floor-map
  change re-derives all table rows
- Arrived Reservations numerator counts `checked_in` only — `arrived` (seated, not yet checked in) is excluded by design
- `cancelled`/`no_show` reservations stay in the denominator (full event load) but never in the checked-in numerator
- "Tables Occupied" = strict `occupied` only; `reserved` is not counted (instantaneous state, not aggregate load)
- "VIP Tables Occupied" = canvas-visible `vip_booth` tables in `reserved`/`occupied` status over the canvas-visible
  `vip_booth` total; renders `—` (no progress bar) when there are no VIP booths
- Walk-ins row counts active walk-ins only
- 30s polling staleness acceptable, consistent with existing metrics

## Edge Cases

- **No active event:** card hidden (activation banner + empty state shown instead)
- **No reservations:** Arrived Reservations row renders `—` (zero denominator, no division)
- **No tables / no floor map:** Tables Occupied `—`, VIP `—`; bars hidden (Arrived Reservations row unaffected — its
  denominator is reservations, not tables)
- **Numerator > denominator:** impossible by construction (`checked_in` ⊆ all reservations, `occupied` ⊆ tables on the
  canvas); bar clamp retained as a defensive guard; counts display raw
- **Walk-in cancelled/no-show:** excluded from Walk-ins row (active-only) and from Arrived Reservations numerator (not
  `checked_in`)
- **Waiting-only reservations:** count in Waiting List row, mark tables `reserved`, and stay **out** of the
  Arrived Reservations numerator (not `checked_in`) — expected live-state behavior
- **Mobile (<lg):** single column; card stacks in DOM order (after the metrics grid), full width

## Dependencies

| Type       | File                                                      | Purpose                                              |
|-----------|-----------------------------------------------------------|------------------------------------------------------|
| Hook       | `hooks/useDashboardOverview.ts`                           | Sole data source (activeEvent, tables, statusMap); threads `DASHBOARD_POLL_INTERVAL_MS` through live sources |
| Hook       | `@/hooks/events.hooks` (`useEventsByVenue`)               | Events source; polled via `{refetchInterval: DASHBOARD_POLL_INTERVAL_MS}` |
| Hook       | `@/hooks/floorMaps.hooks` (`useFloorMap`)                 | Floor map source (direct snapshot + legacy original-map paths); polled via `{refetchInterval: DASHBOARD_POLL_INTERVAL_MS}` |
| Hook       | `@/hooks/tables.hooks` (`useTablesByFloorMap`)            | Tables source; polled via `{refetchInterval: DASHBOARD_POLL_INTERVAL_MS}` |
| Hook       | `@/hooks/reservations.hooks` (`useReservationsByEvent`)   | Reservations subscription in `Dashboard.tsx` (same key as overview chain — deduped) |
| Utils      | `utils/dashboardOverview.ts`                              | `ACTIVE_RESERVATION_STATUSES` reuse + `computeLiveStatusRows` (row derivation) |
| Utils      | `@modules/floorEditor/utils/tableUtils`                   | `deriveTableStatusMap` semantics (via `useTableStatusMap`) |
| Types      | `@modules/dashboard/types.ts`                             | `LiveStatusRowId`, `LiveStatusRow`, `LiveStatusCardProps` |
| Page       | `pages/Dashboard.tsx`                                     | Grid placement (3rd DOM child / 2nd rendered → r1c2, fully auto, no gridColumn, alignSelf stretch) |
| Component  | `components/LiveStatusCard.tsx` (new)                     | The card itself                                       |
