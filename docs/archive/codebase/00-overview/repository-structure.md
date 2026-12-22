# Repository Structure

## Purpose
Answers how the repository is laid out and what each top-level area contains. Audience: engineers locating code, configuration, scripts, and documentation.

## Overview
Table Tune is a single-package application: the root `package.json` has no `workspaces` key. Alongside `src/`, the repository holds operator scripts, Firebase configuration, CI, documentation, and a generated knowledge graph.

| Area | Role |
|---|---|
| `src/` | Application source (modules, services, hooks, Redux, utils, Firebase init, types, testing) |
| `scripts/` | Build-info, docs-drift, role migrations, and Firestore rules tests |
| `.config/firebase/` | Active Firestore rules, indexes, historical rule backups, function scaffold |
| `.github/workflows/` | Single Firebase Hosting deploy workflow |
| `docs/`, `.ai/` | Documentation and agent knowledge base |
| `graphify-out/` | Generated canonical knowledge graph |

## Architecture
`src/main.tsx` is the browser entry; `src/App.tsx` and `src/TabletuneRouter.tsx` mount the routed application from `src/modules/routes.tsx` (`RoutesConfig`). Feature code lives under `src/modules/`, cross-cutting helpers under `src/utils/`, global query hooks and key factories under `src/hooks/`, the store under `src/redux/`, and the Firestore service layer under `src/services/`. See [application modules](application-modules.md) for module responsibilities.

## Implementation Details
- `src/types/firestore.ts` defines the data model interfaces; `src/types/env.d.ts` declares `ImportMetaEnv`.
- `src/testing/` holds `setup.ts`, a permission-gate harness, mocks, and tests.
- `scripts/` contains `generate-build-info.mjs`, `scripts/docs-drift.mjs`, four role migration scripts, and four emulator rules suites under `scripts/rules-tests/`.
- `.config/firebase/firestore.rules` is the active ruleset; `firestore.rules.backup` and `firestore.rules.backup.2` are historical and must not be deployed.
- `Dockerfile` uses `node:22`, sets `TZ=Europe/Berlin`, exposes port 5173, and runs `npm start` (a Vite dev server, not a production-serving image).

## Source Code References
- `src/main.tsx` — browser entry point.
- `src/modules/routes.tsx` (`RoutesConfig`) — route configuration.
- `package.json` — single-package manifest.
- `firebase.json` — Firebase project wiring.
- `.github/workflows/firebase-hosting-merge.yml` — CI workflow.
- `scripts/generate-build-info.mjs` — build-info generator.

## Dependencies and Relationships
Layout conventions are expanded in the [development environment](../../../codebase/02-infrastructure/development-environment.md) and the [architecture hub](../01-architecture/system-architecture.md). This page also links to the [codebase README](../../../codebase/README.md) and [documentation maintenance](../DOCUMENTATION-MAINTENANCE.md).

## Important Considerations
- A second `package.json` exists at `.config/firebase/functions/` as a standalone placeholder with no workspace membership or build wiring; do not treat it as part of the app package.
- No `functions/` directory is present in the deploy configuration — Cloud Functions are Planned/absent.
- The canonical graph is `graphify-out/graph.json`; the narrower copy under `src/` is not canonical.

## Related Documentation
- [Application modules](application-modules.md)
- [Technology stack](technology-stack.md)
- [Existing repository/graph notes](../../../graphify.md)
- [Root AGENTS.md](../../../../AGENTS.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Top-level directories and their verified roles.
> **Verified against:** `src/main.tsx`, `firebase.json`
> **Not covered / gaps:** Exact source-file count not independently re-derived here.
