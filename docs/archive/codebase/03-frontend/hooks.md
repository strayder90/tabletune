# Hooks

## Purpose
Lists the client hooks that wrap Firestore access, permissions, and derived view state. Audience: developers consuming or adding data hooks.

## Overview
Most global hooks in `src/hooks/` are TanStack Query wrappers around a single service module. Module-local hooks under `src/modules/*/hooks/` handle page-level orchestration such as CRUD dialogs and onboarding gates. Mutation hooks invalidate hierarchical query keys after writes.

| Hook group | Files | Wraps |
|---|---|---|
| Data queries and mutations | `src/hooks/venues.hooks.ts` (one example of the `*.hooks.ts` naming pattern) | Service modules in `src/services/` |
| Permissions | `src/hooks/permissions.hooks.ts` | Permission and role resolution |
| Derived view state | `src/hooks/useActiveVenue.ts`, `useTableStatusMap.ts` | Redux and query data |
| Startup and app info | `src/modules/app/hooks/` | Build info and update notices |

## Architecture
Query hooks expose read results through TanStack Query and wrap writes in mutation hooks that call services directly, then invalidate the relevant key factory. For example, `events.hooks.ts` exports `useEvent`, `useEventsByVenue`, `useCreateEvent`, `useSetActiveEvent`, and others, while `reservations.hooks.ts` covers reservation CRUD and table-sync variants. `usePermissionGate` resolves bypass roles without a role-document read and otherwise reads the role referenced by `users.roleId`. `useTableStatusMap` memoizes reservation-derived table status for the floor preview and table pages.

## Implementation Details
The global hook set includes `account.hooks.ts`, `activityLogs.hooks.ts`, `eventFloorMaps.hooks.ts`, `events.hooks.ts`, `floors.hooks.ts`, `floorMaps.hooks.ts`, `guests.hooks.ts`, `organizations.hooks.ts`, `permissions.hooks.ts`, `reservations.hooks.ts`, `roles.hooks.ts`, `tables.hooks.ts`, `users.hooks.ts`, and `venues.hooks.ts`. Event query hooks accept an optional `refetchInterval` used by dashboard polling. `useEventsCrud` in `src/modules/events/hooks/useEventsCrud.ts` encapsulates event create, update, activate, deactivate, and delete flows. `useRoleSeed` seeds permissions and default roles at startup. The `@tanstack-query-firebase/react` package is declared but no direct import was verified in source.

## Source Code References
- `src/hooks/events.hooks.ts` (`useEventsByVenue`) — event queries and mutations.
- `src/hooks/permissions.hooks.ts` (`usePermissionGate`) — permission evaluation.
- `src/hooks/useTableStatusMap.ts` (`useTableStatusMap`) — derived table status.
- `src/modules/events/hooks/useEventsCrud.ts` (`useEventsCrud`) — event CRUD orchestration.
- `src/modules/permissions/hooks/useRoleSeed.ts` (`useRoleSeed`) — role seeding.

## Dependencies and Relationships
Hooks are the bridge between [Component Architecture](component-architecture.md) and the service layer in [Service Layer](../../../codebase/04-backend/service-layer.md). Key factories and cache rules come from [State Management](state-management.md). Adjacent hub: [Backend and Server-Side Architecture](../../../codebase/04-backend/backend-overview.md).

## Important Considerations
Never call Firebase SDK modules from a hook's consuming component; keep SDK access in services. Mutations must invalidate hierarchical keys to keep views consistent. "Live" behaviour comes from polling via `refetchInterval`, not `onSnapshot`. `@tanstack-query-firebase/react` is declared in `package.json` but its usage is not verified, so do not document it as active.

## Related Documentation
- [Section hub](frontend-overview.md) and [TanStack Query hooks page guide](../../../pages/tanstack-query-hooks.md).
- [Project documentation index](../../../index.md) and [TanStack Query stack guide](../../../stack/tanstack-query.md).
- [Root agent instructions](../../../../AGENTS.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Global query and mutation hooks, permission and derived hooks.
> **Verified against:** `src/hooks/events.hooks.ts` (`useEventsByVenue`), `src/hooks/permissions.hooks.ts` (`usePermissionGate`)
> **Not covered / gaps:** `@tanstack-query-firebase/react` declared but usage not verified.
