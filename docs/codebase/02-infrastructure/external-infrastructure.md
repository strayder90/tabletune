# External Infrastructure

## Purpose
Answers which third-party services and SDKs are integrated, and which commonly assumed integrations are absent. Audience: engineers assessing dependencies and operators planning integrations.

## Overview
The active external surface is Firebase Auth, Firestore, and Hosting, plus the Google Identity Toolkit REST endpoint used for staff account creation. Firebase Storage, Cloud Functions, and remote observability are absent; several Firebase services are configured but not initialized in code.

| Integration | Status |
|---|---|
| Firebase Auth (email/password) | Implemented |
| Firebase Firestore + rules/indexes | Implemented |
| Firebase Hosting | Implemented |
| Identity Toolkit REST (staff creation) | Implemented |
| Firestore emulator + rules tests | Implemented |
| `firebase-admin` migration scripts | Implemented (manual) |
| Firebase Storage | Absent / Planned |
| Cloud Functions (`syncUserClaims`) | Absent from deploy surface / Planned |
| Cloud Messaging / Analytics SDK init | Configured only; SDK init not found |
| Remote observability (Sentry/Datadog/etc.) | Absent |

## Architecture
`src/firebase/firebase.ts` (`app`, `auth`, `db`) initializes only the app, Auth, and Firestore. `src/services/users.ts` (`createUserAccount`) calls the Identity Toolkit REST endpoint to create staff accounts without hijacking the admin session. Migration scripts under `scripts/` use `firebase-admin` directly and run manually. See [firebase configuration](firebase-configuration.md) and [infrastructure overview](infrastructure-overview.md).

## Implementation Details
- `src/services/users.ts` uses a public API key with the Identity Toolkit REST endpoint for account creation, then writes the Firestore user document; this avoids the admin-session issue of client-side `createUserWithEmailAndPassword`.
- `npm run test:rules` runs four emulator suites via `@firebase/rules-unit-testing` and `firebase-tools` against project `demo-tabletune`.
- `measurementId` is configured in `src/firebase/config.ts` (`firebaseConfig`), but no Analytics/Messaging SDK initialization was found.
- Error normalization is local (`src/services/errors.ts` `FirestoreServiceError`, `GlobalErrorModal`, `getErrorMessage`); no remote telemetry sink exists.
- `@tanstack-query-firebase/react` and `react-datepicker` are declared dependencies with no import found; usage is not verified.

## Source Code References
- `src/firebase/firebase.ts` (`app`) — initialized Firebase services.
- `src/services/users.ts` (`createUserAccount`) — Identity Toolkit integration.
- `scripts/migrate-role-bitmasks.mjs` — `firebase-admin` migration script.
- `firebase.json` — deploy surface (Hosting, rules, indexes only).

## Dependencies and Relationships
External integrations are configured in [firebase configuration](firebase-configuration.md) and consumed by [development environment](development-environment.md) tooling. The parent [infrastructure overview](infrastructure-overview.md) and adjacent [project overview](../00-overview/project-overview.md) provide context.

## Important Considerations
- Do not invent Cloud Function endpoints, REST APIs, or Storage usage; none exist in the current source.
- Firebase Storage, Cloud Functions, and an E2E framework are Planned/absent and must not be documented as current.
- Rules are emulator-verified but not confirmed deployed to the live project; remote telemetry is absent.

## Related Documentation
- [Firebase configuration](firebase-configuration.md)
- [Existing Firestore foundation notes](../../pages/firestore-foundation.md)
- [Project index](../../index.md)

## Documentation Status

> **Status:** Partial
> **Scope covered:** Integrated services and an explicit register of absent/planned ones.
> **Verified against:** `src/firebase/firebase.ts` (`app`), `src/services/users.ts` (`createUserAccount`)
> **Not covered / gaps:** Declared-but-unused packages and live deployment state not verified.
