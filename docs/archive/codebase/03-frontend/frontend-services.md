# Frontend Service Access

## Purpose
Explains how client code reaches data without importing the Firebase SDK. Audience: developers wiring pages to data or reviewing layer boundaries. This is the consumer-side view; the implementations are catalogued in [Service Layer](../../../codebase/04-backend/service-layer.md).

## Overview
Pages and components call global hooks, which call service functions that own Firestore and auth access. TanStack Query caches results under hierarchical keys, and Redux holds only auth and the selected venue. No component or page imports Firebase SDK modules directly.

| Consumer | Entry point | Talks to |
|---|---|---|
| Pages and components | Feature hooks, global hooks | Hook layer |
| Global hooks | `src/hooks/venues.hooks.ts` (one example of the `*.hooks.ts` naming pattern) | `src/services/*` |
| Auth operations | `src/modules/authorization/services/authService.ts` | Firebase Auth |
| Query plumbing | `src/utils/react-query/` | TanStack Query and services |

## Architecture
Data access is confined to `src/firebase/` for SDK initialization and to `src/services/` plus `authService.ts` for operations. Global hooks wrap services with `useQuery` and `useMutation`, then invalidate hierarchical keys after writes. The react-query utilities in `src/utils/react-query/` provide the provider, singleton client, and Firestore-oriented helpers. Dates are normalized at the service boundary through `formatDocumentDates`.

## Implementation Details
Representative chains include `useVenuesQuery` → `venues.ts`, `useCreateReservation` → `reservations.ts`, and `usePermissionGate` → `permissions.ts`/`roles.ts` with role catalog constants. The `venues` module re-exports `useVenuesQuery` and `useSelectVenue` through its barrel. Firebase Auth operations such as `loginUser`, `logoutUser`, `reauthenticateUser`, and `sendUserPasswordResetEmail` are exposed by `authService.ts` and consumed through account hooks. `useActiveVenue` derives the current venue from Redux and query state.

## Source Code References
- `src/hooks/venues.hooks.ts` (`useVenuesByOwner`) — venue query wrappers.
- `src/hooks/reservations.hooks.ts` (`useCreateReservation`) — reservation mutation wrapper.
- `src/modules/authorization/services/authService.ts` (`loginUser`) — auth operations.
- `src/utils/react-query/queryClient.ts` (`queryClient`) — query client singleton.
- `src/modules/venues/hooks/useVenuesQuery.ts` (`useVenuesQuery`) — venue onboarding query.

## Dependencies and Relationships
Frontend service access relies on the service inventory in [Service Layer](../../../codebase/04-backend/service-layer.md) and Firebase initialization in [Firebase Services](../../../codebase/04-backend/firebase-services.md). Cache rules are in [State Management](state-management.md). Adjacent hub: [Backend and Server-Side Architecture](../../../codebase/04-backend/backend-overview.md).

## Important Considerations
Never import Firebase SDK modules from components or pages; add a service function and a hook instead. Mutations must invalidate hierarchical query keys. Tenant scope is enforced by Firestore rules even when queries already filter by organization and venue. `useVenuesQuery` has an accepted deferred issue where a staff member's assigned venues can set the owner-onboarding `hasVenues` flag.

## Related Documentation
- [Section hub](frontend-overview.md) and [Hooks](hooks.md).
- [Project documentation index](../../../index.md) and [TanStack Query page guide](../../../pages/tanstack-query-hooks.md).
- [Root agent instructions](../../../../AGENTS.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Client access paths, hook-to-service chains, and layer boundaries.
> **Verified against:** `src/hooks/venues.hooks.ts` (`useVenuesByOwner`), `src/modules/authorization/services/authService.ts` (`loginUser`)
> **Not covered / gaps:** Accepted `useVenuesQuery` onboarding state issue.
