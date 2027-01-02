# Page: Dashboard

> Last verified: 2026-11-21 (independent `floorPreview.view` / `activityLogs.view` section gates)

## Purpose

An idle phone can display a dismissible [installation reminder](welcome.md#installation-after-login) when there is no active event. Operators can also open the guide from Settings.

Main operations overview hub for venue staff. Shows the live operations of the event or of the restaurant at a glance — key metrics
(reservations, guests, occupancy, VIP tables), a read-only scaled floor preview, and a recent-activity feed — all
driven by real Firestore data via the `useDashboardOverview` query chain. A venue that is both has the tabs
**Day to day** (`RestaurantDashboard`) and **Event** under the header, but only on the working day of an event (`isEventOnWorkDay`: it
runs now, or starts that day or in the night after it). The clock selects the right one; after closing time Day to day is
disabled, unless tonight's event is cancelled. On any other day there are no tabs and Day to day stays, also after closing time. The
name of the event stands under the title, with the date it starts to the right of it. "Live Operations Feed" stands right above LIVE STATUS. See [Which mode applies](restaurant-schedule.md#which-mode-applies). Without an active floor map, Day to day shows only a "No active floor" banner
with a **Floors** button. A venue with neither shows a "No upcoming event" banner with an **Events** button and an empty state. Event and reservation management live on dedicated pages
(`/operations/events`, `/operations/reservations`), not on the Dashboard. For filterable historical reporting across the
venue see [Analytics & Reports](analytics-reports.md); the Dashboard stays the live operations view.

**Route configuration:** `src/modules/routes.tsx:57-78`

While Day to day is shown, a white calendar icon with an **Open schedule** tooltip stands on the line of the tabs, at the right edge
(from `sm` up at the bottom of that line, close to the cards). Without an event there are no tabs and it stands at the bottom right
of the Overview title block, level with the day row. It needs `schedule` READ.
Its cards are Reservations, Expected Guests, Table Occupancy and **VIP Tables**, which counts the same way as on the Event tab
(`vipTablesMetric`) and shows a dash while tonight's event is unknown. The opening hours stand in the Day to day tab, when there are tabs. The reservation and guest cards describe their values as **Active reservations** and **Guest count**.

## Route

- **URL:** `/dashboard`
- **Guard:** `AuthorizationGuard` (redirects to `/` if not authenticated) → `DashboardGuard` (venue-existence gate
  first: `hasVenues === null` → `LoadingSpinner`, or `ErrorState` + retry on first-run query failure; once resolved,
  while onboarding is incomplete redirects to `/onboarding` even when a venue is selected; once complete, redirects
  to `/venues` when no venue is selected)
- **State:** Mounted after `authInitialized === true`, `isAuthenticated === true`, the venue-existence gate resolved
  (`hasVenues !== null`), and a venue is selected
- **Layout:** Wrapped by `DashboardLayout` (provides `DrawerContextProvider` and renders the
  `NavigationDrawer`)

### Permissions (Phase 2 RBAC)

| Surface                       | Requires             | Without it                                                          |
|-------------------------------|----------------------|---------------------------------------------------------------------|
| `/dashboard` route            | `dashboard.view` capability | Inline "No access" state; the "Dashboard" drawer entry and the mobile "Overview" tab are hidden |
| Recent Activity feed card      | `activityLogs.view` capability | The feed wrapper does not render; the floor preview (when visible) spans both grid columns |
| Floor Preview card             | `floorPreview.view` capability | The floor wrapper does not render; the feed (when visible) spans both grid columns |

- Both section checks resolve through `usePermissionGate()` and are independent of each other, so a role can see the
  feed without the map or the map without the feed. Each gate is fail-closed while the role resolves — the section is
  simply skipped, never granted speculatively.
- All three seeded role kinds carry all three dashboard capabilities (`dashboard.view`, `activityLogs.view`,
  `floorPreview.view`), so Manager, Hostess and Staff see both sections by default. Organizations seeded by an earlier
  build are upgraded with `scripts/upgrade-staff-dashboard-caps.mjs` (or a manual re-save on `/admin/roles`).
  `analytics.view` is not a Dashboard gate — it belongs to the separate `/analytics` page.
- The stat cards, LIVE STATUS card, event row, activation banner and empty state are **not** capability-gated; any role
  that reaches the page sees them.
- Full enforcement story: [Phase 2 RBAC summary](../phase-2-rbac-summary.md).

## User

All venue staff who need to monitor and manage table and event operations for the selected venue.

## Data Flow

### Inputs

- **Hook:** `useSignedInPerson` — first and last name from the profile, for the greeting
- **URL params:** none (dashboard has no params)
- **Data source:** Firestore, composed by `useDashboardOverview` — every query is unconditional and self-disables on
  null ids (TanStack v5 disabled queries report `isLoading: false`, so OR-ing loading flags stays safe while ids
  resolve):

  ```
  useActiveVenue (venueId)
    → useCurrentEvents(venueId, organizationId)   # started in the last three days or later, no drafts
    → selectActiveEvent (activeEvent | null)
    → floor map dual-path resolution:
        legacy:  useEventFloorMap(floorMapSnapshotId)   # NOT live — a snapshot never changes
                 → originalFloorMapId → useFloorMap(originalFloorMapId)
        direct:  useFloorMap(floorMapSnapshotId)
        floorMap = legacy result ?? direct result ?? null
        floorMapId = originalFloorMapId ?? floorMapSnapshotId
    → useReservationsByEvent(activeEvent?.id, activeEvent?.organizationId)
    → useTablesByFloorMap(venueId, floorMapId)
    → useBookingGuests(activeEvent?.organizationId, reservations)
        # guests of the event's reservations → guestLookup Map for feed guest names
    → useTableStatusMap(reservations)   # derives table status from reservation docs
  ```

  Events, both `useFloorMap` paths, reservations and tables are [live reads](tanstack-query-hooks.md#live-reads-uselivequery), so a
  change by anybody shows at once. The legacy `useEventFloorMap` snapshot query is the exception: a snapshot never
  changes.

  `isLoading` is the OR of all seven sources (venue, events, both floor-map paths, reservations, tables) — legacy-path
  queries resolve fast, so they never delay the spinner. `isError` excludes the two legacy `eventFloorMaps`-chain
  queries (one of the two floor-map paths is a guaranteed-miss, so a permission failure there must not surface a
  permanent error when the direct snapshot path renders fine): it is the OR of events, direct floor-map, tables,
  reservations and the day-to-day guests on the same floor (`useDayToDayHolds`). The guests query is **excluded from both flags** — a slow or failed guest fetch must never block or
  error the dashboard shell; missing guest profiles just degrade to "Unknown" in the feed.

- **Hooks:** `useDashboardActions` (logout + error state), `useDrawer` (menu drawer state), `useMemo`-cached `now`
  date, `useDashboardOverview` (all dashboard data), plus a `DASHBOARD_TICK_MS` (30_000) `setInterval` tick (`useReducer` force re-render) that
  keeps feed relative times fresh — the tick is gated on `hasActiveEvent` (no interval runs without an active event)

### Outputs

- **Redux action:** `logoutThunk` via `handleLogout` on logout
- **Navigation:** `navigate('/')` after successful logout

### Dependencies

- `useDashboardOverview` — query chain above; returns `{venueId, activeEvent, metrics, feedItems, floorMap, tables,
  statusMap, isLoading, isError, unknown, retry}`
- `dashboardOverview.ts` — pure utils: `selectActiveEvent`, `computeDashboardMetrics`, `buildActivityFeed`,
  `classifyActivity`, `getActivityTime`, `countFloorStatuses`, `formatRelativeTime`, `ACTIVE_RESERVATION_STATUSES`,
  `TABLE_STATUS_LABELS`
- `guests.hooks.ts` (`useBookingGuests`) — guests of the event's reservations → `guestLookup` Map for feed guest names
  (loading/error isolated from the overview flags)
- `dashboardEvents.ts` — greeting (`getGreeting`), date (`formatOperationsDate`), weekday (`getTodaysDayName`)
  formatters only (no data functions remain)
- `useDashboardActions` — logout + logging-out/error state
- The menu and the bottom bar come from `DashboardLayout`

## UI Sections

### Dashboard Header (`DashboardHeader`)

- Sticky paper card (`position: sticky`, `top: {xs: 8, md: 12}`, `zIndex: 30`)
- **Safe-area offset (sm only):** a second sx-array overrides `top: {sm: 'calc(8px + env(safe-area-inset-top))', md: 12}` —
  on notched phones the sticky header drops below the inset; `md: 12` is re-declared so the calc never leaks to `md`+.
  Desktop is unaffected (`env()` = 0 → plain 12px)
- The header mounts at `sm` and above. On phones the sticky wrapper stays empty and hidden, and `MobileBottomNav` provides navigation.
- **Left:** Time-based greeting ("Good morning/afternoon/evening" via `getGreeting`) + first and last name (`useSignedInPerson`)
- **Middle:** Venue name as static text (beige, `1.75rem`, semibold) — venue switching happens on `/venues`, not the header
- **Right:** Date chip with current operation date (`formatOperationsDate`) + "Log Out" button

### Overview Section

- **End of the free trial:** in its last 7 days the owner sees a warning above the title, with a **See plans** button to
  Pricing (`TrialEndingNotice`). Once a plan is requested it only says so
- **Title:** "Overview" (`h5`, bold)
- **Event row (active event only):** `EventOutlined` icon (18px, `text.disabled`) + active event name (`subtitle1`,
  semibold `text.primary`) — rendered only when `hasActiveEvent` is true (`activeEvent?.name`, optional chain)
- **Day row (hidden while the shown event has not started; its tab has the time):** `CalendarMonthOutlined` icon (15px, `text.disabled`) + `{dayName} — Today's
  operations` where `dayName` is today's weekday name (e.g., "Friday") via `getTodaysDayName`; both rows are
  horizontal `Stack`s (`direction='row'`, `spacing: 1`, `alignItems: 'center'`, `minWidth: 0`)
- **Header row placement:** The Overview block is the left child of `dashboard-header-row` (`Stack`,
  `direction: {xs: 'column', sm: 'row'}`, `justifyContent: 'space-between'`, `alignItems: 'flex-start'`) with
  `LiveOperationsFeedHeader` on the right — gated on `hasActiveEvent` (the desktop instance renders from `sm` up; a
  second mobile-only copy lives inside the active grid, see Desktop Two-Column Layout); the two `h5` headings stay
  top-aligned from `sm` up

### Loading State

- While `isLoading` (any query in the chain still fetching): `LoadingSpinner` in the middle of the screen; metric cards, feed, floor preview, banner, and alerts do not render. The plain heading
  ("Overview" and today's day, `OverviewHeading`) is there from the start, also while the guards still check the login (`PageLoader`). The
  **header row** (`dashboard-header-row`: active-event name, tabs, calendar) is gated on `!isLoading`, except when there are
  Day to day and Event tabs (`operations.showTabs`): then it stays above the spinner, so the highlight of the tabs can slide while the
  other half loads. This hides the **desktop** Feed heading (`dashboard-feed-header-desktop`)
  during loading (it lives inside the header row). The **mobile** Feed heading (`dashboard-feed-header-mobile`) is
  separately hidden by the loading branch of the active grid (`isLoading ? <LoadingSpinner /> : ...`), which
  replaces the grid children during loading. Both Feed headings still require `hasActiveEvent` to render after
  loading completes. The sticky header (`DashboardHeader`) greeting and the mobile bottom nav
  "Overview" tab are unaffected
- On the Day to day side `RestaurantDashboard` is already there with `isUndecided` and shows the same spinner. Its floor, tables and bookings
  load meanwhile, instead of only after the events have answered

### Error Alert

- While `isError` (events, direct floor-map, tables, reservations or day-to-day guests failed — legacy `eventFloorMaps`-path
  errors are excluded): red `AppBanner` "Unable to load the overview" with **Retry**, which asks again only for what failed
- **What is not known is never shown as free or as zero.** Numbers that need the missing data are a dash, and the floor preview
  is left out until every booking that can hold a table is there: event bookings and day-to-day guests. "No upcoming event"
  only shows when the events have really answered
- On the Day to day side the same holds for tonight's event: "The floor is not up to date", with Retry. The restaurant's own
  bookings and expected guests don't depend on the event, so they stay
- `RestaurantDashboard` has one place in the page for loading, success and failure. Mounted anew after a failure it would ask
  again, which loads again, which takes it down again: an endless spinner

### No-event banner

- Info banner "No upcoming event" / "Add an event or confirm a draft to see its operations here." with an **Events** button,
  rendered only on the event side without an event
- Follows the EventsPage alert pattern: `severity='info'` with explicit `InfoOutlined` icon, `borderRadius: 2`,
  `backgroundInput` background, `borderPrimary` border, 4px `primary.main` left accent bar, `AlertTitle` heading
  (semibold `text.primary`), `Typography variant='body2'` in `textMuted` for body

### Metrics Grid (`DashboardStatCard`)

- 4 stat cards in a 2×2 grid at every breakpoint — `gridTemplateColumns: 'repeat(2, minmax(0, 1fr))'` applies on
  mobile, tablet, and desktop alike (no responsive column-count switch), and there is no 4-across `xl` row
- **Rendered only when `hasActiveEvent` is true**
- Compact card layout (`Paper`, `elevation: 0`, `p: 1.5`, `borderRadius: 2.5`, `backgroundSurface`,
  `position: 'relative'`, `overflow: 'hidden'`) with a **uniform `1px solid` `borderPrimary` border** — the
  per-tone left-border longhands and the bottom gradient bar are gone; tone is carried by an **inset accent
  strip** as the Paper's first child: an absolute `Box` (`left: 0`, `top: 10`, `bottom: 10`, `width: 3`,
  `borderRadius: '999px'` — inset 10px from the top/bottom edges, so it never touches the corners or the
  border), `aria-hidden`, painted with the tone accent (`config.accent` in `metricToneConfig`): primary
  `#5B8CFF`, gold `#F0BB78` (beige), success `#22C55E`, warning `#F59E0B`
- **Content column** (`Stack`, `spacing: 1`, `flex: 1`, `minWidth: 0`, `height: '100%'`,
  `justifyContent: 'space-between'`): label (`body2`, `text.disabled`) at the top, value (`h4`, bold,
  `text.primary`) in the middle, and description (`caption`, `text.secondary`) at the bottom — spacing 1
  (8px gaps) between the three rows. With all four cards content-height in a max-content grid row, the
  vertical `space-between` has no slack — it engages only when a sibling card is taller (equal-height grid
  stretch), where it keeps the label pinned to the top and the description pinned to the bottom instead of
  letting them float mid-card. The column's `flex: 1` / `min-width: 0` / `height: 100%` replace the
  label's old `flex: 1` for horizontal growth and vertical fill. All three Typography rows carry
  `minWidth: 0` and are **single-line ellipsis-truncated at every breakpoint** via static `sx`
  (`whiteSpace: 'nowrap'`, `textOverflow: 'ellipsis'`, `overflow: 'hidden'` on each) — there is no
  responsive wrap/truncate switch, so longer labels still truncate in the narrowest mobile 2×2
  cards (the earlier below-600px wrap behavior was reverted by user request).
  The value keeps the same static truncation but scales its size responsively
  (`fontSize: {xs: '1.5rem', sm: '2.125rem'}` — 24px mobile, MUI h4 default 34px from sm up)
- **Icon chip** on the right (`Stack`, `direction: 'row'`, `spacing: 1`, `alignItems: 'center'`,
  `height: '100%'`, `minWidth: 0`), vertically centered: a **responsive tinted icon chip — 28×28 on mobile
  (`xs`), 40×40 from `sm` up** (`borderRadius: 1.5` → 12px static, `flexShrink: 0`, `aria-hidden`,
  background = tone accent at `0.12` alpha) holding the tone's **accent-colored icon at 18px on mobile /
  24px from `sm`** — `EventNoteOutlined` (primary), `PeopleOutlined` (gold),
  `TableRestaurantOutlined` (success), `WorkspacePremiumOutlined` (warning); chip and icon are both
  `aria-hidden`. **Placement is responsive too:** below 600px the chip is **absolutely positioned**
  (`right: 12`, `top: 50%`, `transform: translateY(-50%)`) and floats over the value row's right side —
  metric values are short (≤60px), so there is no collision — taking **no flow space**, which frees the
  **full content-column width** so the label and description can show their complete one-line text at
  ≥360px viewport widths; on 320px-class phones long labels fall back to ellipsis + the native
  `title` tooltip instead of sharing the row with a fixed-width chip. From `sm` up the chip returns to **static
  in-flow** beside the content column (desktop cards are wide); the column keeps **no right padding
  reserve**, so the label/description span the full column width at every breakpoint
- Metrics computed by `computeDashboardMetrics` from live tables, the status map, and reservations:
  - **Reservations** (description: "Active reservations"): Count of reservations with an
    active status (`pending`, `confirmed`, `arrived`, `checked_in`, `waiting` — `ACTIVE_RESERVATION_STATUSES`),
    including reservations without a table assignment (primary accent)
  - **Expected Guests** (description: "Guest count"): Sum of `guestsCount` over that
    active reservation set (gold accent)
  - **Average Occupancy** (description: "Total reservations"):
    `round(booked / total * 100)` where `booked` = tables on the canvas (positioned within canvas bounds) with
    `reserved`/`occupied` status (default `free` for unassigned tables) and `total` = tables on the canvas
    (excludes unplaced/null-position ghost tables AND positioned-but-off-canvas tables the floor page clips);
    `0` when there are no tables on the canvas (success accent)
  - **VIP Tables** (description: "Premium tables"): canvas-visible `vip_booth` tables whose status is
    `reserved`/`occupied` (warning accent)

### Desktop Two-Column Layout (lg+)

- Active-event content wraps in a CSS grid (`data-testid='dashboard-active-grid'`, `Box`, `display: 'grid'`) replacing the
  former stacked fragment
- **Columns at `lg` (≥1200px) and up:** `gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)'` — left column is twice the
  width of the right column; `alignItems: 'start'` keeps columns top-aligned
- **Two implicit rows at `lg+` (CSS auto-placement, row-major):** row 1 = metrics grid (r1c1) + LIVE STATUS card
  (r1c2); row 2 = floor preview (r2c1, left-column width) + Recent Activity card (r2c2). No
  explicit `gridTemplateRows` — rows size implicitly (`auto`), so row 1 height = taller of the metrics grid /
  LIVE STATUS card, and row 2 height = taller of the floor card / Recent Activity card; the Recent Activity
  wrapper stretches (`alignSelf: 'stretch'`) to match the floor preview's natural scale-derived height
  (`PREVIEW_MAX_HEIGHT` 600), so the card bottoms align in one line (the normal case where the recent activity
  card is shorter than the floor preview)
- **Below `lg`:** single column (`xs: '1fr'`) — the page stacks in DOM order: Overview → metric cards → floor preview →
  Live Operations Feed heading (copy inside the grid) → LIVE STATUS card → Recent Activity card. At `lg+` the floor preview and
  Recent Activity wrappers carry `order: 1`, so LIVE STATUS still comes second
- **Gap:** 24px (`gap: 3`) below `lg`, 16px (`gap: 2`) at `lg+`
- **Header row stays full-width above the grid:** `dashboard-header-row` (Overview block + desktop
  `LiveOperationsFeedHeader` instance) renders before the grid Box and is not a grid child — the desktop feed heading
  is gated on `hasActiveEvent` (hidden without an active event); loading/error/alerts also render full-width above it
- **Grid children (in DOM order):**
  - Metrics grid (`data-testid='dashboard-metrics-grid'`, `display: 'grid'`, 2×2 at all breakpoints,
    `minWidth: 0`, `alignSelf: 'stretch'`) — auto-placed at row 1, column 1; stretches so row 1 is equal-height
    (row height = max(metrics grid, LIVE STATUS card), no dead space below the shorter item)
  - Mobile feed heading wrapper (`data-testid='dashboard-feed-header-mobile'`, `Box`,
    `display: {xs: 'block', lg: 'none'}`, `minWidth: 0`) — **NO `gridColumn`** (below `lg` it stacks
    between the floor preview and LIVE STATUS in the single-column stack). At `lg+` it is `display: none` — it
    generates no box, occupies no grid cell, and CSS auto-placement skips it
  - LIVE STATUS wrapper (`data-testid='dashboard-live-status'`, `Box`, `minWidth: 0`, `alignSelf: 'stretch'`):
    `LiveStatusCard` — right after its heading, auto-placed at row 1, column 2; stretches alongside the metrics grid to fill the
    equal-height row 1 at `lg+`.
    See [Live Status Card](../features/live-status-card.md) for row semantics and derivation formulas
  - Floor preview wrapper (`data-testid='dashboard-floor-preview'`, `Box`, `order: {lg: 1}`, `gridColumn: '1'`,
    `minWidth: 0`): `EventFloorPreview` — 2nd DOM child, above the feed heading below `lg`; at `lg+` auto-placement (row-major sparse) lands it at row 2, column 1, so the card fills the
    left-column width (~789px at lg, the 2fr column), not the full section; the map box inside stays content-sized
    (`maxWidth: canvasWidth × scale`) and centered via the full-width flex wrapper (see Floor Preview)
  - Recent Activity wrapper (`data-testid='dashboard-recent-activity'`, `Box`, `order: {lg: 1}`, `minWidth: 0`,
    `alignSelf: 'stretch'`): `RecentActivityCard` — the last DOM child is **fully auto** — **no explicit `gridColumn`** (an explicit rule
    would break the mobile single-column stack). Auto-placement (row-major sparse) scans from the cursor (2,1)
    and lands it at **r2c2 automatically** — it does not flow to row 3. `alignSelf: 'stretch'` fills the row-2
    height (set by the floor preview's natural scale-derived height, `PREVIEW_MAX_HEIGHT` 600), aligning the
    card bottom with the floor preview bottom. Below `lg` the card stacks in DOM order
    after LIVE STATUS (full width)
- `minWidth: 0` on the metrics grid, mobile feed heading wrapper, LIVE STATUS wrapper, floor wrapper, and Recent
  Activity wrapper is mandatory —
  it prevents grid-track blowout (the capped, centered map box can no longer stretch tracks) and enables ellipsis
  truncation in feed rows

### Floor Preview (`EventFloorPreview`)

- Once a venue is selected and `floorPreview.view` is granted, Dashboard preloads `lazyFloorPreview.tsx`'s drawing
  and search controls alongside the floor and bookings. Both dashboards show an inline spinner if the preview
  needs to render before the code arrives.
- When a saved event layout includes `canvasData`, `useDashboardOverview` loads the snapshot validator
  and waits for it before showing the layout. Other dashboards skip that download.
- The event dashboard and restaurant dashboard share a read-only floor preview. The event view uses saved
  layout and table data from supported [event snapshots](event-floor.md), with live map data as a fallback.
  Reservation data supplies the current table status.
- For two-floor maps the selector changes the displayed layout, table counts and **Open Floor Map** destination.
  The event dashboard's overall metrics and live status cover both floors, using each canvas's own dimensions.
- **Status semantics (`deriveTableStatusMap`, consumed via `useTableStatusMap`):** `waiting`/`pending`/`confirmed`
  reservations mark a table `reserved`; `arrived`/`checked_in` mark it `occupied`. Precedence is upgrade-only
  (`occupied` > `reserved` > `free`) — a later reservation can only upgrade a table's status, never downgrade it, so
  a table stays occupied once a guest arrives regardless of Firestore document order. Waiting counts as reserved,
  keeping the preview consistent with the feed's tone accents. Tables with no active reservation are omitted from
  the map and render as `free`.
- **Layout:** a card with a header (`FloorPreviewHeader`), a divider, the map box (`role='img'`,
  `aria-label="Floor preview: {name}"`) and the legend. The header also shows when there is no floor map. It follows the
  width of the card, not of the window (`WIDE_HEADER_MIN_WIDTH`, 740px):
  - **Wide:** one row with the title, an open search field, Floor 1 / Floor 2 and **Open Floor Map** with its text.
  - **Narrow (phones):** the title with two round buttons, search and Open Floor Map (icon only, same accessible name). The
    floor switch has a row of its own, only as wide as its text, with the button that turns the floor at the other end. The search icon slides its field open over the title (`ExpandingSearch` with
    `slidesOver`) and makes way for it, so that a long name fits. A click elsewhere or Escape closes and clears the field and
    brings the icon back; ✕ only clears the text.
- **Open Floor Map** calls `onOpenFloor` with the floor on screen. The event dashboard opens
  `/operations/events/:eventId/floors/:floorId`, day to day `/operations/reservations/floor/:floorId`. Day to day hides the button from
  people who may read neither reservations nor the schedule.
- **Search:** by table name or guest, with the same rules as the floor pages (`findTablesBySearch`). Only drawn tables count.
  Tables it finds blink red (`highlightedTableIds` of `FloorDrawing`; steady red with reduced motion), and the card switches
  floors when a match is only on the other one. While searching, a line in place of the legend says what was found
  (`describeFoundTables`): "T5 · Djina Golubovic · Reserved · Floor 1", "3 tables found · 1 on Floor 2" or "No table or guest found".
  It covers the bookings behind the table colours, of the event and of day to day. People who may read neither reservations nor
  the schedule search by table only and see no guest names.
- On phones and tablets, **Rotate floor clockwise** shares the [mobile floor orientation](floor-canvas.md#mobile-floor-orientation)
  preference with operational floor views. For a 90° or 270° turn, swap the canvas width and height in the
  scale and frame calculations below. Table numbers stay upright.
- **Scaling:** `scale = min(MAX_ZOOM, containerSize.width / canvasWidth, PREVIEW_MAX_HEIGHT / canvasHeight)`
  (`MAX_ZOOM = 2` imported from `@modules/floorEditor/utils/gridUtils`, `PREVIEW_MAX_HEIGHT = 600` exported
  const in `EventFloorPreview.tsx`); frame `height` is explicit px (`boxHeight = canvasHeight × scale`), not CSS
  `aspectRatio`
- **Frame hugs content width, centered in card:** the map box is `width: 100%` of the Paper card **capped** at
  `maxWidth: canvasWidth × scale` (`frameWidth`), with `mx: 'auto'` — a compact, centered map inside the card
  instead of a letterboxed band. The frame sits in a full-width flex wrapper
  (`display: 'flex', justifyContent: 'center', alignSelf: 'stretch'`) that centers it in the card
  unconditionally; `mx: 'auto'` remains as a redundant safeguard. `useContainerSize`'s ref lives on the
  Paper card (a stable parent — avoids a resize feedback loop and mount flash); the frame width is a pure derivation
  from the measured container.
  `containerSize.height` is **never** used (frame height comes from `boxHeight`). The `PREVIEW_MAX_HEIGHT /
  canvasHeight` height term (600px cap) binds on tall canvas ratios, rendering tables ~25% larger than the old
  480px cap on height-bound canvases (e.g. a typical portrait map ~900×1305 scales at 0.46 → a ~414×600 frame; a
  landscape ~1000×800 binds at 0.75 → ~750×600). Small maps are unchanged (`MAX_ZOOM = 2` binds before the height
  term); on narrow screens the `containerSize.width / canvasWidth` width term binds first
- **Content centering:** after scaling, the positioned tables' anchor-corrected, rotated bounding box is centered **within the
  frame width, not the card**, via `offsetX = ((canvasWidth − contentWidth) / 2 − contentMinX) × scale`; `offsetY`
  derives from `boxHeight` — a table in the corner of a large canvas renders centered, not cornered
- **Table rendering:** only **on-floor-map** tables are drawn — positioned (`positionX`/`positionY` non-null) AND whose box
  intersects `[0,canvasWidth]×[0,canvasHeight]` (the same set as the LIVE STATUS Tables Occupied denominator and the
  EventAllTablesPage stats bar; unplaced ghost tables and positioned-but-off-canvas tables are excluded, matching the floor
  page). Each drawn table positioned with **anchor correction** — round tables are center-anchored (Konva
  `Circle` at `x/y` = center) and shifted up-left by one radius (`positionX - width/2`), rectangles stay top-left
  anchored and rotate around that corner. The preview uses explicit round diameter when present and rotated
  bounds for centering and visibility. Dimensions from `getTableDimensions` are scaled by `scale`.
  Seats use the shared `getTableSeats` geometry and chair surface colors, with a bench for VIP booths. All seats of a table are **one
  picture** (`getSeatPicture`), shared by equal tables, and all furniture shares one set of gradients (`DecorDefs`). With an element per
  chair the preview of a large floor had 2,600 elements and was most of the page. The tabletop
  uses the editor surface gradient. In [light mode](../stack/theme.md) every table keeps its editor outline.
  Search descriptions and the legend still use live reservation statuses. In dark mode, `DEFAULT_STATUS_COLORS`
  supplies the outlines — free = gray stroke, reserved =
  blue stroke, occupied = orange stroke (dark fill, light label text); borders use **CSS longhands only**
  (`border-width`/`border-style`/`border-color`, no `border` shorthand — a shorthand under a responsive media rule
  resets border-color to `currentColor`), with status-based widths matching the floor page: free = 2px, active = 3px,
  scaled by `scale` with a 1px floor; round tables get `borderRadius: '50%'`, other shapes `getCornerRadius(shape) *
  scale`; label text `max(8px, TABLE_SURFACE.labelSize × scale)` (up to 32px at scale 2) with `whiteSpace: 'nowrap'` — **always rendered
  in full, never truncated**: the letter T + table number (e.g., "T32") always shows completely, no ellipsis or
  mid-label clipping on any shape width. Labels wider than their shape's scaled width may symmetrically spill a few
  px outside very narrow shapes, with any spill clipped at canvas bounds by the map frame's `overflow: 'hidden'`
- **Data parity:** table/status data sources are identical to `/operations/events/:eventId/floors/:floorId` for snapshot-backed events
  (live `useTablesByFloorMap` + reservation-derived `statusMap`)
- **Legend:** dot + label + live count per status (`TABLE_STATUS_LABELS` + `countFloorStatuses` — counts over the same
  on-floor-map set as the drawn rects); counts render in
  `text.disabled` when zero; wraps on narrow screens
- **Empty states:** no floor map or invalid `canvasWidth`/`canvasHeight` (≤ 0) → "Floor map not available" notice
  with muted `MapOutlined` icon; valid map but zero tables → "No tables on this floor map" centered in the map box;
  tables with null `positionX`/`positionY`, boxes fully outside the canvas, or `scale <= 0` are skipped (if every table
  is skipped the frame stays
  blank — no centering math runs)

### LIVE STATUS Card (`LiveStatusCard`)

- Compact six-row ops snapshot for the active event — **rendered only when `hasActiveEvent` is true**;
  auto-placing at r1c2 at `lg+` (right column,
  stretched beside the metrics grid), full-width below the floor preview and the feed heading below `lg`
- Data derived entirely from the existing `useDashboardOverview` result (`activeEvent`, `tables`, `statusMap`) plus a
  direct `useReservationsByEvent(activeEvent.id, activeEvent.organizationId)` subscription — the
  overview result does not expose raw reservations, so the page subscribes to the **same query key** as the overview
  chain (TanStack dedupes — no extra network traffic). All card inputs are live.
   Rows are computed by `computeLiveStatusRows` (pure util, `useMemo`-cached on
   `[activeEvent, tables, statusMap, reservationsData, floorMap]`)
- Rows (canonical order): Current Event (event name) · Arrived Reservations (`checked_in / all event reservations` +
   thin blue progress bar) · Walk-ins (active `tag === 'Walk-in'` count) · Waiting List (`status === 'waiting'` count) ·
   VIP Tables Occupied (`vip_booth booked / vip_booth total` on the canvas — booked = `reserved`/`occupied`, no progress
   bar) · Tables Occupied (`occupied-only / tables on the canvas` + thin orange progress bar — `reserved` NOT counted)
- Full row semantics, formulas, and the denominator decision documented in
  [Live Status Card](../features/live-status-card.md)

### Live Operations Feed Header (`LiveOperationsFeedHeader`)

- Static heading block (`Stack`, `spacing: 0.2`, `minWidth: 0`): title (`h5`, bold `text.primary`) + description (`body2`,
  `text.secondary`) — both passed via the `{title, description}` props
- Centred right above the LIVE STATUS card at every width. `dashboard-header-row` uses the same columns as the cards
  (`DASHBOARD_COLUMNS_SX`)
- **Gated on `hasActiveEvent`** — renders in **two responsive instances**: one in the second column of
  `dashboard-header-row` (`display: {xs: 'none', lg: 'block'}`) and, below `lg`, one inside the grid
  (`data-testid='dashboard-feed-header-mobile'`, `display: {xs: 'block', lg: 'none'}`, below the floor preview in
  `dashboard-active-grid`); hidden entirely without an active event

### Recent Activity Card (`RecentActivityCard`)

- Single "Recent Activity" panel (`Paper`, `elevation: 0`, `p: 2`, `height: '100%'`, `borderRadius: 2.5`,
  `borderPrimary` border, `backgroundSurface`) — fed by `feedItems` from `useDashboardOverview`
- **Placement (lg+):** last DOM child, auto-placing
  at **r2c2** (right column, below the LIVE STATUS card) with no explicit `gridColumn` — the wrapper carries
  `minWidth: 0` and `alignSelf: 'stretch'`, so the Paper's
  `height: '100%'` resolves against the stretched wrapper and fills the row-2 height set by the floor preview
  (bottoms aligned). Below `lg` the grid stacks in a single column
- **Header copy:** "RECENT ACTIVITY" (`subtitle1`, semibold, `letterSpacing: '0.5px'`) + subtitle "Latest updates
  from today" (`body2`, `text.secondary`) + a `Divider` under the header (`borderColor: 'borderPrimary'`, `mb: 2`
  — 16px), rendered in both content states (rows and empty placeholder)
- **Feed construction:** newest-first sorted by the status-derived activity time (state-change statuses →
  `updatedAt`, created → `createdAt`), tie-broken by `updatedAt`, capped at **50** items — all in `buildActivityFeed`
  (`dashboardOverview.ts`); guest names resolved via the `guestLookup` Map
- **Rows (`ActivityRow`, one per reservation):** 32×32 rounded-square tinted icon container (tone-coded) + a
  content stack (`spacing: 0.5`): line 1 guest name (`body2` semibold, `text.primary`, ellipsis-truncated), line 2
  status label on its own line (`body2`, weight 500, `text.primary`), line 3 detail `caption` (ellipsis-truncated)
  `{tableLabel} • {guestsCount} guests • {title}` with **"No table assigned" in `error.main` red** when the
  reservation has no matching table; right-aligned `AccessTimeOutlined` + relative time (`just now` / `Xm ago` /
  `Xh ago` / `Xd ago`), omitted when the timestamp is unparseable
- **Row dividers:** every row `Stack` carries `borderBottom: '1px solid'` + `borderColor: 'borderPrimary'` (theme
  token `#313949` — same divider token as the LIVE STATUS card rows) with `pb: 1.25`, so the last row before the
  pagination control is separated too
- **Tone accents:** `checkedIn` = orange `#F59E0B` (`CheckCircleOutlined`), `confirmed` = blue `#3B82F6`
  (`EventNoteOutlined`), `waiting` = purple `#8B5CF6` (`ScheduleOutlined`), `muted` = neutral `textMuted`
  (`HistoryOutlined`); each icon sits on a `0.12` alpha tinted background
- **Pagination:** MUI `Pagination` (small, rounded, `aria-label='Activity pagination'`), **6 rows per page**
  (`PAGE_SIZE`), rendered **only when the feed exceeds 6 items**; the active page clamps to the valid range when the
  feed shrinks
- List semantics: `role='list'` on the rows stack, `role='listitem'` per row
- Empty `activityItems` → centered "No recent activity" placeholder (`py: 3`)
- **Rendered only when `hasActiveEvent` is true** (it is a grid child of `dashboard-active-grid`)
- Full classification matrix, timestamp rule, and known limitations in
  [Recent Activity Card](../features/recent-activity-card.md)

### Empty State (no active event)

- Centered column (flex, `textAlign: 'center'`, `gap: 2`)
- `EventBusyOutlined` icon (64px, `text.disabled`, opacity 0.4)
- "No data to show" heading (18px, semibold, `text.secondary`)
- "There is no current active event." caption (14px, muted, max-width 320px)
- `minHeight: {xs: '60vh', md: '55vh'}` — vertically centers the state in the viewport, most noticeable on mobile

### Mobile Bottom Navigation (`MobileBottomNav`)

- Drawn by `DashboardLayout`, not by the page, so it stays in its place [while pages change](navigation-drawer.md#context)
- Fixed bottom bar (`position: fixed`, `zIndex: 1400`), **mobile only** (`display: {xs: 'block', sm: 'none'}`)
- A 76px strip (`MOBILE_NAV_HEIGHT`, the space pages reserve) holds a 56px rounded, bordered panel with thin dividers
  between the tabs. The 20px below it and 12px beside it keep it clear of a phone's rounded corners and home indicator
- While the user scrolls down a page the panel [squeezes to a smaller pill](../features/shared-page-shell.md#mobile-navigation)
  inside the same strip
- The panel is 80% opaque with a 12px blur; the strip around it is see-through and lets touches pass to the page
- 4 tabs with an icon and no visible text (selected color `beige.main` with a short `gradientGold` underline); pages without a tab
  of their own highlight nothing:
  - **Overview** — `navigate('/dashboard')`, or nothing when it is already open
  - **Events** — `navigate('/operations/events')`
  - **Reservations** — `navigate('/operations/reservations')`
  - **Menu** — toggles the navigation drawer (`toggleDrawer`); tab shows selected while drawer is open
- Every tab except Menu closes the drawer

## Business Rules

1. **Conditional rendering:** Metric cards, `RecentActivityCard`, `EventFloorPreview`, and
   `LiveOperationsFeedHeader` render only when `hasActiveEvent` is true (`activeEvent !== null`); otherwise the
   no-event banner + empty state render. The feed header renders in two responsive instances when the event is
   active (desktop header-row copy + mobile grid copy). `RecentActivityCard` and `EventFloorPreview` also require their
   independent capability gates (`activityLogs.view` / `floorPreview.view`) — see Permissions above
2. **Loading gate:** While any query in the `useDashboardOverview` chain is loading, only the plain heading and the centered spinner render
3. **Error alert:** A red "Unable to load the overview" alert with Retry shows when the events, direct floor-map, tables,
   reservations or day-to-day guests fail. Errors from the two legacy `eventFloorMaps`-chain queries are excluded (best-effort
   fallback path — one of the two floor-map queries is a guaranteed-miss, so a permission failure there must not
   surface a permanent error). Without the events there is neither a no-active-event banner nor an empty state
4. **Event selection:** `selectCurrentEvent` (`src/utils/operations.ts`) picks the confirmed event that runs now, otherwise the
   next one. `activeEvent` is `null` while the Day to day tab is selected
5. **Floor map resolution:** The legacy snapshot path (`useEventFloorMap` → `originalFloorMapId` → `useFloorMap`) is
   preferred; the direct `useFloorMap(floorMapSnapshotId)` is the fallback; `null` when neither resolves
6. **Metrics:** Reservations/guests count only reservations with an active status (including `waiting` and
   unassigned); occupancy is `round(booked/total*100)` and `0` with no tables on the canvas; VIP counts only
   canvas-visible `vip_booth` tables in `reserved`/`occupied` status
7. **Table status default:** Tables absent from the status map are treated as `free` (affects occupancy, VIP count,
   legend counts, and dark-mode preview outlines). Bookings that gave their table back count as free, on both tabs; see
   [Which mode applies](restaurant-schedule.md#which-mode-applies)
8. **Activity feed:** Newest-first by status-derived activity time (state-change statuses `checked_in`/`waiting`/
   `arrived`/assigned-later → `updatedAt`, created → `createdAt`), tie-broken by `updatedAt`, capped at **50**
   (one row per reservation, current state). Tone classification per status (`checkedIn`/`confirmed`/`waiting`/
   `muted`); guest names via `guestLookup` with "Unknown" fallback; "No table assigned" (red) when the
   table reference is missing; paginated 6/page (hidden when ≤ 6 items, page clamped)
9. **Display name fallback chain:** `user.name` → `user.email` (before `@`) → "Operator", first letter capitalized
10. **Logout:** Dispatches `logoutThunk` via `handleLogout`; error alert on failure; button reflects "Logging out..."
11. **Mobile navigation targets:** Events → `/operations/events`, Reservations → `/operations/reservations`,
    Menu → drawer toggle, Overview → stay on dashboard
12. **LIVE STATUS card:** auto-placing at r1c2 (`lg+`, right column); the wrapper is **fully auto
    with no explicit `gridColumn`**, `minWidth: 0`, and `alignSelf: 'stretch'`. All six rows derive from the
    `useDashboardOverview` result + a direct
    `useReservationsByEvent` subscription (same query key as the overview chain — deduped). **All card inputs are live.** Arrived Reservations numerator counts only
    `status === 'checked_in'` reservations, denominator is **ALL event reservations** (every status incl.
    `cancelled`/`no_show`/`waiting`/`completed`, no `tableId` filter); Tables Occupied counts only tables with
    `statusMap[id] === 'occupied'` (**strict — `reserved` NOT counted**), denominator is tables on the canvas
    (`positionX`/`positionY` non-null AND the box intersects `[0,canvasWidth]×[0,canvasHeight]` — unplaced ghost
    tables and positioned-but-off-canvas tables excluded, matching the floor preview); VIP Tables Occupied =
    canvas-visible `vip_booth` tables in `reserved`/`occupied` status over the canvas-visible `vip_booth` total
    (booked / total — no progress bar, `—` when zero VIP booths); Walk-ins counts active `tag === 'Walk-in'`;
    Waiting List counts `status === 'waiting'` (same pattern as reservations-page `waitList`); zero denominators
    render `—`, bars clamp at 100%

## Edge Cases

- **Loading:** Spinner shown until every query in the chain settles
- **Query error:** Red "Unable to load the overview" alert with Retry (events / direct floor-map / tables / reservations /
  day-to-day guests — legacy eventFloorMaps-path errors are suppressed); a dash instead of unknown numbers and no floor preview
- **No active event (event-only venue or no venue):** Info banner + centered empty state shown; metric cards, Recent Activity card, floor preview,
  and the Live Operations Feed heading are all hidden
- **Device in another timezone than the venue:** `VenueTimeNotice` shows both times, with a link to the venue form
- **Zero tables on floor map:** Preview shows "No tables on this floor map"; occupancy `0%`; legend counts all zero
- **No floor map / invalid dimensions:** Preview shows "Floor map not available" notice (legend still renders with
  zero counts)
- **Table without position:** Skipped in the preview render (no layout crash)
- **Reservation without table assignment:** Feed row renders "No table assigned" in `error.main` red as the table
  segment (followed by `• {n} guests • {title}`); still counts toward Reservations / Expected Guests metrics
- **Missing guest profile:** Feed row renders "Unknown" as the guest name; guest query loading/error never blocks
  or errors the dashboard (isolated from `isLoading`/`isError`)
- **Empty feed data:** "No recent activity" placeholder; metric cards still render from reservation counts
- **LIVE STATUS — no reservations:** Arrived Reservations row renders `—` (zero denominator, no division)
- **LIVE STATUS — no tables:** Tables Occupied `—`, VIP `—`; progress bars hidden (Arrived Reservations row
  unaffected — its denominator is reservations, not tables)
- **LIVE STATUS — more checked-in than total:** impossible by construction (`checked_in` ⊆ all reservations);
  bar clamp retained as a defensive guard
- **Unparseable timestamp:** No relative-time label rendered for that feed item
- **Logout error:** Red `AppBanner` with the error message displayed below the Overview subtitle; hidden otherwise
- **Auth — not authenticated:** `AuthorizationGuard` shows nothing until `authInitialized`, then redirects to `/`
- **Auth — venue existence unresolved:** `DashboardGuard` shows `LoadingSpinner`, or `ErrorState` with retry when the
  first-run venues query failed — once resolved, redirects to `/onboarding` (onboarding incomplete) or `/venues`
  (onboarding complete)
- **Auth — no venue selected:** `DashboardGuard` redirects to `/onboarding` (onboarding incomplete) or `/venues`
  (onboarding complete); a background refetch error with resolved `hasVenues` falls through to normal routing
- **Auth — user missing name:** Fallback to email prefix or "Operator"
- **Mobile centering:** Empty state `minHeight` (60vh mobile / 55vh md+) keeps it centered when no active event

## Dependencies

| Type       | File                                              | Purpose                                                          |
|------------|---------------------------------------------------|------------------------------------------------------------------|
| Page       | `pages/Dashboard.tsx`                             | Route-level component, state orchestration                       |
| Layout     | `layout/DashboardLayout.tsx`                      | Drawer + dashboard view providers, renders NavigationDrawer      |
| Components | `components/DashboardHeader.tsx`                  | Sticky header with greeting, name, date, logout                  |
| Components | `components/DashboardStatCard.tsx`                | Individual metric card                                           |
| Components | `components/EventFloorPreview.tsx`                | Read-only scaled floor map + status legend                       |
| Components | `components/LiveStatusCard.tsx` (new)             | Six-row live ops snapshot (r1c2 grid slot)                       |
| Components | `components/LiveOperationsFeedHeader.tsx`         | "Live Operations Feed" title + description heading block (desktop: header row; mobile: grid copy above LIVE STATUS) |
| Components | `components/RecentActivityCard.tsx`              | "RECENT ACTIVITY" panel fed by reservations (paginated, 6/page)  |
| Components | `components/ActivityRow.tsx` (new)               | Tone-coded feed row (icon container, table/guests/guest line, relative time) |
| Components | `components/MobileBottomNav.tsx`                  | Mobile bottom navigation (Overview/Events/Reservations/Menu)     |
| Hooks      | `hooks/useDashboardOverview.ts`                   | Composes venue → events → floor map → reservations → tables chain |
| Hooks      | `hooks/useDashboardActions.ts`                    | Logout + logging-out/error state                                 |
| Hooks      | `hooks/useDrawer.tsx`                             | Drawer open/close/toggle state (menu tab)                        |
| Hooks      | `src/hooks/useTableStatusMap.ts`                  | Derives per-table status from reservation docs                   |
| Hooks      | `src/hooks/*.hooks.ts` (events, floorMaps, eventFloorMaps, reservations, tables) | Shared TanStack Query hooks used by the overview chain |
| Hooks      | `src/hooks/guests.hooks.ts` (`useBookingGuests`) | Guests of the event's reservations → `guestLookup` Map for feed guest names (isolated from overview loading/error) |
| Utils      | `utils/dashboardOverview.ts`                      | Metrics, activity feed, status counts, relative time |
| Utils      | `utils/dashboardEvents.ts`                        | Greeting / date / weekday formatters only                        |
| Utils      | `@modules/floorEditor/utils/tableUtils`           | `getTableDimensions`, `getCornerRadius`, `DEFAULT_STATUS_COLORS` (sanctioned cross-module import) |
| Utils      | `@modules/floorEditor/utils/gridUtils`            | `MAX_ZOOM` preview upscale cap (sanctioned cross-module import) |
| Hooks      | `@modules/floorEditor/hooks/useContainerSize`     | Responsive container measurement for preview scaling (sanctioned cross-module import) |
| Styles     | `styles/Dashboard.styles.ts`                      | `DashboardRoot` container                                        |
| Types      | `types.ts`                                        | `DashboardMetricCard`, `DashboardActivityItem`, `FloorStatusCounts`, component/result prop types |
| Redux      | `authenticationSelectors.ts`                      | `selectUser` for display name                                    |
| Redux      | `authenticationActions.ts`                        | `logoutThunk` (via `useDashboardActions`)                        |
| Package    | `@mui/icons-material`                             | `EventBusyOutlined` (empty state), `InfoOutlined` (banner), `MapOutlined` (preview notice), `EventNoteOutlined` / `PeopleOutlined` / `TableRestaurantOutlined` / `WorkspacePremiumOutlined` (DashboardStatCard tone icons), MobileBottomNav tab icons |

Older venues show only the event side until Day to day operations is enabled in the venue form.
