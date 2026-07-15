# Testing Strategy

## Current Coverage

- **Current total** — **1,662 tests across 123 test files** (vitest)
- **Auth service** — `authService.test.ts` covers registerUser, loginUser, logoutUser, getCurrentUser
- **Service layer** — 11 service files all tested (errors, venues, tables, organizations, floorMaps, events, guests, reservations, users, activityLogs, eventFloorMaps)
- **TanStack Query hooks** — All 10 hook files tested with QueryClientProvider test wrapper
- **Floor editor** — Full test coverage across all components, hooks, and utils (TableShape, TableLayer, FloorCanvas, LibrarySidebar, GridLayer, StatusBar, FloorEditorTopBar, PropertiesPanel, FloorEditorPage; useCanvasZoom, useSelection, useContainerSize, useResolveFloorMapId, useAutoCreateFloorMap; gridUtils, snapUtils, tableUtils)
- **Dashboard** — Components, layout, hooks, pages, utils covered
- **App module** — `AppUpdateNotification`, `useAppUpdate`, `useBuildInfo` covered
- **Existing gaps**: Route guard edge cases, Redux slice/selector breadth

## Test Configuration

- **Runner**: Vitest 4
- **Environment**: happy-dom
- **Coverage**: `@vitest/coverage-v8`
- **Commands**: `npm test` (run), `npm run test:coverage` (with coverage)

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
