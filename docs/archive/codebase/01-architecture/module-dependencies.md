# Module Dependencies

## Purpose
Answers how feature modules depend on one another and on shared layers. Audience: engineers checking import direction and placement.

## Overview
Feature pages sit above shared hooks and services; cross-module access is routed through barrels (`index.ts`), `src/utils/`, `src/hooks/`, and `src/redux/`. Firebase SDK access is confined to `src/firebase/` and `src/services/` (plus the authorization `authService.ts`).

| Layer | Direction of dependency |
|---|---|
| Pages | Compose components; consume guards and hooks |
| Components | Consume hooks and shared UI |
| Hooks | Call services; read Redux/query state |
| Services | Use `src/firebase/firebase.ts` (`db`) |
| Utils / Redux | Leaf layers; no Firestore documents in Redux |

## Architecture
`src/modules/routes.tsx` (`RoutesConfig`) wires pages to routes. Guards in the authorization module wrap protected routes; `src/modules/permissions/` provides role resolution and seeding; `src/modules/dashboard/` consumes query hooks for overview data. Barrels such as `src/modules/venues/index.ts` and `src/modules/staff/index.ts` expose public surfaces to other modules.

### Diagram D2 Module Relationships

```mermaid
flowchart LR
    UI["Feature Pages"] --> GU["Authorization Guards"]
    GU --> MO["Operational Modules"]
    MO --> HK["Global Query Hooks"]
    HK --> SE["Firestore Service Layer"]
    SE --> FD["Cloud Firestore"]
    MO --> RS["Redux Auth and Venue"]
    UT["Shared Utils"] --> MO
    UT --> GU
    MO --> AU["Auth Service"]
    AU --> FA["Firebase Auth"]
```

## Implementation Details
- Barrel exports: `src/modules/venues/index.ts` (`VenuesPage`, `useVenuesQuery`), `src/modules/staff/index.ts` (`StaffPage`), `src/modules/permissions/index.ts` (`PermissionsPage`).
- Role resolution for guards flows through `src/hooks/permissions.hooks.ts` (`usePermissionGate`) and `src/utils/permission.ts` (`isPermissionExpressionSatisfied`).
- Derived table status crosses modules via `src/hooks/useTableStatusMap.ts` (`useTableStatusMap`), which memoizes `deriveTableStatusMap`.
- Navigation gating is shared by drawer, bottom nav, and routes through `src/modules/dashboard/utils/navGating.ts`.
- The `analytics` module is a leaf consumer: `src/modules/analytics/hooks/useAnalyticsData.ts` calls only existing hooks and `src/modules/analytics/utils/analyticsAggregations.ts` maps their data in memory. It adds no new Firestore surface or cross-module import.

## Source Code References
- `src/modules/routes.tsx` (`RoutesConfig`) — page wiring.
- `src/modules/venues/index.ts` (`VenuesPage`) — representative barrel.
- `src/hooks/permissions.hooks.ts` (`usePermissionGate`) — shared role resolution.
- `src/hooks/useTableStatusMap.ts` (`useTableStatusMap`) — cross-module derivation.

## Dependencies and Relationships
Import direction is a core rule in [architectural patterns](architectural-patterns.md) and [application architecture](application-architecture.md). The parent [system architecture](system-architecture.md) and adjacent [project overview](../00-overview/project-overview.md) provide context.

## Important Considerations
- Never import another module's internals; use a barrel, a shared hook/util, or Redux.
- Known reach-through examples (`useOnboardingGate` importing a venue hook by internal path; `useTableStatusMap` importing a floor-editor util) are consistency notes, not build violations.
- Do not place Firestore data in Redux; server state belongs in the query cache.

## Related Documentation
- [Application architecture](application-architecture.md)
- [Existing module-architecture notes](../../../../.ai/architecture/module-architecture.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Module layering, barrels, and sanctioned cross-module paths.
> **Verified against:** `src/modules/venues/index.ts` (`VenuesPage`), `src/hooks/permissions.hooks.ts` (`usePermissionGate`)
> **Not covered / gaps:** None.
