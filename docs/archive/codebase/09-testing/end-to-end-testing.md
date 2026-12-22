# End-to-End Testing

## Purpose
Records the status of browser-level end-to-end testing. Audience: developers or reviewers checking whether a user-journey test framework exists.

## Overview
No end-to-end framework is configured. `package.json` contains no Playwright, Cypress, or Puppeteer dependency, and no E2E test directory or config exists. Behaviour is currently covered by Vitest 4 with React Testing Library, plus `@firebase/rules-unit-testing` in four emulator suites.

| Capability | Status |
|---|---|
| Browser E2E framework | Planned, not implemented |
| Playwright / Cypress / Puppeteer | Absent from `package.json` |
| Component tests | Implemented with Vitest 4 and RTL |
| Firestore rule suites | Implemented with four emulator suites |

## Architecture
The existing test stack stops at the component and rule boundaries. `vitest.config.ts` runs in happy-dom, which simulates the DOM but is not a real browser. The four suites under `scripts/rules-tests/` run against the Firestore emulator through `npm run test:rules`, validating database rules rather than full user journeys. Any future browser E2E layer would be additive and is not present today.

## Implementation Details
Verified tooling consists of `vitest` with globals and happy-dom, `@testing-library/react` and `@testing-library/jest-dom` in `src/testing/setup.ts`, and `@firebase/rules-unit-testing` with `firebase-tools` in `scripts/rules-tests/`. The emulator suites are `users-rules.test.mjs`, `roles-rules.test.mjs`, `permissions-rules.test.mjs`, and `resource-permissions-rules.test.mjs`. No config file for Playwright, Cypress, or Puppeteer was found, and none of those packages appears in dependencies or devDependencies.

## Source Code References
- `package.json` — dependency list with no E2E framework.
- `vitest.config.ts` — happy-dom component test configuration.
- `src/testing/setup.ts` — React Testing Library setup.
- `scripts/rules-tests/users-rules.test.mjs` — emulator rule suite.

## Dependencies and Relationships
Current coverage is described in [Unit Testing](unit-testing.md) and [Integration Testing](integration-testing.md). E2E tooling decisions would affect [Test Commands](../../../guides/test-commands.md) and [Coverage and Quality](coverage-and-quality.md). Adjacent hub: [API and Integrations Overview](../08-api-and-integrations/api-overview.md).

## Important Considerations
Do not claim browser-level E2E coverage. A real browser layer is Planned, and no framework, fixtures, or CI job exists for it. happy-dom component tests and emulator rule suites are the verified substitutes, each with different scope and limitations. Manual smoke testing is not automated here.

## Related Documentation
- [Section hub](testing-overview.md) and [Testing page guide](../../../pages/testing.md).
- [Project documentation index](../../../index.md) and [Testing strategy notes](../../../../.ai/context/testing-strategy.md).
- [Documentation audit](../../documentation-audit.md).

## Documentation Status

> **Status:** Planned
> **Scope covered:** Absence of a browser E2E framework and the verified test stack in place.
> **Verified against:** `package.json`, `vitest.config.ts`, `src/testing/setup.ts`
> **Not covered / gaps:** No E2E framework, fixtures, or CI job; future E2E is Planned.
