# Page: Reservations

## Purpose
Reservation management linking events, guests, and tables. Status-driven lifecycle with automatic table status synchronization (ADR-009). Data layer only — no dedicated UI page yet.

## Route
- (data layer only — no UI page)

## Data Flow

### Inputs
- **Firestore collection:** `reservations/`
- **Services:** `src/services/reservations.ts`
- **Hooks:** `src/hooks/reservations.hooks.ts`
- **Query keys:** `reservationKeys` in `src/hooks/queryKeys.ts`

### Outputs
- Reservation created with optional table assignment via batch write
- Status transitions automatically sync linked table's status and `currentReservationId`

## Types

```typescript
export type ReservationStatus = 'pending' | 'confirmed' | 'checked_in' | 'cancelled' | 'no_show';

export interface Reservation {
    id: string;
    organizationId: string;
    venueId: string;
    eventId: string;
    guestId: string;
    tableId: string | null;
    status: ReservationStatus;
    guestsCount: number;
    deposit: number;
    depositCurrency: string;
    notes: string;
    createdAt: string;
    updatedAt: string;
    createdBy: string;
}
```

## Business Rules

### Status Lifecycle (ADR-009)

```
pending ──→ confirmed ──→ checked_in
  │              │
  ├──→ cancelled └──→ cancelled
  │
  └──→ no_show
```

- Terminal states: `cancelled`, `no_show`
- `completed` and `no_show` are write-only — no transition out
- Status transitions are enforced at the service level (throws on invalid transition)

### Table Status Sync (ADR-009)

When a reservation status changes via `updateReservationWithTableSync()`:

| Reservation Status | Table Status | currentReservationId |
|---|---|---|
| `pending` | `reserved` | Set to reservation ID |
| `confirmed` | `confirmed` | Kept |
| `checked_in` | `occupied` | Kept |
| `cancelled` | `free` | Cleared to null |
| `no_show` | `free` | Cleared to null |

`createReservationWithTableAssignment()` creates the reservation and assigns the table atomically (batch write):
1. Creates Reservation document with auto-ID
2. Updates Table: sets `currentReservationId` and `status: 'reserved'`

## Service Functions

| Function | Returns | Notes |
|---|---|---|
| `getReservation(id)` | `Reservation \| null` | Doc ID lookup |
| `getReservationsByEvent(eventId)` | `Reservation[]` | All for event |
| `getReservationsByEventWithStatus(eventId, status)` | `Reservation[]` | Filtered |
| `getReservationsByVenue(venueId)` | `Reservation[]` | All for venue |
| `getReservationsByGuest(guestId)` | `Reservation[]` | Guest history |
| `createReservation(data)` | `string` (new ID) | Auto-ID |
| `createReservationWithTableAssignment(data, tableId)` | `string` (new ID) | Batch write — atomic |
| `updateReservation(id, data)` | `void` | Partial update (no table sync) |
| `updateReservationWithTableSync(id, status, tableId)` | `void` | Batch write — atomic with table |
| `deleteReservation(id)` | `void` | |

## Hooks

| Hook | Type | Input | Returns | Invalidates |
|---|---|---|---|---|
| `useReservation` | Query | `reservationId` | `Reservation \| null` | — |
| `useReservationsByEvent` | Query | `eventId` | `Reservation[]` | — |
| `useReservationsByEventWithStatus` | Query | `eventId, status` | `Reservation[]` | — |
| `useReservationsByVenue` | Query | `venueId` | `Reservation[]` | — |
| `useReservationsByGuest` | Query | `guestId` | `Reservation[]` | — |
| `useCreateReservation` | Mutation | `CreateReservationInput` | `string` | `reservationKeys.all` |
| `useCreateReservationWithTableAssignment` | Mutation | `{data, tableId}` | `string` | `reservationKeys.all` + `reservationKeys.byEvent(eventId)` + `tableKeys.all` |
| `useUpdateReservation` | Mutation | `{reservationId, data}` | `void` | `reservationKeys.detail` + `all` |
| `useUpdateReservationWithTableSync` | Mutation | `{reservationId, status, tableId}` | `void` | `reservationKeys.detail` + `all` + `tableKeys.all` + `tableKeys.detail(tableId)` |
| `useDeleteReservation` | Mutation | `reservationId` | `void` | `reservationKeys.all` |

## Edge Cases
- **No table assigned:** `tableId` is `null` until `createReservationWithTableAssignment` or manual assignment
- **Concurrent assignment:** Two staff assigning different reservations to the same table — last write wins (Firestore behavior)
- **Invalid transition:** Service throws if status change violates the lifecycle rules
- **Empty results:** All `get*` functions return `[]` when no reservations exist
- **Missing reservation on table sync:** `updateReservationWithTableSync` reads the current doc first (throws `FirestoreServiceError` if not found)

## Dependencies

| Type | File | Purpose |
|---|---|---|
| Service | `src/services/reservations.ts` | Firestore CRUD + table sync batch writes |
| Hooks | `src/hooks/reservations.hooks.ts` | TanStack Query hooks |
| Types | `src/types/firestore.ts` | `Reservation`, `ReservationStatus`, input types |
| Query keys | `src/hooks/queryKeys.ts` | `reservationKeys` factory |
| Table sync | `src/services/tables.ts` | Referenced for table updates in batch writes |
