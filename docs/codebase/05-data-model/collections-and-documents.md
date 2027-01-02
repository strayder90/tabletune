# Collections and Documents

## Purpose

This page records the purpose, identifier conventions, and tenant scope of each Firestore collection. It is written for developers adding queries and for reviewers auditing tenant boundaries.

## Overview

The table below summarizes collections referenced by the client. Services own collection access through TanStack Query hooks.

| Collection | Document purpose |
|---|---|
| `organizations`, `venues` | Tenant root and its physical venues |
| `users`, `roles`, `permissions` | People, org-owned roles, global permission catalog |
| `floorMaps`, `tables` | Canvas configuration and structural table geometry |
| `events`, `eventFloorMaps` | Event documents and immutable floor-map snapshots |
| `guestProfiles`, `reservations` | Guest identities and their bookings |
| `reservationTableLocks` | Per-table booking intervals used in reservation transactions |
| `activity_logs` | Append-only audit trail |
| `registrationRequests` | Sign-up requests from the public website |
| `supportMessages` | Messages from the form under Contact Support |
| `payments` | What each customer paid, noted by the admin |

## Architecture

Service bookings and event bookings share `reservations`. Service bookings store a local service date and explicit start and end instants. A table lock is updated in the same transaction as the booking.

Collection names are declared as constants inside each service (for example `COLLECTION_NAME` in `src/services/roles.ts` and `src/services/guests.ts`) or as local literals. Services are the only layer that constructs Firestore paths. Reads flow through hooks in `src/hooks/`, and mutations invalidate hierarchical query keys from `src/hooks/queryKeys.ts`.

## Implementation Details

Per-collection detail:

| Collection | Identifiers / scope | Notes |
|---|---|---|
| `organizations` | Owner's uid | Created on approval; may be missing for older organizations |
| `users` | Auth `uid` as doc id | `roleId` resolves to a same-org role; `role` is a coarse pivot |
| `venues` | Venue id, filtered by `organizationId` and `ownerId` | `active` flag marks the current venue |
| `roles` | Seeded IDs `<orgId>:<kind>` for `manager`, `hostess`, `staff` | Custom roles also org-owned |
| `permissions` | Eleven deterministic catalog docs | Read-only for non-super-admin users |
| `floorMaps` | Map id, filtered by `venueId`/`organizationId` or legacy `ownerId` | Two shapes share the collection |
| `tables` | Table id, filtered by `venueId` and optional `floorMapId` | No per-event status stored |
| `events` | Event id, filtered by `venueId`/`organizationId` | `status` enum `draft|confirmed|completed|cancelled` |
| `eventFloorMaps` | Snapshot id, filtered by `eventId` | Immutable; `update: false` in rules |
| `guestProfiles` | Guest id, nullable `phoneNumber` dedup within org | Query key root is `guest_profiles`, a naming trap |
| `reservations` | Reservation id, filtered by event and venue | Table assignment mirrored on the doc |
| `activity_logs` | Log id, filtered by venue or organization | Append-only; `update: false` in rules |
| `registrationRequests` | Random UUID | Created by the `tabletune-website` repository; read and answered here by super admins |
| `supportMessages` | `{senderId}_{period}`, which allows one message every 5 minutes | Created by every signed-in person; read and answered by super admins |
| `payments` | Organization id | One document per customer with all payments, and `~summary` with what they come to; super admins only |

`operations_feed` is referenced only by indexes in `.config/firebase/firestore.indexes.json` and is Planned.

## Source Code References

- `src/services/roles.ts` (`getRole`)
- `src/services/guests.ts` (`getGuest`)
- `src/services/organizations.ts` (`getOrganization`)
- `src/services/activityLogs.ts` (`getActivityLog`)
- `src/hooks/queryKeys.ts` (`guestKeys`, `roleKeys`, `eventKeys`)

## Dependencies and Relationships

Document references are mapped in [Entity Relationships](../05-data-model/entity-relationships.md), and field lists in [Database Schema](../05-data-model/database-schema.md). Rules that gate each collection are summarized in [Security Architecture](../../security/security-audit.md). An external orientation reference is [Firestore Data Model](../../architecture/firestore-data-model.md).

## Important Considerations

- No `collectionGroup()` queries were found; every query starts from a top-level `collection(db, ...)`.
- `logActivity` and `getFloorMapsByOwner` have no non-service caller.
- Seeded role documents use `<orgId>:<kind>` ids; writers should not assume numeric or auto ids for roles.
- The `guestKeys.all = ['guest_profiles']` value does not match the `guestProfiles` collection name; this is a cache-key drift trap, not a data-path bug.

## Related Documentation

- [Database Schema](../05-data-model/database-schema.md)
- [Firestore Data Model](../../architecture/firestore-data-model.md)
- [Backend Overview](../04-backend/backend-overview.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Collection purposes, identifiers, and tenant scope for referenced collections.
> **Verified against:** `src/services/roles.ts` (`getRole`), `src/services/guests.ts` (`getGuestByPhone`), `src/hooks/queryKeys.ts` (`guestKeys`)
> **Not covered / gaps:** `operations_feed` collection is Planned with no implementation.
