# Test Architecture

## Purpose
Explains how the test runner is configured and where test support code lives. Audience: developers adding tests or debugging the test environment.

## Overview
Vitest 4 runs in happy-dom with globals enabled and loads `src/testing/setup.ts` before each test file. Unit tests are discovered under `src/`, while emulator rule suites live under `scripts/rules-tests/` and operator migration tests live under `scripts/__tests__/`; both script groups run through separate npm scripts. A second config supports audit runs without coverage thresholds.

| File | Role |
|---|---|
| `vitest.config.ts` | Primary test and coverage configuration |
| `vitest.audit.config.mjs` | Same aliases and setup, no coverage thresholds |
| `src/testing/setup.ts` | RTL, jest-dom, Firebase mocks |
| `src/testing/permissionGate.ts` | Shared permission-gate harness |
| `src/testing/__mocks__/virtual-pwa-register-react.ts` | PWA module mock |

## Architecture
The include pattern is `src/**/*.{test,spec}.{ts,tsx,js,jsx,mjs}`, so script-based emulator suites and Node migration tests are excluded from unit runs. Alias maps mirror the application aliases and add a mock for `virtual:pwa-register/react`. `tsconfig.test.json` is a test-only configuration with JSONC trailing commas and relaxed strictness, including `strictNullChecks:false`, `noImplicitAny:false`, and `jsx:'react'`. Tests are co-located in module-level `__tests__/` directories, with some sibling `.test.ts(x)` files.

## Implementation Details
`src/testing/setup.ts` configures `@testing-library/jest-dom` matchers and Firebase mocks used across component and hook tests. `src/testing/permissionGate.ts` provides reusable setup for testing routes and controls behind `PermissionGuard` and `Can`. Service tests under `src/services/__tests__/` and hook tests under `src/hooks/__tests__/` cover the data layer. `scripts/__tests__/*.test.mjs` exercises the phone-number migration planners and CLI helpers with Node's built-in test runner; `test:migrations` enforces 90% lines/functions/branches on the two migration entry scripts and their shared helper `scripts/phone-number-migration.mjs`. The audit configuration reuses the same aliases and environment but does not enforce coverage, which matters when interpreting audit versus gate runs.

## Source Code References
- `vitest.config.ts` — include pattern, environment, aliases, coverage.
- `vitest.audit.config.mjs` — audit-only configuration.
- `src/testing/setup.ts` — global setup and mocks.
- `src/testing/permissionGate.ts` — permission test harness.
- `tsconfig.test.json` — relaxed test TypeScript configuration.
- `scripts/__tests__/phone-number-migration-helpers.test.mjs` — operator migration planner/CLI tests.

## Dependencies and Relationships
Configuration supports the suites described in [Unit Testing](unit-testing.md) and [Integration Testing](integration-testing.md). Threshold semantics are covered in [Coverage and Quality](coverage-and-quality.md), and invocation in [Test Commands](../../../guides/test-commands.md). Adjacent hub: [API and Integrations Overview](../08-api-and-integrations/api-overview.md).

## Important Considerations
Do not assume tests compile under the strict app configuration; `tsconfig.test.json` is deliberately looser. Emulator suites are outside the unit include pattern and require `npm run test:rules`; migration-script tests require `npm run test:migrations`. Alias parity between configs must be preserved when adding path aliases. No browser E2E framework is configured.

## Related Documentation
- [Section hub](testing-overview.md) and [Testing page guide](../../../pages/testing.md).
- [Project documentation index](../../../index.md) and [Testing strategy notes](../../../../.ai/context/testing-strategy.md).
- [Documentation audit](../../documentation-audit.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Runner configuration, setup files, helper harnesses, migration-script tests, and test TS config.
> **Verified against:** `vitest.config.ts`, `vitest.audit.config.mjs`, `src/testing/setup.ts`
> **Not covered / gaps:** Test TypeScript config is looser than the strict app config.
