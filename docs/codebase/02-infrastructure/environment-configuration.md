# Environment Configuration

## Purpose
Answers which environment variables the application and tooling expect, without exposing their values. Audience: engineers configuring local, CI, and deployment environments.

## Overview
Environment inputs fall into two groups: Vite-exposed keys consumed by the client bundle, and tooling/secret keys used only by local scripts or CI. Only `VITE_*` variables are exposed to the browser build.

| Group | Keys (names only) |
|---|---|
| Firebase client (Vite-exposed) | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID` |
| Tooling / secrets (not imported by the app) | `FIREBASE_TOKEN`, `FIREBASE_SERVICE_ACCOUNT_TABLETUNEIO`, `VITE_CONTEXT7_API_KEY`, `OPEN_CODE_ZEN_API_KEY`, `CLAUDE_API_KEY` |

## Architecture
`src/firebase/config.ts` (`firebaseConfig`) reads the seven `VITE_FIREBASE_*` keys through a non-exported required-variable helper that throws when any is missing. `src/types/env.d.ts` declares `ImportMetaEnv` for those keys. The CI workflow injects the seven Firebase client keys from repository secrets at build time and uses the service-account secret for Firebase CLI authentication. See [firebase configuration](firebase-configuration.md) and [CI/CD pipelines](ci-cd-pipelines.md).

## Implementation Details
- All seven Firebase client keys are required at build/start time; a missing key raises an error from the required-variable helper in `src/firebase/config.ts`.
- `VITE_FIREBASE_STORAGE_BUCKET` and `VITE_FIREBASE_MESSAGING_SENDER_ID` are configured even though Firebase Storage and Cloud Messaging SDK usage are absent.
- `FIREBASE_TOKEN` and `FIREBASE_SERVICE_ACCOUNT_TABLETUNEIO` are deployment credentials; `VITE_CONTEXT7_API_KEY`, `OPEN_CODE_ZEN_API_KEY`, and `CLAUDE_API_KEY` are tooling keys.
- The workflow writes the service-account secret to a temporary `service-account.json`, validates it as JSON, then installs the Firebase CLI.

## Source Code References
- `src/firebase/config.ts` (`firebaseConfig`) — required client keys.
- `src/types/env.d.ts` — environment type declarations.
- `.github/workflows/firebase-hosting-merge.yml` — secret injection.
- `.claude/hooks/block-secrets.py` — blocks AI tools (Claude Code and OpenCode) from reading credential files.

## Dependencies and Relationships
Environment inputs feed [development environment](development-environment.md), [build configuration](build-configuration.md), and the deploy workflow in [CI/CD pipelines](ci-cd-pipelines.md). The parent [infrastructure overview](infrastructure-overview.md) frames them.

## Important Considerations
- Never log, commit, or document values for these keys; this page lists key names only.
- `.env` files are never a documentation source. Take key names from `src/types/env.d.ts` and the workflow file.
- Only `VITE_*` keys reach the client bundle; treat them as public configuration, not secrets. In particular, the `VITE_` prefix makes `VITE_CONTEXT7_API_KEY` client-bundle-visible if it is set at build time, even though the app does not import it.
- A missing Firebase client key fails fast at module load, so local and CI environments must define all seven.

## Related Documentation
- [Firebase configuration](firebase-configuration.md)
- [Existing setup guide](../../guides/setup.md)
- [Project index](../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Environment key names, consumption points, and exposure boundaries.
> **Verified against:** `src/firebase/config.ts` (`firebaseConfig`), `.github/workflows/firebase-hosting-merge.yml`
> **Not covered / gaps:** Values are intentionally never read or documented.
