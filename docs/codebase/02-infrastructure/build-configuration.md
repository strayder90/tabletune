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
- Path aliases (`@*`, `@assets`, `@modules`, `@appComponents`, `@constants`, `@utils`, `@redux`) are defined in `tsconfig.app.json`.
- `vitest.config.ts` uses globals, happy-dom, `src/testing/setup.ts`, and an include pattern covering test/spec files under `src/`; rules suites under `scripts/rules-tests/` are excluded from unit runs.
- Coverage uses provider `v8` with text/html/json reporters and thresholds of 85% for lines, functions, branches, and statements; it also carries an exclusion glob for a config directory that is not present in the current source tree.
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
- Coverage gate mismatch: 85% is enforced globally (`vitest.config.ts`) while project instructions demand at least 90% per new artifact.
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
