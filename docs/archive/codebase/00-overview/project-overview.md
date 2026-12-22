# Project Overview

## Purpose
Answers what Table Tune is and which problem it solves. Audience: engineers, reviewers, and readers orienting to the repository for the first time.

## Overview
Table Tune is a table-reservation management web application for venues, delivered as a single-package React/TypeScript client backed by Firebase. This page is the entry hub of the codebase documentation set.

| Aspect | Current implementation |
|---|---|
| Client | Vite 8 single-page app, React 19, TypeScript strict |
| Server backend | Firebase Auth and Cloud Firestore (no custom API server) |
| Hosting | Firebase Hosting, two targets (`production`, `staging`) |
| State | Redux Toolkit for auth + selected venue; TanStack Query for Firestore data |

## Architecture
The client is organized into feature modules under `src/modules/`, with cross-cutting services in `src/services/`, global query hooks in `src/hooks/`, and Redux state in `src/redux/`. Firebase SDK access is confined to `src/firebase/` and the service layer. Firestore security rules enforce tenant isolation server-side; client guards and capability checks provide a matching, fail-closed UX layer. See the [architecture hub](../01-architecture/system-architecture.md) for the full topology.

## Implementation Details
Child pages cover the areas a new reader needs:

- [Technology stack](technology-stack.md) — frameworks, libraries, and toolchain.
- [Repository structure](repository-structure.md) — top-level directories and their roles.
- [Application modules](application-modules.md) — the feature modules and their responsibilities.
- [Terminology and glossary](terminology-and-glossary.md) — domain and platform terms.
- [System capabilities](system-capabilities.md) — what the system does today, plus explicitly absent/planned areas.

## Source Code References
- `src/modules/routes.tsx` (`RoutesConfig`) — the complete route table.
- `src/redux/store.ts` (`store`) — Redux store and persistor setup.
- `package.json` — dependency and script manifest.
- `firebase.json` — Hosting and Firestore wiring.

## Dependencies and Relationships
This hub links to every page in section 00 and to the adjacent [architecture hub](../01-architecture/system-architecture.md). It is one of the 13 section hubs indexed by the [codebase README](../../../codebase/README.md); documentation conventions are in [DOCUMENTATION-MAINTENANCE.md](../DOCUMENTATION-MAINTENANCE.md).

## Important Considerations
- Mobile-first, responsive operations UI; layouts must work across mobile, tablet, and desktop.
- No route-level `React.lazy()` code splitting is used in the current router.
- Cloud Functions, Firebase Storage, and an end-to-end test framework are not implemented (Planned/absent); Firestore rules are hardened and emulator-verified but not live-deployed; "live" dashboard/floor views use 30-second polling, not `onSnapshot`.

## Related Documentation
- [Architecture hub](../01-architecture/system-architecture.md)
- [Codebase README](../../../codebase/README.md)
- [Documentation maintenance](../DOCUMENTATION-MAINTENANCE.md)
- [Project index](../../../index.md)
- [Existing architecture overview](../../../architecture/overview.md)
- [Root AGENTS.md](../../../../AGENTS.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Current client, state, and Firebase backend topology at a high level.
> **Verified against:** `src/main.tsx`, `src/redux/store.ts` (`store`), `src/firebase/firebase.ts`
> **Not covered / gaps:** Planned/absent capabilities are listed in system-capabilities.md, not presented as current.
