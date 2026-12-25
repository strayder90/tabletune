# CI/CD Pipelines

## Purpose
Answers how the application is built and deployed, and which deployment steps are absent. Audience: engineers and release operators.

## Overview
The hosting workflow builds and deploys the SPA to Firebase Hosting. Pushes to `develop` deploy to staging after the package, build, lint, test and duplication checks pass. Manual dispatch supports staging from `develop` and production from `master`. Pull requests and pushes to `master` run the checks without deployment. Every deployment also deploys the Firestore indexes; only production deploys the rules. No Cloud Function is deployed.

| Trigger | Result |
|---|---|
| `push` to `develop` | Run all checks → build → staging Hosting |
| `workflow_dispatch` from `develop` or `master` | Deploy staging from `develop` or production from `master` after all checks |
| Pull request or push to `master` | Run package consistency, build, UI test and duplication checks |

One workflow runs the validation jobs on the triggering commit. Deployment waits for all checks to succeed.
Dispatching with an unsupported branch or target fails validation. Pull requests and pushes to `master` run checks
without deployment.

## Architecture
The hosting workflow runs on `ubuntu-latest` with Node 24. It builds the SPA for the selected environment, deploys to Firebase Hosting and records the commit SHA in the workflow summary. The deployment job selects the corresponding GitHub environment. Environment protection rules must be configured in repository settings. The validation build is environment-independent, so deployment builds again with the target's Vite configuration. `firebase.json` defines Hosting/rules/indexes wiring, but only Hosting is deployed in CI. See [hosting and domains](hosting-and-domains.md). The duplication job installs the locked Fallow version and runs the target and baseline checks.

### Diagram D9 Deployment Pipeline

```mermaid
flowchart LR
    D["Push to develop"] --> Q["Package, build, UI tests and duplication"]
    M["Manual dispatch from develop or master"] --> Q
    Q --> W["Deploy Workflow"]
    C["VITE Firebase env keys"] --> B["Vite Build"]
    A["Service Account Secret"] --> W
    W --> B
    B --> S["Staging Hosting"]
    W --> P["Production Hosting"]
    W --> T["Deployment SHA summary"]
    S --> U["Served SPA"]
    P --> U
```

## Implementation Details
- Workflow file: `.github/workflows/firebase-hosting-merge.yml`; runtime `ubuntu-latest`, Node 24.
- The `Code duplication` job checks clone groups against `fallow-baselines/dupes.json`. Pull requests also check that the baseline has not grown. See [Test Commands](../../guides/test-commands.md) for local use and baseline updates.
- The `Package consistency` job installs the lockfile with `npm ci` and checks the installed tree with `npm ls --all`. Different dependency versions can still be valid.
- The `Build` job runs `npm run build`, `npm run lint`, and `docker build --target build .` on Node 24. The Docker target validates the local build and does not publish an image.
- The `Application UI tests` job runs the full Vitest suite with `npm run test:ci`, migration tests with `npm run test:migrations`, and Firestore emulator tests with `npm run test:rules` using Java 25. See [Testing Strategy](../../pages/testing.md).
- The job names `Package consistency`, `Build`, `Application UI tests`, and `Code duplication` can be selected as required checks in repository settings. The workflow does not change branch protection or merge rules.
- Build-time secrets: the seven Firebase client keys listed in [environment configuration](environment-configuration.md).
- The service-account secret is written to a temporary file for the locked Firebase CLI and removed on step exit. Its contents are never printed.
- Deployment targets are `staging` (automatic on `develop` or manual on `develop`) and `production` (manual on `master`); both serve `dist`.
- Rules reach the shared live project only through a production deployment. The live project state is not verified here.

## Source Code References
- `.github/workflows/firebase-hosting-merge.yml` — package, build, application test, duplication and deployment jobs.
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
> **Scope covered:** Hosting deployment and application check workflows and their triggers.
> **Verified against:** `.github/workflows/`, `firebase.json`
> **Not covered / gaps:** No rules/indexes deploy step; Cloud Function Planned.
