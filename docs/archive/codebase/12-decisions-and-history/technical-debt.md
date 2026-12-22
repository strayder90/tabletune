# Technical Debt

## Purpose
Answers which implementation shortcuts and maintenance obligations remain in the codebase. Audience: engineers planning refactors and reviewers weighing change cost.

## Overview
Debt clusters around unused service functions, index/model drift, a cache-key naming trap, a heterogeneous collection, weak snapshot versioning, config divergence, and validation/styling inconsistencies. These are implemented-but-owing items, not planned features.

| Area | Debt |
|---|---|
| Service layer | Implemented functions with no non-service caller |
| Firestore indexes | Fields and collections not present in the current model |
| Query keys | Cache-key name diverges from collection name |
| Data model | Two shapes share `floorMaps` |
| Snapshots | Version based on `Date.now()` |
| Tooling | Test TS config looser than app config |
| Forms / styling | Mixed validation and styling approaches |

## Architecture
Service functions live in `src/services/`; query keys in `src/hooks/queryKeys.ts`; model interfaces in `src/types/firestore.ts`; index configuration in `.config/firebase/firestore.indexes.json`. Debt items are cross-cutting and are recorded here rather than per module. See [known issues](known-issues.md) for operational/behavioral problems.

## Implementation Details
- Uncalled service functions: `src/services/activityLogs.ts` (`logActivity`), `src/services/floors.ts` (`getFloorMapsByOwner`), and `createOrganization`/`updateOrganization`/`deleteOrganization` in `src/services/organizations.ts`.
- Stale indexes: 32 composite indexes include `events.dateIso`, `roles.type`, and an `operations_feed` collection that has no code; which are actively used is not verified.
- Naming trap: `src/hooks/queryKeys.ts` (`guestKeys`) uses root `['guest_profiles']` while the collection is `guestProfiles`.
- Heterogeneous collection: production `FloorMap` (organizationId + canvas) and legacy `OnboardingFloorMap` (ownerId + `hasBeenUpdated`) share `floorMaps`; rules branch on key presence.
- Snapshot version: `EventFloorMap.originalFloorMapVersion` uses `Date.now()` rather than a Firestore update counter.
- Tooling drift: `tsconfig.test.json` relaxes strictness relative to `tsconfig.app.json`.
- Validation and styling are mixed: Event/Reservation dialogs use a custom resolver while other forms validate manually; MUI `sx`/styled coexists with SASS, and `src/modules/floorEditor/styles/FloorEditorPage.styles.ts` is an empty `export {}` stub.

## Source Code References
- `src/services/activityLogs.ts` (`logActivity`) — uncalled service function.
- `src/hooks/queryKeys.ts` (`guestKeys`) — cache-key naming drift.
- `.config/firebase/firestore.indexes.json` — stale index fields.
- `src/types/firestore.ts` (`OnboardingFloorMap`) — legacy shape in shared collection.
- `tsconfig.test.json` — relaxed test config.

## Dependencies and Relationships
Debt items relate to [build configuration](../../../codebase/02-infrastructure/build-configuration.md), [firebase configuration](../../../codebase/02-infrastructure/firebase-configuration.md), and [architectural patterns](../01-architecture/architectural-patterns.md). The [implementation history](implementation-history.md) and [deprecated functionality](deprecated-functionality.md) are sibling records.

## Important Considerations
- Prefer the [existing known-issues notes](../../../../.ai/context/known-issues.md) as a lead; source is authoritative where they differ.
- Do not remove stale indexes or snapshots without a query-to-index audit; active usage is not verified.
- The empty styles stub and mixed validation approaches should be confirmed per file before cleanup.

## Related Documentation
- [Known issues](known-issues.md)
- [Implementation history](implementation-history.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Partial
> **Scope covered:** Catalog of implemented-but-owing items with code locations.
> **Verified against:** `src/services/activityLogs.ts` (`logActivity`), `src/hooks/queryKeys.ts` (`guestKeys`)
> **Not covered / gaps:** Active usage of stale indexes is not verified.
