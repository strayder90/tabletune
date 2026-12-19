# Test Commands

## Purpose
Lists the npm scripts used to run tests, coverage, lint, and type checks. Audience: developers running local or CI verification.

## Overview
All commands are defined in the root `package.json`. Vitest drives unit and component tests, the rules script drives Firestore emulator suites, the migration script runs Node tests for operator scripts, and separate scripts enforce lint, type safety, and documentation drift.

| Script | Verbatim command | Purpose |
|---|---|---|
| `test` | `vitest` | Unit and component tests, watch in TTY |
| `test:ci` | `vitest --run --maxWorkers=2` with selected paths | Run the application UI and utility suites in [Testing Strategy](../../pages/testing.md) |
| `test:coverage` | `vitest --coverage` | Coverage run |
| `test:watch` | `vitest --watch` | Explicit watch mode |
| `test:rules` | `firebase emulators:exec --project demo-tabletune --only firestore "node scripts/rules-tests/users-rules.test.mjs && node scripts/rules-tests/roles-rules.test.mjs && node scripts/rules-tests/permissions-rules.test.mjs && node scripts/rules-tests/resource-permissions-rules.test.mjs"` | Four emulator rule suites |
| `test:migrations` | `node --test --experimental-test-coverage --test-coverage-include='scripts/*phone-number*.mjs' --test-coverage-lines=90 --test-coverage-functions=90 --test-coverage-branches=90 scripts/__tests__/*.test.mjs` | Node tests for operator migration scripts and their shared helper |
| `lint` | `eslint . --ext .js --ext .jsx --ext .ts --ext .tsx --report-unused-disable-directives --max-warnings 0` | Zero-warning lint gate |
| `lint-fix` | `eslint . --ext .js --ext .jsx --ext .ts --ext .tsx --fix` | Auto-fix lint issues |
| `typecheck:prod` | `tsc -p tsconfig.json --noEmit` | Production typecheck |
| `docs:drift` | `node scripts/docs-drift.mjs` | Detect stale numeric claims in docs |
| `quality:dupes` | `fallow dupes` | Report code duplication across the project |
| `quality:dupes:ci` | `fallow dupes --baseline fallow-baselines/dupes.json --fail-on-issues` | Fail on clone groups outside the committed baseline |

## Architecture
`test`, `test:coverage`, and `test:watch` read `vitest.config.ts`. `test:rules` bypasses Vitest and invokes `firebase-tools` with `@firebase/rules-unit-testing` suites. `test:migrations` uses Node's built-in test runner and coverage for `scripts/__tests__/*.test.mjs`. Lint uses the flat ESLint 9 configuration in `eslint.config.mjs`, and the zero-warning flag makes any warning fail the gate. `typecheck:prod` uses the root project references rather than the relaxed test config.

## Implementation Details
Related build commands are `build` (`tsc -b && vite build`) and `prebuild`/`prestart`, both of which run `scripts/generate-build-info.mjs`. `tsc:diag` runs TypeScript diagnostics. No E2E command exists because no browser test framework is configured. The rules script is the only command that requires the Firestore emulator.

## Source Code References
- `package.json` — script definitions.
- `vitest.config.ts` — configuration used by test scripts.
- `vitest.audit.config.mjs` — audit-only configuration without coverage thresholds.
- `eslint.config.mjs` — flat lint configuration.
- `scripts/docs-drift.mjs` — documentation drift checker.
- `scripts/__tests__/phone-number-migration-helpers.test.mjs` — operator migration planner/CLI tests.

## Dependencies and Relationships
Script behaviour depends on configuration in [Test Architecture](test-architecture.md). Threshold interpretation is in [Coverage and Quality](coverage-and-quality.md). The rule suites invoked by `test:rules` are described in [Integration Testing](integration-testing.md). Adjacent hub: [API and Integrations Overview](../08-api-and-integrations/api-overview.md).

## Important Considerations

Fallow checks JavaScript and TypeScript duplication with the default mild mode, a minimum of 50 tokens and 5 lines, and symlinks ignored. Test files and hidden directories such as `.ai` are excluded by default. Run `npm run quality:dupes` to inspect the full backlog and `npm run quality:dupes:ci` to reproduce the CI gate. The [duplication workflow](../../../.github/workflows/code-duplication.yml) also rejects baseline growth on pull requests. Existing groups are recorded in `fallow-baselines/dupes.json`. Review baseline changes explicitly and avoid refreshing it to hide new duplication. After removing existing clones, refresh the baseline deliberately with `npx fallow dupes --save-baseline fallow-baselines/dupes.json` and inspect the diff. Detection is token-based, so review each reported group before extracting shared code. See [Fallow’s duplication guide](https://fallow.tools/docs/analysis/duplication/).
`lint` fails on warnings because of `--max-warnings 0`. `typecheck:prod` uses strict app configuration, unlike `tsconfig.test.json`. The docs-only validation for this documentation effort relies on file counts, headings, source paths, links, and `npm run docs:drift`, not on source-code tests. Achieved coverage is not asserted by any command here without running `test:coverage`.

## Related Documentation
- [Section hub](testing-overview.md) and [Getting started guide](../../guides/setup.md).
- [Project documentation index](../../index.md) and [Documentation audit](../../documentation-audit.md).
- [Root agent instructions](../../../AGENTS.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Test, coverage, migration-script, lint, typecheck, and drift commands with verbatim definitions.
> **Verified against:** `package.json`, `vitest.config.ts`, `scripts/docs-drift.mjs`
> **Not covered / gaps:** No E2E command; no coverage run executed during the source-verified audit.
