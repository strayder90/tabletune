# Page: Events

## Purpose

Event entity — the primary organizational unit for reservations. Events represent scheduled nights/occasions at a
venue (e.g. "Balkan Night", "Techno Saturday"). Includes both a data layer (Firestore CRUD) and a management UI page.

## Route

- **UI page:** `/operations/events` — Events Management page (`src/modules/events/pages/EventsPage.tsx`)
- **Floor view:** `/events/:eventId/floor` — Floor map per event (`src/modules/floorEditor/pages/EventFloorPage.tsx`)
- **Guard:** `AuthorizationGuard` + `DashboardGuard` (wrapped in DashboardLayout)

## Events Management UI (`/operations/events`)

### Components

| Component        | File                                               | Purpose                                                                                                     |
|------------------|----------------------------------------------------|-------------------------------------------------------------------------------------------------------------|
| `EventsPage`     | `src/modules/events/pages/EventsPage.tsx`          | Page orchestrator — header, tabs, search, filter, card list, load more, floor map dialog, mobile bottom nav |
| `EventCard`      | `src/modules/events/components/EventCard.tsx`      | Rich card with date block, metadata, category pill, guest count, status badge, 3-dot menu (Edit/Delete)     |
| `SegmentedTabs`  | `src/modules/events/components/SegmentedTabs.tsx`  | Three-tab toggle: Upcoming / All Events / Past Events                                                       |
| `FilterButton`   | `src/modules/events/components/FilterButton.tsx`   | Badge-equipped filter toggle (currently hidden)                                                             |
| `LoadMoreButton` | `src/modules/events/components/LoadMoreButton.tsx` | Full-width "Load More Events" button                                                                        |

### Header

- **Title:** "Events Management" — responsive font 22px mobile / 28px desktop
- **Dashboard button** (visible on all breakpoints): Gradient `#5B8CFF → #7C5CFC`, `HomeOutlined` icon, navigates to
  `/dashboard`
- **Add Event button** (desktop only): Gradient `gradientPrimary`, `AddRoundedIcon`, hidden on mobile
- **Layout:** `flexDirection: 'row'` always — title left, buttons right

### Search

- `TextField` with `SearchRoundedIcon` start adornment
- `maxWidth: {md: '420px'}` on desktop (not full width)
- Input height: 44px mobile / 52px desktop
- Autofill override: `input:-webkit-autofill` with `backgroundInput` inset shadow
- Filters events by name, venue, and dateTime

### Data Display

- **Desktop/tablet:** Cards in vertical list with full metadata
- **Mobile:** Same card list, responsive padding and font sizes
- **Empty state:** Centered "No events found" with contextual message (search vs no filter)
- **Load More:** Paginated by 10 events per page (EVENTS_PER_PAGE constant)
- **Tabs:** Upcoming (future dates, no cancelled/completed), All Events (all), Past (past dates + completed)

### Card Interactions

- **Card click (with floor map):** Navigates to `/events/:eventId/floor`
- **Card click (no floor map):** Shows "No Floor Map Found" dialog with `MapOutlinedIcon`
- **3-dot menu:** Opens MUI Menu with Edit + Delete items (stopPropagation on mousedown + click prevents card flash)
- **Card hover:** `translateY(-2px)` lift + primary border + shadow elevation
- **Card active state:** Overridden to `transparent` (no blue flash when clicking menu)

### Mobile Bottom Navigation

- Three tabs: Overview (Home icon → `/dashboard`), Events (ContentPasteSearch icon → `/dashboard`), Menu (
  `toggleDrawer`)
- Fixed at bottom, visible only on `xs` breakpoint
- Both Overview and Events navigate to `/dashboard` on tap

## Event Floor View (`/events/:eventId/floor`)

See [Event Floor View](./event-floor.md) for full details.

### States

| State                  | UI                                                                                                                                                                                           |
|------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Loading**            | Centered `CircularProgress` spinner                                                                                                                                                          |
| **Creating floor map** | Spinner + "Creating floor plan..." text                                                                                                                                                      |
| **No floor map**       | Centered page: `MapOutlinedIcon` (72px), "No dedicated floors found", "Please create and assign a floor to this event.", "Go Back" button (gradient, `ArrowBackRoundedIcon`, `navigate(-1)`) |
| **Error**              | "Failed to load floor plan" error text                                                                                                                                                       |
| **Floor map exists**   | Interactive FloorCanvas with zoom/pan                                                                                                                                                        |

## Data Flow

### Inputs

- **Firestore collection:** `events/`
- **Services:** `src/services/events.ts`
- **Hooks:** `src/hooks/events.hooks.ts`
- **Query keys:** `eventKeys` in `src/hooks/queryKeys.ts`

### Outputs

- Event created with auto-generated ID via `createEvent()`
- Event + snapshot atomically via `createEventWithSnapshot()` (batch write — see EventFloorMap)
- Event updates, deletes via standard CRUD

## Types

```typescript
export type EventStatus = 'draft' | 'published' | 'active' | 'completed' | 'cancelled';

export interface Event {
    id: string;
    organizationId: string;
    venueId: string;
    name: string;
    description: string;
    startDate: string;
    endDate: string;
    floorMapSnapshotId: string | null;
    status: EventStatus;
    createdAt: string;
    updatedAt: string;
}
```

## Business Rules

1. Status lifecycle: `draft → published → active → completed` (or `cancelled` from any non-terminal state)
2. Events are venue-scoped via `venueId` and org-scoped via `organizationId`
3. Creating an event with `createEventWithSnapshot()` automatically captures the current floor map state as an
   EventFloorMap
4. The `floorMapSnapshotId` is set after the snapshot is created (batch write ensures atomicity)
5. `description` defaults to `''` when not provided
6. Events drive reservation scoping — all reservations belong to exactly one event

## Service Functions

| Function                         | Returns           | Notes                |
|----------------------------------|-------------------|----------------------|
| `getEvent(id)`                   | `Event \| null`   | Doc ID lookup        |
| `getEventsByVenue(venueId)`      | `Event[]`         | All events for venue |
| `getEventsByOrganization(orgId)` | `Event[]`         | All events for org   |
| `createEvent(data)`              | `string` (new ID) | Auto-ID via `addDoc` |
| `updateEvent(id, data)`          | `void`            | Partial update       |
| `deleteEvent(id)`                | `void`            |                      |

## Hooks

| Hook                         | Type     | Input                     | Returns         | Invalidates                               |
|------------------------------|----------|---------------------------|-----------------|-------------------------------------------|
| `useEvent`                   | Query    | `eventId`                 | `Event \| null` | —                                         |
| `useEventsByVenue`           | Query    | `venueId`                 | `Event[]`       | —                                         |
| `useEventsByOrganization`    | Query    | `orgId`                   | `Event[]`       | —                                         |
| `useCreateEvent`             | Mutation | `CreateEventInput`        | `string`        | `eventKeys.all`                           |
| `useCreateEventWithSnapshot` | Mutation | `{eventData, floorMapId}` | `string`        | `eventKeys.all` + `eventFloorMapKeys.all` |
| `useUpdateEvent`             | Mutation | `{eventId, data}`         | `void`          | `eventKeys.detail` + `all`                |
| `useDeleteEvent`             | Mutation | `eventId`                 | `void`          | `eventKeys.all`                           |

## Edge Cases

- **Missing floor map:** `createEventWithSnapshot()` throws "FloorMap {id} not found" — callers must validate
- **Empty results:** `getEventsByVenue`/`getEventsByOrganization` return `[]` when no events exist
- **Event with reservations:** Deleting an event does NOT cascade-delete reservations (caller responsibility)
- **Concurrent creation:** Auto-ID via Firestore `addDoc` — no ID collision possible

## Dependencies

| Type       | File                             | Purpose                               |
|------------|----------------------------------|---------------------------------------|
| Service    | `src/services/events.ts`         | Firestore CRUD                        |
| Hooks      | `src/hooks/events.hooks.ts`      | TanStack Query hooks                  |
| Types      | `src/types/firestore.ts`         | `Event`, `EventStatus`, input types   |
| Query keys | `src/hooks/queryKeys.ts`         | `eventKeys` factory                   |
| Sibling    | `src/services/eventFloorMaps.ts` | `createEventWithSnapshot` batch write |
