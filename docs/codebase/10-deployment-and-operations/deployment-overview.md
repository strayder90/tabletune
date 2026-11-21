# Deployment and Operations Overview

## Purpose

This section describes how Table Tune is built, deployed, and operated. It is written for developers and operators who need the current build, hosting, and environment setup.

## Overview

The app builds to `dist` with Vite and deploys to Firebase Hosting targets `production` and `staging`. A single GitHub Actions workflow deploys staging on pushes to `develop` and supports manual dispatch to either target. Firestore rules and indexes are wired in `firebase.json` but have no CI deploy step.

| Concern | Documented in |
|---|---|
| Tooling and commands | [Local Development](../10-deployment-and-operations/local-development.md) |
| Build and release | [Build and Release](../10-deployment-and-operations/build-and-release.md) |
| Hosting and CI | [Deployment Process](../10-deployment-and-operations/deployment-process.md) |
| Environment | [Environment Management](../10-deployment-and-operations/environment-management.md) |

## Architecture

`package.json` scripts drive every stage: `start` runs the Vite dev server, `build` runs `tsc -b && vite build`, and `test:rules` runs Firestore emulator assertions. `firebase.json` points Hosting at `dist` and references the active rules and indexes files. The Docker image runs the dev server and is not a production-serving image.

## Implementation Details

Operational documentation is split across the child pages:

- [Local Development](../10-deployment-and-operations/local-development.md) — setup, commands, and config files.
- [Build and Release](../10-deployment-and-operations/build-and-release.md) — build info and tagging.
- [Deployment Process](../10-deployment-and-operations/deployment-process.md) — workflow, targets, and rules deploy gap.
- [Environment Management](../10-deployment-and-operations/environment-management.md) — environment key names.
- [Monitoring and Logging](../10-deployment-and-operations/monitoring-and-logging.md) — current error handling and absent telemetry.
- [Troubleshooting](../10-deployment-and-operations/troubleshooting.md) — common failure modes.
- [Operational Runbooks](../10-deployment-and-operations/operational-runbooks.md) — manual procedures.

## Source Code References

- [Deployment Process](../10-deployment-and-operations/deployment-process.md)
- [Local Development](../10-deployment-and-operations/local-development.md)
- `firebase.json`
- `.github/workflows/firebase-hosting-merge.yml`

## Dependencies and Relationships

Deployment consumes the application described in [Features Overview](../07-features/features-overview.md) and the rules in [Firestore Security Rules](../06-auth-and-security/firestore-security-rules.md). The adjacent section continues with [Development Guidelines](../11-development-guidelines/coding-standards.md). External references are [Pages: Deployment](../../pages/deployment.md) and [Setup Guide](../../guides/setup.md).

## Important Considerations

- Hardened rules are emulator-verified but not confirmed deployed to the live project; a manual `firebase deploy --only firestore:rules` is outstanding.
- No Cloud Functions are in the deploy surface; `firebase.json` has no `functions` key.
- No remote monitoring or telemetry SDK was found.
- Secret values never appear in docs; only key names are listed.

## Related Documentation

- [Codebase README](../README.md)
- [Documentation Maintenance](../DOCUMENTATION-MAINTENANCE.md)
- [Documentation Index](../../index.md)
- [Development Guidelines](../11-development-guidelines/coding-standards.md)
- [Pages: Deployment](../../pages/deployment.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Build, hosting, CI, environment, monitoring, and runbook map.
> **Verified against:** `firebase.json`, `.github/workflows/firebase-hosting-merge.yml`
> **Not covered / gaps:** Live project deployment state is NOT VERIFIED.
