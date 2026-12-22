# Implementation History

## Purpose
Answers which implementation and documentation changes have already landed, so readers can distinguish current behavior from older plans. Audience: engineers reconciling old documentation with the current source.

## Overview
This hub records landed changes and their dates where known, plus the reconciliation work that produced the current documentation set. It is the section 12 hub and complements the decision-record index.

| When | Change |
|---|---|
| ADR series | Architectural choices recorded in `.ai/context/decisions.md` |
| 2026-08-01 | Active reservation-status set aligned with dashboard derivation |
| 2026-09-21 | Roles/permissions CRUD-bitmask refactor documented |
| 2026-11-21 | Documentation audit reconciled 55 docs; source-verified fact sheet produced |

## Architecture
History is organized by decision records, business-rule changes, and documentation reconciliation. ADR-009 was revised to supersede its original wording; ADR-017 and ADR-018 describe the current relative-zoom and pure-structural-table behavior. The adjacent [project overview](../00-overview/project-overview.md) describes the resulting system.

## Implementation Details
- Table status isolation: `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`) derives status from reservations with `free < reserved < occupied` precedence; `Table` documents carry no status field (ADR-009/ADR-018).
- Active reservation statuses are defined by `src/services/reservations.ts` (`ACTIVE_RESERVATION_STATUSES`) as `pending, confirmed, arrived, checked_in, waiting`, aligned with dashboard logic since 2026-08-01.
- Roles use bitmask maps and capability flags, seeded organization-scoped via `src/services/roles.ts` (`ensureOrgDefaultRoles`); the 2026-09-21 refactor record documents the change.
- Event creation writes an immutable snapshot via `src/services/eventFloorMaps.ts` (`createEventWithSnapshot`).
- The `syncUserClaims` Cloud Function was removed from the deploy configuration; its source is commented out and `firebase.json` has no `functions` key.
- `docs/documentation-audit.md` (2026-11-21) is the latest reconciliation, including duplicate-decision removal and an open-issues list.

## Source Code References
- `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`) — current status derivation.
- `src/services/reservations.ts` (`ACTIVE_RESERVATION_STATUSES`) — active status set.
- `src/services/roles.ts` (`ensureOrgDefaultRoles`) — org-scoped role seeding.
- `firebase.json` — deploy surface after function removal.
- `docs/documentation-audit.md` — latest documentation reconciliation.

## Dependencies and Relationships
This hub links to all section 12 pages — [decision records](architecture-decision-records/README.md), [technical debt](technical-debt.md), [known issues](known-issues.md), and [deprecated functionality](deprecated-functionality.md) — plus the [codebase README](../../../codebase/README.md), [documentation maintenance](../DOCUMENTATION-MAINTENANCE.md), and the [project index](../../../index.md). The adjacent hub is the [project overview](../00-overview/project-overview.md).

## Important Considerations
- Older docs claiming real-time floor updates are superseded: implemented behavior is 30-second polling.
- Docs claiming 18 indexes are stale; the authoritative count is 32.
- Do not read `TODO.md` as part of this history; it was excluded from the source-verified snapshot.

## Related Documentation
- [Project overview](../00-overview/project-overview.md)
- [Codebase README](../../../codebase/README.md)
- [Existing phase 2 RBAC summary](../../../phase-2-rbac-summary.md)
- [Existing documentation audit](../../documentation-audit.md)
- [Root AGENTS.md](../../../../AGENTS.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Landed decision, business-rule, and documentation-reconciliation milestones.
> **Verified against:** `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`), `docs/documentation-audit.md`
> **Not covered / gaps:** Dates are included only where the snapshot supplies them.
