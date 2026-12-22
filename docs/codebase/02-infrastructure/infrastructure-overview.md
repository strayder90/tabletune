# Infrastructure Overview

## Purpose
Answers which external services, build tools, and deployment mechanisms support the application. Audience: engineers and operators provisioning or debugging environments.

## Overview
Table Tune runs entirely on Firebase infrastructure: Hosting serves the built SPA, Auth provides identity, and Firestore stores data. A single GitHub Actions workflow builds and deploys to Hosting; there is no custom API server and no Cloud Function in the deploy surface.

| Concern | Current implementation |
|---|---|
| Projects | Default `tabletuneio`; staging `tabletuneio-staging` |
| Hosting targets | `production`, `staging`, both serving `dist` with SPA rewrite |
| Data / rules | `.config/firebase/firestore.rules`, `.config/firebase/firestore.indexes.json` |
| CI | One workflow: push to `develop` → staging; dispatch → staging/production |
| Local runtime | Vite dev server on port 5173; `node:24` Docker dev image |
| Migrations | One-shot `firebase-admin` operator scripts |

## Architecture
`firebase.json` wires Hosting, rules, and indexes; `.firebaserc` maps targets to projects. `.github/workflows/firebase-hosting-merge.yml` injects build-time environment keys from repository secrets, builds the SPA, and deploys to Hosting. There is no step that deploys rules or indexes, and no `functions` key in `firebase.json`. See the adjacent [frontend overview](../../../.ai/architecture/module-architecture.md) for the consumer side.

## Implementation Details
Section pages cover:

- [Development environment](development-environment.md) — local runtime and scripts.
- [Environment configuration](environment-configuration.md) — environment key names only.
- [Firebase configuration](firebase-configuration.md) — SDK init, rules, indexes, function scaffold status.
- [Hosting and domains](hosting-and-domains.md) — targets, rewrites, project mapping.
- [CI/CD pipelines](ci-cd-pipelines.md) — the single deploy workflow (diagram D9).
- [Build configuration](build-configuration.md) — Vite, TypeScript, test, and lint config.
- [External infrastructure](external-infrastructure.md) — integrated and absent services.

## Source Code References
- `firebase.json` — Hosting, rules, and index wiring.
- `.firebaserc` — project and target mapping.
- `.github/workflows/firebase-hosting-merge.yml` — deployment workflow.
- `Dockerfile` — local dev container.
- `package.json` — build and runtime scripts.

## Dependencies and Relationships
This hub links to every page in section 02, to the [codebase README](../README.md), [documentation maintenance](../../../.ai/skills/syncing-docs-to-diff/SKILL.md), and the [project index](../../index.md). The adjacent [frontend overview](../../../.ai/architecture/module-architecture.md) continues the tour.

## Important Considerations
- Hardened multi-tenant rules are wired and emulator-verified but not confirmed deployed to the live project; no CI step deploys them.
- The `Dockerfile` runs `npm start` (Vite dev server), not a production-serving image.
- Cloud Functions and Firebase Storage are Planned/absent; remote observability SDKs are absent.

## Related Documentation
- [Frontend overview](../../../.ai/architecture/module-architecture.md)
- [Codebase README](../README.md)
- [Documentation maintenance](../../../.ai/skills/syncing-docs-to-diff/SKILL.md)
- [Project index](../../index.md)
- [Existing setup guide](../../guides/setup.md)
- [Root AGENTS.md](../../../AGENTS.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Firebase-based infrastructure topology and deployment surface.
> **Verified against:** `firebase.json`, `.github/workflows/firebase-hosting-merge.yml`
> **Not covered / gaps:** Live rules deployment state and custom domain configuration are not verified.
