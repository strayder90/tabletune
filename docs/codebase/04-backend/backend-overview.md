# Backend and Server-Side Architecture

## Purpose
Explains which server-side pieces back the application and where they are configured. Audience: developers and operators working with Firebase, rules, services, or data migrations.

## Overview
Table Tune has no bespoke application server. Its backend is Firebase Authentication and Cloud Firestore, governed by declarative security rules and indexes in `.config/firebase/`. Client-side service functions provide the data-access API, and hosting is configured for two Firebase targets.

| Concern | Implementation | Configuration |
|---|---|---|
| Identity | Firebase Auth, email and password | `src/firebase/firebase.ts` |
| Database | Cloud Firestore | `.config/firebase/firestore.rules`, `.config/firebase/firestore.indexes.json` |
| Data access API | Service functions in `src/services/` | Client-side, no HTTP server |
| Hosting | Firebase Hosting targets `production` and `staging` | `firebase.json`, `.firebaserc` |
| Compute | None deployed | No functions target in `firebase.json` |

## Architecture
SDK initialization lives in `src/firebase/`, service functions own all Firestore and auth operations, and security rules enforce tenant isolation and CRUD permissions on every read and write. Queries filter by organization and venue, but rules are the authoritative boundary with a deny-all root and per-collection whitelists. There is no public HTTP API and no deployed Cloud Function; the only outbound REST call is the Identity Toolkit user-creation endpoint used by `src/services/users.ts`.

## Implementation Details
Further detail is split across child documents:

- [Firebase Services](firebase-services.md) — SDK initialization and configured products.
- [Firestore Architecture](firestore-architecture.md) — collections, rules, indexes, tenancy.
- [Cloud Functions](cloud-functions.md) — Planned compute, not deployed.
- [Service Layer](service-layer.md) — exported service functions and their collections.
- [Background Processes](background-processes.md) — live reads, PWA, scripts, deployment jobs.
- [Backend Error Handling](error-handling.md) — service error normalization and fail-closed rules.

## Source Code References
- `firebase.json` — hosting, rules, and index wiring; no functions target.
- `src/firebase/firebase.ts` — Firebase SDK initialization.
- `.config/firebase/firestore.rules` — security rules.
- `.config/firebase/firestore.indexes.json` — composite indexes.
- `src/services/errors.ts` (`FirestoreServiceError`) — normalized service errors.

## Dependencies and Relationships
The backend serves the client layers in [Frontend Architecture](../../../.ai/architecture/module-architecture.md) and is modelled in the adjacent [Data Model Overview](../05-data-model/data-model-overview.md). Integration surfaces are listed in [API and Integrations Overview](service-layer.md).

## Important Considerations
Hardened rules are wired and emulator-tested but are not deployed by CI, which is the highest operational risk in the current setup. No Cloud Function or public endpoint exists; do not invent one. Only `VITE_FIREBASE_*` key names are exposed to the client bundle; other environment keys are tooling or secret material. The Docker image runs the Vite dev server, not a production-serving backend.

## Related Documentation
- [README](../README.md) and [Documentation Maintenance](../../../.ai/skills/syncing-docs-to-diff/SKILL.md) — codebase guide index and conventions.
- [Project documentation index](../../index.md) and [Firestore data model](../../architecture/firestore-data-model.md).
- [Security audit](../../security/security-audit.md) and [Root agent instructions](../../../AGENTS.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Firebase-backed server surface, service API, rules, indexes, and hosting.
> **Verified against:** `firebase.json`, `src/firebase/firebase.ts`, `.config/firebase/firestore.rules`
> **Not covered / gaps:** No deployed Cloud Functions; hardened rules not deployed by CI.
