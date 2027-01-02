# Service Layer

## Purpose
Catalogues the Firestore and auth service functions that form the application's internal data API. Audience: developers adding data operations or tracing a query to its collection.

## Overview
Modules under `src/services/` export async functions that read and write named Firestore collections. They import the shared `db`, normalize errors through `errors.ts`, and normalize dates through `formatDocumentDates`. Hooks are the only non-service callers in the client.

| Service file | Collections touched | Notable exports |
|---|---|---|
| `users.ts` | `users`, Identity Toolkit REST | `getUser`, `createUser`, `createUserAccount`, `getOwners` |
| `venues.ts`, `organizations.ts` | `venues`, `organizations` | `getVenue`, `getVenuesByOwner`, `getOrganization`, `activatePlan`, `deleteOrganization` |
| `payments.ts` | `payments` | `watchPayments`, `watchPaymentSummary`, `recordPayment`, `removePayment` |
| `cascadeDelete.ts` | everything in an event, a venue or a customer | `deleteEventWithContents`, `deleteVenueWithContents`, `deleteOrganizationWithContents` |
| `registrationRequests.ts` | `registrationRequests`, `organizations`, `users` | `approveRequest`, `declineRequest` |
| `supportMessages.ts` | `supportMessages`, `users` | `sendSupportMessage`, `watchSupportMessages`, `countNewSupportMessages`, `setSupportMessageStatus`, `deleteSupportMessage` |
| `identityToolkit.ts` | Identity Toolkit REST | `signUpWithIdentityToolkit`, `deleteAuthAccount`, `sendPasswordEmail` |
| `passwordRecovery.ts`, `emailAction.ts` | Firebase Auth | `sendRecoveryEmail`, `inspectEmailAction`, `actionFailure` |
| `events.ts`, `eventFloorMaps.ts` | `events`, `eventFloorMaps` | `createEvent`, `updateEvent`, `getEventFloorMap` |
| `floorMaps.ts`, `floors.ts` | `floorMaps`, `events`, `eventFloorMaps` | `getFloorMapUsage`, `setActiveFloorMap`, `addSecondFloor` |
| `reservations.ts`, `tables.ts`, `guests.ts` | `reservations`, `tables`, `guestProfiles` | `createReservationWithTableAssignment`, `getTablesByVenue` |
| `roles.ts`, `permissions.ts` | `roles`, `permissions` | `ensureOrgDefaultRoles`, `ensurePermissions` |
| `activityLogs.ts` | `activity_logs` | `createActivityLog`, `logActivity` |

## Architecture
Administrator password emails from `sendPasswordEmail` use the current origin and `/welcome?flow=onboarding`.
If Firebase rejects that address with `UNAUTHORIZED_DOMAIN` or `INVALID_CONTINUE_URI`, with or without an explanation behind ` : `,
the service retries once without it. Other failures propagate without retry.
Self-service recovery uses `sendRecoveryEmail` with `/?flow=recovery` on the same origin. It never retries automatically.
See the [email configuration guide](../../../email-templates/README.md) for deployment checks and the shared action URL.

`useUpdateFloorMap` sends second-floor upgrades from map settings through `addSecondFloor`. The transaction
rejects an upgrade when the map has disappeared or Floor 2 already exists, protecting concurrent edits.
The floor editor saves changes to an existing upstairs layout through `updateFloorMap`.

`reservations.ts` delegates writes to `reservation-transactions.ts`, which updates the booking and its `reservationTableLocks` documents atomically. `reservation-availability.ts` checks table capacity and time conflicts across service and event bookings. Schedule reads use the venue and date range.
Each service module owns the query and write logic for one or two collections, including tenant filters and batch operations. Batch writes implement floor-map activation. `approveRequest` writes the organization, its owner and the request in one transaction. Deletion guards such as `getFloorMapUsage` scan both direct `events.floorMapSnapshotId` references and `eventFloorMaps.originalFloorMapId` snapshots. Errors are normalized by `FirestoreServiceError` and its helpers before reaching hooks.

## Implementation Details
`src/services/identityToolkit.ts` creates accounts through the Identity Toolkit REST endpoint rather than `createUserWithEmailAndPassword()`, avoiding hijacking the administrator's active session. `src/services/reservations.ts:34` defines `ACTIVE_RESERVATION_STATUSES`, and `moveReservationToWaitingList` hardcodes `status:'waiting'` and `tableId:null`. `src/services/events.ts:151+` batch-activates one event and restores prior statuses on others. `src/services/eventFloorMaps.ts:150-235` serializes canvas and table geometry into `canvasData` and creates an immutable snapshot. `src/services/roles.ts:155-225` seeds and upgrades organization roles. `logActivity`, `getFloorMapsByOwner` and `deleteOrganization` have no non-service caller.

## Source Code References
- `src/services/users.ts` (`createUserAccount`) — Identity Toolkit account creation.
- `src/services/registrationRequests.ts` (`approveRequest`) — creates a customer.
- `src/services/reservations.ts` (`ACTIVE_RESERVATION_STATUSES`) — active status set.
- `src/services/eventFloorMaps.ts` — floor snapshots of older events; `createEventWithSnapshot` has no caller.
- `src/services/errors.ts` (`FirestoreServiceError`) — error normalization.

## Dependencies and Relationships
Services are called by the hooks in [Hooks](../../pages/tanstack-query-hooks.md) and documented from the consumer side in [Frontend Service Access](../../pages/tanstack-query-hooks.md). Their data shapes come from the adjacent [Data Model Overview](../05-data-model/data-model-overview.md). Function signatures are summarized in [API Contracts](service-layer.md).

## Important Considerations
Never call Firebase SDK methods from components or pages; add a service function instead. Preserve tenant filters and batch semantics when editing services. The unused exported functions are implemented but not reachable from app code. Snapshot versioning uses `Date.now()` rather than a Firestore update counter, which is weak version semantics. Do not store service results in Redux.

## Related Documentation
- [Section hub](backend-overview.md) and [Firestore Architecture](firestore-architecture.md).
- [Project documentation index](../../index.md) and [Firestore foundation page guide](../../pages/firestore-foundation.md).
- [Data migration roadmap](../05-data-model/migrations-and-seeding.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Service modules, collections touched, batch flows, and unused exports.
> **Verified against:** `src/services/users.ts` (`createUserAccount`), `src/services/reservations.ts` (`ACTIVE_RESERVATION_STATUSES`)
> **Not covered / gaps:** Some exported functions have no non-service caller; snapshot versioning uses `Date.now()`.
