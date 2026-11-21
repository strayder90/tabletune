# Page: Activity Logs

> Last verified: 2026-11-21 (no new log writers; analytics uses existing reads)

## Purpose
Append-only audit trail for all meaningful actions across the platform. Data layer only — no UI page exists yet (the activity viewer is future Phase 5 work). Logs are never updated after creation, enforced by the service contract and by `allow update: if false` in the hardened ruleset.

The convenience `logActivity()` helper exists but is **not wired**: it has zero production call sites, and no mutation `onSuccess` callback uses it yet.

[Analytics & Reports](analytics-reports.md) adds **no** log writers and does not read this collection — it aggregates the
existing reservation, event, and user reads in memory. The "no production call sites" statement above therefore still
holds after that feature.

The active hardened ruleset is `.config/firebase/firestore.rules`, wired through `firebase.json` (`firestore.rules`) and emulator-verified with `npm run test:rules`. It is **NOT deployed** to the live Firebase project — the manual `firebase deploy --only firestore:rules` step is still outstanding.

## Route
- (data layer only — no UI page)

## Data Flow

### Inputs
- **Firestore collection:** `activity_logs/`
- **Services:** `src/services/activityLogs.ts`
- **Hooks:** `src/hooks/activityLogs.hooks.ts`
- **Query keys:** `activityLogKeys` in `src/hooks/queryKeys.ts`

### Outputs
- Log entries created via `createActivityLog()` (or the convenience `logActivity()` helper, currently unwired)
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
1. **Append-only:** Documents are never modified after creation — no `updatedAt` field; the hardened ruleset denies every `update` (`allow update: if false`)
2. **`venueId` is nullable:** Some actions (org-level) don't have a venue context
3. **`diff` stores the change payload:** Serialized as a Firestore map — consumers must handle unknown shapes
4. **`logActivity()` convenience helper:** Wraps `createActivityLog()` with sensible defaults. **Currently unwired** — zero production call sites; intended for mutation `onSuccess` callbacks (Phase 5)
5. **Delete exists for admin cleanup:** Not part of normal flow — the hardened rules allow `delete` for `super_admin` only
6. **No cascade delete:** Deleting an entity does NOT delete its activity logs
7. **Future Phase 5 — dashboard feed migration:** The Dashboard's Recent Activity card currently infers activity
   from the live reservations snapshot (state-based, no change history — Table Changed events not shown). Planned
   fix: wire `logActivity()` into reservation mutation `onSuccess` callbacks and have the feed read `activity_logs`
   instead. Both the wiring and the viewer/feed remain open. See [Recent Activity Card](../features/recent-activity-card.md) Known Limitations.

## Security Rules (`activity_logs/{logId}`)

Active hardened ruleset: `.config/firebase/firestore.rules` (wired via `firebase.json`). Emulator-verified with `npm run test:rules`; **not deployed** to the live Firebase project.

| Operation     | Rule                                                                                                                                                                                                 |
|---------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `get` / `list`| Org-scoped: `organizationId` matches the caller's org, or the log's venue belongs to the caller's org. `super_admin` bypasses. `get` additionally allows `resource == null` so missing-doc probes read as not-found. |
| `create`      | Requires `userId == auth.uid`, an `organizationId` matching the caller's org, and — when `venueId != null` — that venue belonging to the caller's org. `super_admin` bypasses.                        |
| `update`      | `if false` — append-only.                                                                                                                                                                             |
| `delete`      | `super_admin` only (console cleanup).                                                                                                                                                                 |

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