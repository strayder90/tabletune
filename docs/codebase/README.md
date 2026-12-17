# Table Tune Codebase Documentation

## Purpose

This hub answers where the Table Tune codebase is documented and how to navigate the `docs/codebase/` set. It is the
entry point for developers and AI agents locating architecture, data, security, feature, testing, and operations docs.

## Overview

Table Tune is a multi-tenant venue reservation and operational management SaaS for hospitality venues. The client uses
React 19, TypeScript, Vite 8, and MUI 9, with Redux Toolkit for client state and TanStack Query 5 for server state.
Firebase 12 supplies Authentication (email/password) and Firestore. There is no self-hosted backend: Firebase is the
only backend surface, and Cloud Functions, Firebase Storage, and remote observability are absent from the deployed
configuration.

| Concern      | Technology                                             |
|--------------|--------------------------------------------------------|
| UI           | React 19, TypeScript, Vite 8, MUI 9 (Emotion 11, SASS) |
| Routing      | React Router DOM 7 (`useRoutes`)                       |
| Client state | Redux Toolkit 2 + Redux Persist 6                      |
| Server state | TanStack Query 5                                       |
| Backend      | Firebase 12 Auth + Firestore                           |
| Forms        | React Hook Form 7 + Zod 4                              |
| Testing      | Vitest 4 + React Testing Library                       |

## Architecture

The provider chain is `StrictMode → Provider → QueryProvider → ThemeProvider → BrowserRouter → [AuthStateBootstrap +
RoleSeedBootstrap + PersistGate] → LocalizationProvider (AdapterDayjs) → App`. `RoleSeedBootstrap` is mounted as a
sibling of `AuthStateBootstrap` in `src/main.tsx`. `AGENTS.md` documents the chain without `RoleSeedBootstrap`; use the
source-verified chain above when the two disagree.

- **Dependency direction:** `pages → components → hooks → services → utils`. Cross-module access goes through barrel
  files, `@utils/`, `@redux/`, or shared hooks, not another module's internals.
- **State split:** Redux holds only auth and selected-venue/onboarding state; every Firestore document lives in the
  TanStack Query cache.
- **Query keys:** hierarchical factories (`['collection']` → `['collection', id]` → subcollection) for precise
  invalidation after mutations.
- **Tenancy:** `organizationId` is the primary tenant key; venue-scoped documents also carry `venueId`.
- **RBAC:** CRUD bitmasks (`READ=1`, `CREATE=2`, `UPDATE=4`, `DELETE=8`, `ALL=15`) plus capability flags. Routes and
  controls gate in the frontend; Firestore rules gate writes with `can(resource, action)`.
- **Frontend-only gates:** dashboard/floor-preview/activity-log/analytics/roles-manage capabilities are not enforced in
  rules; read ACLs are org-scoped only. (`venues.switch` was retired 2026-12-12; it was likewise never enforced by rules.)
- **Fail-closed:** missing, dangling, or cross-org role docs deny in both frontend gates and rules. `PermissionGuard`
  renders an inline "No access" state with a "Go to dashboard" action instead of redirecting.
- **Freshness:** "live" views use 30-second polling (`DASHBOARD_POLL_INTERVAL_MS`), not Firestore `onSnapshot`.
- **Responsive:** mobile (<600px) presents cards; tablet and desktop (>=600px) present tables.

## Implementation Details

This file is an index hub: it points to child docs and does not restate their tables, diagrams, or prose. Follow the
relative link that owns a topic instead of copying content between files.

### Documentation map

| Area                      | Document                                                                        | Covers                                      |
|---------------------------|---------------------------------------------------------------------------------|---------------------------------------------|
| 00 Overview               | [Project overview](00-overview/project-overview.md)                             | Product purpose, scope, MVP context         |
| 01 Architecture           | [System architecture](01-architecture/system-architecture.md)                   | High-level system structure                 |
| 02 Infrastructure         | [Infrastructure overview](02-infrastructure/infrastructure-overview.md)         | Firebase projects, config, tooling          |
| 03 Frontend               | [Frontend overview](03-frontend/frontend-overview.md)                           | Client entry, routing, UI layers            |
| 04 Backend                | [Backend overview](04-backend/backend-overview.md)                              | Service layer, rules, operator scripts      |
| 05 Data model             | [Data model overview](05-data-model/data-model-overview.md)                     | Collections, fields, indexes                |
| 06 Auth & security        | [Security architecture](06-auth-and-security/security-architecture.md)          | Auth lifecycle, RBAC, tenant isolation      |
| 07 Features               | [Features overview](07-features/features-overview.md)                           | Operational feature set                     |
| 08 API & integrations     | [API overview](08-api-and-integrations/api-overview.md)                          | Internal service signatures, integrations   |
| 09 Testing                | [Testing overview](09-testing/testing-overview.md)                              | Vitest, rule suites, coverage               |
| 10 Deployment & operations | [Deployment overview](10-deployment-and-operations/deployment-overview.md)       | CI/CD, hosting, operations                  |
| 11 Development guidelines | [Coding standards](11-development-guidelines/coding-standards.md)                | Conventions and constraints                 |
| 12 Decisions & history    | [Implementation history](12-decisions-and-history/implementation-history.md)     | Decisions, debt, known issues               |
| Root                      | [README](README.md)                                                             | This navigation hub                         |
| Root                      | [Documentation maintenance](DOCUMENTATION-MAINTENANCE.md)                        | Sync rules and procedures                   |
| Repository                | [Documentation index](../index.md)                                              | Legacy top-level index                      |
| Repository                | [Documentation summary](../docs-summary.md)                                     | Concise product/architecture orientation    |
| Repository                | [Architecture overview](../architecture/overview.md)                            | Source-adjacent architecture notes          |
| Repository                | [Firestore data model](../architecture/firestore-data-model.md)                  | Collection and field reference              |
| Repository                | [Reservations](../pages/reservations.md)                                        | Existing reservations page doc              |
| Repository                | [Roles & permissions](../pages/permissions.md)                                  | Existing permissions page doc               |
| Repository                | [Testing](../pages/testing.md)                                                   | Existing testing doc                        |
| Repository                | [Deployment](../pages/deployment.md)                                             | Existing deployment doc                     |
| Repository                | [Security audit](../security/security-audit.md)                                 | Multi-tenancy and rules audit               |
| Repository                | [AGENTS.md](../../AGENTS.md)                                                     | Authoritative root instruction file         |

### Diagram index

Each diagram is defined once, under its exact registry heading in the defining file. Index READMEs contain no mermaid.

- [D1 — High-level system](01-architecture/system-architecture.md#diagram-d1-high-level-system)
- [D2 — Module relationships](01-architecture/module-dependencies.md#diagram-d2-module-relationships)
- [D3 — Auth lifecycle](01-architecture/authentication-flow.md#diagram-d3-auth-lifecycle)
- [D4 — RBAC](06-auth-and-security/authorization-and-rbac.md#diagram-d4-rbac)
- [D5 — Tenant isolation](06-auth-and-security/multi-tenant-isolation.md#diagram-d5-tenant-isolation)
- [D6 — Firestore data relationships](05-data-model/entity-relationships.md#diagram-d6-firestore-data-relationships)
- [D7 — Reservation lifecycle](07-features/reservations.md#diagram-d7-reservation-lifecycle)
- [D8 — Event floor map relationships](07-features/floor-editor.md#diagram-d8-event-floor-map-relationships)
- [D9 — Deployment pipeline](02-infrastructure/ci-cd-pipelines.md#diagram-d9-deployment-pipeline)
- [D10 — Important app data flows](01-architecture/data-flow.md#diagram-d10-important-app-data-flows)

## Source Code References

Quick technical reference; each section doc carries its own detailed source references.

| Area                  | Verified value                                                |
|-----------------------|---------------------------------------------------------------|
| Entry point           | `src/main.tsx`                                                |
| Route config          | `src/modules/routes.tsx` (`RoutesConfig`)                     |
| Feature modules       | 13 under `src/modules/`                                       |
| Redux slices          | 2 — authentication, venue (`src/redux/rootReducer.ts`)        |
| Services              | 14 under `src/services/`                                      |
| Firestore collections | 12 in code (`operations_feed` is indexes-only / Planned)      |
| Composite indexes     | 32 in `.config/firebase/firestore.indexes.json`               |
| Security rules        | `.config/firebase/firestore.rules`                            |
| `npm start`           | Vite dev server at port 5173                                  |
| `npm run build`       | `tsc -b && vite build`                                        |
| `npm run lint`        | ESLint with `--max-warnings 0`                                |
| `npm test`            | Vitest (unit and component tests)                             |
| `npm run test:rules`  | 4 Firestore-emulator rule suites                              |
| `npm run test:migrations` | Node tests for phone-number operator scripts               |
| `npm run typecheck:prod` | `tsc -p tsconfig.json --noEmit`                            |
| `npm run docs:drift`  | Detects stale numeric constants in docs                       |

## Dependencies and Relationships

### Finding a topic

1. Start at the relevant section hub in the documentation map above.
2. Follow relative links to the doc that owns the topic; each section doc links back here and to the maintenance rules.
3. Check the Documentation Status block at the bottom of the file before relying on it — `Partial`, `Deprecated`,
   `Planned`, or `UNKNOWN` limits what is current.

### Suggested reading order

1. This [README](README.md).
2. [Project overview](00-overview/project-overview.md).
3. Tech stack and repository structure — follow the child links from the project overview hub.
4. [System architecture](01-architecture/system-architecture.md) and the application architecture doc in section 01.
5. Data flow and module dependencies — [D10](01-architecture/data-flow.md#diagram-d10-important-app-data-flows) and
   [D2](01-architecture/module-dependencies.md#diagram-d2-module-relationships).
6. [Security architecture](06-auth-and-security/security-architecture.md) — authentication, RBAC, and isolation.
7. [Data model overview](05-data-model/data-model-overview.md) and the Firestore rules doc in section 06.
8. [Frontend overview](03-frontend/frontend-overview.md) — entry, routing, and state.
9. [Features overview](07-features/features-overview.md), then the specific feature doc.
10. [Deployment overview](10-deployment-and-operations/deployment-overview.md) and
    [D9](02-infrastructure/ci-cd-pipelines.md#diagram-d9-deployment-pipeline).
11. [Testing overview](09-testing/testing-overview.md) and
    [Coding standards](11-development-guidelines/coding-standards.md).
12. [Implementation history](12-decisions-and-history/implementation-history.md) — technical debt, known issues, and
    [documentation maintenance](DOCUMENTATION-MAINTENANCE.md).

## Important Considerations

### Critical constraints

- Documentation tasks make no app source or config changes; code work stays in scope for its own task.
- Components never import the Firebase SDK; SDK access is confined to `src/firebase/` and the service layer.
- Firestore data is never stored in Redux; server state belongs in TanStack Query.
- Imports omit file extensions and use path aliases (`@*`, `@modules/*`, `@redux/*`, `@utils/*`, `@assets/*`,
  `@appComponents/*`, `@constants/*`).
- No `any` or `object` as types; app TypeScript is strict.
- For code work, run `npm run lint` and `npm run typecheck:prod` before commits.
- No route-level `React.lazy()` / `Suspense` code splitting.
- Environment variables are documented by key name only — never values or value-like placeholders.
- Do not invent Cloud Functions, REST endpoints, E2E frameworks, or ADRs; absent or Planned capabilities are labelled
  as such.

### AI Agent Usage

- Read this README before making substantial changes.
- Read the relevant architecture and feature docs before modifying a feature.
- Verify docs against source when necessary.
- Never assume a doc is more authoritative than the implementation.
- Update affected docs in the SAME task when architectural or behavioral changes are introduced.
- Never silently change conventions.
- Identify inconsistencies and surface them.
- Do not invent missing requirements — record the gap instead.

Source-code test and coverage rules are WAIVED for this documentation-only task: do not run `npm test`/coverage or
create per-component tests. For code work, the normal test and coverage gates still apply.

## Related Documentation

- [Documentation maintenance](DOCUMENTATION-MAINTENANCE.md) — synchronization rules and procedures.
- [Documentation index](../index.md) — top-level documentation index.
- [Root instruction file](../../AGENTS.md) — authoritative development rules.
- [Security audit](../security/security-audit.md) — multi-tenancy and rules audit.

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Navigation hub, section map, diagram index, quick reference, reading order, and agent usage rules.
> **Verified against:** `src/modules/routes.tsx` (`RoutesConfig`)
> **Not covered / gaps:** None.
