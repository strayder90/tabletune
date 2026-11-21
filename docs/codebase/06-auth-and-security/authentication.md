# Authentication

## Purpose

This page describes how users sign in, how the Firebase Auth listener feeds Redux, and which guards act on authentication state. It is written for developers working on the sign-in flow and for reviewers checking auth initialization.

## Overview

Email/password sign-in is handled by Firebase Auth through `authService`. A single `onAuthStateChanged` listener dispatches into the Redux authentication slice; `AuthStateBootstrap` mounts that listener once at app start. Redux persists auth fields, but `authInitialized` gates every guard so no route renders before the listener settles.

| Concern | Owner |
|---|---|
| Auth operations | `src/modules/authorization/services/authService.ts` |
| Redux auth state | `src/redux/authentication/AuthenticationSlice.ts` |
| Listener lifecycle | `src/modules/authorization/components/AuthStateBootstrap.tsx` |
| Route gate | `src/modules/authorization/components/AuthorizationGuard.tsx` |

## Architecture

`AuthorizationLayout` wraps the sign-in page; all protected routes sit under `AuthorizationGuard`. The listener runs outside `PersistGate` so the app does not flash a redirect. Login form validation uses `loginSchema` (Zod 4) with manual submit validation, not a universal resolver.

## Implementation Details

1. **Entry point:** `/` (index route) renders `AuthorizationPage` (`src/modules/authorization/pages/AuthorizationPage.tsx`) inside `AuthorizationLayout`.
2. **Components:** `AuthorizationPage`, `AuthorizationLayout`, `LoadingSpinner`, `ErrorState` from the app module.
3. **Hooks / state:** Redux `authentication` slice (`login`, `logout`, `setAuthInitialized`) with selectors `selectUser`, `selectIsAuthenticated`, `selectAuthInitialized`; form hooks `useLoginForm` and `useLoginActions`.
4. **Services called:** `authService.ts` — `loginUser`, `logoutUser`, `subscribeToAuthState`, `getCurrentUser`, `reauthenticateUser`, `updateUserPassword`, `updateUserEmail`, `sendUserPasswordResetEmail`.
5. **Collections accessed:** `users/{uid}` holds the Firestore `AppUser` profile (tenant scope: `organizationId`, `venueIds`, `role`, `roleId`) read on demand via `getUser`; the Redux `AuthUser` produced by `mapFirebaseUserToAuthUser` carries only `{uid, email, name}` and has no tenant fields. No Firestore read gates the sign-in action itself.
6. **Authorization checks:** `AuthorizationGuard` renders `null` until `authInitialized`, then redirects unauthenticated users to `redirectTo` (default `/`) with `state.from`; onboarding and dashboard guards apply after sign-in.
7. **Post-success behaviour:** The listener dispatches `login`, the router sends the user into `DashboardLayout`, and `useOnboardingGate` resolves onboarding or venue selection; logout dispatches `clearVenue` in addition to `logout`.
8. **Error handling:** `loginSchema` validates input inline; service errors are normalized and surfaced through `getErrorMessage`, `ErrorState`, and `GlobalErrorModal`.

## Source Code References

- `src/modules/authorization/pages/AuthorizationPage.tsx` (`AuthorizationPage`)
- `src/modules/authorization/services/authService.ts` (`loginUser`, `subscribeToAuthState`, `registerUser`)
- `src/modules/authorization/components/AuthStateBootstrap.tsx` (`AuthStateBootstrap`)
- `src/redux/authentication/authenticationActions.ts` (`initializeAuthState`)
- `src/redux/authentication/authenticationSelectors.ts` (`selectAuthInitialized`)
- `src/services/users.ts` (`getUser`) — Firestore `AppUser` tenant profile, distinct from the Redux `AuthUser`

## Dependencies and Relationships

Auth state feeds [Authorization and RBAC](../06-auth-and-security/authorization-and-rbac.md) and route guards in [Authentication and Guards](../07-features/authentication-and-guards.md). The sign-up helper `registerUser` exists in the service only; there is no signup route or UI. External background is in [Auth Flow](../../stack/auth-flow.md).

## Important Considerations

- There is no signup page; `registerUser` is exported but not wired to any route or component.
- A module-level unsubscribe guard prevents duplicate auth listeners.
- No auth state is read directly from `localStorage`; Redux selectors are the single source.
- Staff account creation uses the Identity Toolkit REST API inside `src/services/users.ts` to avoid replacing the admin's active session, not the sign-in page flow.

## Related Documentation

- [Authorization and RBAC](../06-auth-and-security/authorization-and-rbac.md)
- [Auth Flow](../../stack/auth-flow.md)
- [Authentication and Guards](../07-features/authentication-and-guards.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Sign-in flow, listener lifecycle, Redux sync, and route gating.
> **Verified against:** `src/modules/authorization/services/authService.ts` (`loginUser`), `src/redux/authentication/authenticationActions.ts` (`initializeAuthState`)
> **Not covered / gaps:** `registerUser` has no UI; signup is not exposed.
