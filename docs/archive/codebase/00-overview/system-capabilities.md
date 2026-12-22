# System Capabilities

## Purpose
Answers what Table Tune does today and which often-assumed capabilities are not implemented. Audience: stakeholders and engineers checking functional coverage against expectations.

## Overview
The current system covers venue onboarding, floor-map editing, events with immutable floor snapshots, reservations with table assignment, staff and role management, and an operations dashboard. Several commonly assumed features are explicitly absent or planned.

| Area | Current state |
|---|---|
| Venue onboarding | Implemented (four-step flow + owner/role seeding) |
| Floor-map editing | Implemented (react-konva canvas; no rotation/resize/zones/undo) |
| Events & activation | Implemented (status lifecycle + immutable snapshots) |
| Reservations & assignment | Implemented (CRUD, table sync, waiting-list move) |
| Roles & permissions | Implemented (org-scoped seeded roles + bitmask/capability checks) |
| Operations dashboard | Implemented with 30-second polling (not real-time subscriptions) |
| Firebase Storage / Cloud Functions / E2E framework | Planned or absent |

## Architecture
Capabilities are delivered by the feature modules described in [application modules](application-modules.md), with server state in TanStack Query and enforcement in Firestore rules. The [architecture hub](../01-architecture/system-architecture.md) documents the layering; [external infrastructure](../../../codebase/02-infrastructure/external-infrastructure.md) details which backend services are actually wired.

## Implementation Details
- Event activation and deactivation are handled by `src/modules/events/hooks/useEventsCrud.ts` and `src/services/events.ts` (`setActiveEvent`), which batch-activate a target and restore prior statuses.
- Immutable snapshots are created by `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`).
- Table status is derived from reservations by `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`), memoized via `src/hooks/useTableStatusMap.ts` (`useTableStatusMap`).
- Dashboard polling cadence is `src/modules/dashboard/utils/dashboardOverview.ts` (`DASHBOARD_POLL_INTERVAL_MS` = 30,000 ms); no `onSnapshot` listeners exist.
- Role seeding uses `src/services/roles.ts` (`ensureOrgDefaultRoles`) and `src/services/permissions.ts` (`ensurePermissions`); seeded role documents are organization-scoped.
- Absent/planned: no Cloud Function in `firebase.json`, no `firebase/storage` import, no Playwright/Cypress/Puppeteer framework, and no `operations_feed` collection code (indexes only).

## Source Code References
- `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`) — event snapshots.
- `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`) — status derivation.
- `src/modules/dashboard/utils/dashboardOverview.ts` (`DASHBOARD_POLL_INTERVAL_MS`) — polling.
- `src/services/roles.ts` (`ensureOrgDefaultRoles`) — org-scoped role seeding.
- `firebase.json` — deploy surface (no `functions` key).

## Dependencies and Relationships
Capability status feeds [technical debt](../12-decisions-and-history/technical-debt.md) and [known issues](../12-decisions-and-history/known-issues.md). The adjacent [project overview](project-overview.md) frames these within the whole product.

## Important Considerations
- "Live" dashboard and floor preview means 30-second polling, not real-time Firestore subscriptions; docs using "real-time" must be qualified.
- Hardened multi-tenant rules are emulator-verified but not confirmed deployed to the live project; no CI step deploys rules/indexes.
- Several service functions are implemented but have no non-service caller (`logActivity`, `getFloorMapsByOwner`, and organization create/update/delete).

## Related Documentation
- [Application modules](application-modules.md)
- [Existing feature overview](../../../docs-summary.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Implemented capabilities plus an explicit register of absent/planned ones.
> **Verified against:** `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`), `firebase.json`
> **Not covered / gaps:** Planned capabilities (Storage, Functions, E2E, operations_feed viewer) are presented as not implemented.
