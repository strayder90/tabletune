# Build Configuration

## Purpose
Answers how Vite, TypeScript, ESLint, and Vitest are configured and how the configurations differ. Audience: engineers changing build, test, or type-check behavior.

## Overview
Build and tooling configuration lives at the repository root. Vite produces the production bundle, TypeScript has separate strict app and looser test configs, ESLint 9 uses a flat config, and Vitest defines unit-test and coverage behavior.

| File | Role |
|---|---|
| `vite.config.ts` | React plugin, native tsconfig paths, PWA, chunk splitting, dev server |
| `tsconfig.app.json` | Strict app TypeScript and path aliases |
| `tsconfig.test.json` | Looser test-only TypeScript |
| `vitest.config.ts` | Unit tests, happy-dom, coverage thresholds |
| `eslint.config.mjs` | Flat ESLint 9 configuration |
| `.babelrc` | Babel presets for lint parser support |

## Architecture
`vite.config.ts` enables `vite-plugin-pwa` with `registerType:'prompt'` and a disabled dev service worker, sets Workbox `maximumFileSizeToCacheInBytes` to 4 MiB, and splits `vendor`, `mui`, `firebase`, and `redux` chunks via rolldown `manualChunks`. `vitest.audit.config.mjs` mirrors aliases/setup but has no coverage thresholds. See [development environment](development-environment.md).

## Implementation Details
- `.npmrc` sets `min-release-age=7` to delay selection of newly published npm releases for seven days.
- The Docker images and CI use npm 12.2.3, set in `Dockerfile`, `Dockerfile.emulators` and `.github/actions/setup/action.yml`. It needs Node 24.15 or newer (or 22.22.2 on Node 22), so check `node -v` before installing it outside Docker.
- npm 12 runs no install script of a dependency unless `allowScripts` in `package.json` allows it. The three packages that have one are denied, because the app and the Firebase CLI work without them. After adding a package, `npm install-scripts ls` shows whether it needs a decision.
- Path aliases (`@*`, `@assets`, `@modules`, `@appComponents`, `@constants`, `@utils`, `@redux`) are defined in `tsconfig.app.json`.
- `vitest.config.ts` uses globals, happy-dom, `src/testing/setup.ts`, and an include pattern covering test/spec files under `src/`; rules suites under `scripts/rules-tests/` are excluded from unit runs.
- Coverage uses provider `v8` with thresholds of 90% for lines, functions, branches, and statements. It counts every file in `src/`, also those no test loads. With `COVERAGE_PART` set, a run writes a partial result to `.vitest/blob` instead, which `test:ci:merge` joins.
- `vite-plugin-pwa` generates assets via `pwa-assets.config.ts`; a mock for `virtual:pwa-register/react` supports tests.
- `typecheck:prod` runs `tsc -p tsconfig.json --noEmit`; `build` runs `tsc -b && vite build`.

## Source Code References
- `vite.config.ts` — build, PWA, and chunk configuration.
- `vitest.config.ts` — test and coverage settings.
- `tsconfig.app.json` — strict app config and aliases.
- `tsconfig.test.json` — relaxed test config.
- `eslint.config.mjs` — lint configuration.

## Dependencies and Relationships
Build output feeds [CI/CD pipelines](ci-cd-pipelines.md) and [hosting and domains](hosting-and-domains.md). The tech choices are listed in [technology stack](../../../.ai/context/tech-stack.md); the parent [infrastructure overview](infrastructure-overview.md) is the section hub.

## Important Considerations
- Icons are imported one by one (`import Close from '@mui/icons-material/Close'`). Importing from the package itself loads every icon and made each test file seconds slower; ESLint rejects it.
- `tsconfig.test.json` uses JSONC trailing commas and relaxed strictness (`strictNullChecks:false`, `noImplicitAny:false`, `jsx:'react'`), so test code can compile patterns app code cannot.
- The PWA service worker is prompt-registered and disabled in development.
- The coverage exclusion glob references a config directory that does not exist in the source tree; the fact sheet lists it, but the source and filesystem are authoritative.

## Related Documentation
- [Development environment](development-environment.md)
- [Dependency upgrade audit](../../stack/dependency-upgrade-audit.md)
- [Existing testing guide](../../pages/testing.md)
- [Project index](../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Root build, type, lint, and test configuration.
> **Verified against:** `vite.config.ts`, `vitest.config.ts`
> **Not covered / gaps:** Achieved coverage percentage is not verified.
