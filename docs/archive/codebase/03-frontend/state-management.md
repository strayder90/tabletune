# State Management

## Purpose
Explains which state lives in Redux and which lives in the TanStack Query cache. Audience: developers deciding where new state belongs.

## Overview
Redux Toolkit stores authentication state, the selected venue, and the reservation and event tabs. Authentication and venue state are persisted. The tabs are session-local and reset to Pending and Active respectively on refresh. All Firestore data is server state held by TanStack Query under hierarchical keys. No Firestore document is written into Redux.

| Store | Holds | Key configuration |
|---|---|---|
| Redux `authentication` | `user`, `isAuthenticated`, `authInitialized` | Persist key `authentication` |
| Redux `venue` | `selectedVenueId`, `hasVenues`, `completedSteps` | Persist key `venue` |
| Redux `reservations` | `activeTab` | In-memory only |
| Redux `events` | `activeTab` | In-memory only |
| TanStack Query cache | All Firestore collections | `staleTime` 5 min, `gcTime` 30 min, `retry` 1 |

## Architecture
`src/redux/store.ts` configures the store with a root reducer combining the two persisted slices and ignores Redux Persist actions in serializability checks. Typed `useAppDispatch` and `useAppSelector` hooks wrap Redux access. The query client in `src/utils/react-query/queryClient.ts` is a singleton provided by `QueryProvider`. Query key factories in `src/hooks/queryKeys.ts` enforce the hierarchy `['collection']` → `['collection', id]` → `['collection', id, 'subcollection']`, which lets mutations invalidate precisely.

## Implementation Details
Authentication reducers `login`, `logout`, and `setAuthInitialized` are defined in `src/redux/authentication/AuthenticationSlice.ts`; `initializeAuthState` in `authenticationActions.ts` is the single `subscribeToAuthState` listener and clears the venue on logout. Selectors `selectUser`, `selectIsAuthenticated`, and `selectAuthInitialized` are memoized. The venue slice exposes `selectVenue`, `clearVenue`, and `setHasVenues`, with onboarding selectors such as `selectIsOnboardingComplete`. Query factories cover tables, floor maps, users, events, event floor maps, guest profiles, reservations, activity logs, roles, permissions, and organizations. `guestKeys.all` uses `['guest_profiles']` while the Firestore collection is `guestProfiles`; this is a cache-key naming drift only. Mutations invalidate hierarchical keys through `useQueryClient().invalidateQueries`.

## Source Code References
- `src/redux/store.ts` (`store`) — store configuration.
- `src/redux/rootReducer.ts` (`rootReducer`) — persisted slice combination.
- `src/redux/authentication/AuthenticationSlice.ts` (`setAuthInitialized`) — auth state.
- `src/hooks/queryKeys.ts` (`eventKeys`) — hierarchical query key factories.
- `src/utils/react-query/queryClient.ts` (`queryClient`) — query client defaults.

## Dependencies and Relationships
State underpins guards in [Routing](routing.md) and the wrappers in [Hooks](hooks.md). Server-state collection semantics are described in [Firestore Architecture](../../../codebase/04-backend/firestore-architecture.md). Adjacent hub: [Backend and Server-Side Architecture](../../../codebase/04-backend/backend-overview.md).

## Important Considerations
Never store Firestore data in Redux; use TanStack Query with hierarchical keys for precise invalidation. Never read auth state from `localStorage`. Always check `authInitialized` before `isAuthenticated` in guards. `refetchOnWindowFocus` is enabled and the client uses 30-second polling for dashboard queries; there are no `onSnapshot` subscriptions. The `guest_profiles` cache-key name is harmless but must not be copied into data paths.

## Related Documentation
- [Section hub](frontend-overview.md) and [State management stack guide](../../../stack/state-management.md).
- [TanStack Query stack guide](../../../stack/tanstack-query.md) and [Project documentation index](../../../index.md).
- [Root agent instructions](../../../../AGENTS.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Redux slices, persistence, query client, and key factories.
> **Verified against:** `src/redux/store.ts` (`store`), `src/hooks/queryKeys.ts` (`eventKeys`), `src/utils/react-query/queryClient.ts` (`queryClient`)
> **Not covered / gaps:** `guest_profiles` cache key differs from the `guestProfiles` collection name.
