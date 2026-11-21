# Environment Management

## Purpose

This page lists the environment key names used by Table Tune and explains which are client-exposed. It is written for developers configuring a workspace and for operators setting CI secrets.

## Overview

Client configuration is read from seven `VITE_FIREBASE_*` variables by `src/firebase/config.ts`; missing values throw at startup. Additional keys are tooling or secret material used by scripts and CI. Only key names are documented here; values are never recorded.

| Group | Keys |
|---|---|
| Firebase client | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID` |
| Firebase tooling | `FIREBASE_TOKEN`, `FIREBASE_SERVICE_ACCOUNT_TABLETUNEIO` |
| Developer tooling | `VITE_CONTEXT7_API_KEY`, `OPEN_CODE_ZEN_API_KEY`, `CLAUDE_API_KEY` |

## Architecture

`getRequiredEnvVar` in `src/firebase/config.ts` reads the seven client keys and throws when one is absent. `src/types/env.d.ts` declares `ImportMetaEnv`. Vite exposes only `VITE_*` variables to the bundled client; all other keys remain outside the browser build.

## Implementation Details

- `src/firebase/firebase.ts` initializes the app with the client config and provides Auth and Firestore instances.
- CI injects the seven `VITE_FIREBASE_*` keys from GitHub secrets at build time.
- The workflow writes `FIREBASE_SERVICE_ACCOUNT_TABLETUNEIO` to `service-account.json` for Firebase CLI authentication.
- `.firebaserc` maps hosting targets to the live and staging projects.
- `src/types/env.d.ts` declares the environment shape; `.types/firestore.ts` is unrelated.
- No `firebase/storage` import was found; `VITE_FIREBASE_STORAGE_BUCKET` is configured but unused in source.

## Source Code References

- `src/firebase/config.ts`
- `src/firebase/firebase.ts`
- `src/types/env.d.ts`
- `.firebaserc`
- `.github/workflows/firebase-hosting-merge.yml`

## Dependencies and Relationships

Environment setup feeds [Local Development](../10-deployment-and-operations/local-development.md) and CI in [Deployment Process](../10-deployment-and-operations/deployment-process.md). Secret-handling constraints are covered in [Security Considerations](../06-auth-and-security/security-considerations.md). External reference is [Setup Guide](../../guides/setup.md).

## Important Considerations

- Only key names appear in documentation; no values or value-like placeholders are recorded.
- `VITE_*` variables are embedded in the client bundle and are not secret.
- Non-`VITE_*` keys must never be logged or committed.
- Remote analytics/FCM SDK initialization was not found beyond configured identifiers.

## Related Documentation

- [Setup Guide](../../guides/setup.md)
- [Security Considerations](../06-auth-and-security/security-considerations.md)
- [Deployment Process](../10-deployment-and-operations/deployment-process.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Environment key names, client exposure, and CI injection.
> **Verified against:** `src/firebase/config.ts`, `.github/workflows/firebase-hosting-merge.yml`
> **Not covered / gaps:** Values are intentionally excluded.
