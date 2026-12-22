# API and Integrations Overview

## Purpose
Defines what "API" means in this client-side application and catalogues its integration surfaces. Audience: developers looking for an HTTP API, service contracts, or third-party integrations.

## Overview
Table Tune exposes no public HTTP API. Its internal API is the set of exported TypeScript service functions consumed through hooks, plus the Firebase Auth and Firestore SDK surfaces. One outbound REST call exists: the Identity Toolkit endpoint used to create staff accounts.

| Surface | Kind | Location |
|---|---|---|
| Internal data API | Exported TypeScript service functions | `src/services/` |
| Firebase APIs | Auth and Firestore SDKs | `src/firebase/firebase.ts` |
| Outbound REST | Identity Toolkit user creation | `src/services/users.ts` |
| Rules engine | Declarative authorization | `.config/firebase/firestore.rules` |

## Architecture
Service functions form a typed boundary between the React client and Firestore. Components call hooks, hooks call services, and services call SDK modules. Security rules enforce tenant scope and CRUD bits independently of the client. No REST controller, gateway, or Cloud Function endpoint exists. Detailed signatures are in [API Contracts](api-contracts.md), active product integrations in [External Integrations](external-integrations.md), and package inventory in [Third-Party Dependencies](third-party-dependencies.md).

## Implementation Details
The internal API covers users, venues, organizations, events, event floor maps, floor maps, tables, guests, reservations, roles, permissions, and activity logs. `src/services/users.ts` uses `IDENTITY_TOOLKIT_URL` with the public Firebase `apiKey` to create accounts without disrupting the administrator's session. Firebase Storage, Cloud Messaging, and Analytics are not initialized, and no remote monitoring SDK is configured. The `@tanstack-query-firebase/react` and `react-datepicker` packages are declared but their usage is not verified.

## Source Code References
- `src/services/users.ts` (`createUserAccount`) — outbound REST account creation via the module-private `IDENTITY_TOOLKIT_URL` constant.
- `src/services/errors.ts` (`FirestoreServiceError`) — shared service error contract.
- `src/firebase/firebase.ts` — SDK surface.
- `firebase.json` — hosting and Firestore configuration, no functions endpoint.

## Dependencies and Relationships
Integration surfaces are consumed by [Frontend Service Access](../03-frontend/frontend-services.md) and backed by [Service Layer](../../../codebase/04-backend/service-layer.md). Testing of the rule boundary is covered in [Integration Testing](../09-testing/integration-testing.md). Adjacent hub: [Testing Overview](../09-testing/testing-overview.md).

## Important Considerations
Do not invent HTTP endpoints or Cloud Function routes. The only outbound REST call is Identity Toolkit account creation. Only `VITE_FIREBASE_*` key names are exposed to the client; key names such as `FIREBASE_TOKEN` and `FIREBASE_SERVICE_ACCOUNT_TABLETUNEIO` remain tooling or secret material. Capability flags are frontend gates, not server-enforced API permissions.

## Related Documentation
- [README](../../../codebase/README.md) and [Documentation Maintenance](../DOCUMENTATION-MAINTENANCE.md) — codebase guide index and conventions.
- [Project documentation index](../../../index.md) and [Firestore data model](../../../architecture/firestore-data-model.md).
- [Security audit](../../../security/security-audit.md) and [Root agent instructions](../../../../AGENTS.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Internal TypeScript API, Firebase SDK surface, and outbound REST call.
> **Verified against:** `src/services/users.ts` (`createUserAccount`), `src/firebase/firebase.ts`, `firebase.json`
> **Not covered / gaps:** No public HTTP API or Cloud Function endpoints; two declared packages unverified.
