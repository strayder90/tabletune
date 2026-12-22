# Activity Logs

## Purpose

This page describes the activity-log data layer and its current consumption status. It is written for developers adding audit writes and for reviewers distinguishing implemented storage from Planned viewer work.

## Overview

The `activity_logs` collection is append-only and org-scoped. Full read/create/delete service and hook coverage exists, but NO UI consumer reads this collection: the dashboard "recent activity" section is a reservation-derived feed, not an audit-log viewer. A dedicated viewer, a separate operations feed, and the `logActivity()` convenience writer remain Planned or unwired.

| Capability | State |
|---|---|
| Log read/create/delete services | Implemented |
| Hooks and query keys | Implemented |
| UI consumer reading `activity_logs` | None |
| Dedicated viewer route | None (Planned) |
| `operations_feed` collection | Planned (indexes only) |
| `logActivity()` caller | None |

## Architecture

`activityLogKeys` provides by-venue, ordered, and by-organization keys. Rules allow super-admin or same-org reads, constrained creates with `userId == uid`, forbid updates, and allow super-admin deletes only. Capability `activityLogs.view` is a frontend gate on the dashboard's reservation-derived feed, not a Firestore read condition on this collection.

## Implementation Details

1. **Entry point:** None. No dedicated activity-log route or page exists, and no component reads this collection. A standalone viewer is Planned.
2. **Components:** None for `activity_logs`. The dashboard's recent-activity section is assembled from reservations, tables, and guest names in `useDashboardOverview` via `buildActivityFeed`; it never queries `activity_logs`.
3. **Hooks / state:** `useActivityLog`, `useActivityLogsByVenue`, `useActivityLogsByOrganization`, `useCreateActivityLog`, `useDeleteActivityLog`; query keys `activityLogKeys`. None of these hooks is imported anywhere under `src/modules/dashboard/`.
4. **Services called:** `src/services/activityLogs.ts` (`getActivityLog`, `getActivityLogsByVenue`, `getActivityLogsByOrganization`, `createActivityLog`, `deleteActivityLog`, `logActivity`).
5. **Collections accessed:** `activity_logs`.
6. **Authorization checks:** Frontend `activityLogs.view` capability gate on the reservation-derived feed (not an audit viewer); rules allow same-org or super-admin reads and append-only writes on `activity_logs`.
7. **Post-success behaviour:** Mutations invalidate `activityLogKeys`; `logActivity()` is exported but has no non-service caller, so automatic audit writes are not wired.
8. **Error handling:** Query errors surface through app error components; rule denials are normalized by `src/services/errors.ts`.

## Source Code References

- `src/services/activityLogs.ts` (`createActivityLog`, `logActivity`)
- `src/hooks/activityLogs.hooks.ts` (`useActivityLogsByVenue`)
- `src/modules/dashboard/hooks/useDashboardOverview.ts` (`buildActivityFeed` call — reservation-derived feed, not an activity-log read)
- `src/hooks/queryKeys.ts` (`activityLogKeys`)
- `.config/firebase/firestore.rules`

## Dependencies and Relationships

The [Dashboard](dashboard.md) displays a reservation-derived feed gated by `activityLogs.view`; it does not read this collection. Storage is described in [Collections and Documents](../../../codebase/05-data-model/collections-and-documents.md) and the capability in [Roles and Permissions (Security)](../06-auth-and-security/roles-and-permissions.md). External reference is [Pages: Activity Logs](../../../pages/activity-logs.md).

## Important Considerations

- No UI consumer reads `activity_logs`; `activityLogs.view` gates a reservation-derived feed on the dashboard, not an audit viewer.
- `logActivity()` has zero non-service callers; no automatic audit trail is written by CRUD flows today.
- `operations_feed` exists only as two indexes in `.config/firebase/firestore.indexes.json`; no type or service exists.
- `activity_logs.venueId` may be null for organization-level entries.
- A dedicated viewer is Planned; do not document it as current.

## Related Documentation

- [Pages: Activity Logs](../../../pages/activity-logs.md)
- [Dashboard](dashboard.md)
- [Data Lifecycle](../../../codebase/05-data-model/data-lifecycle.md)

## Documentation Status

> **Status:** Partial
> **Scope covered:** Implemented log data layer with no UI consumer; viewer and automatic writes remain.
> **Verified against:** `src/services/activityLogs.ts` (`createActivityLog`), `src/hooks/activityLogs.hooks.ts` (`useActivityLogsByVenue`)
> **Not covered / gaps:** Viewer, `operations_feed`, and `logActivity()` wiring are Planned/unwired.
