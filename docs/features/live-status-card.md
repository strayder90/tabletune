# Feature: LIVE STATUS Card (Dashboard)

## Purpose

A compact six-row operations snapshot for the currently active event, rendered as a dashboard card in the
**r2c2 grid slot** (right of the Floor Preview at `lg+`). Gives floor staff an at-a-glance read of live event
pressure: reservation load, table utilization, VIP inventory, walk-ins, and waiting list — all derived from data
already present in the `useDashboardOverview` result. No new network queries, no schema changes (the direct
reservation subscription dedupes via the overview chain's shared query key).

**Route:** renders inside `/dashboard` (grid child of `dashboard-active-grid`, 4th DOM child → auto-places at r2c2)
**User:** all venue staff monitoring the active event on the Dashboard
**Gate:** rendered only when `hasActiveEvent` is true (same gate as the metrics grid, Recent Activity card, and
Floor Preview)

## Data Flow

### Inputs (from the `useDashboardOverview` result + one deduped direct reservation subscription — no new network queries)

> **Note on `reservations`:** `useDashboardOverview` does not expose raw reservations, so the Dashboard page
> subscribes to `useReservationsByEvent(activeEvent.id, {refetchInterval: 30_000})` directly — **the same query key
> the overview chain already uses** (`reservationKeys.byEvent`), so TanStack dedupes the cache and no extra network
> traffic is added. All six rows are derived in the pure util `computeLiveStatusRows` (`dashboardOverview.ts`),
> `useMemo`-cached on `[activeEvent, tables, statusMap, reservationsData]` in `pages/Dashboard.tsx`.

| Input             | Source                                            | Used by rows                       |
|--------------------|---------------------------------------------------|-------------------------------------|
| `activeEvent`      | `selectActiveEvent` over `useEventsByVenue`       | Current Event                      |
| `reservations`     | `useReservationsByEvent(activeEvent.id, {refetchInterval: 30_000})` — all statuses | Reservations, Walk-ins, Waiting List |
| `tables`           | `useTablesByFloorMap(floorMapId)`                 | Reservations (denominator), Tables Occupied, VIP Remaining |
| `statusMap`        | `useTableStatusMap(reservations)` (reservation-derived, upgrade-only precedence) | Tables Occupied, VIP Remaining |

Refresh cadence inherited from the overview chain: reservations poll every 30s; "live" is up to 30s stale, matching
the existing metrics cards.

## Row Semantics + Exact Derivation Formulas

Let `ACTIVE = ['pending','confirmed','arrived','checked_in','waiting']`
(`ACTIVE_RESERVATION_STATUSES`, `src/modules/dashboard/utils/dashboardOverview.ts:10`),
`BOOKED = ['reserved','occupied']`, and `status(id) = statusMap[id] ?? 'free'`.

| Row              | Display      | Derivation formula (over the overview inputs)                                                                                      |
|------------------|--------------|-------------------------------------------------------------------------------------------------------------------------------------|
| **Current Event** | event name  | `activeEvent.name`                                                                                                                  |
| **Reservations**  | `n / seats` + blue bar | `n = reservations.filter(r => ACTIVE.includes(r.status)).length` — **same numerator as the Reservations metric card** (includes unassigned) |
|                   |              | `seats = tables.reduce((sum, t) => sum + t.capacity, 0)` — total seats on the event floor map (denominator decision below)          |
|                   |              | bar `= clamp(round(n / seats * 100), 0, 100)`; bar hidden when `seats === 0`                                                       |
| **Tables Occupied** | `b / total` + orange bar | `b = tables.filter(t => BOOKED.includes(status(t.id))).length`; `total = tables.length`; bar `= clamp(round(b / total * 100), 0, 100)` |
| **VIP Remaining**  | `r / v`      | `v = tables.filter(t => t.shape === 'vip_booth').length`; `bookedVip = tables.filter(t => t.shape === 'vip_booth' && BOOKED.includes(status(t.id))).length`; `r = v - bookedVip` |
| **Walk-ins**       | count        | `reservations.filter(r => r.tag === 'Walk-in' && ACTIVE.includes(r.status)).length`                                                 |
| **Waiting List**   | count        | `reservations.filter(r => r.status === 'waiting').length` — exact pattern of `useReservationsPage` stats `waitList` (`useReservationsPage.ts:223`) |

Bar colors: blue = `primary` accent (Reservations), orange = warning accent (Tables Occupied) — consistent with the
status color scheme used on the floor preview (reserved = blue stroke, occupied = orange stroke).

## Denominator Decision (Reservations row)

**Chosen: sum of `table.capacity` across the event's floor-map tables (total seats).**

Candidates evaluated:

| Candidate                        | Verdict | Rationale                                                                                              |
|----------------------------------|---------|---------------------------------------------------------------------------------------------------------|
| (a) `Σ table.capacity` (seats)   | ✅ **chosen** | Live, real, always present (`Table.capacity` is a required field, `firestore.ts:43`); already in the overview result (no new query); scales with the actual floor layout the reservations are made against |
| (b) `event.capacity?.max`        | ❌ rejected | Optional Event field (`capacity?: {min?, max?}`, `firestore.ts:210`); service defaults it to `null` (`events.ts:102`); form fields optional — may be undefined for most events. Sparse, static, admin-entered. |
| (c) Venue-level capacity         | ❌ rejected | **No such concept exists** — `Venue` type has no capacity field (`firestore.ts:26-36`); `src/modules/venues` has none; no precedent anywhere in the codebase. |
| (d) `tables.length`              | ❌ rejected | Already used by Tables Occupied row; would make two rows show the same denominator and conflate tables with reservation load. |

**No existing "reservation capacity" precedent found in the codebase.** Closest analogs use `tables.length` as the
denominator (Average Occupancy, `dashboardOverview.ts:82`). The example `87 / 150` is plausible for `Σ capacity`:
25 tables × ~6 avg seats = ~150; test fixtures use per-table capacities of 2–8 with `vip_booth` defaulting to 4.

**Unit caveat (documented):** numerator counts reservation *parties*, denominator counts *seats*. The two units are
not directly comparable (a party of 4 vs a party of 1 both count as 1 reservation). Accepted as an operational
convention: "reservations vs seating capacity". If product later wants people-based load, the Expected Guests metric
already provides the people count.

**Fallback behavior:** when `tables` is empty (no floor map / zero tables) `seats === 0` → render the raw count
without a progress bar (or `—`), never divide by zero. `event.capacity?.max` is **not** used as a fallback — keeping
the derivation single-source (MVP-first, no speculative branches).

## Semantics Verdicts

### Tables Occupied = `reserved` + `occupied` (booked)

**Confirmed: booked set** (`RESERVED_OR_OCCUPIED`), not `occupied`-only.

- Matches the existing **Average Occupancy** metric (`dashboardOverview.ts:79-82`) and the **VIP Tables** metric
  (`dashboardOverview.ts:83-85`) — same `BOOKED` set. Project principle: consistency over creativity.
- A `reserved` table is not seatable — counting it as "occupied" reflects real floor pressure.
- `occupied`-only would undercount (only `arrived`/`checked_in` reservations) and make this row disagree with the
  occupancy card.
- **Label caveat:** "Tables Occupied" includes reserved-but-not-yet-seated tables. If product wants strictly
  seated guests, use `occupied`-only — but that breaks parity with Average Occupancy. Default: booked set.

### VIP Remaining = total VIP − booked VIP

**Confirmed.** "Remaining" = currently free (available) VIP booths. `vip_booth` shape + `statusMap`; free tables
default via `statusMap[id] ?? 'free'`. This is the exact complement of the existing VIP Tables metric (which counts
*booked* VIP). Edge: `v === 0` (no VIP booths) → render `0 / 0` or `—`, no division.

### Walk-in double-count — keep

A walk-in is a **tag** (`ReservationTag` includes `'Walk-in'`, `firestore.ts:194`), not a status. A walk-in
reservation with an active status (e.g. `confirmed`) appears in **both** the Reservations numerator and the Walk-ins
row. **This is acceptable and expected** — the rows answer different questions (total active load vs tag breakdown).
Keeping walk-ins in the numerator preserves consistency with the existing Reservations metric card (which counts all
active statuses, no tag filter). Excluding them would introduce a second, divergent reservation-count definition.
This is category overlap, not data duplication.

**Walk-ins row filter:** counts `tag === 'Walk-in'` **∩ active status** (not all walk-in-tagged docs, including
cancelled/no-show) — the card is a live-state snapshot, and a cancelled walk-in is not a current walk-in. This keeps
Walk-ins + other tags coherent with the Reservations row.

## Business Rules

1. **Gate:** card renders only when `hasActiveEvent` (`activeEvent !== null`); hidden with the other active-event
   sections otherwise
2. **Placement:** 4th DOM child of `dashboard-active-grid`; auto-places at r2c2 at `lg+` (row-major sparse, per the
   existing grid comment in `Dashboard.tsx`); stacks below the Floor Preview in DOM order below `lg`
3. **Zero denominators:** `seats === 0` or `tables.length === 0` or `v === 0` → hide the relevant progress bar /
   render `—`, never divide by zero
4. **Bar clamping:** `clamp(numerator / denominator * 100, 0, 100)` — unassigned reservations can push the
   Reservations count above total seats; bar caps at 100%, raw counts still shown
5. **Consistency:** Reservations numerator, Tables Occupied, and VIP Remaining reuse the exact sets and defaults
   (`ACTIVE`, `BOOKED`, `statusMap[id] ?? 'free'`) of `computeDashboardMetrics` — no divergent definitions
6. **No new data:** every row derives from the existing `useDashboardOverview` result plus a direct
   `useReservationsByEvent` subscription in `Dashboard.tsx` that reuses the overview chain's query key (deduped — no
   new network queries, schema changes, or hook modifications)

## Assumptions

- Denominators come from the live floor map (`Σ capacity`, `tables.length`) — a floor-map change re-derives all rows
- `event.capacity?.max` is intentionally unused (optional/sparse field)
- Walk-ins row counts active walk-ins only
- "Tables Occupied" = booked (reserved + occupied), matching Average Occupancy semantics
- 30s polling staleness acceptable, consistent with existing metrics

## Edge Cases

- **No active event:** card hidden (activation banner + empty state shown instead)
- **No tables / no floor map:** Reservations denominator 0, Tables Occupied `0 / 0`, VIP `0 / 0`; bars hidden
- **Numerator > denominator:** bar clamps at 100%; counts display raw
- **No reservations:** all numerators 0; bars at 0%
- **Walk-in cancelled/no-show:** excluded from Walk-ins row (active-only), excluded from Reservations numerator
- **Waiting-only reservations:** count in Waiting List row AND Reservations numerator (`waiting` ∈ ACTIVE) AND mark
  tables `reserved` — expected, matches existing feed/metrics behavior
- **Mobile (<lg):** single column; card stacks in DOM order (after Floor Preview), full width

## Dependencies

| Type       | File                                                      | Purpose                                              |
|-----------|-----------------------------------------------------------|------------------------------------------------------|
| Hook       | `hooks/useDashboardOverview.ts`                           | Sole data source (activeEvent, tables, statusMap)    |
| Hook       | `@/hooks/reservations.hooks` (`useReservationsByEvent`)   | Reservations subscription in `Dashboard.tsx` (same key as overview chain — deduped) |
| Utils      | `utils/dashboardOverview.ts`                              | `ACTIVE_RESERVATION_STATUSES` reuse + `computeLiveStatusRows` (row derivation) |
| Utils      | `@modules/floorEditor/utils/tableUtils`                   | `deriveTableStatusMap` semantics (via `useTableStatusMap`) |
| Types      | `@modules/dashboard/types.ts`                             | `LiveStatusRowId`, `LiveStatusRow`, `LiveStatusCardProps` |
| Page       | `pages/Dashboard.tsx`                                     | Grid placement (4th child → r2c2, fully auto, no gridColumn) |
| Component  | `components/LiveStatusCard.tsx` (new)                     | The card itself                                       |
