# Build and Release

## Purpose

This page describes how build artifacts and release identifiers are produced. It is written for developers preparing a release and for operators tracing a deployed build.

## Overview

`npm run build` runs `tsc -b` followed by `vite build`, producing the `dist` directory served by Firebase Hosting. A `prebuild` hook generates build info from `GITHUB_RUN_NUMBER` or the package version. CI creates a `release-*` tag on deployment.

| Artifact | Source |
|---|---|
| `dist/` | `vite build` |
| Build info | `scripts/generate-build-info.mjs` |
| Release tag | `release-*` from CI |

## Architecture

Vite configuration adds manual chunks for `vendor`, `mui`, `firebase`, and `redux`, and enables the PWA plugin with prompt registration. `useBuildInfo` exposes generated metadata to the app; `useAppUpdate` drives the update notification. Hosting serves `dist` for both targets with an SPA rewrite.

## Implementation Details

- `scripts/generate-build-info.mjs` emits build info from `GITHUB_RUN_NUMBER` or `package.json` version and runs before both `build` and `start`.
- `vite.config.ts` sets `maximumFileSizeToCacheInBytes` to 4 MiB for Workbox caching.
- `firebase.json` declares hosting targets `production` and `staging`, both with `public: 'dist'` and rewrite `**` to `/index.html`.
- `.firebaserc` maps `production` to the live project and `staging` to the staging project.
- The CI workflow creates a `release-*` git tag as part of deployment.
- `npm run preview` serves the built bundle locally with `vite preview`.

## Source Code References

- `package.json`
- `scripts/generate-build-info.mjs`
- `vite.config.ts`
- `firebase.json`
- `.firebaserc`
- `src/modules/app/hooks/useBuildInfo.ts` (`useBuildInfo`)

## Dependencies and Relationships

Build output is consumed by [Deployment Process](../10-deployment-and-operations/deployment-process.md) and the update prompt in [Shared App Shell](../../features/shared-page-shell.md). External reference is [Pages: Deployment](../../pages/deployment.md).

## Important Considerations

- No Cloud Function build is part of the release; `firebase.json` has no `functions` key.
- Build info generation is a script, not a server endpoint.
- Hosting targets share the same `dist` directory; target selection happens at deploy time.
- No semantic-version policy beyond the `release-*` tag was verified.

## Related Documentation

- [Pages: Deployment](../../pages/deployment.md)
- [Deployment Process](../10-deployment-and-operations/deployment-process.md)
- [Shared App Shell](../../features/shared-page-shell.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Build pipeline, build info, chunks, and release tagging.
> **Verified against:** `package.json`, `scripts/generate-build-info.mjs`, `firebase.json`
> **Not covered / gaps:** Versioning policy is NOT VERIFIED.
