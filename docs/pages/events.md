# Page: Events

## Purpose

Event entity — the primary organizational unit for reservations. Events represent scheduled nights/occasions at a
venue (e.g. "Balkan Night", "Techno Saturday"). Data layer only — no dedicated UI page yet.

## Route

- (data layer only — no UI page)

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
