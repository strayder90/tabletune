# Local Development

## Purpose

This page describes the local toolchain, commands, and configuration files needed to run Table Tune. It is written for developers setting up a workspace and for reviewers checking script definitions.

## Overview

The app is a single-package Vite project on Node 22 in Docker. `npm start` runs the dev server at `0.0.0.0:5173`; `npm run build` typechecks and bundles. Tests use Vitest 4, and Firestore rules tests use the emulator via `firebase-tools`.

| Command | Purpose |
|---|---|
| `npm start` | Vite dev server |
| `npm run build` | `tsc -b && vite build` |
| `npm run lint` | ESLint with zero warnings |
| `npm test` | Vitest |
| `npm run test:rules` | Firestore emulator rule tests |

## Architecture

Scripts in `package.json` invoke local tooling: Vite, TypeScript, ESLint, Vitest, Sass, and the Firebase CLI. `prebuild` and `prestart` call `scripts/generate-build-info.mjs`. Config files (`vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `eslint.config.mjs`) define aliases, PWA behaviour, and test environments.

## Implementation Details

- `vite.config.ts` uses the React plugin and `vite-tsconfig-paths`; VitePWA uses `registerType: 'prompt'` with dev service workers disabled.
- `vitest.config.ts` sets `globals: true`, `environment: 'happy-dom'`, `setupFiles: ['./src/testing/setup.ts']`, and a global 85% coverage threshold.
- `tsconfig.app.json` defines aliases `@*`, `@modules/*`, `@redux/*`, `@utils/*`, `@assets/*`, `@appComponents/*`, `@constants/*`.
- `Dockerfile` uses `node:22`, sets `TZ=Europe/Berlin`, exposes 5173, and runs `npm start`.
- `npm run docs:drift` scans docs for stale numeric constants and exits 1 on drift.
- `npm run typecheck:prod` runs `tsc -p tsconfig.json --noEmit`.

## Source Code References

- `package.json`
- `vite.config.ts`
- `vitest.config.ts`
- `tsconfig.app.json`
- `Dockerfile`
- `src/testing/setup.ts`

## Dependencies and Relationships

Local setup feeds [Build and Release](../10-deployment-and-operations/build-and-release.md) and CI in [Deployment Process](../10-deployment-and-operations/deployment-process.md). Environment key names are listed in [Environment Management](../10-deployment-and-operations/environment-management.md). External reference is [Setup Guide](../../guides/setup.md).

## Important Considerations

- The enforced global coverage threshold is 85%, while project instructions ask for at least 90% per new artifact.
- `tsconfig.test.json` is looser than the app config (`strictNullChecks: false`, `noImplicitAny: false`, JSONC trailing commas).
- The Docker image runs the development server; do not describe it as a production server.
- Firebase emulator tests require `firebase-tools` and use project `demo-tabletune`.

## Related Documentation

- [Setup Guide](../../guides/setup.md)
- [Environment Management](../10-deployment-and-operations/environment-management.md)
- [Testing Overview](../09-testing/testing-overview.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Commands, config files, aliases, and local test/emulator setup.
> **Verified against:** `package.json`, `vite.config.ts`, `vitest.config.ts`
> **Not covered / gaps:** Achieved coverage percentage is NOT VERIFIED.
