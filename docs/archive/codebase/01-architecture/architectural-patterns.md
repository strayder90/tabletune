# Architectural Patterns

## Purpose
Answers which recurring design patterns govern the codebase and why they are used. Audience: engineers adding features consistently.

## Overview
The codebase favors simple, repeated patterns over abstraction: module boundaries, a Firestore service layer, hierarchical query keys, layered route/control guards, fail-closed permission evaluation, and derived rather than stored state.

| Pattern | Where it appears |
|---|---|
| Feature modules with barrel exports | `src/modules/venues/index.ts` |
| Service layer wrapping Firebase | `src/services/` |
| Hierarchical query keys | `src/hooks/queryKeys.ts` |
| Route guards + control gates | `src/modules/authorization/components/` |
| Fail-closed permission checks | `src/utils/permission.ts` |
| Derived state over stored status | `src/modules/floorEditor/utils/tableUtils.ts` |

## Architecture
Cross-module communication flows through Redux, `src/utils/`, or barrels rather than a module's internals. All Firestore data lives in the TanStack Query cache; mutations invalidate hierarchical keys. Firestore rules mirror client checks and add tenant scoping that the client alone cannot enforce. See [application architecture](application-architecture.md) and [data flow](data-flow.md).

## Implementation Details
- Action bits are defined by `src/utils/permission.ts` (`PermissionAction`, `CRUD_ACTION_BITS`); `hasCapability` and `isPermissionExpressionSatisfied` deny on missing/non-true values.
- `src/hooks/queryKeys.ts` (`eventKeys`, `guestKeys`, `reservationKeys`, etc.) provides factory roots such as `['events']` and `['reservations']`.
- Table status is computed by `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`) with a `free < reserved < occupied` precedence so status can only upgrade.
- Event floor snapshots are immutable: `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`) writes once; rules set `update: false`.
- `src/services/errors.ts` (`FirestoreServiceError`) normalizes backend errors for the UI.

## Source Code References
- `src/utils/permission.ts` (`hasCapability`) — fail-closed checks.
- `src/hooks/queryKeys.ts` (`eventKeys`) — key hierarchy.
- `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`) — derived state.
- `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`) — immutable snapshot pattern.

## Dependencies and Relationships
Patterns are applied by the modules in [module dependencies](module-dependencies.md) and during the steps of [request lifecycle](request-lifecycle.md). The parent [system architecture](system-architecture.md) and the adjacent [technology stack](../00-overview/technology-stack.md) frame these choices.

## Important Considerations
- `guestKeys.all` uses `['guest_profiles']` while the Firestore collection is `guestProfiles`; harmless but a drift trap.
- Snapshot versioning uses `Date.now()` rather than a Firestore update counter — weak version semantics.
- Some cross-module reach-through imports exist (for example a venue hook imported by internal path); these are consistency notes, not build violations.
- No real-time `onSnapshot` layer exists; dashboard "live" behavior is 30-second polling.

## Related Documentation
- [Data flow](data-flow.md)
- [Existing key-patterns notes](../../../../.ai/context/key-patterns.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Recurring patterns and their canonical code locations.
> **Verified against:** `src/utils/permission.ts` (`hasCapability`), `src/hooks/queryKeys.ts` (`eventKeys`)
> **Not covered / gaps:** None.
