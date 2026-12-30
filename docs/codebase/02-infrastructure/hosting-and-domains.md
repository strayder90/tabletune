# Hosting and Domains

## Purpose
Answers where the built application is served and how hosting targets map to Firebase projects. Audience: operators and engineers diagnosing deployments or routing.

## Overview
Firebase Hosting serves the `dist` directory through two targets, `production` and `staging`, with a single-page rewrite to `/index.html`. There is no custom API server, and no custom domain configuration was found in the tracked Firebase config.

| Target | Project | Public directory | Rewrite |
|---|---|---|---|
| `production` | `tabletuneio` (default) | `dist` | everything but `/assets` → `/index.html` |
| `staging` | `tabletuneio-staging` | `dist` | everything but `/assets` → `/index.html` |

## Architecture
`firebase.json` defines the hosting targets and their shared `dist` source and SPA rewrite; `.firebaserc` maps target names to project IDs and sets the default project. The deploy workflow selects the target explicitly (staging on push to `develop`; staging or production on manual dispatch). See [CI/CD pipelines](ci-cd-pipelines.md) and [firebase configuration](firebase-configuration.md).

## Implementation Details
- Both hosting targets use the same `public: "dist"` directory produced by `npm run build`.
- The rewrite to `/index.html` is required for React Router client-side routing to work on deep links.
- Browsers keep files in `/assets` for 30 days. That is safe because the name of such a file changes with its content. Everything else keeps the hour that Firebase gives it.
- `/assets` is left out of the rewrite. Otherwise a file that a new version removed would come back as the start page, and the browser would keep that for 30 days.
- Not a year, as is common: in the hosting emulator "not found" gets the same header, so after going back to an older version a browser could miss a file for that long.
- `.firebaserc` sets `tabletuneio` as the default project and maps `production`/`staging` targets.
- No `functions` key exists in `firebase.json`, so Hosting has no rewrite to a backend function.
- Custom domains and DNS records are not present in the tracked config; any live domain setup is external to this repository and not verified here.

## Source Code References
- `firebase.json` — hosting targets, public directory, rewrites.
- `.firebaserc` — project and target mapping.
- `.github/workflows/firebase-hosting-merge.yml` — target selection during deploy.

## Dependencies and Relationships
Hosting consumes the build output described in [build configuration](build-configuration.md) and is driven by [CI/CD pipelines](ci-cd-pipelines.md). The parent [infrastructure overview](infrastructure-overview.md) and adjacent [frontend overview](../../../.ai/architecture/module-architecture.md) provide context.

## Important Considerations
- Serving is static SPA delivery; there is no server-side rendering and no custom API.
- The `Dockerfile` is a dev-server image and must not be described as the production host.
- Custom domain configuration is UNKNOWN from tracked files; only `firebase.json` and `.firebaserc` were checked, and neither declares a custom domain.

## Related Documentation
- [Firebase configuration](firebase-configuration.md)
- [Existing deployment page](../../pages/deployment.md)
- [Project index](../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Hosting targets, project mapping, and SPA rewrite.
> **Verified against:** `firebase.json`, `.firebaserc`
> **Not covered / gaps:** Custom domains/DNS are UNKNOWN from tracked config; only `firebase.json` and `.firebaserc` were checked.
