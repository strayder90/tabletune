# Events Module — Current State (merged from 5 legacy memories)

## Module structure
- `src/modules/events/` — page `/operations/events` (inside AuthorizationGuard + DashboardGuard), 7 source + test files
- Cross-module imports (sanctioned): `MobileBottomNav` + `useDrawer` from dashboard (shared shell)
- Orchestration: single hook `useEventsCrud.ts` (dialog state, mutations, error/success — follows `useVenueSettings` pattern)

## Status lifecycle (current truth)
- `EventStatus` = `'draft' | 'confirmed' | 'completed' | 'cancelled'` — **'planning' REMOVED**; events start Draft → get floor map → Confirmed. **'active' was REMOVED earlier** — activation flow: "Activate" menu sets event confirmed + isActive flag (see ConfirmActivateDialog) — verify current exact flow before relying on status alone.
- Draft color = orange `#F59E0B` / `rgba(245,158,11,0.12)` (inherited from old Planning)
- `Event.category` = free-text string (NOT union); `EventDisplayData.categoryLabel`; category pill hidden when empty
- Display status mapping 1:1, no remap

## Components
- `EventsPage` — header (title left, Dashboard gradient button all breakpoints, Add Event desktop-only), SegmentedTabs (Upcoming/All/Past — responsive), search (maxWidth 420 desktop, 44/52px heights, `-webkit-autofill` override), responsive card grid (1 col xs / 2 sm / 4 md), LoadMore, mobile bottom nav, floor map dialog
- `EventCard` — date block, metadata, category pill, guest count, status badge (confirmed = premium glow: layered shadow + gradient bg + pulsing 4px gradient left border `::before`), 3-dot menu with `onMouseDown`+`onClick` stopPropagation
- `EventFormDialog` — combined create/edit, RHF + Zod (inline `@utils/zodResolver`, no `@hookform/resolvers`), 7 sections, compact (no sub-headers, Stack spacing 1.5, DialogContent px 3 py 1), actions Cancel | Reset (warning) | Save/Create, small/fullWidth mobile; date/time + min/max capacity side-by-side `xs={6}`; Event Status dropdown + Category text input
- `DeleteEventDialog`, `FilterButton` (hidden/commented), `LoadMoreButton`
- Event Floor fallback page (`floorEditor/pages/EventFloorPage.tsx`): no floor map → MapOutlined 72px + "No dedicated floors found" + Go Back; `useAutoCreateFloorMap` disabled (maps created via Venue Settings)

## Editing conventions
- All styling `sx` responsive objects, theme tokens (accent colors design-specific), no SASS
- Edit dialogs: split `isFormOpen` + `editTarget` states (close clears only open); Save disabled until dirty; validate on submit only + `noValidate`; number fields = string state

## Testing notes
- MUI Menu/Dialog keep DOM mounted during exit transitions → use `not.toBeVisible()` not `not.toBeInTheDocument()`
- Key suites: eventFormSchema 10, eventMapper 9, eventDisplayMapper 15, EventFormDialog 12, DeleteEventDialog 10, useEventsCrud 12, zodResolver 6, eventsData 14, EventCard 11, EventsPage 15 — events module coverage 87-100%
