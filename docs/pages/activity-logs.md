# Page: Activity Logs

> Last verified: 2026-08-11

## Purpose
Append-only audit trail for all meaningful actions across the platform. Write-only service — logs are never updated or deleted (enforced by service contract; the hardened security rules in `firestore.rules.backup.2` also enforce this, but are **not yet deployed** — the active `firestore.rules` is a permissive auth-only stub). Used via `logActivity()` helper in mutation `onSuccess` callbacks.

## Route
- (data layer only — no UI page)

## Data Flow

### Inputs
- **Firestore collection:** `activity_logs/`
- **Services:** `src/services/activityLogs.ts`
- **Hooks:** `src/hooks/activityLogs.hooks.ts`
- **Query keys:** `activityLogKeys` in `src/hooks/queryKeys.ts`

### Outputs
- Log entries created via `createActivityLog()` or convenience `logActivity()` helper
- Log entries read for audit viewer UI (future)

## Types

```typescript
export type ActivityEntityType = 'organization' | 'venue' | 'floorMap' | 'event' | 'reservation' | 'guest';

export interface ActivityLog {
    id: string;
    organizationId: string;
    venueId: string | null;
    userId: string;
    entityType: ActivityEntityType;
    entityId: string;
    action: string;
    diff: Record<string, unknown> | null;
    createdAt: string;
}
```

## Business Rules
1. **Append-only:** Documents are never modified after creation — no `updatedAt` field, hardened security rules disallow `update` (in `firestore.rules.backup.2`, not yet deployed)
2. **`venueId` is nullable:** Some actions (org-level) don't have a venue context
3. **`diff` stores the change payload:** Serialized as a Firestore map — consumers must handle unknown shapes
4. **`logActivity()` convenience helper:** Wraps `createActivityLog()` with sensible defaults — used in mutation `onSuccess` callbacks
5. **Delete exists for admin cleanup:** Not part of normal flow — hardened security rules restrict deletion to `super_admin` (in `firestore.rules.backup.2`, not yet deployed)
6. **No cascade delete:** Deleting an entity does NOT delete its activity logs
7. **Future Phase 5 — dashboard feed migration:** The Dashboard's Recent Activity card currently infers activity
   from the live reservations snapshot (state-based, no change history — Table Changed events not shown). Planned
   fix: wire `logActivity()` into reservation mutation `onSuccess` callbacks and have the feed read `activity_logs`
   instead. See [Recent Activity Card](../features/recent-activity-card.md) Known Limitations.

## Service Functions

| Function                               | Returns               | Notes                                           |
|----------------------------------------|-----------------------|-------------------------------------------------|
| `getActivityLog(id)`                   | `ActivityLog \| null` | Doc ID lookup                                   |
| `getActivityLogsByVenue(venueId)`      | `ActivityLog[]`       | All logs for venue                              |
| `getActivityLogsByOrganization(orgId)` | `ActivityLog[]`       | All logs for org                                |
| `createActivityLog(data)`              | `string` (new ID)     | Auto-ID via `addDoc`                            |
| `logActivity(params)`                  | `string` (new ID)     | Convenience helper wrapping `createActivityLog` |
| `deleteActivityLog(id)`                | `void`                | Admin cleanup only                              |

## Hooks

| Hook                            | Type     | Input                    | Returns               | Invalidates           |
|---------------------------------|----------|--------------------------|-----------------------|-----------------------|
| `useActivityLog`                | Query    | `logId`                  | `ActivityLog \| null` | —                     |
| `useActivityLogsByVenue`        | Query    | `venueId`                | `ActivityLog[]`       | —                     |
| `useActivityLogsByOrganization` | Query    | `orgId`                  | `ActivityLog[]`       | —                     |
| `useCreateActivityLog`          | Mutation | `CreateActivityLogInput` | `string`              | `activityLogKeys.all` |
| `useDeleteActivityLog`          | Mutation | `logId`                  | `void`                | `activityLogKeys.all` |

## Edge Cases
- **Null venue:** `venueId` can be `null` for org-level actions — hooks handle this
- **Empty results:** `get*` functions return `[]` when no logs exist
- **Large diff payloads:** No size limit enforced at service level (Firestore doc 1MB limit applies)
- **Stale data:** Activity logs are immutable — once written, the action is permanently recorded
- **No ordering by default:** Service queries return in Firestore default order; callers needing ordering must apply it client-side or add an indexed query

## Dependencies

| Type       | File                              | Purpose                                          |
|------------|-----------------------------------|--------------------------------------------------|
| Service    | `src/services/activityLogs.ts`    | Firestore CRUD + `logActivity` helper            |
| Hooks      | `src/hooks/activityLogs.hooks.ts` | TanStack Query hooks                             |
| Types      | `src/types/firestore.ts`          | `ActivityLog`, `ActivityEntityType`, input types |
| Query keys | `src/hooks/queryKeys.ts`          | `activityLogKeys` factory                        |