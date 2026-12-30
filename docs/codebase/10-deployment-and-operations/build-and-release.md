# Build and Release

## Purpose

This page describes how build artifacts and release identifiers are produced. It is written for developers preparing a release and for operators tracing a deployed build.

## Overview

`npm run build` runs `tsc -b` followed by `vite build`, producing the `dist` directory served by Firebase Hosting. A `prebuild` hook generates build info. A deployment gets its version from the git tags, and a production deployment creates a `vX.Y.Z` tag with a GitHub Release. See [versions and releasing](../../pages/deployment.md#versions).

| Artifact | Source |
|---|---|
| `dist/` | `vite build` |
| Build info | `scripts/generate-build-info.mjs` |
| Version | `scripts/ci/version.mjs`, passed to the build as `VITE_APP_VERSION` |
| Tag and GitHub Release | `vX.Y.Z`, production only; notes from `scripts/ci/release-notes.mjs` |

## Architecture

Vite configuration adds manual chunks for `vendor`, `mui`, `firebase`, and `redux`, and enables the PWA plugin with prompt registration. The generated metadata is served at `/build-info.json`; `useAppUpdate` drives the update notification. Hosting serves `dist` for both targets with an SPA rewrite.

## Implementation Details

- `scripts/generate-build-info.mjs` emits version, commit, branch and build date, and runs before both `build` and `start`.
- `vite.config.ts` sets `maximumFileSizeToCacheInBytes` to 4 MiB for Workbox caching.
- `firebase.json` declares hosting targets `production` and `staging`, both with `public: 'dist'` and a rewrite of everything but `/assets` to `/index.html`.
- `.firebaserc` maps `production` to the live project and `staging` to the staging project.
- The Settings page shows `VITE_APP_VERSION`. Local builds have none and show nothing; their build info falls back to the `package.json` version.
- `npm run preview` serves the built bundle locally with `vite preview`.

## Source Code References

- `package.json`
- `scripts/generate-build-info.mjs`
- `scripts/ci/version.mjs`, `scripts/ci/release-notes.mjs`
- `vite.config.ts`
- `firebase.json`
- `.firebaserc`

## Dependencies and Relationships

Build output is consumed by [Deployment Process](../10-deployment-and-operations/deployment-process.md) and the update prompt in [Shared App Shell](../../features/shared-page-shell.md). External reference is [Pages: Deployment](../../pages/deployment.md).

## Important Considerations

- No Cloud Function build is part of the release; `firebase.json` has no `functions` key.
- Build info generation is a script, not a server endpoint.
- Hosting targets share the same `dist` directory; target selection happens at deploy time.
- `release-*` tags come from an older workflow and have no meaning for versions.

## Related Documentation

- [Pages: Deployment](../../pages/deployment.md)
- [Deployment Process](../10-deployment-and-operations/deployment-process.md)
- [Shared App Shell](../../features/shared-page-shell.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Build pipeline, build info, chunks, and release tagging.
> **Verified against:** `package.json`, `scripts/generate-build-info.mjs`, `scripts/ci/version.mjs`, `firebase.json`
