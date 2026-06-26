# Events Module Implementation

## Module Structure
- Created `src/modules/events/` with 7 source files, 6 test files
- Route: `/operations/events` → `EventsPage` (inside AuthorizationGuard + DashboardGuard)
- Cross-module imports: `MobileBottomNav` + `useDrawer` from dashboard (shared shell components)

## Components
- `EventsPage` — orchestrator: header, SegmentedTabs, search, card list, load more, floor map dialog, mobile bottom nav
- `EventCard` — rich card: date block, metadata row, category pill, guest count, status badge, 3-dot menu
- `SegmentedTabs` — three-tab toggle (Upcoming/All Events/Past Events), responsive sizing
- `FilterButton` — badge-equipped filter toggle (currently hidden/commented out)
- `LoadMoreButton` — full-width "Load More Events" button

## Key Implementation Details

### Header Layout
- `flexDirection: 'row'` always (title left, buttons right)
- Dashboard button: visible on all breakpoints, gradient `#5B8CFF → #7C5CFC`, HomeOutlined icon
- Add Event button: desktop only (`display: {xs: 'none', md: 'inline-flex'}`)

### Search Field
- `maxWidth: {md: '420px'}` on desktop (not full width)
- Input height: 44px mobile / 52px desktop
- `input:-webkit-autofill` override to kill Chrome blue autofill background

### Card Interactions
- Card click (hasFloorMap) → navigate to `/events/:eventId/floor`
- Card click (no floor map) → "No Floor Map Found" dialog
- 3-dot menu: `onMouseDown` + `onClick` both call `stopPropagation` to prevent card flash
- Card CSS: `WebkitTapHighlightColor: 'transparent'`, `'&:active': { backgroundColor: 'transparent' }`

### Mobile Bottom Nav
- Overview → `/dashboard`
- Events → `/dashboard` (both navigate away)
- Menu → `toggleDrawer()`

### SegmentedTabs Mobile
- Container padding: 3px mobile / 4px desktop
- Button padding: 6x8 mobile / 8x12 desktop
- Font: 12px mobile / 13px desktop
- minHeight: 36px mobile / 44px desktop

## Event Floor Fallback Page

### File: `src/modules/floorEditor/pages/EventFloorPage.tsx`

State machine:
- Loading → CircularProgress
- Creating → CircularProgress + "Creating floor plan..."
- **No floor map → Fallback page** (new): MapOutlinedIcon (72px), "No dedicated floors found", "Please create and assign a floor to this event.", "Go Back" button (gradient, ArrowBackRoundedIcon, navigate(-1))
- Error → "Failed to load floor plan"
- Floor map exists → FloorCanvas

Key notes:
- `useAutoCreateFloorMap` is **disabled** — floor maps created manually through Venue Settings
- When no map exists, `floorMapId` is `undefined` → now shows fallback instead of infinite spinner (was bug)

## Dummy Data
- 3 demo events have floor maps: `evt-balkan-night`, `evt-techno-saturday`, `evt-vip-sunday`
- Date format: en-US locale (`"Fri, May 29, 2026"`)
- `dateIso` field used for date comparison (not display string)

## Testing
- Events module coverage: 87-100%
- 1412 total tests across 107 files
- Key patterns: MUI Menu/Dialog keep DOM mounted during exit transitions → use `not.toBeVisible()` not `not.toBeInTheDocument()`
