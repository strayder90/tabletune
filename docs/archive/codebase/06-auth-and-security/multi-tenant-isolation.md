# Multi-Tenant Isolation

## Purpose

This page describes how organizations and venues are isolated from one another. It is written for developers writing tenant-scoped queries and for reviewers assessing cross-tenant risk.

## Overview

Every tenant-scoped document carries `organizationId`; venue-scoped documents also carry `venueId`. Firestore rules start from a deny-all root and re-check org/venue scope on every read and write, so query filters alone never define the trust boundary.

### Diagram D5 Tenant Isolation
```mermaid
flowchart LR
  U["Authenticated User"] --> R["Deny All Root"]
  U --> S["Super Admin Bypass"]
  R --> RA["Read Branch"]
  R --> WA["Write Branch"]
  RA --> R1["isOrgScope org check"]
  R1 --> R2["isVenueInOrg venue check"]
  R2 --> R3["Allowed Read - no bitmask"]
  S --> R3
  WA --> W1["isOrgScope org check"]
  W1 --> W2["isVenueInOrg venue check"]
  W2 --> W3["can resource bit"]
  W3 --> W4["Allowed Write"]
  W2 --> W5["venue_owner mask bypass in can"]
  W5 --> W4
  S --> W4
```

## Architecture

Services and hooks filter by the selected venue from Redux plus `organizationId` from the Firestore user profile. Rules evaluate `isOrgScope`, `isVenueInOrg`, and `getVenueOrg` independently on reads; writes AND the same org/venue predicates on top of `can(resource, bit)`. A super admin bypasses both branches; a venue owner bypasses only the role-mask portion of `can()` and still passes the org/venue predicates. Both paths operate through the same collection paths.

## Implementation Details

- `isOrgScope(orgId)` compares the incoming organization with `getUserOrgId()` or super-admin status.
- `getVenueOrg(venueId)` and `isVenueInOrg(venueId)` tie venue-scoped documents back to the caller's org.
- `roleIdIsOrgOwned` blocks cross-org role assignment on user docs.
- Writes to `tables`, `events`, and `reservations` combine a CRUD bit with a venue/org cross-check.
- `floorMaps` rules branch on the presence of `organizationId`: production maps are org-scoped, legacy onboarding maps are owner-scoped.
- Reads for `eventFloorMaps`, `guestProfiles`, `roles`, and `activity_logs` are org-scoped; capability flags do not narrow Firestore reads.

## Source Code References

- `.config/firebase/firestore.rules` (`isOrgScope`, `isVenueInOrg`, `getVenueOrg`, `roleIdIsOrgOwned`)
- `src/services/floorMaps.ts` (`getFloorMapsByVenue`)
- `src/redux/venue/venueSelectors.ts` (`selectSelectedVenueId`)
- `src/services/users.ts` (`getUser`) — Firestore `AppUser` profile carrying `organizationId`/`venueIds`, the source of tenant scope; the Redux `AuthUser` from `mapFirebaseUserToAuthUser` has only `uid`/`email`/`name`.

## Dependencies and Relationships

Tenant keys are documented in [Data Ownership and Tenancy](../../../codebase/05-data-model/data-ownership-and-tenancy.md) and [Entity Relationships](../../../codebase/05-data-model/entity-relationships.md). Enforcement helpers are described in [Firestore Security Rules](firestore-security-rules.md). External background is in [Security Audit](../../../security/security-audit.md).

## Important Considerations

- Hardened rules are wired in `firebase.json` and emulator-verified but are not confirmed deployed to the live project; remote state is NOT VERIFIED.
- `activity_logs.venueId` may be null for organization-level logs; scoping then falls back to `organizationId`.
- Guest phone-number dedup is scoped to an organization through the `guestProfiles(organizationId, phoneNumber)` index.
- Staff roles bypass onboarding and select among `AppUser.venueIds`; this is a convenience path, not a tenant boundary change.

## Related Documentation

- [Security Audit](../../../security/security-audit.md)
- [Data Ownership and Tenancy](../../../codebase/05-data-model/data-ownership-and-tenancy.md)
- [Firestore Security Rules](firestore-security-rules.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Org/venue isolation keys, rule helpers, and bypass behaviour.
> **Verified against:** `.config/firebase/firestore.rules` (`isOrgScope`, `isVenueInOrg`), `.config/firebase/firestore.indexes.json` (`guestProfiles` dedup index), and `src/services/guests.ts` (`getGuestByPhone`)
> **Not covered / gaps:** Live rules deployment state is NOT VERIFIED.
