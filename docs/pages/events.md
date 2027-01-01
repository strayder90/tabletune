# Page: Events

> Last verified: 2026-11-21 (org-scoped read fix, retryable venue-error state; analytics event options)
> 2026-11-29 additive check: the Events search field now has a shared `Clear search` end adornment; strict
> `value !== ''`, whitespace non-empty, clears to `''`, and the existing pagination reset is preserved.

## Purpose

Event entity — the primary organizational unit for reservations. Events represent scheduled nights/occasions at a
venue (e.g. "Balkan Night", "Techno Saturday"). Includes both a data layer (Firestore CRUD) and a management UI page.

## Route

Successful event actions display a dismissible inline banner with a green left border above the list.

Editing from a card opens the dialog on the current list without navigating. Closing or saving it
preserves the selected tab, search, and loaded count. The edit URL remains available for direct links.
The selected tab is held in the Redux events slice. Opening, closing, or saving the Add Event form
preserves the tab across route changes without adding a tab parameter to the URL.

- **UI page:** `/operations/events` — Events Management page (`src/modules/events/pages/EventsPage.tsx`)
- **Create UI:** `/operations/events/add` — same page, create-event dialog open (`EventsPage.tsx`)
- **Edit UI:** `/operations/events/:eventId/edit` — same page, edit-event dialog open (`EventsPage.tsx`)
- **Floor view:** `/operations/events/:eventId/floors/:floorId` — Floor map per event (`src/modules/floorEditor/pages/EventFloorPage.tsx`)
- **Guard:** `AuthorizationGuard` + `DashboardGuard` (wrapped in DashboardLayout) — applies to all routes above

### Permissions (Phase 2 RBAC)

| Route                                                       | Requires        |
|-------------------------------------------------------------|-----------------|
| `/operations/events` (and the event-floor routes)            | `events` READ   |
| `/operations/events/add`                                     | `events` CREATE |
| `/operations/events/:eventId/edit`                           | `events` UPDATE |

- The `/` index redirect to `/operations/events` lives **inside** the `events` READ guard, so a user without it lands on
  the "No access" state instead of being bounced to a page they cannot open.
- **In-page controls:** the "Add Event" button is wrapped in `Can resource='events' action={CREATE}`. On `EventCard`
  the whole `⋮` overflow button disappears unless the role holds `events` UPDATE or DELETE, and its items are
  individually wrapped — Edit on UPDATE, Delete on DELETE. The card itself stays a read
  affordance for a read-only role.
- **Server side:** `events` create / update / delete are mask-gated (`can('events', 2|4|8)`) on top of the unchanged
  org-scope and `getVenueOrg` cross-check. Note the default Manager mask is `READ|CREATE|UPDATE` (7) — Manager can
  edit events but **not** delete them; only a mask of 15 (or `super_admin` / `venue_owner`) can.
- Full enforcement story: [Phase 2 RBAC summary](../phase-2-rbac-summary.md).

- **UI draft visibility:** `staff` and `hostess`, and so everyone with a custom role, see no event whose `status` is
  `draft` and no Past tab, unless their role holds events CREATE or UPDATE (`useEventVisibility`): whoever creates an event
  must be able to find it again. For everyone else, drafts are visible only on `/operations/events` in the Upcoming tab;
  Active/Past tabs, detail routes, dropdowns, dashboard, analytics, reservations, tables, floor maps, snapshots, and
  activity surfaces exclude drafts. This is a centralized UI projection: it does not alter Firestore documents, rules,
  or schemas. Event-linked reservations, snapshots, and activity entries are filtered through the shared hooks.

### Organization scope and venue-read states

The security rules gate event reads on `resource.data.organizationId`, so `useEventsByVenue(venueId, organizationId)`
**must** constrain it or Firestore denies the query. `organizationId` comes from `useActiveVenue()` **alone** — never
from `activeOrgId ?? user?.uid`. That fallback is correct for a `venue_owner` (an owner's org id *is* their own uid) but
wrong for an org-assigned team member (manager / hostess / staff), whose organization is the venue **OWNER's** uid. On a
cold load — a hard refresh on `/operations/events` or `/operations/events/add` — the venue list had not resolved yet, so
the query fired with the operator's own uid as the org and Firestore denied it. Client-side navigation only appeared to
work because the query was already cached.

`useEventsByVenue` is `enabled: !!venueId && !!organizationId`, so the read now waits for the organization instead of
guessing it. `useEventsCrud` then folds a pending condition into the returned `eventsQuery.isLoading`, because a
**disabled** TanStack Query v5 query reports `isLoading === false` (`isLoading = isPending && isFetching`) — without
that, the org-resolution window would render as "No events found" instead of a loader (and the `/edit` not-found guard
would redirect while the org was still resolving):

```
isOrgPending = !organizationId && !venuesResolved && !venuesError
```

- **`venuesResolved`** — exposed by `useActiveVenue` — is the *settled successfully* sentinel and is the correct "still
  resolving" test. `venuesError` is the *errored* sentinel, not the settled one: a staff member with no assigned venues
  leaves `useVenuesByIds` **disabled**, and a disabled v5 query reports `isLoading === false` **and** `isError === false`
  at the same time, so keying the loader on `!venuesError` alone left those users on a **permanent spinner** with no error,
  no retry and no escape.
- **`venuesError`** — a failed active-venue read — short-circuits the pending condition (a failed read is settled too) and
  reaches the page as a retryable state, not a loader.

`handleSubmit` fails closed on the same rule as `StaffPage` / `useFloorMaps`: with no resolved org (active venue not
loaded, or the venues read failed) a create is a no-op rather than a write against an empty scope.

## Events Management UI (`/operations/events`)

### Components

| Component           | File                                                  | Purpose                                                                                                  |
|---------------------|-------------------------------------------------------|----------------------------------------------------------------------------------------------------------|
| `EventsPage`        | `src/modules/events/pages/EventsPage.tsx`             | Page orchestrator — header, tabs, search, card list, load more, floor map dialog, CRUD dialogs, snackbar |
| `EventCard`         | `src/modules/events/components/EventCard.tsx`         | Rich card with date block, metadata, category dropdown, guest count, status badge, 3-dot menu (Edit/Delete) |
| `EventFormDialog`   | `src/modules/events/components/EventFormDialog.tsx`   | Combined create/edit dialog with compact single-stack layout (RHF + Zod, manual validation)              |
| `DeleteEventDialog` | `src/modules/events/components/DeleteEventDialog.tsx` | Confirmation dialog for delete                                                                           |
| `SegmentedTabs`     | `src/modules/events/components/SegmentedTabs.tsx`     | Three-tab toggle: Upcoming / All Events / Past Events                                                    |
| `LoadMoreButton`    | `src/modules/events/components/LoadMoreButton.tsx`    | Full-width "Load More Events" button                                                                     |
| `useEventsCrud`     | `src/modules/events/hooks/useEventsCrud.ts`           | Orchestration hook — dialog state, mutations, error/success feedback, `venuesError` + `handleRetry` |

## CRUD Operations

### Create

- **Add Event** button opens `EventFormDialog` in create mode
- Built from the shared form parts in `src/modules/app/components/` (`FormDialog`, `FormField`, `FormDatePicker`,
  `FormTimePicker`, `EntityFormActions`), with the label above each field. Fields, in order:
    - **Event Name** (required) and **Entry Price** (number, 0 or more, up to two decimals; starts at 0, and goes
      back to 0 when left empty) side by side
    - **Description** (multiline, optional)
    - **Event Date**, **Starts** and **Ends** (required). A new event is today. Starts is empty and always filled in by hand. Ends is
      suggested: when the venue closes that day (06:00 without day-to-day hours). It follows the date until it is changed by hand. An end
      at or before the start is on the next day. At a venue with day-to-day hours the event has to lie within them
      (`findEventHoursProblem`): the form shows "Open from 08:00 to 23:00." and refuses other times with the reason. An older event
      outside the hours can still be edited as long as its date and times stay the same. At a venue with day-to-day hours, Event Date is the evening the event belongs to: a start
      after midnight, before the venue opens and at the latest 06:00, is saved on the next calendar date
      (`getEventStartDate`), and the form then shows "After midnight: starts Fri, Dec 25 at 01:00." Lists and details
      show the calendar date. Editing without touching date or start keeps the saved date. Times are the venue's own; `VenueTimeNotice` warns when this device shows another time
    - **Event Status**: defaults to Draft, options Draft, Confirmed, Completed, Cancelled
    - **Category** dropdown (optional; the list is `EVENT_CATEGORIES` in `utils/eventCategories.ts`, and an older typed
      category stays selectable for its event)
    - **Floor map** (required; a new event starts with the venue's active map; active floor maps of the event's venue, plus the one an existing event already uses, marked
      "(inactive)" when it was deactivated)
    - **Cover image** (optional; `EventCoverField`, choose a file or drop it)
- Footer: Cancel | Reset | Create, or Save when editing. **Reset** brings back the starting values: the defaults for a new
  event, the saved values for an existing one
- Create and Save stay disabled until every required field is filled; Save also needs a change
- Closing a changed form asks first ("Unsaved Changes", No / Yes)
- A failed save shows an error banner under the header
- Success: Snackbar "Event created successfully"

#### Loading & Full-Form Disable Behavior

- **LinearProgress bar** at the top of the dialog while `isSubmitting || isDeleting || floorMapsLoading`
- When the **required floor-map dependency query is loading** (`floorMapsLoading`), the **entire form is disabled** — all fields plus Cancel/Reset/Submit buttons, and the cover dropzone is made inert — **except the CloseIcon** (X), which remains active as a deliberate escape hatch
- Rationale: `floorMapId` is required for event creation, so the form cannot be submitted until the floor-map options resolve. Optional async loads do **not** trigger full-form disable (see `.ai/context/component-architecture.md` §loading/dialog)

### Edit

- 3-dot menu → Edit → opens `EventFormDialog` in edit mode, pre-populated with existing values
- Same compact layout as create
- Save triggers partial update via `formValuesToUpdate` mapper
- Success: Snackbar "Event updated successfully"

### Delete

- EventCard 3-dot menu → Delete → opens `DeleteEventDialog` (the shared `ConfirmDeleteDialog`)
- The confirmation shows the event name and says that all its reservations go too; a failed delete shows an error banner
  inside the dialog
- Everything of the event is deleted: its reservations (whatever their status) and its saved floor. Guest profiles and
  the activity log stay. The event goes last, so after a lost connection deleting it again finishes the job
- Delete is offered only to someone who may also delete reservations (`canDeleteEvent` in `src/utils/permission.ts`)
- Success: Snackbar "Event deleted successfully"
- Query invalidation: events, saved floors and reservations, also after a failure, because a part may be gone already

### Search & Filtering

- TextField with SearchRoundedIcon

### Header

Rendered via the shared `PageHeader` component; the shell, header rhythm, and scroll reserve are described in
[Shared Page Shell](../features/shared-page-shell.md).

- **Title:** "Events" (`h4`, `fontWeight=700`, font `{xs: '1.35rem', md: '1.75rem'}`)
- **Back arrow:** left of title, `navigate(-1)` (`onBack` prop)
- **Helper text:** "Manage all events and floors." — `body1`, `rgba(255, 255, 255, 0.25)` (`helper` prop)
- **Dashboard button:** removed from all operations pages (Events, Tables, Floor Maps, Staff)
- **Burger icon** (`MenuOutlined`): visible on desktop only (`display: {xs: 'none', md: 'inline-flex'}`), `onToggleDrawer`
  prop triggers `toggleDrawer` sidebar
- **Add Event button:** in the `tools` row below the divider, far right of the search row (`ml: 'auto'`, gradient
  `#5B8CFF → #7C5CFC`); icon-only on mobile
- **Divider:** separates header from the Search + Add Event row
- **Header layout:** `Container maxWidth='lg'` with pt fallback pair `[{pt: {xs: 2, md: 3}}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]`; header container has no bottom padding

### Search

- `TextField` with `SearchRoundedIcon` start adornment
- `maxWidth: {md: '420px'}` on desktop (not full width)
- Input height: 44px mobile / 52px desktop
- Autofill override: `input:-webkit-autofill` with `backgroundInput` inset shadow
- Filters events by name, venue, and dateTime
- **Clear search:** `renderClearSearchAdornment` from `src/utils/mui/clearSearchAdornment.tsx` supplies an end
  adornment on this same field through the existing `slotProps.input`. A native `IconButton`
  (`aria-label='Clear search'`, 16px `ClearRounded`, `theme.palette.textMuted`) appears only for a strict
  `value !== ''` — whitespace-only text is non-empty and clearable — and calls `handleSearchChange('')`, so the field
  becomes exactly `''` and the button disappears. The touch target is 44×44px below `sm` and about 24×24px from `sm`;
  the `SearchRoundedIcon` start adornment stays.
- **No control-count or contract change:** there is still one search `TextField` with the same placeholder
  `Search events...`, labels, predicate, and responsive display rules. No new field instance, test id (including on
  the button), placeholder, or layout rule was introduced; the button uses native keyboard semantics with no custom
  key handler, focus management, normalization, or debounce.

### Data Display

- **Desktop/tablet:** CSS grid with `repeat(2,1fr)` on tablet, `repeat(4,1fr)` on desktop
- **Mobile:** Single column grid
- **Loading:** Page shell + header chrome + centered `LoadingSpinner`, gated on `eventsQuery.isLoading` — which includes
  the org-resolution window (`isOrgPending`), so a hard refresh shows the loader rather than an empty list while
  `useActiveVenue()` settles
- **Error (failed venue read, `venuesError`):** retryable `ErrorState` — "Unable to load the venues" + description + "Go
  Back" (`navigate(-1)`); Retry calls `handleRetry` → `refetchVenues()`
- **Error (failed event read, `eventsQuery.error`):** retryable `ErrorState` — "Unable to load the events" + description +
  collapsible error details + "Go Back"; Retry calls `handleRetry` → `refetch()` on the event query. The page previously
  ignored `eventsQuery.error` entirely and fell through to "No events found"
- Both error states reuse the shared `ErrorState` (`@modules/app/components/ErrorState`) — the same component the
  floor-maps page uses for its read failure — and deliberately do **not** fall through to the empty state, whose header
  offers an Add Event CTA, i.e. a write into a tenant whose events we could not read
- **Empty state:** Centered `EventOutlined` icon (64px) + "No events found" title with contextual message by branch — search active: "Try adjusting your search or filters to find what you're looking for."; Active tab, no filter: "There is no running event to display in this section."; other tabs, no filter: "There are no events to display in this section."
- **Load More:** Paginated by 10 events per page (EVENTS_PER_PAGE constant). `handleSearchChange(nextValue: string)`
  still resets `visibleCount` to `EVENTS_PER_PAGE` on every search change, so clearing through the new button behaves
  exactly like typing an empty query (a previously expanded list returns to the first page).
- **Tabs:** Active (confirmed events that run right now), Upcoming (not started, drafts included), Past (ended). An event moves
  by itself at its start and end, in the venue's timezone; see [Which mode applies](restaurant-schedule.md#which-mode-applies).
  Whoever doesn't see drafts doesn't see the Past tab either.

### EventCard Layout

Same on phones and desktop (`EventCard`, with `EventCardMenu`, `EventCategoryPicker` and `EventCardDetail`, on the shared `CardFrame`,
`CardMeta` and `CardMenu`). The status
colour draws the left edge and the status badge.

- **Top:** date block (month and day; month in blue), name, date, start and end time, entry price (no
  currency), a "Status" line with an "Active" badge
  while the event runs, and the round 3-dot menu
- **Middle:** category (left) and floor map name (right). With `events` UPDATE the category is a dropdown that saves at once
  ("Category updated"); without it, and always for the floor map, it is plain text
- **Bottom:** checked-in / total guests and the status badge. The total includes the wait list and leaves out cancelled
  bookings and no-shows; the info icon shows the breakdown (`EventGuestCount`)

A failed category change shows an error banner above the list.

### Active Tab — Info Banner

When the Active tab is selected and no events match (no search), an info banner renders right under the tabs:

```
┌─────────────────────────────────────────┐
│ ℹ️ No event is running now               │
│ A confirmed event appears here by itself when it starts. │
└─────────────────────────────────────────┘
```

Styled via the standard info alert pattern: `AppBanner severity='info'` with `AlertTitle`, `borderRadius: 2`, `backgroundInput` bg, `borderPrimary` border + `4px` left `primary.main`, `text.primary` title, `textMuted` body. See [component architecture info-alert pattern](../../.ai/context/component-architecture.md#2b-info-alert--banner-pattern).

### Card Interactions

- **Card click (with floor map):** Navigates to `/operations/events/:eventId/floors/:floorId`
- **Card click (no floor map):** Shows "No Floor Map Found" dialog with `MapOutlinedIcon`
- **3-dot menu:** Opens MUI Menu with Edit (primary icon), separator, and Delete (error icon) items (stopPropagation on mousedown + click prevents card flash)
- **Card hover:** `translateY(-2px)` lift + primary border + shadow elevation
- **Card active state:** Overridden to `transparent` (no blue flash when clicking menu)

### Mobile Bottom Navigation

- Three tabs: Overview (Home icon → `/dashboard`), Events (ContentPasteSearch icon → `/dashboard`), Menu (
  `toggleDrawer`)
- Fixed at bottom, visible only on `xs` breakpoint
- Both Overview and Events navigate to `/dashboard` on tap

## Event Floor View (`/operations/events/:eventId/floors/:floorId`)

See [Event Floor View](./event-floor.md) for full details.

### Table click

A click on the canvas resolves by the table's **derived** status (from reservations, not the table doc):

| Derived status | Opens                     | Check In                       |
|----------------|---------------------------|--------------------------------|
| free           | `ReservationFormDialog` (create) | —                        |
| reserved       | `ReservationDetailModal`  | **Yes** (with `reservations` UPDATE) |
| occupied       | `ReservationDetailModal`  | **No** — Check In *is* the `reserved → occupied` write, so the affordance is withheld |

Reserved and occupied share the same read view for every role; editing is reached from the modal's **Edit** button
(navigating to `…/tables/:tableId/edit`), never by pushing a host into a form. A busy table with no active reservation
falls back to the create form instead of opening an empty modal.

### States

| State                  | UI                                                                                                                                                                                           |
|------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Loading**            | Centered `CircularProgress` spinner                                                                                                                                                          |
| **Creating floor map** | Spinner + "Creating floor plan..." text                                                                                                                                                      |
| **No floor map**       | Centered page: `MapOutlinedIcon` (72px), "No dedicated floors found", "Please create and assign a floor to this event.", "Go Back" button (gradient, `ArrowBackRoundedIcon`, `navigate(-1)`) |
| **Error**              | "Unable to load the floor" error text                                                                                                                                                       |
| **Floor map exists**   | Interactive FloorCanvas with zoom/pan                                                                                                                                                        |

## Data Flow

### Inputs

- **Firestore collection:** `events/`
- **Services:** `src/services/events.ts`
- **Hooks:** `src/hooks/events.hooks.ts` — `useEventsByVenue(venueId, organizationId)` (list),
  `enabled: !!venueId && !!organizationId`
- **Venue + org:** `src/hooks/useActiveVenue.ts` — supplies `venueId`, `organizationId`, `venuesError`,
  `venuesResolved` and `refetchVenues`; also the venue-name lookup on each card
- **Query keys:** `eventKeys` in `src/hooks/queryKeys.ts`
- **Orchestration:** `src/modules/events/hooks/useEventsCrud.ts` — dialog state, mutations, error/success feedback, and
  the `handleRetry` that re-runs whichever read failed (venue list, else the event query)

### Outputs

- Event created with auto-generated ID via `createEvent()`
- Event updates, deletes via standard CRUD

## Types

```typescript
export type EventStatus = 'draft' | 'confirmed' | 'completed' | 'cancelled';
export type EventVisibility = 'public' | 'private' | 'invite-only';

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
    category?: string;
    visibility?: EventVisibility;
    entryPrice?: number;     // missing on older events, read as 0
    contactEmail?: string;
    contactPhone?: string;
    externalUrl?: string;
    tags?: string[];
    coverImageUrl?: string;
    isActive?: boolean;      // left over from hand-activated events, no longer used
    createdAt: string;
    updatedAt: string;
}

// Form types (src/modules/events/validation/eventFormSchema.ts)
type EventFormValues = z.infer<typeof eventFormSchema>;
// Fields: name, venueId, category, description, startDate, endDate, startTime, endTime,
//         entryPrice, coverImageUrl
```

## Business Rules

1. Status lifecycle: `draft → confirmed → completed` (or `cancelled` from any non-terminal state)
2. Events are venue-scoped via `venueId` and org-scoped via `organizationId`. The org id is the **venue owner's uid**
   for an owner *and* for an org-assigned team member, resolved from `useActiveVenue()` — never the signed-in
   operator's own uid, which produced a Firestore "You don’t have access" on a hard refresh
3. An event uses the live floor: `floorMapSnapshotId` holds the id of the chosen floor map, not of a copy. Later changes to
   the room and its tables show up in the event, because events and restaurant bookings share the same tables
4. Older events can point to a stored copy in `eventFloorMaps`. Those are still shown; the app no longer makes new ones
   (`createEventWithSnapshot()` has no caller)
5. The reference (`events.floorMapSnapshotId`, for older events `eventFloorMaps.originalFloorMapId`) is what the
   floor-map delete-in-use guard (`deleteFloorMap` in `src/services/floorMaps.ts`) detects — a referenced floor map
   cannot be deleted
6. `description` defaults to `''` when not provided; `entryPrice` defaults to `0`, `coverImageUrl` to `null`
7. Events drive reservation scoping — all reservations belong to exactly one event
8. Create/Edit form uses RHF + Zod validation (manual via `eventFormSchema.safeParse(values)` in onSubmit handler),
   which also rejects a negative entry price
9. Deleting an event also deletes its reservations and its saved floor (`deleteEventWithContents` in
   `src/services/cascadeDelete.ts`)
10. Events are never activated by hand. A `confirmed` event runs from its start to its end; to start a draft, set its status
    to Confirmed
11. **A failed read is not an empty list.** A failed venue read (`venuesError`) or a failed event read
    (`eventsQuery.error`) renders a retryable `ErrorState`, never the "No events found" empty state whose header offers
    an Add Event CTA.

12. **Reporting scope:** [Analytics & Reports](analytics-reports.md) reuses the same `useEventsByVenue` read and offers
    **every** event of the active venue in its filter dropdown, regardless of status or date. Only the event chart
    itself lists events with at least one matching reservation.

## Service Functions

| Function                         | Returns           | Notes                                                         |
|----------------------------------|-------------------|---------------------------------------------------------------|
| `getEvent(id)`                   | `Event \| null`   | Doc ID lookup                                                 |
| `getEventsByVenue(venueId)`      | `Event[]`         | All events for venue                                          |
| `getEventsByOrganization(orgId)` | `Event[]`         | All events for org                                            |
| `getCurrentEvents(orgId)`        | `Event[]`         | Started in the last three days, or later. `watchCurrentEvents` listens |
| `createEvent(data)`              | `string` (new ID) | Auto-ID via `addDoc`; new fields default to `null`/`'public'` |
| `updateEvent(id, data)`          | `void`            | Partial update                                                |
| `deleteEvent(id)`                | `void`            | Also deletes its reservations and saved floor                 |

## Hooks

| Hook                           | Type     | Input                     | Returns            | Invalidates                               |
|--------------------------------|----------|---------------------------|--------------------|-------------------------------------------|
| `useEvent`                     | Query    | `eventId`                 | `Event \| null`    | —                                         |
| `useEventsByVenue`             | Query    | `venueId, organizationId, options?` | `Event[]`   | —                                         |
| `useCurrentEvents`             | Query    | `venueId, organizationId` | `Event[]`          | —                                         |
| `useKnownEvents`               | Query    | `venueId, organizationId, ids, {withDrafts}` | `Event[]` | —                              |
| `useEventsByOrganization`      | Query    | `orgId`                   | `Event[]`          | —                                         |
| `useCreateEvent`               | Mutation | `CreateEventInput`        | `string`           | `eventKeys.all`                           |
| `useCreateEventWithSnapshot`   | Mutation | `{eventData, floorMapId}` | `string`           | `eventKeys.all` + `eventFloorMapKeys.all` |
| `useUpdateEvent`               | Mutation | `{eventId, data}`         | `void`             | `eventKeys.detail` + `all`                |
| `useDeleteEvent`               | Mutation | `eventId`                 | `void`             | `eventKeys`, `eventFloorMapKeys`, `reservationKeys` |
| `useEventsCrud` (module-level) | State    | (none)                    | `EventsCrudReturn` | Manages dialog state + triggers mutations |

**Which list a page uses.** The dashboard, the Scheduler, the Reservations page and the restaurant floor use `useCurrentEvents`. Nobody
closes an event that is over, so a list by status would grow for years; this one holds the last three days and everything to come,
whatever its status. Three days cover an event that runs through the night, the guests who still have its tables, and every time
zone. A page that names an older event (a link, a booking of the shown day) reads that one by its id with `useKnownEvents`.
An id that is no event, or one of another organization, counts like a deleted event: the page opens without it and says nothing.
The list covers the whole organization, because that is the query with an index; the hook keeps the events of the venue.
The Events page, analytics and the reservation form still read all events.

## Validation (Zod Schema)

Form validation in `src/modules/events/validation/eventFormSchema.ts`:

- Required: `name`, `venueId` (min 1 char), `startDate`, `endDate`
- `entryPrice`: kept as text while editing, 0 or more with up to two decimals; `eventMapper` turns it into a number
- `endTime`: required; `eventTimes` in `eventMapper` puts an end at or before the start on the next day

## Mappers

`src/modules/events/utils/eventMapper.ts`:

- `eventToFormValues(event, venue)`: Firestore `Event` → form state (splits ISO dates into date+time)
- `formValuesToCreate(values, orgId)`: Form → `CreateEventInput` (joins date+time, maps tags array)
- `formValuesToUpdate(values)`: Form → `UpdateEventInput` (same mapping, no orgId)

## Event Display Mapping

`src/modules/events/utils/eventDisplayMapper.ts`:

- `mapFirestoreEventToDisplayData(event, venueName, venue, now)`: Firestore `Event` → `EventDisplayData` (used by EventCard)
- `mapFirestoreEventsToDisplayData(events, venueNameMap, venue, now)`: Batch version

## Hooks

| Hook                         | Type     | Input                     | Returns         | Invalidates                               |
|------------------------------|----------|---------------------------|-----------------|-------------------------------------------|
| `useEvent`                   | Query    | `eventId`                 | `Event \| null` | —                                         |
| `useEventsByVenue`           | Query    | `venueId, organizationId, options?` | `Event[]` | —                                         |
| `useEventsByOrganization`    | Query    | `orgId`                   | `Event[]`       | —                                         |
| `useCreateEvent`             | Mutation | `CreateEventInput`        | `string`        | `eventKeys.all`                           |
| `useCreateEventWithSnapshot` | Mutation | `{eventData, floorMapId}` | `string`        | `eventKeys.all` + `eventFloorMapKeys.all` |
| `useUpdateEvent`             | Mutation | `{eventId, data}`         | `void`          | `eventKeys.detail` + `all`                |
| `useDeleteEvent`             | Mutation | `eventId`                 | `void`          | `eventKeys`, `eventFloorMapKeys`, `reservationKeys` |

## Edge Cases

- **Missing floor map:** `createEventWithSnapshot()` throws "FloorMap {id} not found" — callers must validate
- **Empty results:** `getEventsByVenue`/`getEventsByOrganization` return `[]` when no events exist
- **Event with reservations:** they are deleted with it, and their tables are free again
- **Concurrent creation:** Auto-ID via Firestore `addDoc` — no ID collision possible
- **Org not resolved yet:** the query stays `enabled: false`; the page shows the loader (`isOrgPending` folded into
  `eventsQuery.isLoading`), never the empty state
- **Org resolved, actor has zero venues** (`venuesResolved === true`, empty list): the empty state renders — the
  legitimate "this account has no venues" answer
- **Failed venue read:** `venuesError` → retryable `ErrorState` "Unable to load the venues"; Retry re-runs the venue list
  via `refetchVenues`
- **Failed event read:** `eventsQuery.error` → retryable `ErrorState` "Unable to load the events"; Retry re-runs the event
  query
- **Create with no resolved org:** fail-closed no-op, never a write with `organizationId: ''`

## Dependencies

| Type       | File                             | Purpose                               |
|------------|----------------------------------|---------------------------------------|
| Service    | `src/services/events.ts`         | Firestore CRUD                        |
| Hooks      | `src/hooks/events.hooks.ts`      | TanStack Query hooks                  |
| Hooks      | `src/hooks/useActiveVenue.ts`    | Role-aware venue + org resolution; supplies `venuesError`, `venuesResolved`, `refetchVenues` |
| Hooks      | `src/hooks/reservations.hooks.ts` (`useReservationsByEvents`) | Guest counts of the events on screen |
| Hooks      | `src/hooks/floorMaps.hooks.ts`   (`useFloorMapsByVenue`) | Floor-map names on each card        |
| Error      | `ErrorState` from `@modules/app/components` | Retryable page-level error state        |
| Types      | `src/types/firestore.ts`         | `Event`, `EventStatus`, input types   |
| Query keys | `src/hooks/queryKeys.ts`         | `eventKeys` factory                   |
| Sibling    | `src/services/eventFloorMaps.ts` | `createEventWithSnapshot` batch write |
