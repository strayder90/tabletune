# CI/CD Pipelines

## Purpose
Answers how the application is built and deployed, and which deployment steps are absent. Audience: engineers and release operators.

## Overview
A single GitHub Actions workflow builds and deploys the SPA to Firebase Hosting. Pushes to `develop` deploy to staging; manual dispatch can choose staging or production. The workflow also creates a `release-*` tag. No step deploys Firestore rules or indexes, and no Cloud Function is deployed.

| Trigger | Result |
|---|---|
| `push` to `develop` | Build → staging Hosting → `release-*` tag |
| `workflow_dispatch` | Choose `staging` or `production`, then build and deploy |

## Architecture
The workflow runs on `ubuntu-latest` with Node 20. It injects the seven `VITE_FIREBASE_*` keys from repository secrets, installs dependencies and builds the SPA, selects the target environment, writes the service-account secret to a temporary file, validates it, installs the Firebase CLI, deploys to the selected Hosting target, and tags the release. `firebase.json` defines Hosting/rules/indexes wiring, but only Hosting is deployed in CI. See [hosting and domains](hosting-and-domains.md).

### Diagram D9 Deployment Pipeline

```mermaid
flowchart LR
    D["Push to develop"] --> W["Deploy Workflow"]
    M["Manual Dispatch"] --> W
    C["VITE Firebase env keys"] --> B["Vite Build"]
    A["Service Account Secret"] --> W
    W --> B
    B --> S["Staging Hosting"]
    W --> P["Production Hosting"]
    W --> T["Release Tag"]
    S --> U["Served SPA"]
    P --> U
```

## Implementation Details
- Workflow file: `.github/workflows/firebase-hosting-merge.yml`; runtime `ubuntu-latest`, Node 20.
- Build-time secrets: the seven Firebase client keys listed in [environment configuration](environment-configuration.md).
- The service-account secret is written to `service-account.json` after the build and used by the Firebase CLI. The private key is never printed; the validation step emits only the `project_id`, `client_email`, and `type` field values via `jq '.project_id,.client_email,.type'`. Never log the full file or any secret value.
- Deployment targets are `staging` (automatic on `develop`) and `production` (manual dispatch); both serve `dist`.
- Rules/indexes deployment is absent: manual `firebase deploy --only firestore:rules` remains outstanding, and the live project state is not verified here.

## Source Code References
- `.github/workflows/firebase-hosting-merge.yml` — build and deploy workflow.
- `firebase.json` — hosting target definitions.
- `package.json` — `build` script used by the workflow.
- `scripts/generate-build-info.mjs` — build-info generation.

## Dependencies and Relationships
The pipeline depends on [build configuration](build-configuration.md) and the keys in [environment configuration](environment-configuration.md); it deploys the targets in [hosting and domains](hosting-and-domains.md). The parent [infrastructure overview](infrastructure-overview.md) frames it.

## Important Considerations
- Hardened rules are emulator-verified but not deployed by CI — a recorded operational risk.
- There is no Cloud Function deploy step; the function scaffold is Planned/absent.
- Service-account and token values must never be logged or committed; only key names are documented.

## Related Documentation
- [Hosting and domains](hosting-and-domains.md)
- [Existing deployment page](../../pages/deployment.md)
- [Project index](../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** The single hosting deploy workflow and its triggers.
> **Verified against:** `.github/workflows/firebase-hosting-merge.yml`, `firebase.json`
> **Not covered / gaps:** No rules/indexes deploy step; Cloud Function Planned.
