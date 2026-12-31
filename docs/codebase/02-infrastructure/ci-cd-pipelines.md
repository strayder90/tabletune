# CI/CD Pipelines

## Purpose
Answers how the application is built and deployed, and which deployment steps are absent. Audience: engineers and release operators.

## Overview
The hosting workflow builds and deploys the SPA to Firebase Hosting. Pushes to `develop` deploy to staging after every check passes. Manual dispatch supports staging from `develop` and production from `master`. Pull requests and pushes to `master` run the checks without deployment. Every deployment also deploys the Firestore indexes; only production deploys the rules. No Cloud Function is deployed.

| Trigger | Result |
|---|---|
| `push` to `develop` | Run all checks → build → staging Hosting |
| `workflow_dispatch` from `develop` or `master` | Deploy staging from `develop` or production from `master` after all checks |
| Pull request or push to `master` | Run all checks, without deployment |

One workflow runs the validation jobs on the triggering commit. Deployment waits for all checks to succeed.
Dispatching with an unsupported branch or target fails validation. A new push to a pull request cancels the run that
is still going; runs for branches and deployments never cancel each other.

## Architecture
The hosting workflow runs on `ubuntu-latest` with Node 24. It builds the SPA for the selected environment, deploys to Firebase Hosting and records the version and commit in the workflow summary. The deployment job selects the corresponding GitHub environment. Environment protection rules must be configured in repository settings. The validation build is environment-independent, so deployment builds again with the target's Vite configuration. `firebase.json` defines the Hosting, rules and indexes wiring. See [hosting and domains](hosting-and-domains.md). The duplication job installs the locked Fallow version and runs the target and baseline checks.

### Diagram D9 Deployment Pipeline

```mermaid
flowchart LR
    D["Push to develop"] --> Q["Lint, tests, browser tests, duplication, docs, dead code, packages, build"]
    M["Manual dispatch from develop or master"] --> Q
    Q --> R["Coverage and quality report"]
    R --> W["Deploy Workflow"]
    C["VITE Firebase env keys"] --> B["Vite Build"]
    A["Service Account Secret"] --> W
    W --> B
    B --> S["Staging Hosting"]
    W --> P["Production Hosting"]
    W --> T["Version and commit summary"]
    P --> G["Tag and GitHub Release"]
    S --> U["Served SPA"]
    P --> U
```

## Implementation Details
- Workflow file: `.github/workflows/firebase-hosting-merge.yml`; runtime `ubuntu-latest`, Node 24.
- Checks, which all run at the same time:

  | Job | What it does |
  |---|---|
  | `ESLint` | `npm run lint`, which fails the job. It also marks advice on changed lines: React rules from `eslint.react.config.mjs` and `fallow security`. Advice never fails the job. |
  | `Application UI tests (1/6)` to `(6/6)` | A sixth of the Vitest suite each (`test:ci:part`), with coverage. `vitest.config.ts` deals the files out and spreads the slowest ones, listed in `SLOW_TESTS`. |
  | `Firestore rules and scripts` | `test:migrations`, `test:ci:scripts`, and `test:rules` against the Firestore emulator with Java 25 |
  | `End-to-end tests (1/4)` to `(4/4)` | A quarter of `test:e2e` each: the built app in Chromium against local Auth and Firestore emulators. A failed test runs once more, and that run is recorded. Screenshots and traces are kept for seven days as `end-to-end-report-1` to `-4`. |
  | `Code duplication` | Marks duplicated lines, then checks the total and `fallow-baselines/dupes.json`. Pull requests also check that the baseline has not grown. |
  | `Docs, dead code and AI setup` | `docs:drift`, `check:ai-setup`, the tests of the credential guard, and unused code that is not in `scripts/ci/dead-code-baseline.json`. Pull requests also check that this list has not grown. |
  | `Package consistency` | `npm ci`, then `npm ls --all`. Different dependency versions can still be valid. |
  | `Build` | `npm run build` |
  | `Docker build` | `docker build --target build .`. The image is neither saved nor published. |

- `Coverage and quality report` runs after them, also when one failed. It joins the coverage of all test jobs and fails when
  the whole app is below 90%, or when any instrumented file has 90% or lower changed-line coverage. Lines without a test are marked in the
  diff. The report appears on the workflow run and as one comment on the pull request, which is updated on each push.
- Changed lines are compared with the base of the pull request. On a branch push they are compared with the last commit whose
  run passed, so untested lines of a failed push still count in the next one.
- The job names can be selected as required checks in repository settings. The workflow does not change branch protection or
  merge rules.
- Dependabot proposes npm and GitHub Actions updates every week, with minor and patch updates together.
- Build-time secrets: the seven Firebase client keys listed in [environment configuration](environment-configuration.md).
- The service-account secret is written to a temporary file for the locked Firebase CLI and removed on step exit. Its contents are never printed.
- Deployment targets are `staging` (automatic on `develop` or manual on `develop`) and `production` (manual on `master`); both serve `dist`.
- `GitHub release` runs after a production deployment of a new version. It is the only job that may write to the repository. See
  [versions and releasing](../../pages/deployment.md#versions).
- Rules reach the shared live project only through a production deployment. The live project state is not verified here.

## Source Code References
- `.github/workflows/firebase-hosting-merge.yml` — package, build, application test, duplication and deployment jobs.
- `firebase.json` — hosting target definitions.
- `.github/actions/setup/action.yml` — Node, Java and the locked dependencies, shared by all jobs.
- `.github/dependabot.yml` — weekly dependency updates against `develop`.
- `scripts/ci/` — quality report, coverage of changed lines, advice annotations, versions and release notes, with their own tests.
- `package.json` — scripts used by the workflow.
- `scripts/generate-build-info.mjs` — build-info generation.

## Dependencies and Relationships
The pipeline depends on [build configuration](build-configuration.md) and the keys in [environment configuration](environment-configuration.md); it deploys the targets in [hosting and domains](hosting-and-domains.md). The parent [infrastructure overview](infrastructure-overview.md) frames it.

## Important Considerations
- Staging and production share one Firestore project, so rules reach the live project only through a production deployment.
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
> **Not covered / gaps:** Branch protection and repository settings are not visible in the source.
