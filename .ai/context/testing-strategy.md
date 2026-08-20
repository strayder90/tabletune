# Testing Strategy

> Last verified: 2026-08-19

## Current Coverage

- **Current total** — **156 test files / 2,364 tests on disk** (vitest; reconciled 2026-08-19). 159 files under `__tests__/` dirs — 3 non-test helpers (`testUtils.ts`, `types.ts` stubs).
- **Auth service** — `authService.test.ts` covers registerUser, loginUser, logoutUser, getCurrentUser
- **Service layer** — all 12 service files in `src/services/` tested (errors, venues, tables, organizations, floorMaps, floors, events, guests, reservations, users, activityLogs, eventFloorMaps)
- **TanStack Query hooks** — 9 of 11 hook files tested with QueryClientProvider test wrapper (venues, events, tables, reservations, floorMaps, floors, eventFloorMaps, guests, activityLogs). **Untested:** `users.hooks.ts` + `queryKeys.ts` (known gap). `useActiveVenue` and `useTableStatusMap` covered.
- **Floor editor** — 22 test files covering all components, hooks, and pages (TableShape, TableLayer, FloorCanvas, LibrarySidebar, GridLayer, StatusBar, FloorEditorTopBar, PropertiesPanel, FloorEditorShell, ReservationFormDialog; useCanvasZoom, useSelection, useContainerSize, useResolveFloorMapId, useAutoCreateFloorMap; gridUtils, snapUtils, tableUtils, canvasGestures; EventFloorPage, FloorEditorPage, VenueFloorEditorPage)
- **Staff / Floors** — staff: 6 test files (page, dialogs, search, table, card); floors: 7 test files (page, 5 components, utils)
- **Dashboard** — Components, layout, hooks, pages, utils covered (incl. `useDashboardOverview`, `ActivityRow`, `RecentActivityCard`, `LiveStatusCard`, `EventFloorPreview`)
- **App module** — `AppUpdateNotification`, `useAppUpdate`, `useBuildInfo`, `ErrorState` covered
- **Existing gaps**: `users.hooks.ts` + `queryKeys.ts` untested; route guard edge cases, Redux slice/selector breadth

## Test Configuration

- **Runner**: Vitest 4
- **Environment**: happy-dom
- **Coverage**: `@vitest/coverage-v8`
- **Commands**: run via `docker exec -w /usr/src/app react_app npx vitest run <path>` (host `npm test` fails on root-owned `node_modules/.cache` — see `.ai/skills/docker/SKILL.md`). `npm run test:coverage` and `npm run test:watch` are host equivalents when the container filesystem allows writes.

## Test Standards

- All Firebase calls are mocked — never hit real Firebase.
- Components are wrapped with real providers (Redux store, Router) — never shallow render.
- Test files mirror source paths inside `__tests__/`:
  ```
  authorization/services/authService.ts
    → authorization/__tests__/services/authService.test.ts
  ```
- Import `expect`, `test`, `describe`, `vi` from `vitest`.

## Priority Order

| What                             | Priority |
|----------------------------------|----------|
| Redux slices (reducers)          | HIGH     |
| Selectors                        | HIGH     |
| Zod form schemas                 | HIGH     |
| Auth guard routing               | HIGH     |
| Service layer (Firebase mappers) | HIGH     |
| Page components                  | MEDIUM   |
| Utility functions                | MEDIUM   |

## Mocking Pattern

```ts
vi.mock('firebase/auth', () => ({
    signInWithEmailAndPassword: vi.fn(),
    signOut: vi.fn(),
}));

vi.mock('@/firebase/firebase', () => ({
    auth: {currentUser: null},
    db: {kind: 'db'},
}));
```
