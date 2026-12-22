# Request Lifecycle

## Purpose
Answers the end-to-end sequence from a route request to rendered data and a subsequent write. Audience: engineers debugging navigation, authorization, or data-loading issues.

## Overview
A protected request passes through route matching, guards, layout, page render, hook-driven read, service call, Firestore rules evaluation, and cache population. Writes follow a parallel path that ends in cache invalidation.

| Step | Mechanism |
|---|---|
| 1. Route match | `useRoutes(RoutesConfig)` |
| 2. Auth gate | `AuthorizationGuard` (waits for `authInitialized`) |
| 3. Onboarding / dashboard gate | `OnboardingGuard`, `DashboardGuard` |
| 4. Permission gate | `PermissionGuard` (resource/capability) |
| 5. Render | Layout + page + components |
| 6. Read | Query hook → service → Firestore → cache |
| 7. Write | Mutation hook → service → Firestore → invalidate |
| 8. Enforce | Firestore rules on every access |

## Architecture
Guards compose in `src/modules/routes.tsx` (`RoutesConfig`); most protected routes sit under `AuthorizationGuard` with `redirectTo='/'`. `PermissionGuard` renders inline "No access" rather than redirecting. Reading and writing are described in [data flow](data-flow.md); identity resolution is in [authentication flow](authentication-flow.md).

## Implementation Details
- `AuthorizationGuard` renders `null` until `authInitialized`, then redirects unauthenticated users with `state.from`.
- `OnboardingGuard` and `DashboardGuard` let staff roles reach `/venues` to pick a venue without seeing owner onboarding.
- `PermissionGuard` accepts an `any` OR-expression, a `resource` + `action` pair, or a `capability` with an optional role allow-list; misuse branches render `null` with no recovery UI (a deferred finding).
- Reads use hooks such as `src/hooks/events.hooks.ts` (`useEventsByVenue`) and services like `src/services/events.ts` (`getEventsByVenue`).
- Writes such as activation call `src/services/events.ts` (`setActiveEvent`) and invalidate hierarchical keys.
- Firestore rules apply deny-by-default with org/venue checks on every read and write.

## Source Code References
- `src/modules/routes.tsx` (`RoutesConfig`) — guard composition.
- `src/modules/authorization/components/AuthorizationGuard.tsx` (`AuthorizationGuard`) — auth gate.
- `src/modules/authorization/components/PermissionGuard.tsx` (`PermissionGuard`) — permission gate.
- `src/hooks/events.hooks.ts` (`useEventsByVenue`) — representative read hook.
- `.config/firebase/firestore.rules` — server enforcement.

## Dependencies and Relationships
This lifecycle ties together [application architecture](application-architecture.md), [authentication flow](authentication-flow.md), and [data flow](data-flow.md). The parent [system architecture](system-architecture.md) is the overarching document.

## Important Considerations
- Route denials render inline, so a missing capability does not navigate away — verify gates when debugging "blank" screens.
- Frontend gates are UX, not security; tenant isolation and CRUD enforcement live in Firestore rules.
- Rules are emulator-verified but not confirmed deployed live; there is no CI step for rules/indexes.

## Related Documentation
- [Data flow](data-flow.md)
- [Existing routing guide](../../../stack/routing.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Typical protected read/write request sequence.
> **Verified against:** `src/modules/routes.tsx` (`RoutesConfig`), `src/modules/authorization/components/PermissionGuard.tsx` (`PermissionGuard`)
> **Not covered / gaps:** None.
