# Naming Conventions

## Purpose

This page records the naming patterns used across source and query keys. It is written for developers adding files and symbols and for reviewers checking consistency.

## Overview

Feature code lives in a feature directory under `src/modules/` with `pages/`, `components/`, `hooks/`, `services/`, `utils/`, `forms/`, `validation/`, `constants/`, `styles/`, and `types.ts` subdirectories. Components are PascalCase default exports; service files are lowercase and export named functions.

| Item | Pattern |
|---|---|
| Components | PascalCase, e.g. `PermissionGuard.tsx` |
| Hooks | `useX.ts` with `useX` export |
| Services | lowercase module with named exports |
| Query keys | `<entity>Keys` factories with hierarchical members |

## Architecture

Path aliases replace long relative imports for new code: `@*`, `@modules/*`, `@redux/*`, `@utils/*`, `@assets/*`, `@appComponents/*`, `@constants/*`. Legacy relative imports remain in `floorEditor/`, `hooks/`, and `utils/`. Import paths never include file extensions.

## Implementation Details

- Query key factories in `src/hooks/queryKeys.ts` root at collection names: `tableKeys`, `floorMapKeys`, `userKeys`, `eventKeys`, `eventFloorMapKeys`, `guestKeys`, `reservationKeys`, `activityLogKeys`, `roleKeys`, `permissionKeys`, `organizationKeys`.
- `guestKeys.all` is `['guest_profiles']` while the Firestore collection is `guestProfiles`; keep the cache key distinct from the collection name.
- Seeded role documents use ids `<orgId>:<kind>` for `manager`, `hostess`, and `staff`.
- `activity_logs` keeps its snake_case collection name intentionally.
- Document interfaces live in `src/types/firestore.ts` with names such as `Organization`, `AppUser`, `Role`, `Event`, and `Reservation`.
- Constants are SCREAMING_SNAKE_CASE, for example `DASHBOARD_POLL_INTERVAL_MS` and `ACTIVE_RESERVATION_STATUSES`.

## Source Code References

- `src/hooks/queryKeys.ts` (`guestKeys`, `eventKeys`)
- `src/types/firestore.ts` (`AppUser`, `Event`)
- `tsconfig.app.json`
- `AGENTS.md`

## Dependencies and Relationships

Naming relates to module layout in [Project Conventions](../11-development-guidelines/project-conventions.md) and collection names in [Collections and Documents](../05-data-model/collections-and-documents.md). External reference is [Directory Structure](../../../.ai/architecture/directory-structure.md).

## Important Considerations

- Do not document `guestKeys.all` as a data path; it is a cache key only.
- `VendorFloorEditor` is not a real component name; use `VenueFloorEditorPage`.
- Import extensions are omitted in source code, but documentation source references include extensions.
- Avoid inventing new aliases; reuse those declared in `tsconfig.app.json`.

## Related Documentation

- [Directory Structure](../../../.ai/architecture/directory-structure.md)
- [Project Conventions](../11-development-guidelines/project-conventions.md)
- [Collections and Documents](../05-data-model/collections-and-documents.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** File, symbol, alias, query-key, and document-id naming.
> **Verified against:** `src/hooks/queryKeys.ts` (`guestKeys`), `tsconfig.app.json`
> **Not covered / gaps:** None.
