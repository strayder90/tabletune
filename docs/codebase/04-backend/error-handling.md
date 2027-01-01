# Backend Error Handling

## Purpose
Explains how service and database errors are normalized and enforced on the server side. Audience: developers writing services or reasoning about rule denials. This covers normalization and rules, not user-facing UI; see [Error Handling](../../engineering/error-handling.md) for codes and display.

## Overview
Service functions translate Firebase errors into a common `FirestoreServiceError` type before hooks consume them. Authorization failures are additionally enforced by deny-by-default Firestore rules that fail closed on missing or invalid role data. No remote observability SDK is present.

| Concern | Mechanism | Location |
|---|---|---|
| Service errors | `FirestoreServiceError` and helpers | `src/services/errors.ts` |
| Authorization denials | Deny-all root plus fail-closed `can()` | `.config/firebase/firestore.rules` |
| Date normalization | `formatDocumentDates` | `src/utils/date-utils.ts` |
| Remote monitoring | Absent | No Sentry, Datadog, or similar SDK found |

## Architecture
`src/services/errors.ts` exports `FirestoreServiceError`, its two kinds with words for people (`RefusedError`, `InvalidInputError`), the questions `isPermissionDeniedError`, `isConnectionError` and `isUnconfirmedError`, and `mapToFirestoreServiceError`. A plain write goes through `confirmWrite` in `src/services/timedReads.ts`: without an answer in 20 seconds it ends as unconfirmed, because Firestore may still send it. Services map raw Firestore and auth errors to this type so consumers can branch on permission-denied versus other failures. In rules, `roleMask()` checks that a role document exists and belongs to the same organization before returning a mask, returning zero on any failure. Super admin and venue owner roles short-circuit the mask check; otherwise CRUD bits decide the outcome.

## Implementation Details
Rules helpers such as `isAuthenticated`, `getUserRole`, `getUserOrgId`, `roleIdIsOrgOwned`, `can`, `isOrgScope`, `getVenueOrg`, and `isVenueInOrg` are defined in `.config/firebase/firestore.rules:41-189`. Bitmask emulation uses modulo arithmetic because rules have no bitwise operators. Capability flags such as `activityLogs.view` are not enforced by rules; only tenant scope and CRUD bits are. `globalErrorModal` and permission-denied notices are presentation concerns handled by the frontend. No remote logging, telemetry, or crash reporting is configured.

## Source Code References
- `src/services/errors.ts` (`FirestoreServiceError`) — normalized service error type.
- `src/services/errors.ts` (`isPermissionDeniedError`) — permission-denied detection.
- `src/utils/date-utils.ts` (`formatDocumentDates`) — date field normalization.
- `.config/firebase/firestore.rules` — deny-all root and fail-closed helpers.

## Dependencies and Relationships
Normalized errors flow to the frontend mechanisms in [Error Handling](../../engineering/error-handling.md) and through the hooks in [Hooks](../../pages/tanstack-query-hooks.md). Rule semantics are part of [Firestore Architecture](firestore-architecture.md). Adjacent hub: [Data Model Overview](../05-data-model/data-model-overview.md).

## Important Considerations
Remote observability is absent, so server-side failures are visible only through client surfaces or local tooling. Firestore rules are authoritative even when queries already filter by tenant. Capability flags enforced only in the frontend must not be described as server-secured. Hardened rules are not deployed by CI, so live enforcement must be verified before relying on it.

## Related Documentation
- [Section hub](backend-overview.md) and [Service Layer](service-layer.md).
- [Project documentation index](../../index.md) and [Security audit](../../security/security-audit.md).
- [Roles and permissions refactor notes](../../security/roles-refactor.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Service error normalization and fail-closed rule enforcement.
> **Verified against:** `src/services/errors.ts` (`FirestoreServiceError`), `.config/firebase/firestore.rules`
> **Not covered / gaps:** No remote logging or telemetry; hardened rules not deployed by CI.
