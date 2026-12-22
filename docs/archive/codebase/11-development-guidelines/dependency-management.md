# Dependency Management

## Purpose

This page describes how dependencies are declared and which tooling roles they serve. It is written for developers adding packages and for reviewers checking upgrade impact.

## Overview

The root `package.json` declares runtime and development dependencies for a single-package app; there is no `workspaces` key. `.config/firebase/functions/package.json` is a standalone placeholder with no workspace membership or build wiring.

| Group | Examples |
|---|---|
| UI | `react`, `@mui/material`, `@emotion/react`, `react-konva`, `sass` |
| State and data | `@reduxjs/toolkit`, `@tanstack/react-query`, `firebase` |
| Forms and dates | `react-hook-form`, `zod`, `dayjs` |
| Tooling | `vite`, `vitest`, `eslint`, `typescript`, `firebase-tools` |

## Architecture

Runtime dependencies are consumed by source modules; development dependencies support build, test, lint, and emulator work. `firebase-admin` is used only by manual migration scripts. `vite-plugin-pwa` and `workbox-window` provide the service worker. `@firebase/rules-unit-testing` powers the four emulator rule suites.

## Implementation Details

- `package.json` declares `react ^19.1.1`, `firebase ^12.1.0`, `@tanstack/react-query ^5.100.14`, `@mui/material ^9.0.0`, and `zod ^4.0.17`.
- `@tanstack-query-firebase/react` and `react-datepicker` are declared but no import was found; their usage is NOT VERIFIED.
- `firebase-tools ^15.30.2` provides the emulator used by `npm run test:rules` and the CLI used for deploys.
- `package-lock.json` presence is inferred from the `Dockerfile` copy step; its exact contents are NOT VERIFIED.
- No automated dependency-upgrade workflow was found in `.github/`.
- Upgrade checks should consider rules, indexes, and PWA configuration alongside package versions.

## Source Code References

- `package.json`
- `Dockerfile`
- `vite.config.ts`
- `.github/workflows/firebase-hosting-merge.yml`

## Dependencies and Relationships

Dependency roles relate to [Local Development](../../../codebase/10-deployment-and-operations/local-development.md) and [Build and Release](../../../codebase/10-deployment-and-operations/build-and-release.md). External reference is [Tech Stack](../../../../.ai/context/tech-stack.md).

## Important Considerations

- Do not add a Cloud Function dependency to the deploy surface; `firebase.json` has no `functions` key.
- Remote observability packages are absent; adding one is a new decision, not an existing convention.
- `@tanstack-query-firebase/react` and `react-datepicker` are declared but unverified in use.
- No automated dependency-update policy was observed.

## Related Documentation

- [Tech Stack](../../../../.ai/context/tech-stack.md)
- [Local Development](../../../codebase/10-deployment-and-operations/local-development.md)
- [Project Conventions](project-conventions.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Declared dependency groups, tooling roles, and unverified packages.
> **Verified against:** `package.json`, `Dockerfile`
> **Not covered / gaps:** `package-lock.json` contents and two declared packages' usage are NOT VERIFIED.
