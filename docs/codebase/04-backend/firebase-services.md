# Firebase Services

## Purpose
Describes Firebase SDK initialization and which Firebase products are actually used. Audience: developers touching `src/firebase/` or environment configuration.

## Overview
`src/firebase/firebase.ts` initializes the app and exports the Auth and Firestore instances consumed by services. `src/firebase/config.ts` reads required client environment variables and fails fast when they are missing. Firebase Storage, Cloud Messaging, and Analytics SDKs are not initialized.

| Product | Status | Evidence |
|---|---|---|
| Authentication, email and password | Implemented | `initializeAuth` in `src/firebase/firebase.ts` |
| Cloud Firestore | Implemented | `getFirestore` in `src/firebase/firebase.ts` |
| Storage | Absent, future only | No `firebase/storage` import found |
| Performance Monitoring | Used by the deployed app only | `src/services/speedReports.ts`, see [Speed for real users](../../performance/real-users.md) |
| Cloud Messaging / Analytics | Configured only | `measurementId` present; no SDK init found |

## Architecture
SDK access is confined to `src/firebase/`. Services import the shared `db` and auth objects rather than initializing their own apps. `getRequiredEnvVar` in `src/firebase/config.ts:3-15` reads the seven `VITE_FIREBASE_*` keys and throws if any is missing; `src/types/env.d.ts` declares their types. `src/firebase/types.ts` contains only an empty export.

## Implementation Details
Authentication operations are implemented in `src/modules/authorization/services/authService.ts`, including `loginUser`, `logoutUser`, `getCurrentUser`, `subscribeToAuthState`, `reauthenticateUser`, and `updateUserPassword`. Firestore access is implemented by the service modules described in [Service Layer](service-layer.md). The `@tanstack-query-firebase/react` package is declared in `package.json` but no direct import was verified. Analytics `measurementId` appears in configuration only.

## Source Code References
- `src/firebase/firebase.ts` — initialized Firebase app, auth, and Firestore instances.
- `src/firebase/config.ts` (`firebaseConfig`) — required environment key checks via the module-private `getRequiredEnvVar` helper.
- `src/types/env.d.ts` — ambient client environment typings (the `ImportMetaEnv` interface).
- `src/modules/authorization/services/authService.ts` (`subscribeToAuthState`) — auth operations.

## Dependencies and Relationships
Firebase services underpin [Firestore Architecture](firestore-architecture.md) and the client chains in [Frontend Service Access](../../pages/tanstack-query-hooks.md). External product status is also recorded in [External Integrations](../02-infrastructure/external-infrastructure.md). Adjacent hub: [Data Model Overview](../05-data-model/data-model-overview.md).

## Important Considerations
Use key names only: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`. Never log or commit their values. Only `VITE_*` variables are bundled to the client; keys such as `FIREBASE_TOKEN` and `FIREBASE_SERVICE_ACCOUNT_TABLETUNEIO` are tooling or secret material. Do not document Storage, Messaging, or Analytics as active integrations.

## Related Documentation
- [Section hub](backend-overview.md) and [Auth flow stack guide](../../stack/auth-flow.md).
- [Project documentation index](../../index.md) and [Firestore foundation page guide](../../pages/firestore-foundation.md).
- [Setup guide](../../guides/setup.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Firebase initialization, environment keys, and active products.
> **Verified against:** `src/firebase/firebase.ts`, `src/firebase/config.ts` (`firebaseConfig`)
> **Not covered / gaps:** Storage, Messaging, and Analytics SDKs not initialized; `@tanstack-query-firebase/react` usage not verified.
