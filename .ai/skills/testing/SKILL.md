# Testing Skill

> Vitest 4 + React Testing Library patterns for this project.

## Test Structure

- `__tests__/` at the top level of each module.
- Mirror the module's internal structure:

```
authorization/
  __tests__/
    services/authService.test.ts
    hooks/useLogin.test.ts
    components/AuthorizationGuard.test.tsx
```

Test path follows source path: `services/authService.ts` → `__tests__/services/authService.test.ts`.

## Conventions

```ts
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
```

- Test both happy path and error/failure paths.
- Mock Firebase — never hit real Firebase.
- Wrap components with real providers (Redux store, Router).

## Firebase Mocking Pattern

```ts
const authMocks = vi.hoisted(() => ({
    signInWithEmailAndPasswordMock: vi.fn(),
    signOutMock: vi.fn(),
}));

vi.mock('firebase/auth', () => ({
    signInWithEmailAndPassword: authMocks.signInWithEmailAndPasswordMock,
    signOut: authMocks.signOutMock,
}));

vi.mock('@/firebase/firebase', () => ({
    auth: {currentUser: null},
    db: {kind: 'db'},
}));
```

Use `vi.hoisted()` for mocks that need to be referenced across modules.

## Coverage

- Target: 80% (lines, functions, branches, statements).
- Never lower thresholds to pass — add missing tests.

## Priority Matrix

| Area                             | Priority |
|----------------------------------|----------|
| Redux slices (reducers)          | HIGH     |
| Selectors                        | HIGH     |
| Zod form schemas                 | HIGH     |
| Auth guard routing behavior      | HIGH     |
| Service layer (Firebase mappers) | HIGH     |
| Page components                  | MEDIUM   |
| Utility functions                | MEDIUM   |

## Commands

```bash
npm test               # Run all tests
npm run test:coverage   # Run with coverage report
npm run test:watch      # Watch mode
```
