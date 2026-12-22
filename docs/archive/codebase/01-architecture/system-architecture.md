# System Architecture

## Purpose
Answers how the browser client, state layers, and Firebase backend fit together at a high level. Audience: engineers and reviewers needing the whole-system picture.

## Overview
Table Tune is a client-heavy single-page application with no custom API server. The browser app talks directly to Firebase Auth and Cloud Firestore through a constrained service layer, while Firebase Hosting serves the built bundle. Server-side security rules enforce tenant isolation.

| Component | Responsibility |
|---|---|
| React SPA | Rendering, routing, guards, user interaction |
| Redux Toolkit | Ephemeral auth state and selected venue only |
| TanStack Query | All Firestore server state and cache invalidation |
| Firebase Auth / Firestore | Identity and persistence |
| Firestore rules | Server-side authorization and tenant scoping |
| Firebase Hosting | Static SPA delivery (`production`, `staging`) |
| GitHub Actions | Build and hosting deploy on push to `develop` |

## Architecture
The client entry (`src/main.tsx`) mounts StrictMode, Redux `Provider`, `QueryProvider`, MUI `ThemeProvider`, `BrowserRouter`, then `AuthStateBootstrap`, `RoleSeedBootstrap`, and `PersistGate`, with `LocalizationProvider` wrapping `App`. `src/App.tsx` delegates routing to `src/TabletuneRouter.tsx` via `useRoutes(RoutesConfig)`. Firebase SDK access is confined to `src/firebase/` and `src/services/` (plus `authService.ts`); components never call it directly.

### Diagram D1 High Level System

```mermaid
flowchart LR
    C["Browser Client"] --> R["React SPA"]
    R --> Q["TanStack Query Hooks"]
    R --> X["Redux Store"]
    Q --> S["Firestore Service Layer"]
    S --> F["Cloud Firestore"]
    R --> A["Auth Service"]
    A --> U["Firebase Auth"]
    H["Firebase Hosting"] --> C
    P["GitHub Actions CI"] --> H
    G["Firestore Security Rules"] --> F
```

## Implementation Details
- Route table: `src/modules/routes.tsx` (`RoutesConfig`); entry: `src/main.tsx`; app root: `src/App.tsx`.
- Provider setup: `src/utils/react-query/QueryProvider.tsx` (`QueryProvider`), `src/utils/mui/theme.ts` (`theme`).
- Firebase init: `src/firebase/firebase.ts` (`app`, `auth`, `db`); config: `src/firebase/config.ts` (`firebaseConfig`).
- Startup seeding: `src/modules/permissions/components/RoleSeedBootstrap.tsx` (`RoleSeedBootstrap`).
- Hosting and rules wiring: `firebase.json`; deploy workflow: `.github/workflows/firebase-hosting-merge.yml`.

## Source Code References
- `src/main.tsx` — provider hierarchy and entry.
- `src/modules/routes.tsx` (`RoutesConfig`) — routing surface.
- `src/firebase/firebase.ts` (`db`) — backend initialization.
- `firebase.json` — hosting/rules/index configuration.
- `.github/workflows/firebase-hosting-merge.yml` — deployment automation.

## Dependencies and Relationships
Child pages cover [application layers](application-architecture.md), [architectural patterns](architectural-patterns.md), [module dependencies](module-dependencies.md), [data flow](data-flow.md), [authentication flow](authentication-flow.md), [request lifecycle](request-lifecycle.md), and the [diagram index](diagrams/README.md). This hub links to the [codebase README](../../../codebase/README.md), [documentation maintenance](../DOCUMENTATION-MAINTENANCE.md), the [project index](../../../index.md), and the adjacent [infrastructure overview](../../../codebase/02-infrastructure/infrastructure-overview.md).

## Important Considerations
- Redux holds only auth and selected-venue state; Firestore documents live exclusively in the TanStack Query cache with hierarchical keys.
- Firestore rules are hardened and emulator-verified but are not confirmed deployed to the live project; there is no CI step for rules/indexes.
- Cloud Functions, Firebase Storage, and remote observability are absent from the current deploy surface; "live" views use 30-second polling.

## Related Documentation
- [Infrastructure overview](../../../codebase/02-infrastructure/infrastructure-overview.md)
- [Codebase README](../../../codebase/README.md)
- [Documentation maintenance](../DOCUMENTATION-MAINTENANCE.md)
- [Project index](../../../index.md)
- [Existing architecture overview](../../../architecture/overview.md)
- [Root AGENTS.md](../../../../AGENTS.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Current whole-system topology and provider/routing chain.
> **Verified against:** `src/main.tsx`, `src/firebase/firebase.ts` (`db`)
> **Not covered / gaps:** Planned/absent backend surfaces are noted in system-capabilities.md.
