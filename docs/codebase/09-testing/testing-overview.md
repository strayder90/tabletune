# Testing Overview

## Purpose
Summarizes the test tooling, suites, and quality gates in the repository. Audience: developers running tests or evaluating coverage and gaps.

## Overview
Testing uses Vitest 4 with React Testing Library and happy-dom for unit and component tests, plus four Firestore-emulator rule suites and Node tests for the phone-number migration scripts. There were 230 unit and component test files under `src/` (recounted 2026-11-28 after the wait-list Event dropdown helper tests); the 2026-11-29 full-suite rerun after the clear-search helper suite, Staff/event-table pagination, audit-test remediation and reservations pagination reported 231 files and 4488 passing tests (23 earlier pagination/remediation tests plus 18 reservations pagination tests; no new test file). The 2026-11-29 reservations stat-card reorder updated three existing suites only, leaving that 231-file / 4488-test baseline unchanged. The 2026-11-29 table/reservation header and stat-card polish extended the existing `EventAllTablesPage` and `ReservationFloorPlanPage` suites without adding a test file; the 2026-11-29 red selection-ring change then added seven `TableShape` tests in the existing file, and the 2026-11-29 full-suite rerun after the final combined change set reported 4505 passing tests across 231 files. No browser end-to-end framework is configured.

| Layer | Tooling | Scope |
|---|---|---|
| Unit and component | Vitest 4, RTL, jest-dom, happy-dom | `src/**/*.test.ts(x)` |
| Security rules | `@firebase/rules-unit-testing`, `firebase-tools` | Four suites in `scripts/rules-tests/` |
| Migration scripts | Node built-in test runner | `scripts/__tests__/*.test.mjs` |
| Coverage | `@vitest/coverage-v8`; Node test coverage | 85% global Vitest thresholds; 90% migration-script thresholds |
| Static gates | ESLint, TypeScript, docs drift | Lint, typecheck, `docs:drift` |

## Architecture
`vitest.config.ts` defines globals, the happy-dom environment, setup files, include patterns, aliases, and coverage thresholds. `src/testing/setup.ts` loads RTL and jest-dom matchers and installs Firebase mocks. `src/testing/permissionGate.ts` is a shared harness for permission-gated components. Tests are organized in co-located `__tests__/` directories plus sibling `.test.ts(x)` files. Rule suites run outside the unit include pattern through `test:rules`; migration-script tests run through `test:migrations`.

## Implementation Details
Further detail is split across child documents:

- [Test Architecture](test-architecture.md) — configuration and helpers.
- [Unit Testing](unit-testing.md) — component, hook, and service tests.
- [Integration Testing](integration-testing.md) — emulator rule suites and provider-based tests.
- [End-to-End Testing](end-to-end-testing.md) — absent E2E framework, Planned.
- [Test Commands](test-commands.md) — npm scripts.
- [Coverage and Quality](coverage-and-quality.md) — thresholds, gates, and known discrepancies.

## Source Code References
- `vitest.config.ts` — test runner and coverage configuration.
- `src/testing/setup.ts` — global test setup.
- `src/testing/permissionGate.ts` — permission test harness.
- `package.json` — test scripts.
- `scripts/rules-tests/users-rules.test.mjs` — emulator rule suite.
- `scripts/__tests__/phone-number-migration-helpers.test.mjs` — operator migration test suite.

## Dependencies and Relationships
Testing validates the frontend layers in [Frontend Architecture](../03-frontend/frontend-overview.md) and the rule boundary in [Firestore Architecture](../04-backend/firestore-architecture.md). Deployment checks are in the adjacent [Deployment and Operations Overview](../10-deployment-and-operations/deployment-overview.md).

## Important Considerations
The enforced coverage threshold is 85% while project instructions require 90% per new artifact; the mismatch is recorded and unchanged. Achieved coverage percentage is UNKNOWN because no coverage run was executed during the source-verified audit. No Playwright, Cypress, or Puppeteer dependency exists. `tsconfig.test.json` is looser than the strict app configuration, so test code can compile with patterns application code cannot.

## Related Documentation
- [README](../README.md) and [Documentation Maintenance](../DOCUMENTATION-MAINTENANCE.md) — codebase guide index and conventions.
- [Project documentation index](../../index.md) and [Testing page guide](../../pages/testing.md).
- [Documentation audit](../../documentation-audit.md) and [Root agent instructions](../../../AGENTS.md).

## Documentation Status

> **Status:** Partial
> **Scope covered:** Test toolchain, suite inventory, quality gates, and known gaps.
> **Verified against:** `vitest.config.ts`, `src/testing/setup.ts`, `package.json`
> **Not covered / gaps:** No E2E framework; achieved coverage UNKNOWN; 85% versus 90% gate mismatch.
