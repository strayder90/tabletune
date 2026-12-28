# Data Ownership and Tenancy

## Purpose

This page explains how documents are scoped to organizations and venues. It is written for developers adding queries and for reviewers verifying that tenant boundaries hold.

## Overview

Tenancy is denormalized onto each document rather than derived from a parent chain. `organizationId` is the primary key; `venueId` narrows venue-scoped collections. Firestore rules apply a deny-all root and authorize reads and writes through org- and venue-scope helpers.

| Scope | Typical collections | Rule helper |
|---|---|---|
| Organization | `users`, `roles`, `guestProfiles`, `activity_logs` | `isOrgScope(orgId)` |
| Organization + venue | `venues`, `tables`, `events`, `reservations` | `isVenueInOrg`, `getVenueOrg` |
| Owner | `organizations`, legacy `floorMaps` | `ownerId == uid` |
| Global | `permissions` | authenticated read, super-admin writes |

## Architecture

Services filter queries by `organizationId` and often `venueId`; hooks pass the selected venue from Redux into those queries. Rules independently re-check scope on every read and write, so a UI mistake cannot widen access. `super_admin` and `venue_owner` short-circuit the mask checks; all other roles resolve a same-org role document.

## Implementation Details

Ownership conventions:

- `organizations`: only `super_admin` creates them, under the owner's uid; the owner may only rename, start the trial once, or request a plan.
- `users`: `organizationId`, `role`, and `roleId` are immutable on self-update; only org admins with the staff UPDATE bit may change them.
- `roles`: `organizationId` is immutable after creation; seeded defaults use `<orgId>:<kind>` ids.
- `venues`: create requires owner or the `venues` CREATE bit plus owner/org consistency.
- `tables`, `events`, `reservations`: writes require the matching CRUD bit plus a venue/org cross-check.
- `eventFloorMaps` and `activity_logs`: reads are org-scoped; updates are forbidden.
- `registrationRequests` belongs to no organization. It is the only collection that accepts a write without an account: one complete, pending request per write. Visitors and organizations can never read it. A request gives no access; approving it creates the login, organization and owner profile.
- `supportMessages` belongs to TableTune. `organizationId` only says where the sender works; the organization can't read the messages, not even its own.
- `payments` belongs to TableTune, under the id of the organization. The organization can't read it.

## Source Code References

- `.config/firebase/firestore.rules` (`isOrgScope`, `isVenueInOrg`, `getVenueOrg`, `roleIdIsOrgOwned`)
- `src/redux/venue/venueSelectors.ts` (`selectSelectedVenueId`)
- `src/services/venues.ts` (`getVenuesByOwner`)

## Dependencies and Relationships

Tenant scoping is enforced by [Authorization and RBAC](../../pages/permissions.md) and visualized in [Multi-Tenant Isolation](data-ownership-and-tenancy.md). The relationship map is in [Entity Relationships](../05-data-model/entity-relationships.md). An external reference is [Security Audit](../../security/security-audit.md).

## Important Considerations

- Rules are wired in `firebase.json` and emulator-verified, but the hardened version is not confirmed deployed to the live project; deployment state is NOT VERIFIED remotely.
- `users.roleId` must resolve to a same-org role; a dangling or cross-org `roleId` fails closed in both rules and frontend gates.
- Staff roles bypass onboarding to reach `/venues` and select an assigned venue; owner onboarding state is tracked separately in Redux.
- `activity_logs.venueId` may be null for organization-level audit entries.

## Related Documentation

- [Multi-Tenant Isolation](data-ownership-and-tenancy.md)
- [Security Audit](../../security/security-audit.md)
- [Database Schema](../05-data-model/database-schema.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Org/venue scoping conventions and rule helpers.
> **Verified against:** `.config/firebase/firestore.rules` (`isOrgScope`), `src/redux/venue/venueSelectors.ts` (`selectSelectedVenueId`)
> **Not covered / gaps:** Live rules deployment state is NOT VERIFIED.
