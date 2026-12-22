# Integration Testing

## Purpose
Describes tests that exercise multiple layers together, especially Firestore security rules under the emulator. Audience: developers validating authorization or provider-wired components.

## Overview
Integration coverage includes four Firestore-emulator rule suites, reservation transaction tests against the emulator, and React Testing Library tests with mocked SDK boundaries.

| Suite | File | Focus |
|---|---|---|
| Users | `scripts/rules-tests/users-rules.test.mjs` | User document rules |
| Roles | `scripts/rules-tests/roles-rules.test.mjs` | Role document rules |
| Permissions | `scripts/rules-tests/permissions-rules.test.mjs` | Permission catalog rules |
| Resource permissions | `scripts/rules-tests/resource-permissions-rules.test.mjs` | CRUD bit checks |

## Architecture
`npm run test:rules` also runs `src/services/__tests__/reservation-transactions.emulator.test.ts` using `vitest.emulator.config.ts` to verify conflicts, moves, scheduled assignments and service bookings for the default manager, hostess and staff reservation permissions against the emulator.
`npm run test:rules` starts the Firestore emulator for project `demo-tabletune` via `firebase emulators:exec` and runs all four suites with `@firebase/rules-unit-testing`. These suites validate the deny-all root, tenant scoping, role ownership checks, and bitmask-based CRUD gates in `.config/firebase/firestore.rules`. Component-level integration uses `src/testing/setup.ts` and `src/testing/permissionGate.ts` to render guarded UI with auth and query state supplied.

## Implementation Details
The rule suites cover the helpers and collection rules documented in [Firestore Architecture](../../../codebase/04-backend/firestore-architecture.md), including role-mask resolution that fails closed and immutable snapshots and logs. `src/services/__tests__/` exercises service functions against mocked Firestore responses, while hook tests exercise the query and mutation wrappers. Emulator suites are excluded from the Vitest unit include pattern because they are `.mjs` files under `scripts/`, and run only through the dedicated script.

## Source Code References
- `scripts/rules-tests/users-rules.test.mjs` — user rules suite.
- `scripts/rules-tests/roles-rules.test.mjs` — role rules suite.
- `scripts/rules-tests/permissions-rules.test.mjs` — permission rules suite.
- `scripts/rules-tests/resource-permissions-rules.test.mjs` — CRUD bit rules suite.
- `src/testing/permissionGate.ts` — shared guarded component test setup.

## Dependencies and Relationships
Integration tests depend on rule configuration in `.config/firebase/firestore.rules` and on the emulator tooling described in [Test Commands](../../../guides/test-commands.md). Guarded component behavior is defined in [Routing](../03-frontend/routing.md). Adjacent hub: [API and Integrations Overview](../08-api-and-integrations/api-overview.md).

## Important Considerations
Rules passing in the emulator does not mean they are deployed to the live project. CI deploys indexes and Hosting, while rules require a separate operator deployment. Component integration tests use mocks, so they do not validate live Firebase behavior.

## Related Documentation
- [Section hub](testing-overview.md) and [Test Architecture](test-architecture.md).
- [Project documentation index](../../../index.md) and [Security audit](../../../security/security-audit.md).
- [Roles and permissions refactor notes](../../security/2026-09-21-roles-permissions-bitmask-refactor.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Emulator rule suites and provider-wired component tests.
> **Verified against:** `scripts/rules-tests/users-rules.test.mjs`, `scripts/rules-tests/resource-permissions-rules.test.mjs`, `src/testing/permissionGate.ts`
> **Not covered / gaps:** No dedicated integration config; emulator pass does not imply live rule deployment.
