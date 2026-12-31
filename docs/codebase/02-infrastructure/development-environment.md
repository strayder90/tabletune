# Development Environment

## Purpose
Answers how to run, build, lint, test, and maintain the project locally. Audience: engineers setting up a development workspace.

## Overview
The project uses Node with Vite for local development and Firebase emulators for rules tests. `package.json` is the canonical source for commands; no monorepo workspace tooling is involved.

| Command | Purpose |
|---|---|
| `npm start` | Vite dev server (default port 5173) |
| `npm run build` | `tsc -b` then Vite production bundle |
| `npm run lint` | ESLint with zero-warning gate |
| `npm test` | Vitest unit/component tests |
| `npm run test:rules` | Firestore emulator rules assertions (5 suites) and service tests |
| `npm run test:e2e` | Browser tests against local emulators |
| `npm run test:migrations` | Node migration-script tests with 90% thresholds |
| `npm run typecheck:prod` | Production TypeScript check |
| `npm run docs:drift` | Detect stale numeric constants in docs |

## Architecture
`prebuild` and `prestart` run `scripts/generate-build-info.mjs`, which writes the version, commit, branch and build date served at `/build-info.json`. Local builds use the package version; the app itself does not read the file. The `Dockerfile` uses `node:24` with port 5173 and `npm start` in its development target. The parent Compose file also uses Node 24. Firestore emulator tests require Java 25 with the locked Firebase CLI. See [build configuration](build-configuration.md) for toolchain detail.

## Implementation Details
- Dev server binds `0.0.0.0` (`vite.config.ts`); Docker `EXPOSE 5173`.
- `npm run test:rules` runs `firebase emulators:exec` against project `demo-tabletune` for the users, roles, permissions, and resource-permissions and venue-schedule rule suites under `scripts/rules-tests/`, then the `*.emulator.test.ts` service tests.
- Vite watches the reset stylesheet imported by `src/main.tsx`.
- Operator migrations (`backfill-org-default-roles.mjs`, `migrate-org-roles.mjs`, `migrate-role-bitmasks.mjs`, `upgrade-staff-dashboard-caps.mjs`, `migrate-guest-profiles-phone-number.mjs`, `migrate-users-phone-number.mjs`) are manual, one-shot scripts using `firebase-admin`.
- `npm run test:migrations` runs Node's built-in test runner over `scripts/__tests__/*.test.mjs` with 90% thresholds for all three phone-number migration files (two CLI wrappers plus the shared helper).
- `scripts/docs-drift.mjs` backs the `docs:drift` gate; it exits non-zero on stale numeric claims.

## Source Code References
- `package.json` — canonical scripts.
- `vite.config.ts` — dev-server host settings.
- `Dockerfile` — containerized dev runtime.
- `scripts/generate-build-info.mjs` — build-info generation.
- `scripts/rules-tests/users-rules.test.mjs` — example emulator suite.

## Dependencies and Relationships
Local runtime depends on the values described in [environment configuration](environment-configuration.md) and the toolchain in [build configuration](build-configuration.md). The parent [infrastructure overview](infrastructure-overview.md) and adjacent [project overview](../../docs-summary.md) provide context.

## Important Considerations
- End-to-end tests use Playwright with Chromium. They start their own emulators; see [test commands](../../guides/test-commands.md).
- CI requires 90% coverage for the whole app and more than 90% on changed executable lines in each instrumented file.
- The test TypeScript config is looser than the app config; test code can compile patterns app code cannot.

## Related Documentation
- [Build configuration](build-configuration.md)
- [Existing setup guide](../../guides/setup.md)
- [Project index](../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Local commands, emulator tests, scripts, and container runtime.
> **Verified against:** `package.json`, `Dockerfile`
> **Not covered / gaps:** None noted.
