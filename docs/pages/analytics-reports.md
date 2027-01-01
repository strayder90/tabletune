# Page: Analytics & Reports

> Changed 2027-01-01: three more charts (*Peak Reservation Hours*, *Reservations by Day*, *Booking Types*), and every chart counts in whole numbers from zero.
> Changed 2026-12-30: long periods are read month by month, restaurant bookings stay in the database, and days follow the time zone of the venue. See [Phase 6](../performance/phase-6-results.md).
> Last verified: 2026-11-24 — new `/analytics` page, `analytics.view` capability, drawer entry, additive Guests section, full-width trend dates, an unheaded but accessible Guests region, page-local role-aware Venue scoping, compact filter controls aligned with `/operations/reservations`, a venue roster that includes the selected venue's active owner by UID, and the standard shared-shell header back arrow plus a single mobile-gated four-section bottom bar. Desktop list filters now open themed MUI menus; the mobile bottom sheet keeps its native touch pickers.
> 2026-11-29 additive check: Team performance search now has the shared `Clear search` end adornment on both viewports; page reset on search change is unchanged and no field/control count changed.

## Purpose

`/analytics` is a read-only reporting page for a **selected venue** (defaulting to the currently active venue). It answers five operational questions from data the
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
| Navigation | Dashboard drawer → **Analytics / Reports → Analytics & Reports**. There is deliberately **no fifth `MobileBottomNav` tab** — the page now renders the standard four-section bottom bar (Overview / Events / Reservations / Menu), and analytics remains reachable on mobile through Menu → drawer |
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

`useAnalyticsData` composes existing reads only: `useActiveVenue()` supplies the role-aware venue list and resolution
flags, while the page-local Venue filter selects one of those venues as the **scope**. Its `id`/`organizationId` drive
`useReservationsByVenue(venueId, organizationId, period)` (only event bookings created in the period, and of each only the fields a report needs), `useEventsByVenue(venueId, organizationId)`,
`useUsersByOrganization(organizationId)` and `useBookingGuests(organizationId, bookings)` for the bookings of the 15 most frequent guests; its `ownerId` is passed to
`buildAnalyticsViewModel` so owners with empty `venueIds` are included by UID without any additional query.
The reservation service keeps only the report fields as it reads each document. `selectReportDays` pairs each matching
booking with its day once, then the guest ranking and report totals share that selection.
`useAnalyticsFilters` owns the filter state and `buildAnalyticsViewModel` derives the entire view model in memory. The
page performs no writes. Changing the Venue filter re-scopes **all** analytics data only: it never dispatches a global
active-venue change and never navigates. The list comes from `useActiveVenue().venues` — owned venues for `venue_owner`,
assigned venues for managers/hostesses/staff — so no new Firestore read is introduced. A change of the **global** active
venue (or organization) resets all filters, including the Venue selection.

Queries stay **disabled** until the selected scope's `venueId` and `organizationId` both resolve **and** the date range is valid;
`tenantUnresolved` distinguishes "no venue assigned" from an empty result set. Retry refetches the venue list plus all
four payload reads. Guest names come from the bookings themselves; `GuestProfile` has no `venueId`, so venue
scope for the guest charts comes solely from the venue-scoped reservations joined on `guestId`. Reservations and events
are scoped to the selected venue, and both guest charts consume the same already date/event-filtered reservation
set used by the rest of the report. Every section, including the guest charts and roster, follows that scope.

The database selects the bookings: by organization, venue, time of creation, and `eventId >= ''`, which leaves out restaurant
bookings, because those have no event. So a report reads exactly the bookings it counts, whatever else the venue has. This needs the
index `organizationId, venueId, createdAt, eventId`. Until it is deployed and built, `getReservationsByVenue` asks without the event, and
the app leaves the restaurant bookings out itself. Without any index it reads all bookings of the venue for every month and picks the days
itself. The numbers are the same each time, it only takes longer and reads more.

A period that touches several calendar months is asked for month by month, four at a time (`readMonths` in
`src/hooks/reservations.hooks.ts`). Every month is kept for 5 minutes, so another period, or Retry after a lost connection, reads only the
months that are missing. When one month fails, the whole report shows its error: a part of a year must never look like all of it.

There are no saved totals and no server-side aggregation. The guest charts need every booking of the period, and a year of a very large club
is about 17,000 of them. What saved totals would take is in [Phase 6](../performance/phase-6-results.md#a-proposal-saved-totals).

## Page Sections

1. **Filter bar** (`analytics-filter-bar`) — Venue selector, date-range preset, event selector, and (for `custom`) start/end date inputs (MUI X DatePickers, `DD/MMM/YYYY`, emitting `YYYY-MM-DD`). **Desktop (sm+):** the bar is rendered in the header `tools` slot (same wrapped/row layout rules, compact `size='small'` surfaces, Date range widened on desktop). Its Venue, Date range and Event controls open **themed MUI `Select` menus** (`MenuItem` options), matching the popup treatment of the event dropdown on `/operations/reservations`; the same compact tokens apply, with `text.secondary` for the select arrow. **Mobile (xs, below sm):** a full-width **Filters** button (`data-testid="analytics-filters-open"`) opens a bottom sheet (`SwipeableDrawer`, anchor bottom) with a `backgroundApp` sheet surface and a `backgroundSurface` inner panel for the controls; the sheet instance keeps the **native OS/touch `<option>` pickers unchanged** — no MUI menu is rendered in the sheet. Changes apply **immediately** (no Apply/Reset buttons). The sheet is dismissible via close control or backdrop/sheet close gestures. Labels and `analytics-venue-filter` (on the visible combobox in desktop mode, on the native `<select>` in the sheet) are identical in both modes.
2. **Summary cards** (`analytics-summary-cards`) — four tiles:
   - *Total Reservations* — count of all matching reservations.
   - *Active Team Members* — distinct active org users assigned to the selected venue, plus its owner matched by UID.
   - *Average per Day* — `total ÷ dayCount`, rendered to one decimal; `0.0` when the count is zero on a valid range and
     `—` only when `dayCount === 0`.
   - *Top Creator* — highest-count roster member with count and share; `—` when no roster member owns a matching
     reservation. The visible label is intentionally unchanged from the earlier creator-based metric, even though the
     count now credits the reservation's `reservedBy` owner. The share is already a percentage (0–100) and is rendered
     to one decimal with `%` (e.g. `12.5%`).

   On **xs (< 600px)** only the *Top Creator* tile is rendered; *Total Reservations*, *Active Team Members*, and
   *Average per Day* are hidden on mobile (`display: none` below `sm`) and remain visible at **sm+**. All charts (Trend,
   Users, Events, Guests) and Team Performance remain visible on mobile.
3. **Charts** — in this order, two side by side at `lg+`: the trend and the peak hours, the days and the booking types, the users and the events.
   *Peak Reservation Hours* (`analytics-hours-chart`), *Reservations by Day* (`analytics-weekday-chart`) and *Booking Types*
   (`analytics-types-chart`, a ring with numbers and shares) show "No chart data for the selected filters." when nothing matches.
   Every axis that counts comes from `countAxis()` in `styles/charts.styles.ts`: whole numbers from 0, and 0 to 5 when there is nothing to
   count. The ring is drawn by hand in `BookingTypesChart`, because the pie of the chart library would be one more download. *Reservations Trend* (zero-filled line chart, one point per day in the range), *Users* (`analytics-staff-chart`, horizontal bar chart; always lists every active user assigned to the selected venue plus its active owner matched by UID, including members with 0 matching reservations, and keeps an `Unknown` bucket for reservation owners outside the roster), and *Events* (bar chart; only events with at least one matching reservation). Each empty series shows "No chart data for the selected filters." instead of an empty axis. Trend x-axis labels always show complete `YYYY-MM-DD` values — including the rightmost date — with no ellipsis: the chart reserves right-hand space and caps visible labels at 3 (mobile), 6 (tablet) or 12 (desktop), preserving the first and last dates. **Users**, **Top Guests**, and **Repeat vs One-time Guests** horizontal charts show up to **7 rows per page** with pagination when more rows exist; they use tighter band widths/margins to give the plot more room.
4. **Team performance** (`analytics-team-table` on desktop / `analytics-team-cards` on mobile) — one row per active roster member, including members with zero bookings. Search filters by label or email and uses the shared compact search field style (icon + rounded input, matching the Reservations search). Desktop columns (Staff Member / Reservations / Share) are sortable with `TableSortLabel`, `aria-sort`, and **light row dividers** (`rgba(255,255,255,0.08)`) consistent with other analytics/data tables; ties break by label then UID, and tie-breakers stay ascending even when the primary sort is descending. Mobile uses a "Sort by" select and numeric percentage text instead of a MUI `<Table>`, shows **up to 5 cards per page** with pagination when more than 5 match; on **desktop** the table shows **up to 10 rows per page** with pagination when more than 10 match. Both views reset to page 1 on search/sort/filter changes. The search field now receives the end adornment from
`renderClearSearchAdornment` (`src/utils/mui/clearSearchAdornment.tsx`) through its existing `slotProps.input`: a
native `IconButton` named `Clear search` appears only for a strict non-empty value (whitespace is non-empty), clears
the existing local `search` to exactly `''`, and disappears when empty. The 44px mobile / ~24px `sm+` target stays
inside the existing field on both the table and card views. **Page reset is unchanged** — the existing
`useEffect(() => setPage(0), [search, sortKey, direction, isDesktop])` already treats a clear as a search change, so
the first page is shown again. **No control-count or contract change:** there is still one search field with the same
`analytics-team-search` test id on the `<input>` (via `slotProps.htmlInput`), labels, predicate, sort behavior, and
card/table responsive display rules; no new field, button test id, placeholder, normalization, or debounce was added.
5. **Guests** (`analytics-guests-section`) — the last section, appended after team performance. It has **no visible
   "Guests" heading**; the `<section>` stays an accessible region through `aria-label='Guests'`. Two read-only horizontal
   bar charts show *Top Guests* (`analytics-top-guests-chart`, top 8 by reservation count) and *Repeat vs One-time Guests*
   (`analytics-guest-repeat-chart`). Each chart uses its own empty message ("No chart data for the selected filters.")
   when its series is empty. Shares are part of the data model but are not rendered in this MVP; the bars always show
   reservation or distinct-guest counts.

## Filters

| Filter | Values | Behavior |
|---|---|---|
| Venue (first control) | One entry per role-aware venue from `useActiveVenue().venues` (default: the currently active venue); **no "All venues"** | Page-local single-select; re-scopes every analytics read, event options and the mapper to that venue's `id`/`organizationId`/`ownerId` without changing global active venue or navigating. A global active-venue change resets it to the new active venue |
| Date range | `thisWeek`, `lastWeek`, `thisMonth`, `lastMonth`, `custom` | On first load (and after a real tenant switch) the page defaults to **`This week`** (`thisWeek`) in both desktop and mobile filter layouts. Custom Start/End defaults are still initialized to **today / tomorrow** (local day) so switching to `custom` starts from a convenient range; those custom defaults are not shown until `custom` is selected. ISO-week presets use the `isoWeek` plugin extended **locally** in `analyticsDates.ts` (not registered globally). Presets end today; last-week/last-month cover the whole prior period |
| Event | `all` (default) plus **every** event of the selected venue, regardless of status or date | Selecting an event restricts **every** derived section — summary, trend, staff, event chart, team rows, and guest charts. Changing Venue resets Event to `all` but preserves the date range |
| Custom range | start + end `YYYY-MM-DD` (MUI X DatePicker UI) | Missing, malformed, impossible, or reversed dates, and more than ten years, produce `null`, inline validation (`AppBanner`, severity `error`, test id `analytics-range-error`), and **no queries** |

All ranges are inclusive at both ends. An invalid/incomplete custom range renders
"Enter a valid start and end date, in this order and at most ten years apart." as an error alert and suppresses the underlying reads. Only a true tenant change
(active venue `id` or `organizationId`) resets every filter (back to default **This week**; custom Start/End defaults remain today/tomorrow for a later `custom` switch); the first resolution of a previously unresolved tenant
defaults the Venue filter without discarding user input.

### Date semantics

Day boundaries follow the **time zone of the selected venue** (`Venue.timeZone`); a venue without one uses the zone of the device. So
two people in different countries see the same report. `createDayFinder` works out when each day of the period begins, and a booking counts
on the day in which it was made: days of 23 or 25 hours, and countries that change their clocks at midnight, are covered by tests. These are calendar days and not
working days: a booking written down at 01:00 counts on the new day, also while the evening before is still open.

## Aggregation Rules

Implemented by `buildAnalyticsViewModel` in `src/modules/analytics/utils/analyticsAggregations.ts`:

- **Count basis:** `Reservation.createdAt` (ISO string → day in the time zone of the venue), inclusive of both range ends. The
  reservation's own `date` never decides whether it counts; it only groups the chart of days.
- **What guests are booked for:** `buildBookingPatterns` (`utils/bookingPatterns.ts`) counts the same bookings as every other section, those
  *made* in the period, by the `date` and `time` the guests are booked for. Both are clocks at the venue already. The hours run from 06:00
  to 05:00, so that one night stays together; the week from Monday to Sunday. A booking without a usable day or time is left out of that
  chart only.
- **Booking types:** the tag `Walk-in` makes a walk-in, as on the Overview. Every other booking was planned.
- **Attribution identity:** `Reservation.reservedBy` (the "Reserved by" user the reservation belongs to), **not**
  `createdBy` (the immutable UID of whoever created the document). The Users chart, *Top Creator* card, and team rows
  attribute by `reservedBy`; the reservations table's *Creator* column still shows `createdBy`.
- **Statuses:** **all** statuses are counted, including cancelled reservations.
- **Trend:** zero-filled across the entire range; `dayCount` equals the number of generated days.
- **Active team / Users roster:** distinct active org users where `venueIds.includes(selectedVenueId)`, plus the user whose
  UID equals the selected venue's `ownerId` — matched by UID only, never by `role` or `organizationId`. Owners are not yet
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
filtered reservations — all statuses (including cancelled), counted by `Reservation.createdAt` in the time zone of
the venue, never `Reservation.date`. Let **T** be that filtered reservation count; every guest chart uses it as its
reservation denominator unless noted below.

- **Guest identity:** trimmed `Reservation.guestId` (guarded against missing/non-string legacy values). The name
  comes from `Reservation.guestName`; only for bookings without one is the profile read. Guests without either stay in T but never enter rankings.
- **Labels:** `"firstName lastName".trim() || email || id`, with `Unknown guest` only as a last-resort constant for a
  profile that has none of those (unreachable for roster entries keyed by id). This is distinct from `Unknown` in the
  Users chart (a reservation owner outside the roster).
- **Top Guests:** reservation count per guest, ordered count desc → label asc → guest id asc, capped at 8; share = count ÷ T.
  Names are looked up only for the 15 most frequent guests (`selectTopGuestBookings()`), so the whole guest book stays unread.
- **Repeat vs One-time:** distinct guests, with or without a known name, with ≥2 matching reservations (Repeat) vs exactly 1 (One-time),
  window-relative to the selected filters. Its denominator is the distinct classified guests (`Repeat + One-time`),
  not T, so the two buckets total 100%. Both buckets are emitted in fixed order whenever at least one guest is
  classified, even when one bucket is zero.

## States

| State | Test id | Rendering |
|---|---|---|
| Loading | `analytics-loading` | Spinner while the role-aware venue list or any composed query is in flight |
| Tenant unresolved | `analytics-unresolved-tenant` | "No active venue is available" — select or assign a venue first |
| Error | `analytics-error` | Reusable `ErrorState` with title "Unable to load the report" and a retry that refetches venue, reservations, events, users, and guests |
| Invalid custom range | `analytics-range-error` | Inline validation; no data section renders |
| Empty | `analytics-empty` | "No reservations match the selected filters." with a hint to widen the range or pick All Events — only when the roster is also empty |
| Populated | `analytics-page` | Summary cards → charts → team performance → guests (unheaded accessible region); shown when reservations **or** active roster members exist, so a zero-reservation window keeps the full roster at 0 |

A selected venue that is no longer in the role-aware list (a stale `venueId`) resolves to a null scope and renders the same
`analytics-unresolved-tenant` state — reads stay disabled rather than falling back to the global active venue. Changing the
**global** active venue or organization resets the Venue selection and every other filter to defaults.

## Responsive Behavior

- Summary grid: 1 column on mobile, 2 on `sm+`, and 4 only above 1024px (`@media (min-width: 1025px)`), because four
  cards on a tablet would be too narrow to read. On **xs** only the *Top Creator* summary tile is visible; the other
  three summary tiles are hidden below `sm` (they remain visible at `sm+`).
- **Desktop:** filter layout unchanged (wrapped/compact row as above); the three list filters open themed MUI menus instead of browser-native pickers.
- **Mobile:** the **Filters** bottom sheet holds the controls in a light inner card on a dark sheet background; native touch pickers are preserved and filter changes apply immediately. Sheet height is capped at `min(92dvh, calc(100dvh - 12px))`.
- Team data uses cards below 600px and the shared `DataTable` with sortable headings at 600px and above; no table is rendered
  on mobile. `ListPagination` sits under both.
- Charts use numeric `height` only, a 100%-width parent, and `minWidth: 0` on ancestors so they never overflow the
  scroll area. The Users chart's label width is 100px on mobile and 150px on `sm+`; guest charts use the same 100px/150px
  band widths and grow from 220px to `rows × 44px` when a series has more than five rows.
- The Users and Events cards sit side-by-side at `lg+` and are equal height; the Users chart is vertically centered
  within its card. Below `lg` they stack at full width.
- Guest cards stack on mobile and use two columns at `lg+`; every guest section spans use `minWidth: 0` and theme
  palette tokens only.
- The trend chart reserves 48px of right-hand margin and writes at most 3 dates on mobile and 6 from `sm` up, in equal
  steps back from the last day, so full dates never truncate or overflow at 320/375/768/1280px. The hours are written every 6 on mobile and
  every 3 from `sm` up.
- The page uses the shared shell (`PageShell` → `PageHeader` → `PageScrollArea`) with the filter bar in the header's
  `tools` slot and the standard back arrow (`Go back`, navigating one step back); see
  [Shared Page Shell](../features/shared-page-shell.md).
- Below `sm` the bottom bar of `DashboardLayout` stands under the page with no tab lit up; the
  drawer state and `PageScrollArea`'s default bottom reserve are unchanged, so the bar never gets a second reserve. The mobile filters UI is a `SwipeableDrawer` anchored to the bottom **above** the page content; it does not replace the bottom nav.

## Source References

- `src/modules/analytics/pages/AnalyticsPage.tsx` (`AnalyticsPage`) — state orchestration and exact header copy.
- `src/modules/analytics/hooks/useAnalyticsFilters.ts` (`useAnalyticsFilters`) — page-local `venueId`, filter state and range error.
- `src/modules/analytics/utils/analyticsDates.ts` (`resolveAnalyticsDateRange`, `createDayFinder`) — preset/custom range, and the day of a booking.
- `src/modules/analytics/hooks/useAnalyticsData.ts` (`useAnalyticsData`) — composes the four queries from the third
  `scope` argument (`AnalyticsVenueScope`), independent of the globally active venue. `useActiveVenue`
  (`src/hooks/useActiveVenue.ts`) supplies the role-aware venue descriptors (`id`, `name`, `organizationId`, `ownerId`)
  plus resolution flags, `useReservationsByVenue`, `useEventsByVenue`, `useUsersByOrganization`, and
  `useBookingGuests` supply payloads.
- `src/modules/analytics/utils/analyticsAggregations.ts` (`buildAnalyticsViewModel`) — pure aggregation mapper; its
  5th positional argument is the selected venue's `ownerId` (empty string when unresolved).
- `src/modules/analytics/utils/analyticsGuestAggregations.ts` (`buildGuestAnalytics`) — guest join and two series.
- `src/modules/analytics/components/` — `AnalyticsFilterBar` (mode-aware native/MUI list filters + shared compact field
  `sx`; `useNativeSelect` defaults to `true` for the mobile sheet and is `false` for the desktop header),
  `SummaryCards`, `AnalyticsCharts`, `BookingTypesChart`, `ChartCard` (the frame of every chart), `TeamPerformanceTable`, and `GuestAnalyticsCharts`.
- `src/modules/analytics/types.ts` — view-model and filter contracts, including `AnalyticsFilters.venueId`,
  `AnalyticsVenueScope`, and the shared `AnalyticsFilterBarProps` with its `useNativeSelect` mode flag.

## Testing

Tests mirror the source tree in `src/modules/analytics/__tests__/` (13 suites, 150 cases) across `pages/`, `hooks/`,
`components/` and `utils/`; with the shared `useActiveVenue` suite the venue-filter verification covers 14 files and
187 targeted tests in total. They cover every preset and the invalid custom range, all six page states, each card's
formatted value (including `0.0` vs `—`), all three chart series and their empty states, sorting/search/responsive table
behavior, and aggregation edge cases (zero-day range, unknown reservation owners/events, tied counts, cancelled statuses). The
guest tests add section ordering and empty-chart states, both aria labels, viewport-dependent band widths and
heights, plus mapper cases for malformed/trimmed guest IDs, duplicate and empty profile IDs, label
fallbacks, the top-8 cap, and distinct-guest frequency shares. The trend chart has a real (unmocked) MUI X Charts suite
rendering 3/7/30-day ranges at 320/375/768/1280px, asserting complete rightmost dates, no ellipsis, mobile label caps,
and no axis overflow. The Users chart has a real (unmocked) MUI X Charts suite asserting whole-integer reservation axis
labels (never fractions), full zero-to-max coverage, and at most 12 readable ticks at maxima of 1, 2, 3, 10 and 100.
Guest tests also assert the section's `aria-label='Guests'` and the absence of a visible heading.
Roster tests cover the Maria `[v1,v2]` / Dante `[v1]` venue switch with one owner per venue, owners with empty `venueIds`,
inactive owners, other-org `venue_owner` exclusion by UID, zero-activity rows at 0, and retained `Unknown` rows; the page
suite asserts that a zero-reservation window with a non-empty roster still renders every section, and the `useAnalyticsData`
suite asserts that the owner row reaches `byStaff`. The filter-bar suite covers the native Venue select (role-aware
options only, no All option, DOM order before Date range, change handler, compact tokens and 320/375/768/1280px
constraints) plus the desktop non-native mode: labelled MUI comboboxes, the venue test id on the visible select display,
each menu's single-handler selection, `All Events` first with no venue sentinel, custom DatePickers and the range error
in both modes, and typed/cleared date emissions. The page suite asserts that only the desktop header instance opts out
of native selects, that the mobile sheet keeps the default native pickers, and that the sheet's immediate-apply wrappers
change page-local filter state; the filter-hook suite covers default/scoped venue, venue-only reset, and tenant-change
reset; the data-hook suite uses a scope different from the mocked active venue and asserts query arguments, event options, `venueName`, mapper
`ownerId`, and all five retry calls; the page suite asserts the descriptor wiring and that selecting a venue never calls
`useSelectVenue` or navigates. It also covers the standard `Go back` arrow (`navigate(-1)`), exactly one bottom bar on
mobile and none at `sm+`, and every bottom-nav branch (Menu toggles the drawer; Events, Reservations and Overview close
it and navigate to their routes). The shared `useActiveVenue` hook suite adds three `ownerId` passthrough cases (owner branch,
assigned branch, no venue) plus two role-aware venue descriptor cases. Service boundaries are mocked at the hook layer;
no Firebase SDK internals are mocked.

The desktop dropdown change added 12 cases (9 filter-bar, 3 page). The 14 targeted analytics test files pass 187 tests
(13 analytics files / 150 tests plus the shared `useActiveVenue` suite), and the full suite passes 224 files / 4112
tests. Focused coverage is 100% across statements, branches, functions and lines on `AnalyticsFilterBar.tsx`;
`AnalyticsPage.tsx` is 100% statements/lines, 95.83% branches and 92.3% functions. All changed files meet the 90%
minimum. Lint, production typecheck and `npm run docs:drift` are clean.

## Edge Cases

- A stale `venueId` (not present in the role-aware list) yields a null scope: reads stay disabled and the unresolved-tenant
  state is shown rather than falling back to the global active venue.
- Zero reservations on a valid range → `averagePerDay` is `0.0` (not `—`); `—` is reserved for a zero-day range.
- No roster members **and** no matching reservations → `analytics-empty` and empty chart states rather than crashes. A
  non-empty roster with zero reservations keeps the whole report visible, with every Users/team row at 0.
- Unknown/empty `reservedBy` or `eventId` → `Unknown` / `Unknown event` labels; unresolved owners never become team rows.
  Their trimmed UIDs (including `''`) remain distinct `Unknown` rows in `analytics-staff-chart`.
- Zero-activity roster members are still listed with `Reservations = 0` and `Share = 0.0%`.
- An active owner with `venueIds: []` appears only where `Venue.ownerId` equals their UID; whitespace around the passed
  owner UID is trimmed, inactive owners are excluded, and another org's `venue_owner` is never admitted by role alone.
- Guest IDs are trimmed and guarded: missing, non-string, or whitespace-only legacy `guestId` values never enter
  rankings. Duplicate ids keep the first name; empty ids never resolve.
- Bookings of guests without any known name yield no ranking, but count as repeat or one-time. No
  filtered reservations yields two empty chart states with no division by zero.
- An org/venue that resolves without an id renders the tenant-unresolved state, not an empty report. Switching venue or
  organization resets the event selection and custom date range to defaults, so a filter chosen for the previous tenant
  is never silently reused.
- Existing organizations seeded by an older build keep their role flags; `analytics.view` is additive and defaults to
  manager-only in `scripts/migrate-role-bitmasks.mjs`. Re-saving a role on `/admin/roles` also writes the new key.
