# Dashboard — Current State (Aug 2026)

Canonical detail lives in docs: `.ai/context/dashboard-data-contract.md`, `docs/pages/dashboard.md`, `docs/features/recent-activity-card.md`, `docs/features/live-status-card.md`. This memory = quick-reference + things NOT in docs. For history see `tabletune/dashboard/request-log` (mem:tabletune/dashboard/request-log).

## Layout (settled)
- `dashboard-active-grid` `{xs:'1fr', lg:'minmax(0,2fr) minmax(0,1fr)'}`, gap `{xs:3, lg:2}`, `alignItems:'start'`
- DOM children: metrics (r1c1, alignSelf stretch) → `dashboard-feed-header-mobile` (2nd DOM child, display:none ≥sm, NO grid cell — CSS auto-placement skips it) → LIVE STATUS (`dashboard-live-status`, 3rd DOM / 2nd RENDERED, r1c2, alignSelf stretch, Paper height 100%) → floor (`dashboard-floor-preview`, gridColumn '1', r2c1) → Recent Activity (`dashboard-recent-activity`, 5th DOM / 4th RENDERED, r2c2, alignSelf stretch, minWidth 0, NO gridColumn)
- Desktop feed heading = separate instance `dashboard-feed-header-desktop` in `dashboard-header-row` (display none <sm), hidden during loading because it lives inside `dashboard-header-row`, which is gated on `!isLoading` (per user request — see `docs/pages/dashboard.md` Loading State); still requires `hasActiveEvent` to render after loading completes
- Below-lg order: header row → metrics → mobile feed heading → LIVE STATUS → floor → Recent Activity

## Bottom alignment (ONE-DIRECTIONAL — recurring failure)
- Mechanism: grid `alignItems:'start'` + recent wrapper `alignSelf:'stretch'`; works ONLY while recent content SHORTER than floor (track = tallest item)
- PAGE_SIZE = **6** (user-set, commit 7a157512) keeps recent below floor height; divider `mb: 2` (16px)
- Any content growth (rows, typography, divider margin) re-breaks bottoms; robust fix = symmetric stretch BOTH wrappers + floor Paper height:'100%' (evaluated, not applied)

## Key components / facts
- `EventFloorPreview.tsx`: PREVIEW_MAX_HEIGHT = 600; scale = min(MAX_ZOOM, width/canvasWidth, PREVIEW_MAX_HEIGHT/canvasHeight); boxHeight = canvasHeight×scale (NEVER containerSize.height); frame mb 3.5 (28px center math: 61 above vs 32 below); ref ON PAPER; round tables center-anchored; MAX_ZOOM from `@modules/floorEditor/utils/gridUtils`; on-floor set via `getOnFloorMapTables` (floorEditor/utils/tableUtils.ts — tables→dashboard import FORBIDDEN, helpers live in floorEditor)
- `RecentActivityCard.tsx`: PAGE_SIZE 6, render-time clamp `safePage`, MUI Pagination hidden ≤6 items, header Divider borderPrimary mb 2 (16px)
- `LiveStatusCard.tsx` + `computeLiveStatusRows` (dashboardOverview.ts): Reservations = checked_in/ALL event reservations; Tables Occupied = strict 'occupied' on-floor set; VIP/Walk-ins/Waiting; zero denominators → '—'; DASHBOARD_POLL_INTERVAL_MS = 30_000; live card = instantaneous, metrics = aggregate (intentional divergence)
- Feed: `buildActivityFeed`/`classifyActivity`/`getActivityTime`/`isTableAssignedLater` (Δ 300_000ms); ACTIVITY_FEED_LIMIT 50; guestLookup via polled useGuestsByOrganization (30s, full org read — accepted cost); guest loading/error isolated from dashboard isLoading/isError; tones checkedIn(orange)/confirmed(blue)/waiting(purple)/muted
- Polling: useEventsByVenue/useFloorMap/useTablesByFloorMap/useReservationsByEvent support optional `{refetchInterval}`; useEventFloorMap(snapshotId) NOT polled (immutable + guaranteed-miss); Dashboard subscribes reservations directly (same query key → TanStack dedupe, zero extra network)
- Reservation lifecycle: edit-mode LIFECYCLE_STATUS `occupied: 'checked_in'` (NOT 'arrived'); create path hardcodes 'confirmed'; deriveTableStatusMap maps arrived+checked_in → 'occupied'

## Residual risks / open items
- Transient 30s refetch failure on any polling query → red "Failed to load dashboard data." banner over stale data (future: gate on `!data`)
- Firestore ~10 reads/min per open dashboard (5 queries × 2/min)
- "Reservations N/M" counts PARTIES not SEATS; numerator strict checked_in (arrived excluded — verify check-in flow); denominator = ALL reservations incl. cancelled/no_show/waiting
- EventAllTablesPage LIST shows all tables (assignment inventory) vs stats bar on-floor — intentional
- Create-mode 'Occupied'→'confirmed' (ReservationFormDialog:289, LOW); 7 act() warnings in ReservationFormDialog.test.tsx
- Pre-existing global coverage threshold failure — OUT OF SCOPE

## Test baselines
- Dashboard module 17 files / **247 tests** (Dashboard 25, RecentActivityCard 13, ActivityRow 13, DashboardStatCard 4, LiveStatusCard 14, EventFloorPreview 30, dashboardOverview 79, useDashboardOverview 14)
- Full suite 130 files / **1935** tests
- Test runner: `docker exec -w /usr/src/app react_app npx vitest run <path>`; lint host `npm run lint`; tsc via docker; getMediaRuleStyle helper (happy-dom drops min(), grid-column:1 serializes '1')
- Docs drift: `npm run docs:drift` (scripts/docs-drift.mjs) — run before commit after any constant change

## Docs map (dashboard knowledge)
- `.ai/context/dashboard-data-contract.md` — formulas, grid, polling, PAGE_SIZE, divider, gating (agents' source of truth)
- `docs/pages/dashboard.md` — user doc: layout, frame centering mb 3.5 math, header button/divider, entries
- `docs/features/recent-activity-card.md` — feed matrix + 5 known limitations + Dependencies/Test-Coverage tables
- `docs/features/live-status-card.md` — LIVE STATUS formulas binding + grid child indices
- `docs/pages/testing.md` — per-page test descriptions (includes pagination count claims)
- `docs/pages/event-floor.md` — entry points (Open Floor Map button, EventsPage click, TableCard nav)

## Next possible (user-driven backlog)
- Phase 5: wire logActivity into reservation mutation onSuccess → Table Changed activity type + exact timestamps (kills 5-min heuristic)
- Test-gap polish: ActivityRow secondary-line truncation, full-tie sort stability
- Legend-wrap LOW (over-correction ~10-16px on <300px cards)
