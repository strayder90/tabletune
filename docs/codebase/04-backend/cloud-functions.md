# Cloud Functions

## Purpose
Records the status of serverless compute in the project. Audience: developers or operators checking whether a Cloud Function exists or can be deployed.

## Overview
No Cloud Function is deployed or deployable from the current configuration. `firebase.json` declares hosting and Firestore rules and indexes only; it has no functions target. A placeholder scaffold exists under `.config/firebase/functions/` but contains no active function.

| Aspect | Verified state |
|---|---|
| Deploy configuration | No `functions` key in `firebase.json` |
| Function source | Placeholder only; body commented out |
| Endpoints | None |
| Status | Planned, not implemented |

## Architecture
The Firebase project uses Hosting and Firestore directly from the client service layer. Historically a `syncUserClaims` function was removed from the deploy surface; its source remains commented out in `.config/firebase/functions/src/index.ts`, and `.config/firebase/functions/package.json` is a standalone placeholder with no workspace membership or build wiring. Re-enabling it would require explicit configuration changes that are outside the current implementation.

## Implementation Details
There is no callable HTTPS function, no scheduled function, and no Firestore trigger in the active configuration. The legacy deployment notes describe manual steps to revive the removed function, but no decision to do so is recorded in source. No endpoint, route, or request/response contract should be attributed to Cloud Functions. Authentication and database work is performed entirely through Firebase Auth, Firestore rules, and the client-side service layer.

## Source Code References
- `firebase.json` — hosting and Firestore wiring only, no functions target.
- `.config/firebase/functions/src/index.ts` — commented-out legacy function source.
- `.config/firebase/functions/package.json` — placeholder manifest with no build wiring.
- `.ai/architecture/functions-deployment.md` — historical removal notes.

## Dependencies and Relationships
The absence of compute is part of the surface described in [Backend Overview](backend-overview.md) and [Firebase Services](firebase-services.md). Work that might otherwise be server-side is currently done by the client and by manual scripts, covered in [Background Processes](background-processes.md). Adjacent hub: [Data Model Overview](../05-data-model/data-model-overview.md).

## Important Considerations
Do not invent Cloud Function names, triggers, or HTTP endpoints. Any scaffold under `.config/firebase/functions/` is non-deployable and its source is commented out. Whether the legacy function will be revived is UNKNOWN; the only verified fact is its absence from the deploy configuration. Do not describe remote claim synchronization as active.

## Related Documentation
- [Section hub](backend-overview.md) and [External integrations](../02-infrastructure/external-infrastructure.md).
- [Project documentation index](../../index.md) and [Deployment page guide](../../pages/deployment.md).
- [Historical functions deployment notes](../../../.ai/architecture/functions-deployment.md).

## Documentation Status

> **Status:** Planned
> **Scope covered:** Absence of deployed compute and the non-deployable placeholder scaffold.
> **Verified against:** `firebase.json`, `.config/firebase/functions/src/index.ts`
> **Not covered / gaps:** No function, trigger, or endpoint exists; revival decision UNKNOWN.
