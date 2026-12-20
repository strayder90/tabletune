# Events

## Purpose

This page describes event listing, creation, editing, activation, and deletion. It is written for developers working on event workflows and for reviewers checking status transitions and snapshot creation.

## Overview

`EventsPage` shows events in tabbed lists with search and filtering. Creation can capture a floor-map snapshot through `createEventWithSnapshot`. `EventStatus` is `draft|confirmed|completed|cancelled`; visibility is `public|private|invite-only`.

| Route | Operation |
|---|---|
| `operations/events` | List (`events:READ`) |
| `operations/events/add` | Create (`events:CREATE`) |
| `operations/events/:eventId/edit` | Update (`events:UPDATE`) |
| `operations/events/:eventId/floors/:floorId` | [Event floor view](../07-features/floor-editor.md) |

## Architecture

`useEventsCrud` owns create/update/activate/deactivate/delete. `setActiveEvent` batch-activates a venue's target event and restores prior status on the others. `eventMapper` and `eventDisplayMapper` translate between Firestore documents, form values, and display data.

## Implementation Details

Success feedback uses an inline, dismissible banner styled like the page's empty-state notice, with a green left border.
The shared `SuccessBanner` renders the alert for events and restaurant floor assignments.

Card edits use the local `useEventsCrud` dialog state so the list and its selected tab remain mounted.
The Events page stores its selected tab in the in-memory `events` Redux slice, preserving it across
the Add Event route and return navigation.
Direct edit URLs continue to use URL-derived dialog state.

1. **Entry point:** `operations/events` renders `EventsPage` (`src/modules/events/pages/EventsPage.tsx`).
2. **Components:** `EventCard`, `EventFormDialog`, `ConfirmActivateDialog`, `DeleteEventDialog`, `SegmentedTabs`, `FilterButton`, `LoadMoreButton`.
3. **Hooks / state:** `useEventsCrud`, `useEventsByVenue`, `useCreateEventWithSnapshot`; query keys `eventKeys`, `eventFloorMapKeys`.
4. **Services called:** `src/services/events.ts` (`getEvent`, `createEvent`, `updateEvent`, `deleteEvent`, `setActiveEvent`), `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`).
5. **Collections accessed:** `events`, `eventFloorMaps`, plus `floorMaps` and `tables` during snapshot creation.
6. **Authorization checks:** `PermissionGuard` gates events READ/CREATE/UPDATE; rules enforce `can('events', action)` plus org/venue cross-checks.
7. **Post-success behaviour:** Activation writes `status:'confirmed'` and `previousStatus`; deactivation restores `previousStatus || 'draft'`; `eventKeys` are invalidated.
8. **Error handling:** `eventFormSchema` validates input; confirm/delete dialogs and normalized service errors surface failures.
9. **Draft visibility:** `src/utils/eventVisibility.ts` centralizes the UI-only projection. Staff/Hostess never see drafts and the Events page hides Past for them. Other roles receive drafts only from `useEventsByVenue(..., {includeDraftEvents:true})` on the Events Upcoming tab; ordinary event/detail/list paths exclude drafts. Event-linked reservation/snapshot/activity hooks filter by visible event IDs. Firestore rules and event data are unchanged.

## Source Code References

- `src/modules/events/pages/EventsPage.tsx` (`EventsPage`)
- `src/modules/events/hooks/useEventsCrud.ts` (`useEventsCrud`)
- `src/services/events.ts` (`setActiveEvent`)
- `src/modules/events/validation/eventFormSchema.ts` (`eventFormSchema`)
- `src/modules/events/utils/eventDisplayMapper.ts` (`mapFirestoreEventToDisplayData`)

## Dependencies and Relationships

Events create the snapshots used by the [Floor Editor](../07-features/floor-editor.md) and scope [Reservations](../07-features/reservations.md). Floor-map deletion is guarded by usage scans in [Floor Maps](../07-features/floor-maps.md). External reference is [Pages: Events](../../pages/events.md).

## Important Considerations

- Only one event per venue is active; `setActiveEvent` uses a batch write, not a transaction.
- `dates` are normalized through `src/utils/date-utils.ts`; the `dateIso` index field is not present in the current model (index drift).
- Status display labels and colors come from `src/modules/events/utils/eventsData.ts`.
- Snapshot creation uses `Date.now()` for `originalFloorMapVersion`.

## Related Documentation

- [Pages: Events](../../pages/events.md)
- [Floor Editor](../07-features/floor-editor.md)
- [Data Lifecycle](../05-data-model/data-lifecycle.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Event CRUD, activation, status values, and snapshot creation.
> **Verified against:** `src/modules/events/hooks/useEventsCrud.ts` (`useEventsCrud`), `src/services/events.ts` (`setActiveEvent`)
> **Not covered / gaps:** Concurrent activation behaviour is UNKNOWN.
