# Deployment Process

## Purpose

This page describes the CI workflow, hosting targets, and the rules/indexes deployment gap. It is written for operators deploying the app and for reviewers checking what CI does and does not cover.

## Overview

`.github/workflows/firebase-hosting-merge.yml` triggers on pushes to `develop` and on `workflow_dispatch`. Pushes deploy Hosting to `staging`; manual dispatch selects `staging` or `production`. The workflow injects Firebase secrets, writes a service-account file, installs the Firebase CLI, and creates a `release-*` tag.

| Aspect | Behaviour |
|---|---|
| Push to `develop` | Deploy staging |
| Manual dispatch | Choose staging or production |
| Rules/indexes | No CI step |
| Runtime | `ubuntu-latest`, Node 20 |

## Architecture

The workflow injects the seven `VITE_FIREBASE_*` keys from GitHub secrets and writes `FIREBASE_SERVICE_ACCOUNT_TABLETUNEIO` to `service-account.json` for CLI authentication. `firebase.json` wires rules and indexes files, but deployment of those files is a manual operator task.

## Implementation Details

- Triggers: `push` to `develop` and `workflow_dispatch` with an environment chooser.
- Build environment receives `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, and `VITE_FIREBASE_MEASUREMENT_ID`.
- The service-account secret is written to a temporary JSON file, validated, and used for Firebase CLI auth.
- Hosting deploy targets `staging` on push and either target on manual dispatch.
- A `release-*` git tag is created during deployment.
- Firestore rules and indexes are not deployed by CI; `npm run test:rules` runs locally in the emulator only.

## Source Code References

- `.github/workflows/firebase-hosting-merge.yml`
- `firebase.json`
- `.firebaserc`
- `scripts/rules-tests/resource-permissions-rules.test.mjs`

## Dependencies and Relationships

Deployment consumes [Build and Release](../10-deployment-and-operations/build-and-release.md) and must apply the rules described in [Firestore Security Rules](../06-auth-and-security/firestore-security-rules.md). Manual rule deployment is covered in [Operational Runbooks](../10-deployment-and-operations/operational-runbooks.md). External reference is [Pages: Deployment](../../pages/deployment.md).

## Important Considerations

- Hardened rules are wired and emulator-verified but not confirmed live; the actual remote state is NOT VERIFIED.
- There is no CI step for rules or indexes; operators must deploy them manually.
- Secret values are never recorded here; only key names appear.
- Firebase Hosting serves an SPA rewrite, so deep links resolve to `index.html`.

## Related Documentation

- [Pages: Deployment](../../pages/deployment.md)
- [Firestore Security Rules](../06-auth-and-security/firestore-security-rules.md)
- [Operational Runbooks](../10-deployment-and-operations/operational-runbooks.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** CI triggers, hosting targets, secrets usage, and deployment gaps.
> **Verified against:** `.github/workflows/firebase-hosting-merge.yml`, `firebase.json`
> **Not covered / gaps:** Rules/indexes deploy is manual; live project state is NOT VERIFIED.
