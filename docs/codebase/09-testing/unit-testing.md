# Unit Testing

## Purpose
Describes unit and component test coverage across modules, hooks, services, and utilities. Audience: developers writing or reviewing tests in `src/`.

## Overview
The repository contained 230 unit and component test files under `src/` (recounted 2026-11-28 after the wait-list Event dropdown helper tests); the 2026-11-29 full-suite rerun after the clear-search helper suite, Staff/event-table pagination, audit-test remediation and reservations pagination reported 231 files / 4488 passing tests (23 earlier pagination/remediation tests plus 18 reservations pagination tests; no new test file). The 2026-11-29 reservations stat-card reorder updated three existing suites only, leaving that 231-file / 4488-test baseline unchanged. The 2026-11-29 table/reservation header and stat-card polish extended the existing `EventAllTablesPage` and `ReservationFloorPlanPage` suites without adding a test file; the 2026-11-29 red selection-ring change then added seven `TableShape` tests in the existing file, and the 2026-11-29 full-suite rerun after the final combined change set reported 4505 passing tests across 231 files. Test files are discovered by the Vitest include pattern. Tests use React Testing Library for components, Jest-dom matchers for assertions, and shared Firebase and PWA mocks from `src/testing/`.

| Target | Typical location | Example |
|---|---|---|
| Components | `src/modules/*/__tests__/` | `src/modules/app/components/__tests__/ErrorState.test.tsx` |
| Hooks | `src/hooks/__tests__/` | `src/hooks/__tests__/events.hooks.test.ts` |
| Services | `src/services/__tests__/` | `src/services/__tests__/users.test.ts` |
| Utilities | `src/utils/__tests__/` | `src/utils/__tests__/permission.test.ts` |

## Architecture
Module-level `__tests__/` directories keep tests close to implementation, while some files sit beside the unit they test. `src/testing/setup.ts` installs DOM matchers and Firebase mocks so components and hooks can render without live SDK calls. `src/testing/permissionGate.ts` supports permission-gated component tests. Service tests exercise exported functions against mocked Firestore behavior.

## Implementation Details
Covered areas include app components and hooks, authorization guards, dashboard utilities, event and reservation flows, floor editor utilities, permissions and role catalog logic, settings forms, and all service modules. Query key factories have dedicated tests in `src/hooks/__tests__/queryKeys.test.ts`. Permission utilities are tested in `src/utils/__tests__/permission.test.ts`. The custom PWA mock at `src/testing/__mocks__/virtual-pwa-register-react.ts` lets startup-related components render in tests.

## Source Code References
- `src/testing/setup.ts` — global test setup.
- `src/hooks/__tests__/queryKeys.test.ts` — query key tests.
- `src/utils/__tests__/permission.test.ts` — permission utility tests.
- `src/services/__tests__/users.test.ts` — service tests.
- `src/modules/app/components/__tests__/ErrorState.test.tsx` — component test example.

## Dependencies and Relationships
Unit tests depend on the configuration in [Test Architecture](test-architecture.md) and complement the emulator suites in [Integration Testing](integration-testing.md). Quality thresholds are in [Coverage and Quality](coverage-and-quality.md). Adjacent hub: [API and Integrations Overview](../08-api-and-integrations/api-overview.md).

## Important Considerations
Count of 231 files (2026-11-29) is a source-derived snapshot, not a guaranteed constant. Achieved coverage is UNKNOWN because no coverage run was executed during the source-verified audit. Tests run under relaxed TypeScript settings, so passing tests do not prove strict app compilation. Mocked Firebase means unit tests do not validate security rules; use the emulator suites for that.

## Related Documentation
- [Section hub](testing-overview.md) and [Testing page guide](../../pages/testing.md).
- [Project documentation index](../../index.md) and [Test commands](test-commands.md).
- [Coverage and quality](coverage-and-quality.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Unit and component test inventory, organization, and mocks.
> **Verified against:** `src/testing/setup.ts`, `src/hooks/__tests__/queryKeys.test.ts`, `src/utils/__tests__/permission.test.ts`
> **Not covered / gaps:** Achieved coverage percentage not verified; tests use looser TS config.
