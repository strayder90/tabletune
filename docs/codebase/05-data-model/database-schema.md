# Database Schema

## Purpose

This page enumerates the Firestore collections and their field shapes. It is written for developers implementing services and for reviewers checking data-model changes.

## Overview

Document shapes are declared as TypeScript interfaces in `src/types/firestore.ts`. Services map `Create*` and `Update*` input types to stored documents and normalize dates through `formatDocumentDates`. The table below maps each interface to its collection.

| Interface | Collection |
|---|---|
| `Organization`, `Venue` | `organizations`, `venues` |
| `AppUser`, `Role`, `Permission` | `users`, `roles`, `permissions` |
| `FloorMap`, `Table`, `Event`, `EventFloorMap` | `floorMaps`, `tables`, `events`, `eventFloorMaps` |
| `GuestProfile`, `Reservation`, `ActivityLog` | `guestProfiles`, `reservations`, `activity_logs` |

## Architecture

The schema is a set of top-level collections queried with `collection(db, ...)` and `where` filters. There are no `collectionGroup()` queries in source. Tenant scope is carried on each document as `organizationId` and, for venue-scoped documents, `venueId`. Field-level enums (`EventStatus`, `ReservationStatus`, `RoleKind`, `CapabilityKey`, and others) live in the same types module.

## Implementation Details

The actively referenced collections and their key fields are:

| Collection | Key fields | Tenant scope |
|---|---|---|
| `organizations/{id}` | `name`, `slug`, `status` (`trial`, `active`), `ownerId`, `trialDays`, `trialStartedAt`, `pausedAt`, `plan`, `requestedPlan`, `billingPeriod`, `planRequestedAt`, `planContact`, `planMessage`, `deletionRequestedAt`, `deletionReason`, `requestedAt`, `createdBy` | org root; `organizationId == ownerUid` |
| `users/{uid}` | `organizationId`, `role`, `roleId`, `venueIds`, `isActive`, `preferences`, canonical `phoneNumber: string \| null` (no legacy `phone`) | org; `roleId` points to a same-org role |
| `venues/{id}` | `organizationId`, `ownerId`, `name`, `type`, `active`, optional `timeZone`, `serviceHours`, `defaultFloorCount` | org, owner |
| `roles/{id}` | `organizationId`, `kind`, `permissions`, `capabilities` | org; seeded IDs `<orgId>:<kind>` |
| `permissions/{id}` | `type`, `resource`/`capability`, `actions`, `groupId` | global read-only catalog |
| `floorMaps/{id}` | `venueId`, `organizationId`, `canvasWidth`, `canvasHeight`, `gridStep`, `activeMap`, optional `secondLevel` | org and venue, also holds legacy onboarding shape |
| `tables/{id}` | `venueId`, `floorMapId`, optional `level`, `label`, `capacity`, `shape`, geometry fields | venue, no status field |
| `events/{id}` | `organizationId`, `venueId`, `name`, `status`, `floorMapSnapshotId`, `previousStatus` | org and venue |
| `eventFloorMaps/{id}` | `eventId`, `venueId`, `organizationId`, `originalFloorMapId`, `canvasData` | org and venue; immutable |
| `guestProfiles/{id}` | `organizationId`, `firstName`, `lastName`, `phoneNumber: string \| null`, `email`, `tags` | org; non-blank `phoneNumber` dedup |
| `reservations/{id}` | `organizationId`, `venueId`, `guestId`, optional `guestName`, `tableId`, `status`; event bookings have `eventId`, `date`, `time`; service bookings have `bookingType: service`, `serviceDate`, timestamp `startsAt`, `endsAt` | org, venue |
| `reservationTableLocks/{tableId}` | `organizationId`, `venueId`, `revision`, `lastReservationId`, `entries` | org, venue, table |
| `activity_logs/{id}` | `organizationId`, `venueId` (nullable), `userId`, `entityType`, `action`, `diff` | org or venue; append-only |
| `registrationRequests/{id}` | `firstName`, `lastName`, `email`, `organization`, `status` (`pending`), `environment` (`production` or `staging`), `createdAt` | none; anyone may create, super admin handles |
| `supportMessages/{id}` | `topic` (`problem`, `question`, `idea`), `text`, `contact`, `senderId`, `senderName`, `account`, `role`, `organizationId`, `venueName`, `page`, `device`, `appVersion`, `status` (`new`, `done`), `createdAt` | none; everyone with an active account may create, super admin handles |
| `payments/{organizationId}` | `organizationName`, `firstName`, `lastName`, `email`, `entries` (`id`, `plan`, `amount`, `months`, `paidAt`, `paidUntil`, `note`) | none; super admin only |
| `payments/~summary` | `paidUntilByCustomer`, `centsByQuarter`, `updatedAt` | none; super admin only |

`operations_feed` has no type or service and is Planned; only two indexes exist for it.

## Source Code References

- `src/types/firestore.ts` (`Organization`, `AppUser`, `Role`, `Event`, `Reservation`, `EventStatus`)
- `src/services/venues.ts` (`getVenue`)
- `src/services/reservations.ts` (`ACTIVE_RESERVATION_STATUSES`)
- `src/utils/date-utils.ts` (`formatDocumentDates`)

## Dependencies and Relationships

Field relationships are expanded in [Entity Relationships](../05-data-model/entity-relationships.md) and collection purposes in [Collections and Documents](../05-data-model/collections-and-documents.md). Index coverage is recorded in [Indexes and Queries](../05-data-model/indexes-and-queries.md). The external reference is [Firestore Data Model](../../architecture/firestore-data-model.md).

## Important Considerations

- `Table` documents are pure structural objects; status is derived from reservations, not stored.
- Service hours contain local opening and closing periods by weekday, optional date overrides and a closure flag.
  Closing at or before opening denotes an overnight period. Service booking instants are Firestore timestamps
  returned as UTC ISO strings by the service layer.
- The `floorMaps` collection is heterogeneous: production docs carry `organizationId` and canvas config, while legacy onboarding docs carry `ownerId` and `hasBeenUpdated`.
- `activity_logs` keeps its snake_case collection name intentionally.
- `guestKeys.all` uses `['guest_profiles']` although the collection is `guestProfiles`; the cache key does not affect data paths.

## Related Documentation

- [Entity Relationships](../05-data-model/entity-relationships.md)
- [Firestore Data Model](../../architecture/firestore-data-model.md)
- [Firestore Foundation](../../pages/firestore-foundation.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** All actively referenced collections and their declared field shapes.
> **Verified against:** `src/types/firestore.ts` (`Organization`, `Event`, `Reservation`)
> **Not covered / gaps:** `operations_feed` is Planned and has no document shape.
