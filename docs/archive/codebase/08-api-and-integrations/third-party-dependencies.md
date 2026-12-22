# Third-Party Dependencies

## Purpose
Records the declared runtime and test dependencies and their verified usage. Audience: developers auditing the dependency surface or planning upgrades.

## Overview
The root `package.json` is a single-package manifest with no `workspaces` key. Dependencies cover React, routing, state, Firebase, MUI, forms, date handling, canvas rendering, PWA, and tests. A separate placeholder manifest under `.config/firebase/functions/` is not part of the workspace.

| Category | Packages |
|---|---|
| Framework and routing | `react`, `react-dom`, `react-router-dom` |
| State and data | `@reduxjs/toolkit`, `react-redux`, `redux-persist`, `@tanstack/react-query`, `firebase` |
| UI | `@mui/material`, `@mui/icons-material`, `@mui/x-charts`, `@mui/x-date-pickers`, `@emotion/react`, `@emotion/styled`, `sass` |
| Forms and dates | `react-hook-form`, `zod`, `dayjs` |
| Canvas | `konva`, `react-konva` |
| PWA and notifications | `vite-plugin-pwa`, `@vite-pwa/assets-generator`, `workbox-window`, `react-toastify` |
| Testing | `vitest`, `@vitest/coverage-v8`, `@testing-library/*`, `@firebase/rules-unit-testing`, `happy-dom` |
| Tooling | `vite`, `typescript`, `eslint`, `firebase-tools`, `firebase-admin` |

## Architecture
Runtime dependencies are imported through module boundaries: Firebase only in `src/firebase/` and services, TanStack Query in hooks and `src/utils/react-query/`, and MUI through the theme and components. Test dependencies are configured in `vitest.config.ts` and `vitest.audit.config.mjs`. Migration scripts under `scripts/` use `firebase-admin` directly.

## Implementation Details
Verified usage includes React 19, React Router DOM 7 `useRoutes`, Redux Toolkit 2, TanStack Query 5, Firebase 12, MUI 9, `@mui/x-charts` (analytics charts), react-konva, React Hook Form 7, Zod 4, Dayjs, PWA tooling, and `react-toastify`. `eslint-plugin-jest` is declared in dependencies as a lint plugin. `@tanstack-query-firebase/react` and `react-datepicker` are declared but no direct import was found, so their active use is NOT VERIFIED. `package-lock.json` presence is inferred from the Dockerfile; its integrity was not verified.

## Source Code References
- `package.json` — declared dependencies, versions, and scripts.
- `vite.config.ts` — Vite, PWA, and chunk configuration.
- `vitest.config.ts` — test runner and coverage configuration.
- `.config/firebase/functions/package.json` — non-workspace placeholder manifest.

## Dependencies and Relationships
Dependency roles are described in [External Integrations](external-integrations.md) and exercised by the test tooling in [Testing Overview](../09-testing/testing-overview.md). Build and tool configuration is part of [Background Processes](../../../codebase/04-backend/background-processes.md). Adjacent hub: [Testing Overview](../09-testing/testing-overview.md).

## Important Considerations
Do not assume every declared package is active; verify imports before documenting usage. The placeholder functions manifest has no workspace membership or build wiring. Version ranges here reflect the repository snapshot, not a lockfile audit. No secret values are recorded anywhere in this document.

## Related Documentation
- [Section hub](api-overview.md) and [External Integrations](external-integrations.md).
- [Project documentation index](../../../index.md) and [Tech stack context notes](../../../../.ai/context/tech-stack.md).
- [Root agent instructions](../../../../AGENTS.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Declared dependency categories and verified usage status.
> **Verified against:** `package.json`, `vite.config.ts`, `vitest.config.ts`
> **Not covered / gaps:** `@tanstack-query-firebase/react` and `react-datepicker` declared but usage not verified; lockfile integrity not checked.
