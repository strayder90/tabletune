# Coverage and Quality

## Purpose
Explains coverage thresholds, static quality gates, and known discrepancies. Audience: developers interpreting test results and release checks.

## Overview
Coverage is produced by `@vitest/coverage-v8` with text, HTML, and JSON reporters. The enforced global threshold is 85% for lines, functions, branches, and statements, excluding `src/config/**`. A separate `test:migrations` command uses Node's built-in coverage with 90% thresholds for all three phone-number migration files (two CLI wrappers plus `scripts/phone-number-migration.mjs`). Project instructions additionally call for at least 90% coverage per new artifact; the two figures are not reconciled.

| Gate | Enforcement | Result |
|---|---|---|
| Coverage thresholds | `vitest.config.ts`, `test:coverage` | 85% global for four metrics |
| Migration-script coverage | `test:migrations` | 90% lines/functions/branches for `scripts/*phone-number*.mjs` |
| Lint | `lint` script with `--max-warnings 0` | Zero-warning requirement |
| Type safety | `typecheck:prod` | Root project typecheck |
| Docs drift | `docs:drift` | Fails on stale numeric claims |

## Architecture
`vitest.config.ts` sets `provider:'v8'`, reporters `text`, `html`, and `json`, an exclusion for `src/config/**`, and the 85% thresholds. `vitest.audit.config.mjs` reuses aliases and setup but defines no coverage thresholds, so audit runs are not gated by the same numbers. Lint and typecheck are separate commands rather than part of the test run. `scripts/docs-drift.mjs` scans documentation for stale numeric constants versus source.

## Implementation Details
The most recent repository audit recorded lint with zero errors and two warnings in `src/services/permissions.ts` for `padding-line-between-statements`. That audit did not re-run coverage or manual smoke tests, so the achieved coverage percentage is UNKNOWN. The project convention of at least 90% coverage per new artifact comes from `AGENTS.md` and project instructions, while the executed Vitest gate is the 85% global threshold in `vitest.config.ts`; the separate migration-script gate explicitly requires 90% lines/functions/branches. `tsconfig.test.json` relaxes strictness for tests, so test compilation does not prove strict app compliance.

## Source Code References
- `vitest.config.ts` — coverage provider, reporters, exclusions, and thresholds.
- `vitest.audit.config.mjs` — ungated audit configuration.
- `package.json` — `lint`, `typecheck:prod`, `test:coverage`, and `docs:drift` scripts.
- `eslint.config.mjs` — flat lint configuration.
- `scripts/docs-drift.mjs` — documentation drift checker.

## Dependencies and Relationships
Thresholds apply to suites in [Unit Testing](unit-testing.md) and [Integration Testing](integration-testing.md); command invocation is in [Test Commands](test-commands.md). Configuration details are in [Test Architecture](test-architecture.md). Adjacent hub: [API and Integrations Overview](../08-api-and-integrations/api-overview.md).

## Important Considerations
The 85% versus 90% mismatch is a recorded conflict for Vitest and must be reported rather than silently harmonized; migration scripts have their own explicit 90% gate. Achieved coverage is UNKNOWN because no `test:coverage` run was executed during the source-verified audit. Emulator rule suites are outside the coverage include pattern, so their behaviour is not reflected in these percentages. Lint warnings are treated as failures by the zero-warning gate. The excluded configuration directory is not present in the current tree; the exclusion remains in `vitest.config.ts`.

## Related Documentation
- [Section hub](testing-overview.md) and [Documentation audit](../../documentation-audit.md).
- [Project documentation index](../../index.md) and [Root agent instructions](../../../AGENTS.md).
- [Testing strategy notes](../../../.ai/context/testing-strategy.md).

## Documentation Status

> **Status:** Partial
> **Scope covered:** Coverage configuration, migration-script coverage, static gates, and the threshold/convention conflict.
> **Verified against:** `vitest.config.ts`, `package.json`, `scripts/docs-drift.mjs`
> **Not covered / gaps:** 85% enforced versus 90% convention; achieved coverage UNKNOWN; two lint warnings recorded in audit.
