# External Integrations

## Purpose
Lists the external products and SDKs wired into the application and their verified status. Audience: developers and reviewers assessing dependency surface or planning upgrades.

## Overview
The application integrates Firebase Auth and Firestore, MUI with Emotion and Dayjs, react-konva for the floor editor, React Hook Form with Zod, PWA tooling, and toast notifications. Several configured products are not active, and no remote observability service is connected.

| Integration | Status | Evidence |
|---|---|---|
| Firebase Auth and Firestore | Implemented | `src/firebase/firebase.ts`, `src/services/` |
| Identity Toolkit REST | Implemented | `src/services/users.ts` |
| MUI, Emotion, date pickers, Dayjs | Implemented | Theme and components |
| react-konva / konva | Implemented | `src/modules/floorEditor/` |
| React Hook Form and Zod 4 | Implemented | Form schemas and dialogs |
| PWA, Workbox | Implemented | `vite.config.ts`, `pwa-assets.config.ts` |
| Firebase Storage, Messaging, Analytics | Not integrated | No SDK init found |
| Remote monitoring | Absent | No Sentry, Datadog, or similar SDK |

## Architecture
External access is centralized. Firebase SDK calls are confined to `src/firebase/` and `src/services/`. UI libraries are applied through the theme and shared components, while PWA registration is configured in the Vite build and gated to development unregistration in `src/main.tsx`. Firebase Admin is used only by manual operator scripts under `scripts/`, and the Firestore emulator is used by the rules test suites.

## Implementation Details
Authentication uses email and password through `authService.ts`; staff account creation uses the Identity Toolkit REST endpoint with the public Firebase `apiKey`. `react-toastify` appears in settings and account flows. `@mui/x-date-pickers` runs under `LocalizationProvider(AdapterDayjs)`; `@mui/x-charts` renders the analytics charts and reads theme tokens from `src/utils/mui/theme.ts`. The Firestore emulator runs via `@firebase/rules-unit-testing` and `firebase-tools` in four suites under `scripts/rules-tests/`. A legacy Cloud Function scaffold exists only as commented-out source; see [Cloud Functions](../../../codebase/04-backend/cloud-functions.md).

## Source Code References
- `src/firebase/firebase.ts` — Firebase SDK integration.
- `src/services/users.ts` (`createUserAccount`) — Identity Toolkit REST integration via the module-private `IDENTITY_TOOLKIT_URL` constant.
- `src/modules/floorEditor/components/FloorCanvas.tsx` (`FloorCanvas`) — react-konva canvas.
- `vite.config.ts` — PWA integration via `vite-plugin-pwa`.
- `scripts/rules-tests/users-rules.test.mjs` — Firestore emulator integration.

## Dependencies and Relationships
Integration status relates to [Firebase Services](../../../codebase/04-backend/firebase-services.md) and [Third-Party Dependencies](third-party-dependencies.md). Internal contracts are in [API Contracts](api-contracts.md). Adjacent hub: [Testing Overview](../09-testing/testing-overview.md).

## Important Considerations
Firebase Storage is future work only. Messaging and Analytics have configuration values such as `measurementId` but no initialized SDK. Remote observability is absent. The `@tanstack-query-firebase/react` and `react-datepicker` packages are declared with no verified import, so do not document them as active. Key names only are recorded; never expose values.

## Related Documentation
- [Section hub](api-overview.md) and [Firebase Services](../../../codebase/04-backend/firebase-services.md).
- [Project documentation index](../../../index.md) and [Tech stack context notes](../../../../.ai/context/tech-stack.md).
- [Setup guide](../../../guides/setup.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Active SDKs, REST integration, emulator tooling, and absent products.
> **Verified against:** `src/firebase/firebase.ts`, `src/services/users.ts` (`createUserAccount`), `vite.config.ts`
> **Not covered / gaps:** Storage, Messaging, Analytics, and remote monitoring not integrated; two packages unverified.
