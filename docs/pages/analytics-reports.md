# Page: Analytics & Reports

> Last verified: 2026-11-21 — new `/analytics` page, `analytics.view` capability, drawer entry, and additive Guests section.

## Purpose

`/analytics` is a read-only reporting page for the **active venue**. It answers five operational questions from data the
app already reads: how many reservations were created in the selected window, how the venue's active roster contributed,
which events were booked, who the top creator was, and which guests booked. All figures are derived **in memory** from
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
page performs no writes.

Queries stay **disabled** until `venueId` and `organizationId` both resolve **and** the date range is valid;
`tenantUnresolved` distinguishes "no venue assigned" from an empty result set. Retry refetches the venue list plus all
four payload reads. The guest roster is org-scoped (`organizationId` only); `GuestProfile` has no `venueId`, so venue
scope for the guest charts comes solely from the venue-scoped reservations joined on `guestId`. Reservations and events
remain scoped to the active venue, and all three guest charts consume the same already date/event-filtered reservation
set used by the rest of the report.

Date selection is applied **client-side after fetching the venue's reservations** — there is no date-range Firestore
query and no server-side aggregation. The volume of data read therefore grows with the venue's reservation history;
this is an accepted MVP limitation, not a hidden index or function.

## Page Sections

1. **Filter bar** (`analytics-filter-bar`) — date-range preset, event selector, and (for `custom`) start/end date inputs.
   It lives in the header's `tools` slot, so it is reachable without scrolling.
2. **Summary cards** (`analytics-summary-cards`) — four tiles:
   - *Total Reservations* — count of all matching reservations.
   - *Active Team Members* — distinct active org users assigned to the active venue.
   - *Average per Day* — `total ÷ dayCount`, rendered to one decimal; `0.0` when the count is zero on a valid range and
     `—` only when `dayCount === 0`.
   - *Top Creator* — highest-count roster member with count and share; `—` when nobody on the roster created a matching
     reservation. The share is already a percentage (0–100) and is rendered to one decimal with `%` (e.g. `12.5%`).
3. **Charts** — *Reservations Trend* (zero-filled line chart, one point per day in the range), *Bookings by Staff*
   (horizontal bar chart; includes an `Unknown` bucket for creators outside the roster), and *Bookings by Event* (bar
   chart; only events with at least one matching reservation). Each empty series shows "No chart data for the selected
   filters." instead of an empty axis.
4. **Team performance** (`analytics-team-table` on desktop / `analytics-team-cards` on mobile) — one row per active
   roster member, including members with zero bookings. Search filters by label or email. Desktop columns
   (Staff Member / Reservations / Share) are sortable with `TableSortLabel` and `aria-sort`; ties break by label then
   UID, and tie-breakers stay ascending even when the primary sort is descending. Mobile uses a "Sort by" select and
   numeric percentage text instead of a MUI `<Table>`.
5. **Guests** (`analytics-guests-section`) — the last section, appended after team performance. A caption states that
   "Guests can carry multiple tags, so tag shares may total more than 100%." Three read-only horizontal bar charts show
   *Top Guests* (`analytics-top-guests-chart`, top 8 by reservation count), *Guest Tag Mix*
   (`analytics-guest-tag-mix-chart`), and *Repeat vs One-time Guests* (`analytics-guest-repeat-chart`). Each chart uses
   its own empty message ("No chart data for the selected filters.") when its series is empty. Shares are part of the
   data model but are not rendered in this MVP; the bars always show reservation or distinct-guest counts.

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
- **Creator identity:** `Reservation.createdBy` (the immutable creator UID), **not** the form's `reservedBy` field, which
  is an editable reservation attribute.
- **Statuses:** **all** statuses are counted, including cancelled reservations.
- **Trend:** zero-filled across the entire range; `dayCount` equals the number of generated days.
- **Active team:** distinct org users where `venueIds.includes(activeVenueId) && isActive`, deduplicated by UID. Org
  membership alone is not enough.
- **Labels:** `"firstName lastName".trim() || email || id`. Creators outside the active roster show as `Unknown` in
  the staff chart and are excluded from *Top Creator*; they never appear as team rows.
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
  staff chart (a creator outside the roster); `Untagged` is a tag bucket, not a guest identity.
- **Top Guests:** reservation count per resolved guest, ordered count desc → label asc → guest id asc, capped at 8;
  share = count ÷ T.
- **Guest Tag Mix:** one count per distinct `GuestTag` carried by each matched profile plus an `Untagged` bucket for
  untagged/unresolved guests; share = tagCount ÷ T. Tags come from `GuestProfile.tags` (the four-value `GuestTag`
  union), never `Reservation.tag`. Shares may total more than 100% and are deliberately not clamped or normalized.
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
| Empty | `analytics-empty` | "No reservations match the selected filters." with a hint to widen the range or pick All Events |
| Populated | `analytics-page` | Summary cards → charts → team performance → guests |

## Responsive Behavior

- Summary grid: 1 column on mobile, 2 on `sm+`, and 4 only above 1024px (`@media (min-width: 1025px)`), because four
  cards on a tablet would be too narrow to read.
- Filter controls stack on mobile and sit in a row on `sm+`.
- Team data uses cards below 600px and a MUI `<Table>` at 600px and above; no `<Table>` is rendered on mobile.
- Charts use numeric `height` only, a 100%-width parent, and `minWidth: 0` on ancestors so they never overflow the
  scroll area. Staff-chart label width is 100px on mobile and 150px on `sm+`; guest charts use the same 100px/150px
  band widths and grow from 220px to `rows × 44px` when a series has more than five rows.
- Guest cards stack on mobile and use two columns at `lg+`; every guest section spans use `minWidth: 0` and theme
  palette tokens only.
- The page uses the shared shell (`PageShell` → `PageHeader` → `PageScrollArea`) with the filter bar in the header's
  `tools` slot; see [Shared Page Shell](../features/shared-page-shell.md).

## Source References

- `src/modules/analytics/pages/AnalyticsPage.tsx` (`AnalyticsPage`) — state orchestration and exact header copy.
- `src/modules/analytics/hooks/useAnalyticsFilters.ts` (`useAnalyticsFilters`) — filter state and range error.
- `src/modules/analytics/utils/analyticsDates.ts` (`resolveAnalyticsDateRange`, `toDateKey`) — preset/custom range.
- `src/modules/analytics/hooks/useAnalyticsData.ts` (`useAnalyticsData`) — composes `useActiveVenue`,
  `useReservationsByVenue`, `useEventsByVenue`, `useUsersByOrganization`, and `useGuestsByOrganization`.
- `src/modules/analytics/utils/analyticsAggregations.ts` (`buildAnalyticsViewModel`) — pure aggregation mapper.
- `src/modules/analytics/utils/analyticsGuestAggregations.ts` (`buildGuestAnalytics`) — guest join and three series.
- `src/modules/analytics/components/` — `AnalyticsFilterBar`, `SummaryCards`, `AnalyticsCharts`, `TeamPerformanceTable`,
  and `GuestAnalyticsCharts`.
- `src/modules/analytics/types.ts` — view-model and filter contracts.

## Testing

Tests mirror the source tree in `src/modules/analytics/__tests__/` (11 suites, 90 cases) across `pages/`, `hooks/`,
`components/` and `utils/`. They cover every preset and the invalid custom range, all six page states, each card's
formatted value (including `0.0` vs `—`), all three chart series and their empty states, sorting/search/responsive table
behavior, and aggregation edge cases (zero-day range, unknown creators/events, tied counts, cancelled statuses). The
guest tests add section ordering and empty-chart states, all three aria labels, viewport-dependent band widths and
heights, plus mapper cases for malformed/trimmed guest IDs, duplicate and empty profile IDs, duplicated tags, label
fallbacks, the top-8 cap, untagged/unresolved guests, and distinct-guest frequency shares. Service boundaries are mocked
at the hook layer; no Firebase SDK internals are mocked. Coverage for every changed source file is at least 90%
(new guest mapper: 100% lines/statements/functions, 95.55% branches).

## Edge Cases

- Zero reservations on a valid range → `averagePerDay` is `0.0` (not `—`); `—` is reserved for a zero-day range.
- No roster members or no matching reservations → empty chart/table states rather than crashes.
- Unknown/empty `createdBy` or `eventId` → `Unknown` / `Unknown event` labels; unknown creators never become team rows.
- Zero-activity roster members are still listed with `Reservations = 0` and `Share = 0.0%`.
- Guest IDs are trimmed and guarded: missing, numeric, or whitespace-only legacy `guestId` values count as `Untagged`
  and never throw. Duplicate roster ids keep the first profile; empty ids never resolve.
- Multiple identical tags on a profile count once per tag; a guest with no tags and an unresolved guest both count as
  `Untagged`, so tag shares may total more than 100%.
- An empty roster with active reservations yields only an `Untagged` bar and no ranking or frequency buckets. No
  filtered reservations yields three empty chart states with no division by zero.
- An org/venue that resolves without an id renders the tenant-unresolved state, not an empty report. Switching venue or
  organization resets the event selection and custom date range to defaults, so a filter chosen for the previous tenant
  is never silently reused.
- Existing organizations seeded by an older build keep their role flags; `analytics.view` is additive and defaults to
  manager-only in `scripts/migrate-role-bitmasks.mjs`. Re-saving a role on `/admin/roles` also writes the new key.
