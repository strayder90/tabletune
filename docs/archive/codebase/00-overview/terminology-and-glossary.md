# Terminology and Glossary

## Purpose
Answers the meaning of domain and platform terms used across the codebase and its documentation. Audience: readers interpreting routes, Firestore fields, and permission names.

## Overview
Terms below reflect the current source model in `src/types/firestore.ts` and the permission vocabulary in `src/utils/permission.ts` and `src/modules/permissions/constants/roleCatalog.ts`.

| Term | Meaning in this codebase |
|---|---|
| Organization | Tenant root (`organizations/{id}`); `organizationId` is the primary scope on most documents. |
| Venue | A physical location (`venues/{id}`), carrying `organizationId` and `ownerId`; `venueId` is the secondary scope. |
| Event | A dated occasion (`events/{id}`) with a lifecycle status and an optional immutable floor-map snapshot. |
| Floor map | Production canvas configuration in `floorMaps/{id}`; distinct from an event floor-map snapshot. |
| Event floor map | Immutable `eventFloorMaps/{id}` snapshot of canvas data and table geometry taken at event creation. |
| Reservation | Booking in `reservations/{id}` linking an event, guest, and optional table. |
| Guest profile | `guestProfiles/{id}` record, de-duplicated by nullable `phoneNumber` within an organization. |
| Role | Org-owned role document (`roles/{id}`) holding CRUD bitmasks and capability flags. |
| Permission | Global read-only catalog document (`permissions/{id}`) describing one action. |
| Capability | Named boolean permission (for example `dashboard.view`) distinct from CRUD bitmasks. |

## Architecture
Authorization uses two related vocabularies. CRUD actions are bit flags in `src/utils/permission.ts` (`PermissionAction`: READ 1, CREATE 2, UPDATE 4, DELETE 8, ALL 15). Named capabilities are declared in `src/modules/permissions/constants/roleCatalog.ts` (`CAPABILITY_DEFS`): `dashboard.view`, `activityLogs.view`, `floorPreview.view`, `analytics.view`, and `roles.manage` — five flags, so the catalog is 6 CRUD resources + 5 capabilities = 11 docs / 29 actions. `venues.switch` was retired 2026-12-12 (`/venues` is gated on `venues` READ only; the generic OR-gate primitive remains but has no current production consumer); legacy role/permission docs may carry the inert key until migration/backfill prunes it.

## Implementation Details
- `src/utils/permission.ts` (`hasCapability`, `isPermissionExpressionSatisfied`) evaluates checks fail-closed; a missing or non-true capability denies.
- `src/utils/roleUtils.ts` (`isStaffRole`) treats `manager`, `hostess`, and `staff` as staff roles; these bypass owner-only onboarding.
- Default seeded roles are identified as `DEFAULT_ROLE_KINDS` = `manager`, `hostess`, `staff`, and are created as organization-scoped documents.
- `src/types/firestore.ts` (`Table`) models tables as pure structural objects; status is derived from reservations, never stored on the table document.
- `operation` vs `admin` route prefixes distinguish daily operations pages from configuration/admin pages.

## Source Code References
- `src/types/firestore.ts` (`Organization`) — data-model interfaces.
- `src/utils/permission.ts` (`PermissionAction`) — action bit flags.
- `src/modules/permissions/constants/roleCatalog.ts` (`CAPABILITY_DEFS`) — capability names.
- `src/utils/roleUtils.ts` (`isStaffRole`) — staff-role definition.

## Dependencies and Relationships
The glossary underpins [authentication flow](../01-architecture/authentication-flow.md) and the security material in [authorization and RBAC](../06-auth-and-security/authorization-and-rbac.md). Platform conventions are summarized in the adjacent [project overview](project-overview.md) and the [codebase README](../../../codebase/README.md).

## Important Considerations
- `clubId` is a legacy term: no occurrence remains in `src/`; the current field is `venueId` (see [deprecated functionality](../12-decisions-and-history/deprecated-functionality.md)).
- `guestKeys.all` uses the cache key `['guest_profiles']` while the Firestore collection is `guestProfiles`; this is a naming trap, not a data-path bug.
- The `floorMaps` collection is heterogeneous: production maps and legacy onboarding maps share it.

## Related Documentation
- [Application modules](application-modules.md)
- [Existing project glossary](../../../../.ai/context/glossary.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Core domain, data-model, and permission terminology.
> **Verified against:** `src/types/firestore.ts` (`Organization`, `GuestProfile`), `src/utils/permission.ts` (`PermissionAction`)
> **Not covered / gaps:** None.
