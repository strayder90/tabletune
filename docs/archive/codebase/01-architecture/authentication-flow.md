# Authentication Flow

## Purpose
Answers how sign-in state is established, persisted, and used to gate routes and data access. Audience: engineers working on auth, guards, or permission resolution.

## Overview
Firebase Auth is the identity source. A single `onAuthStateChanged` listener syncs auth state into Redux; guards wait for `authInitialized` before deciding. Route and control gates use permission/capability checks, while Firestore rules enforce tenant scope server-side.

| Stage | Owner |
|---|---|
| Listener | `AuthStateBootstrap` + `src/redux/authentication/authenticationActions.ts` |
| Auth operations | `src/modules/authorization/services/authService.ts` |
| State slice | `src/redux/authentication/AuthenticationSlice.ts` |
| Route gates | `AuthorizationGuard`, `OnboardingGuard`, `DashboardGuard`, `PermissionGuard` |
| Control gate | `Can` |
| Server enforcement | `.config/firebase/firestore.rules` |

## Architecture
`AuthStateBootstrap` mounts once outside `PersistGate` and dispatches the single initialization listener. `AuthorizationGuard` renders nothing until `authInitialized`, then redirects unauthenticated users to `/` with `state.from`. Staff roles bypass owner-only onboarding. `PermissionGuard` has no `redirectTo` and renders inline "No access"; `Can` hides unauthorized controls from the DOM. Capability checks are fail-closed.

### Diagram D3 Auth Lifecycle

```mermaid
flowchart LR
    A["Firebase Auth Listener"] --> B["Auth State Bootstrap"]
    B --> C["Auth Redux Actions"]
    C --> D["Authentication Slice"]
    D --> E["Route Guards"]
    E --> F["Permission Gate"]
    F --> G["Firestore Rules"]
    H["Sign-in Page"] --> A
    D --> I["Persisted Auth State"]
    I --> E
```

## Implementation Details
- `src/modules/authorization/services/authService.ts` (`subscribeToAuthState`, `loginUser`, `registerUser`, `logoutUser`, `reauthenticateUser`, `updateUserPassword`, `updateUserEmail`, `sendUserPasswordResetEmail`) wraps Firebase Auth.
- `src/redux/authentication/authenticationActions.ts` (`initializeAuthState`) owns the single `subscribeToAuthState` subscription; a module-level unsubscribe guard prevents duplicates, and logout clears the selected venue.
- `src/redux/authentication/authenticationSelectors.ts` exposes `selectUser`, `selectIsAuthenticated`, and `selectAuthInitialized`; state is persisted with the `authentication` key.
- `src/utils/permission.ts` (`hasCapability`, `PermissionAction`) and `src/hooks/permissions.hooks.ts` (`usePermissionGate`) resolve bypass roles and role-doc permissions.
- Seeded roles are organization-scoped documents created via `src/services/roles.ts` (`ensureOrgDefaultRoles`) at startup by `RoleSeedBootstrap`.

## Source Code References
- `src/modules/authorization/components/AuthStateBootstrap.tsx` (`AuthStateBootstrap`) — listener bootstrap.
- `src/redux/authentication/authenticationActions.ts` (`initializeAuthState`) — state sync.
- `src/modules/authorization/services/authService.ts` (`subscribeToAuthState`) — auth operations.
- `src/modules/authorization/components/PermissionGuard.tsx` (`PermissionGuard`) — route gating.
- `.config/firebase/firestore.rules` — server enforcement.

## Dependencies and Relationships
Guard and capability behavior is expanded in [authorization and RBAC](../06-auth-and-security/authorization-and-rbac.md) and [multi-tenant isolation](../06-auth-and-security/multi-tenant-isolation.md). The parent [system architecture](system-architecture.md) and [data flow](data-flow.md) provide surrounding context.

## Important Considerations
- Never read auth state from `localStorage`; use Redux selectors and check `authInitialized` before `isAuthenticated`.
- Capabilities such as `dashboard.view`, `floorPreview.view`, `activityLogs.view`, and `analytics.view` are frontend-only gates; Firestore read ACLs are org-scoped and do not enforce these capabilities.
- Firestore rules are hardened and emulator-verified but not confirmed deployed to the live project.
- `AGENTS.md` omits `RoleSeedBootstrap` from the documented provider chain; `src/main.tsx` is authoritative (recorded conflict).

## Related Documentation
- [Request lifecycle](request-lifecycle.md)
- [Existing auth-flow guide](../../../stack/auth-flow.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Auth listener, Redux sync, guards, and permission resolution.
> **Verified against:** `src/modules/authorization/services/authService.ts` (`subscribeToAuthState`), `src/redux/authentication/authenticationActions.ts` (`initializeAuthState`)
> **Not covered / gaps:** Live rules deployment state is not verified against the remote project.
