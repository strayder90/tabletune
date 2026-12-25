# Deployment Process

## Purpose

This page describes the CI workflow, hosting targets, and the rules/indexes deployment gap. It is written for operators deploying the app and for reviewers checking what CI does and does not cover.

## Overview

`.github/workflows/firebase-hosting-merge.yml` runs checks on pull requests and pushes to `develop` and `master`. Pushes to `develop` deploy staging Hosting. Manual dispatch selects staging from `develop` or production from `master`.

| Aspect | Behaviour |
|---|---|
| Push to `develop` | Deploy staging |
| Manual dispatch | Choose staging or production, and for production patch, minor or major |
| Tag and GitHub Release | Created after a successful production deployment, see [releasing](../../pages/deployment.md#releasing-to-production) |
| Indexes | Deployed before Hosting to `tabletuneio` |
| Rules | Deployed with a production deployment only |
| Runtime | `ubuntu-latest`, Node 24 |

## Architecture

The workflow injects the seven `VITE_FIREBASE_*` keys from GitHub secrets and writes `FIREBASE_SERVICE_ACCOUNT_TABLETUNEIO` to a temporary file for CLI authentication. Both Hosting targets share the `tabletuneio` Firestore project.

## Implementation Details

- Triggers: `push` to `develop` and `workflow_dispatch` with an environment chooser.
- Build environment receives `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, and `VITE_FIREBASE_MEASUREMENT_ID`.
- The service-account secret is written to a temporary JSON file, validated, and used for Firebase CLI auth.
- Hosting deploy targets `staging` on push and either target on manual dispatch.
- Firestore indexes are deployed before Hosting. Index builds may continue after the deploy command returns.
- Firestore rules are deployed only by a production dispatch from `master`, before Hosting. `npm run test:rules` runs in the emulator in CI.

## Source Code References

- `.github/workflows/firebase-hosting-merge.yml`
- `firebase.json`
- `.firebaserc`
- `scripts/rules-tests/resource-permissions-rules.test.mjs`

## Dependencies and Relationships

Deployment consumes [Build and Release](../10-deployment-and-operations/build-and-release.md) and must apply the rules described in [Firestore Security Rules](../../pages/permissions.md). Manual rule deployment is covered in [Operational Runbooks](../10-deployment-and-operations/operational-runbooks.md). External reference is [Pages: Deployment](../../pages/deployment.md).

## Important Considerations

- Hardened rules are wired and emulator-verified but not confirmed live; the actual remote state is NOT VERIFIED.
- Review rules separately before deploying them to the shared project.
- Secret values are never recorded here; only key names appear.
- Firebase Hosting serves an SPA rewrite, so deep links resolve to `index.html`.

## Related Documentation

- [Pages: Deployment](../../pages/deployment.md)
- [Firestore Security Rules](../../pages/permissions.md)
- [Operational Runbooks](../10-deployment-and-operations/operational-runbooks.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** CI triggers, hosting targets, secrets usage, and deployment gaps.
> **Verified against:** `.github/workflows/firebase-hosting-merge.yml`, `firebase.json`
> **Not covered / gaps:** Rules deployment is manual; live project state is NOT VERIFIED.
