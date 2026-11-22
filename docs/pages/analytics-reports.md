# Page: Analytics & Reports

> Last verified: 2026-11-22 — new `/analytics` page, `analytics.view` capability, drawer entry, additive Guests section, full-width trend dates, an unheaded but accessible Guests region, and a venue roster that includes the active venue's active owner by UID.

## Purpose

`/analytics` is a read-only reporting page for the **active venue**. It answers five operational questions from data the
app already reads: how many reservations were created in the selected window, how the venue's active roster contributed,
which events were booked, who the top reservation owner was, and which guests booked. All figures are derived **in memory** from
the existing reservation, event, user, and org-scoped guest-profile reads — the feature adds **no Firestore collection,
index, aggregate, Cloud Function, or mock data**.

**Users:** venue managers are the intended audience and the only seeded role with the gate enabled. `venue_owner` and
`super_admin` reach it through the standard capability bypass. Hostess and Staff do not see the route or the drawer
entry by default; the flag can also be granted on a custom role document.

## Route and Access

| Concern | Value |
|---|---|
| Path | `/analytics` (exactly) |
| Guard chain | `AuthorizationGuard → DashboardGuard → PermissionGuard capability='analytics.view'` |
| Denied access | Inline "No access" state from `PermissionGuard`; no `redirectTo` |
| Navigation | Dashboard drawer → **Analytics / Reports → Analytics & Reports**. There is deliberately **no fifth `MobileBottomNav` tab**; mobile users reach it through Menu → drawer |
| Page source | `src/modules/analytics/pages/AnalyticsPage.tsx` (`AnalyticsPage`) |

The drawer entry carries the same `analytics.view` capability gate as the route, so a user is never offered a link the
guard denies. Bypass roles (`super_admin`, `venue_owner`) satisfy the gate without a stored capability flag. Seeded
defaults grant `analytics.view` to **Manager only** (`DEFAULT_ROLE_MASK_BY_KIND` in
`src/modules/permissions/constants/roleCatalog.ts`); Hostess and Staff default to `false`. See
[Permissions](permissions.md#default-role-definitions-authoritative-catalog).

`analytics.view` is a **boolean capability flag**, not a CRUD bit — it gates the route and the nav entry in-app and is
not tested by Firestore rules.

The header is exactly **"Analytics & Reports"** with the subtitle
*"Monitor reservation activity and understand your team's performance."*

## Data Flow

`useAnalyticsData` composes existing reads only: `useActiveVenue()` supplies tenant scope, then
`useReservationsByVenue(venueId, organizationId)`, `useEventsByVenue(venueId, organizationId)`,
`useUsersByOrganization(organizationId)` and `useGuestsByOrganization(organizationId)` supply the payloads.
`useAnalyticsFilters` owns the filter state and `buildAnalyticsViewModel` derives the entire view model in memory. The
page performs no writes. `useActiveVenue()` also exposes the active venue's `ownerId`, which `useAnalyticsData` passes to
the mapper; owners with empty `venueIds` are included by UID without any additional query.

Queries stay **disabled** until `venueId` and `organizationId` both resolve **and** the date range is valid;
`tenantUnresolved` distinguishes "no venue assigned" from an empty result set. Retry refetches the venue list plus all
four payload reads. The guest roster is org-scoped (`organizationId` only); `GuestProfile` has no `venueId`, so venue
scope for the guest charts comes solely from the venue-scoped reservations joined on `guestId`. Reservations and events
remain scoped to the active venue, and both guest charts consume the same already date/event-filtered reservation
set used by the rest of the report.

Date selection is applied **client-side after fetching the venue's reservations** — there is no date-range Firestore
query and no server-side aggregation. The volume of data read therefore grows with the venue's reservation history;
this is an accepted MVP limitation, not a hidden index or function.

## Page Sections

1. **Filter bar** (`analytics-filter-bar`) — date-range preset, event selector, and (for `custom`) start/end date inputs.
   It lives in the header's `tools` slot, so it is reachable without scrolling.
2. **Summary cards** (`analytics-summary-cards`) — four tiles:
   - *Total Reservations* — count of all matching reservations.
   - *Active Team Members* — distinct active org users assigned to the active venue, plus its owner matched by UID.
   - *Average per Day* — `total ÷ dayCount`, rendered to one decimal; `0.0` when the count is zero on a valid range and
     `—` only when `dayCount === 0`.
   - *Top Creator* — highest-count roster member with count and share; `—` when no roster member owns a matching
     reservation. The visible label is intentionally unchanged from the earlier creator-based metric, even though the
     count now credits the reservation's `reservedBy` owner. The share is already a percentage (0–100) and is rendered
     to one decimal with `%` (e.g. `12.5%`).
3. **Charts** — *Reservations Trend* (zero-filled line chart, one point per day in the range), *Users*
   (`analytics-staff-chart`, horizontal bar chart; always lists every active user assigned to the current venue plus
   its active owner matched by UID, including members with 0 matching reservations, and keeps an `Unknown` bucket for
   reservation owners outside the roster), and *Events* (bar chart; only events with at least one matching reservation). Each empty
   series shows "No chart data for the selected filters." instead of an empty axis. Trend x-axis labels always show complete `YYYY-MM-DD` values — including the
   rightmost date — with no ellipsis: the chart reserves right-hand space and caps visible labels at 3 (mobile),
   6 (tablet) or 12 (desktop), preserving the first and last dates.
4. **Team performance** (`analytics-team-table` on desktop / `analytics-team-cards` on mobile) — one row per active
   roster member, including members with zero bookings. Search filters by label or email. Desktop columns
   (Staff Member / Reservations / Share) are sortable with `TableSortLabel` and `aria-sort`; ties break by label then
   UID, and tie-breakers stay ascending even when the primary sort is descending. Mobile uses a "Sort by" select and
   numeric percentage text instead of a MUI `<Table>`.
5. **Guests** (`analytics-guests-section`) — the last section, appended after team performance. It has **no visible
   "Guests" heading**; the `<section>` stays an accessible region through `aria-label='Guests'`. Two read-only horizontal
   bar charts show *Top Guests* (`analytics-top-guests-chart`, top 8 by reservation count) and *Repeat vs One-time Guests*
   (`analytics-guest-repeat-chart`). Each chart uses its own empty message ("No chart data for the selected filters.")
   when its series is empty. Shares are part of the data model but are not rendered in this MVP; the bars always show
   reservation or distinct-guest counts.

## Filters

| Filter | Values | Behavior |
|---|---|---|
| Date range | `thisWeek` (default), `lastWeek`, `thisMonth`, `lastMonth`, `custom` | ISO-week presets use the `isoWeek` plugin extended **locally** in `analyticsDates.ts` (not registered globally). Presets end today; last-week/last-month cover the whole prior period |
| Event | `all` (default) plus **every** event of the active venue, regardless of status or date | Selecting an event restricts **every** derived section — summary, trend, staff, event chart, team rows, and guest charts |
| Custom range | start + end `YYYY-MM-DD` | Missing, malformed, impossible, or reversed dates produce `null`, inline validation, and **no queries** |

All ranges are inclusive at both ends. An invalid/incomplete custom range renders
"Enter a valid start date, end date, and ordering." and suppresses the underlying reads.

### Date semantics

Day boundaries follow the **browser's local timezone** — there is no venue timezone field to apply. Presets anchor on
local `startOf('day')`, and `dayCount = end.diff(start, 'day') + 1`. Dayjs compensates for local UTC-offset changes, so a
range spanning a DST clock change still produces the correct inclusive day count and one zero-filled trend point per
calendar day.

## Aggregation Rules

Implemented by `buildAnalyticsViewModel` in `src/modules/analytics/utils/analyticsAggregations.ts`:

- **Count basis:** `Reservation.createdAt` (ISO string → browser-local date), inclusive of both range ends. The
  reservation's own `date` field is **not** used.
- **Attribution identity:** `Reservation.reservedBy` (the "Reserved by" user the reservation belongs to), **not**
  `createdBy` (the immutable UID of whoever created the document). The Users chart, *Top Creator* card, and team rows
  attribute by `reservedBy`; the reservations table's *Creator* column still shows `createdBy`.
- **Statuses:** **all** statuses are counted, including cancelled reservations.
- **Trend:** zero-filled across the entire range; `dayCount` equals the number of generated days.
- **Active team / Users roster:** distinct active org users where `venueIds.includes(activeVenueId)`, plus the user whose
  UID equals the active venue's `ownerId` — matched by UID only, never by `role` or `organizationId`. Owners are not yet
  auto-assigned to their venues, so an active owner with `venueIds: []` appears only on the venue whose `ownerId` matches;
  an inactive owner is excluded, and another org's `venue_owner` with no UID match is absent. Multi-venue members appear
  for every venue they are assigned to. Rows are deduplicated by UID; org membership alone is not enough. Roster members
  with no matching reservations are emitted with `count = 0` and `share = 0`.
- **Labels:** `"firstName lastName".trim() || email || id` (owners use the same helper). Reservation owners outside the
  active roster keep separate `Unknown` rows keyed by their trimmed `reservedBy` UID (including `''` and ghost UIDs) in
  the Users chart; they are excluded from *Top Creator* and never appear as team rows.
- **Event labels:** event name from the venue's events, falling back to the event id, then `Unknown event`.
- **Shares:** `round(count / total * 100, 1)` — already a percentage, displayed with one decimal.
- **Ordering:** count descending, then label ascending, then UID ascending, for deterministic charts and roster rows.
- **Event options:** all venue events; the event chart itself only lists events with ≥1 matching reservation.

Guest aggregation is added by `buildGuestAnalytics` in
`src/modules/analytics/utils/analyticsGuestAggregations.ts`, called from `buildAnalyticsViewModel` over the same
filtered reservations — all statuses (including cancelled), counted by `Reservation.createdAt` in the browser's local
timezone, never `Reservation.date`. Let **T** be that filtered reservation count; every guest chart uses it as its
reservation denominator unless noted below.

- **Guest identity:** trimmed `Reservation.guestId` (guarded against missing/non-string legacy values), joined to the
  org-scoped roster by profile id. Unresolved IDs stay in T but never enter rankings.
- **Labels:** `"firstName lastName".trim() || email || id`, with `Unknown guest` only as a last-resort constant for a
  profile that has none of those (unreachable for roster entries keyed by id). This is distinct from `Unknown` in the
  Users chart (a reservation owner outside the roster).
- **Top Guests:** reservation count per resolved guest, ordered count desc → label asc → guest id asc, capped at 8;
  share = count ÷ T.
- **Repeat vs One-time:** distinct resolved guests with ≥2 matching reservations (Repeat) vs exactly 1 (One-time),
  window-relative to the selected filters. Its denominator is the distinct classified guests (`Repeat + One-time`),
  not T, so the two buckets total 100%. Both buckets are emitted in fixed order whenever at least one guest is
  classified, even when one bucket is zero.

## States

| State | Test id | Rendering |
|---|---|---|
| Loading | `analytics-loading` | Spinner while the active venue or any composed query is in flight |
| Tenant unresolved | `analytics-unresolved-tenant` | "No active venue is available" — select or assign a venue first |
| Error | `analytics-error` | Reusable `ErrorState` with title "Could not load analytics" and a retry that refetches venue, reservations, events, users, and guests |
| Invalid custom range | `analytics-range-error` | Inline validation; no data section renders |
| Empty | `analytics-empty` | "No reservations match the selected filters." with a hint to widen the range or pick All Events — only when the roster is also empty |
| Populated | `analytics-page` | Summary cards → charts → team performance → guests (unheaded accessible region); shown when reservations **or** active roster members exist, so a zero-reservation window keeps the full roster at 0 |

## Responsive Behavior

- Summary grid: 1 column on mobile, 2 on `sm+`, and 4 only above 1024px (`@media (min-width: 1025px)`), because four
  cards on a tablet would be too narrow to read.
- Filter controls stack on mobile and sit in a row on `sm+`.
- Team data uses cards below 600px and a MUI `<Table>` at 600px and above; no `<Table>` is rendered on mobile.
- Charts use numeric `height` only, a 100%-width parent, and `minWidth: 0` on ancestors so they never overflow the
  scroll area. The Users chart's label width is 100px on mobile and 150px on `sm+`; guest charts use the same 100px/150px
  band widths and grow from 220px to `rows × 44px` when a series has more than five rows.
- The Users and Events cards sit side-by-side at `lg+` and are equal height; the Users chart is vertically centered
  within its card. Below `lg` they stack at full width.
- Guest cards stack on mobile and use two columns at `lg+`; every guest section spans use `minWidth: 0` and theme
  palette tokens only.
- The trend chart reserves 48px of right-hand margin and filters its x-axis to at most 3 labels on mobile, 6 on tablet,
  and 12 on desktop, so full dates never truncate or overflow at 320/375/768/1280px.
- The page uses the shared shell (`PageShell` → `PageHeader` → `PageScrollArea`) with the filter bar in the header's
  `tools` slot; see [Shared Page Shell](../features/shared-page-shell.md).

## Source References

- `src/modules/analytics/pages/AnalyticsPage.tsx` (`AnalyticsPage`) — state orchestration and exact header copy.
- `src/modules/analytics/hooks/useAnalyticsFilters.ts` (`useAnalyticsFilters`) — filter state and range error.
- `src/modules/analytics/utils/analyticsDates.ts` (`resolveAnalyticsDateRange`, `toDateKey`) — preset/custom range.
- `src/modules/analytics/hooks/useAnalyticsData.ts` (`useAnalyticsData`) — composes `useActiveVenue`
  (`src/hooks/useActiveVenue.ts`, including its `ownerId`), `useReservationsByVenue`, `useEventsByVenue`,
  `useUsersByOrganization`, and `useGuestsByOrganization`.
- `src/modules/analytics/utils/analyticsAggregations.ts` (`buildAnalyticsViewModel`) — pure aggregation mapper; its
  5th positional argument is the active venue's `ownerId` (empty string when unresolved).
- `src/modules/analytics/utils/analyticsGuestAggregations.ts` (`buildGuestAnalytics`) — guest join and two series.
- `src/modules/analytics/components/` — `AnalyticsFilterBar`, `SummaryCards`, `AnalyticsCharts`, `TeamPerformanceTable`,
  and `GuestAnalyticsCharts`.
- `src/modules/analytics/types.ts` — view-model and filter contracts.

## Testing

Tests mirror the source tree in `src/modules/analytics/__tests__/` (12 suites, 111 cases) across `pages/`, `hooks/`,
`components/` and `utils/`. They cover every preset and the invalid custom range, all six page states, each card's
formatted value (including `0.0` vs `—`), all three chart series and their empty states, sorting/search/responsive table
behavior, and aggregation edge cases (zero-day range, unknown reservation owners/events, tied counts, cancelled statuses). The
guest tests add section ordering and empty-chart states, both aria labels, viewport-dependent band widths and
heights, plus mapper cases for malformed/trimmed guest IDs, duplicate and empty profile IDs, label
fallbacks, the top-8 cap, and distinct-guest frequency shares. The trend chart has a real (unmocked) MUI X Charts suite
rendering 3/7/30-day ranges at 320/375/768/1280px, asserting complete rightmost dates, no ellipsis, mobile label caps,
and no axis overflow. Guest tests also assert the section's `aria-label='Guests'` and the absence of a visible heading.
Roster tests cover the Maria `[v1,v2]` / Dante `[v1]` venue switch with one owner per venue, owners with empty `venueIds`,
inactive owners, other-org `venue_owner` exclusion by UID, zero-activity rows at 0, and retained `Unknown` rows; the page
suite asserts that a zero-reservation window with a non-empty roster still renders every section, and the `useAnalyticsData`
suite asserts that the owner row reaches `byStaff`. The shared `useActiveVenue` hook suite adds three `ownerId` passthrough
cases (owner branch, assigned branch, no venue). Service boundaries are mocked at the hook layer; no Firebase SDK
internals are mocked. Coverage for every changed source file is at least 90%.

## Edge Cases

- Zero reservations on a valid range → `averagePerDay` is `0.0` (not `—`); `—` is reserved for a zero-day range.
- No roster members **and** no matching reservations → `analytics-empty` and empty chart states rather than crashes. A
  non-empty roster with zero reservations keeps the whole report visible, with every Users/team row at 0.
- Unknown/empty `reservedBy` or `eventId` → `Unknown` / `Unknown event` labels; unresolved owners never become team rows.
  Their trimmed UIDs (including `''`) remain distinct `Unknown` rows in `analytics-staff-chart`.
- Zero-activity roster members are still listed with `Reservations = 0` and `Share = 0.0%`.
- An active owner with `venueIds: []` appears only where `Venue.ownerId` equals their UID; whitespace around the passed
  owner UID is trimmed, inactive owners are excluded, and another org's `venue_owner` is never admitted by role alone.
- Guest IDs are trimmed and guarded: missing, non-string, or whitespace-only legacy `guestId` values never enter
  rankings. Duplicate roster ids keep the first profile; empty ids never resolve.
- An empty roster with active reservations yields no ranking or frequency buckets. No
  filtered reservations yields two empty chart states with no division by zero.
- An org/venue that resolves without an id renders the tenant-unresolved state, not an empty report. Switching venue or
  organization resets the event selection and custom date range to defaults, so a filter chosen for the previous tenant
  is never silently reused.
- Existing organizations seeded by an older build keep their role flags; `analytics.view` is additive and defaults to
  manager-only in `scripts/migrate-role-bitmasks.mjs`. Re-saving a role on `/admin/roles` also writes the new key.
