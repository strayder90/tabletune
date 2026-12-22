# Technology Stack

## Purpose
Answers which frameworks, libraries, and tools the application uses and what each is used for. Audience: engineers setting up tooling or evaluating dependencies.

## Overview
The application is a Vite-built React SPA with MUI for UI, Redux Toolkit plus TanStack Query for state, and the Firebase modular SDK for auth and persistence. Versions below are the declared semver ranges in the manifest at documentation time.

| Layer | Technology |
|---|---|
| Build / language | Vite 8, TypeScript 5.9 strict, `vite-tsconfig-paths` |
| UI | MUI 9 (`sx`/styled), Emotion 11, SASS, `@mui/x-charts` (analytics charts), `@mui/x-date-pickers` + Dayjs |
| Routing | React Router DOM 7 (`useRoutes`) |
| Client state | Redux Toolkit 2 + `redux-persist` 6 |
| Server state | TanStack Query 5 |
| Backend | Firebase 12 (Auth + Firestore) |
| Forms / validation | React Hook Form 7, Zod 4 |
| Canvas | `konva` + `react-konva` (floor editor) |
| Testing | Vitest 4 + React Testing Library + `@firebase/rules-unit-testing` |

## Architecture
`vite.config.ts` wires the React and tsconfig-paths plugins, the PWA plugin (`vite-plugin-pwa`, `registerType:'prompt'`, dev service worker disabled), and rolldown `manualChunks` splitting `vendor`, `mui`, `firebase`, and `redux`. `vitest.config.ts` defines the unit-test environment; ESLint 9 uses a flat config (`eslint.config.mjs`). Path aliases are declared in `tsconfig.app.json`.

## Implementation Details
- UI theme is centralized in `src/utils/mui/theme.ts` (`theme`, `themePalette`); date pickers run under `LocalizationProvider` with `AdapterDayjs`. `@mui/x-charts` renders the analytics line/bar charts with theme-aware axes and tooltips.
- `src/utils/react-query/queryClient.ts` (`queryClient`) sets `staleTime` 5 minutes, `gcTime` 30 minutes, `retry: 1`, and `refetchOnWindowFocus: true`.
- Firebase SDK initialization is isolated in `src/firebase/firebase.ts` (`app`, `auth`, `db`); configuration values are read in `src/firebase/config.ts` (`firebaseConfig`) via a non-exported required-variable helper.
- Forms use Zod schemas; Event and Reservation dialogs use a custom `@utils/zodResolver`, while other forms validate in submit handlers — confirm per form before assuming a universal pattern.
- `react-toastify` handles settings/account notifications; `@tanstack-query-firebase/react` and `react-datepicker` are declared but no import was found (usage not verified).

## Source Code References
- `package.json` — declared dependency ranges and scripts.
- `vite.config.ts` — build, PWA, and chunk configuration.
- `vitest.config.ts` — test environment and coverage settings.
- `tsconfig.app.json` — strict app config and path aliases.
- `src/firebase/firebase.ts` (`db`) — Firebase SDK initialization.

## Dependencies and Relationships
Stack choices constrain the [build configuration](../../../codebase/02-infrastructure/build-configuration.md) and the [development environment](../../../codebase/02-infrastructure/development-environment.md). The active UI styling approach is MUI `sx`/styled; see the adjacent [architecture hub](../01-architecture/system-architecture.md) for how the layers connect.

## Important Considerations
- Coverage is enforced globally at 85% in `vitest.config.ts`, while project instructions require at least 90% per new artifact — a recorded conflict.
- `tsconfig.test.json` is deliberately looser than the app config (JSONC trailing commas, `strictNullChecks:false`, `noImplicitAny:false`), so test code can compile patterns app code cannot.
- Firebase Storage, Cloud Functions, and remote observability SDKs are absent from the current dependency surface.

## Related Documentation
- [Repository structure](repository-structure.md)
- [Project overview](project-overview.md)
- [Existing stack guides](../../../stack/auth-flow.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Declared dependencies, toolchain configuration, and verified library usage.
> **Verified against:** `package.json`, `vite.config.ts`
> **Not covered / gaps:** Achieved coverage percentage and declared-but-unused packages (`@tanstack-query-firebase/react`, `react-datepicker`) not verified.
