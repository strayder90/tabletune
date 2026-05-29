# Page: Event Floor View

## Purpose

Handoff destination from the Dashboard event cards. Intended to host a floor/table layout view for managing reservations at a specific event. Currently a placeholder/shell page.

**Route configuration:** `src/modules/routes.tsx:29-32`

## Route

- **URL:** `/events/:eventId/floor`
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated
- **Navigation entry point:** Clicking an event card in `Dashboard` → `handleOpenEventFloor(eventId)` → `navigate('/events/:eventId/floor')`

## User

Nightclub staff who need to view and manage the floor layout, table assignments, and reservations for a specific event.

## Data Flow

### Inputs
- **URL param:** `eventId` via `useParams()` — defaults to `'unknown-event'` if missing

### Outputs
- **Navigation:** "Back to Dashboard" button navigates to `/dashboard`
- **No Redux actions:** This page does not dispatch any Redux actions

### Dependencies
- `themePalette` from `@utils/mui` — for inline styles (no styled components)
- No hooks, services, or data sources currently connected

## UI Sections

### Back Navigation
- Outlined button with `ArrowBackRounded` icon labeled "Back to Dashboard"
- Hover effect changes border color to primary blue

### Event Identifier Chip
- Small chip in the top-right reading "Event Floor View"
- Styled with `backgroundInput` and `textSecondary` colors

### Page Title
- "Event Floor Management" — large heading (h4), bold

### Event Details
- Shows the event ID from the URL param: "Event ID: **{eventId}**"

### Placeholder Note
- Informational text explaining this route is the handoff destination and is ready for floor/table layout implementation

## Business Rules

1. **Fallback ID:** If `eventId` is undefined, defaults to `'unknown-event'`
2. **No auth data needed:** Does not read Redux auth state beyond the guard
3. **No data fetching:** Pure presentational shell with no backend or dummy data integration

## Edge Cases

- **Loading:** No loading state — the page renders immediately (no async data)
- **Empty:** No empty state — content is always present
- **Error:** No error handling — page always renders successfully
- **Auth — not authenticated:** Blocked by `AuthorizationGuard` before this page renders
- **Missing eventId:** Falls back to `'unknown-event'` in the display text
- **Invalid eventId:** No validation; any string is accepted as-is

## Dependencies

| Type         | File                  | Purpose                         |
|--------------|-----------------------|---------------------------------|
| Page         | `EventFloorView.tsx`  | Route-level shell page          |
| Route config | `routes.tsx`          | Route definition + guard        |
| Theme        | `utils/mui/theme.ts`  | `themePalette` for inline styles|
