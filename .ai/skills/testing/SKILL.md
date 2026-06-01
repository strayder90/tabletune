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

### TanStack Query Hook Testing

When testing hooks that use TanStack Query hooks, wrap them with a `QueryClientProvider`:

```tsx
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

function createTestQueryClient() {
    return new QueryClient({
        defaultOptions: {
            queries: {retry: false, gcTime: 0},
        },
    });
}

function renderWithQueryClient(ui: React.ReactElement) {
    const testQueryClient = createTestQueryClient();
    return render(
        <QueryClientProvider client={testQueryClient}>{ui}</QueryClientProvider>
    );
}
```

For hooks using `@tanstack-query-firebase/react`, mock the Firestore SDK at the hook level:

```tsx
vi.mock('firebase/firestore', () => ({
    collection: vi.fn(),
    doc: vi.fn(),
    query: vi.fn(),
    where: vi.fn(),
}));
```

Test mutation hooks by wrapping in a test component that triggers the mutation.

### User Event Testing

Prefer `@testing-library/user-event` over `fireEvent` for realistic user interactions:

```tsx
import userEvent from '@testing-library/user-event';

test('submits form on button click', async () => {
    const user = userEvent.setup();
    render(<MyForm />);
    await user.click(screen.getByRole('button', {name: /submit/i}));
    expect(onSubmit).toHaveBeenCalled();
});
```

`fireEvent` is only acceptable for simple events like `change` on inputs. For clicks, typing, keyboard interactions, always use `userEvent`.

### Jest-DOM Matchers

Use `@testing-library/jest-dom` matchers for readable assertions:

```tsx
expect(element).toBeInTheDocument();
expect(element).toHaveTextContent('Expected text');
expect(element).toHaveAttribute('aria-label', 'Close');
expect(button).toBeDisabled();
expect(input).toHaveValue('test');
expect(list.children).toHaveLength(3);
```

Add `@testing-library/jest-dom` to your `setup.ts`:
```ts
import '@testing-library/jest-dom';
```

## Coverage

- Target: 90% (lines, functions, branches, statements).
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
