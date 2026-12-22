# Testing Skill

> Vitest + React Testing Library patterns for this project. This file is **how** to write tests. **What** to test, and what
> not to, is in `.ai/rules/testing-rules.md`: read that first.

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

- Test the error path as well as the happy path wherever the code handles errors.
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

For hooks that call Firestore, mock the SDK or typed service at the appropriate boundary:

```tsx
vi.mock('firebase/firestore', () => ({
    collection: vi.fn(),
    doc: vi.fn(),
    query: vi.fn(),
    where: vi.fn(),
}));
```

Test mutation hooks by wrapping in a test component that triggers the mutation.

### User Interactions

Use `fireEvent`. `@testing-library/user-event` is not installed.

```tsx
// Good: a real scenario, found by role, asserting what the user sees
test('keeps the dialog open and shows the error when saving fails', async () => {
    updateVenueMock.mockRejectedValue(new Error('Failed to update venue'));
    renderDialog();

    fireEvent.change(screen.getByLabelText(/name/i), {target: {value: 'New name'}});
    fireEvent.click(screen.getByRole('button', {name: /save/i}));

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to update venue');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
});

// Bad: static text, styling, or an action that never happens
test('renders title', () => { /* getByText('Edit venue') */ });
test('has the right padding', () => { /* reads generated CSS rules */ });
test('does not close while submitting', () => { /* never tries to close it */ });
```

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

## Commands

```bash
npm test               # Run all tests
npm run test:coverage   # Run with coverage report
npm run test:watch      # Watch mode
```
