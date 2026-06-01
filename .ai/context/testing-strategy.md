# Testing Strategy

## Current Coverage

- **Auth service** — `authService.test.ts` covers `registerUser`, `loginUser`, `logoutUser`, `getCurrentUser` with mocked Firebase.
- **Utilities** — `helpers.test.ts` has a single placeholder test (`sum`).
- **Missing**: Redux slice, selectors, form validation, auth guard, page components, hooks.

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
