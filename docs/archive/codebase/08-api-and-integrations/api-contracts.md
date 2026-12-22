# API Contracts

## Purpose
Documents the internal TypeScript service surface that acts as the application's data API. Audience: developers calling or extending service functions. This is not a public HTTP API; no such API exists.

## Overview
Each service module exports async functions that accept identifiers and input models and return Firestore domain types. Hooks are the intended consumers. Contracts are grouped by collection, with `src/services/errors.ts` providing the shared error type.

| Service module | Representative exported operations | Primary collection |
|---|---|---|
| `users.ts` | `getUser`, `getUsersByOrganization`, `createUser`, `createUserIfAbsent`, `createUserAccount`, `updateUser`, `deleteUser` | `users` |
| `venues.ts` | `getVenue`, `getVenuesByOwner`, `getVenuesByIds`, `createVenue`, `updateVenue`, `deleteVenue` | `venues` |
| `events.ts` | `getEvent`, `getEventsByVenue`, `getEventsByOrganization`, `createEvent`, `updateEvent`, `deleteEvent`, `setActiveEvent` | `events` |
| `eventFloorMaps.ts` | `getEventFloorMap`, `getEventFloorMapsByEvent`, `createEventFloorMap`, `deleteEventFloorMap`, `createEventWithSnapshot` | `eventFloorMaps` |
| `reservations.ts` | `getReservation`, `getReservationsByEvent`, `createReservation`, `updateReservationWithTableSync`, `moveReservationToWaitingList`, `deleteReservation` | `reservations` |
| `roles.ts`, `permissions.ts` | `getRolesByOrganization`, `updateRole`, `ensureOrgDefaultRoles`, `ensurePermissions` | `roles`, `permissions` |

## Architecture
Service functions are the stable boundary: consumers depend on exported names and Firestore model types from `src/types/firestore.ts`, not on SDK calls. The function set conceptually splits into reads that return a model or list, creates that accept an input model, updates that accept an identifier plus partial fields, and deletes that accept an identifier. `createUserIfAbsent(userId, data)` returns a boolean outcome: `false` means an existing `users/{userId}` was left untouched; `true` means this call performed the single write, so callers can gate dependent side effects. Mutations either write a single document or perform a batch when activation, snapshots, or table synchronization is involved. Signatures are defined in source and should be read there when exact parameter and return types are needed.

## Implementation Details
`src/services/reservations.ts` exports the `ACTIVE_RESERVATION_STATUSES` constant alongside its functions, and `moveReservationToWaitingList` fixes the resulting status and table assignment. `src/services/floorMaps.ts` exports `getFloorMapUsage` for delete guards and `setActiveFloorMap` for single-active-map enforcement. `src/services/events.ts` re-exports `createEventWithSnapshot` from `eventFloorMaps.ts`. `src/services/floors.ts` and `floors.hooks.ts` use the older onboarding floor-map shape in the same collection. `src/services/organizations.ts` exposes create, update, and delete functions with no non-service callers. `src/services/users.ts` also defines `IDENTITY_TOOLKIT_URL` for the outbound account-creation REST call and exports the transactional `createUserIfAbsent`, which enforces `uid: userId` after caller data and defaults `venueIds`, `isActive`, `createdBy`, `createdAt`, and `updatedAt` only on create.

## Source Code References
- `src/services/users.ts` (`createUserAccount`) — account creation contract.
- `src/services/users.ts` (`createUserIfAbsent`) — boolean create-if-absent contract used by owner bootstrap.
- `src/services/reservations.ts` (`updateReservationWithTableSync`) — reservation write contract.
- `src/services/floorMaps.ts` (`getFloorMapUsage`) — deletion guard contract.
- `src/services/errors.ts` (`FirestoreServiceError`) — shared error contract.
- `src/types/firestore.ts` (`Reservation`) — domain type used by contracts.

## Dependencies and Relationships
Contracts are implemented by [Service Layer](../../../codebase/04-backend/service-layer.md) and consumed through [Hooks](../03-frontend/hooks.md). Domain types are defined in the adjacent [Data Model Overview](../../../codebase/05-data-model/data-model-overview.md). Outbound REST details are in [External Integrations](external-integrations.md).

## Important Considerations
Do not present these functions as HTTP routes or invent request paths. Exact parameter and return types live in source; only real exported symbols are listed here. Five functions across `activityLogs.ts`, `floors.ts`, and `organizations.ts` have no non-service caller. The `guestKeys.all` cache key uses `['guest_profiles']` while the collection is `guestProfiles`; this affects cache naming only.

## Related Documentation
- [Section hub](api-overview.md) and [Service Layer](../../../codebase/04-backend/service-layer.md).
- [Project documentation index](../../../index.md) and [TanStack Query stack guide](../../../stack/tanstack-query.md).
- [Firestore foundation page guide](../../../pages/firestore-foundation.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Exported TypeScript service functions grouped by collection.
> **Verified against:** `src/services/users.ts` (`createUserAccount`, `createUserIfAbsent`), `src/services/reservations.ts` (`updateReservationWithTableSync`), `src/services/errors.ts` (`FirestoreServiceError`)
> **Not covered / gaps:** Exact parameter and return types are source-defined; no public HTTP contract exists.
