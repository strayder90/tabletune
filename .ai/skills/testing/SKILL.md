---
name: testing
description: Plan meaningful tests for every implementation, enforce changed-line coverage and verify every changed user journey in Playwright.
---

# Testing Skill

> Vitest + React Testing Library patterns for this project, and Playwright for browser tests. This file is **how** to write tests. **What** to test, and what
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

- Always `test(...)`, never `it(...)`, also for `test.each` and `test.skipIf`.
- All imports at the top, above `vi.mock` and `vi.hoisted`: Vitest runs those two first wherever they stand.
- Test files are type-checked by `typecheck:prod`, so a fixture needs every required field. A test that uses Node, such as an
  emulator suite, starts with `/// <reference types="node" />`.
- Test the error path as well as the happy path wherever the code handles errors. What to look for is in
  `.ai/skills/error-handling/SKILL.md`.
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

The matchers are already registered in `src/testing/setup.ts`.

## Project helpers and traps

- Permissions: `createPermissionGate`, `createDenyAllGate`, `createRoleGate` from `@/testing/permissionGate`. Don't build
  the gate object by hand: a forgotten `isReady` turns a denial test into a loading test.
- Hooks: `createWrapper` and `createTestContext` from `src/hooks/__tests__/testUtils.ts`.
- `src/testing/setup.ts` already replaces `@/firebase/firebase`. A test that forgets a service mock gets an error instead of
  a connection to Firebase.
- Import icons one by one (`@mui/icons-material/Close`), or every test that loads the file becomes seconds slower.
- Mock at the boundary: SDK in service tests, services in hook tests, hooks in component tests. Use `vi.resetAllMocks()`
  when tests set their own implementations.
- Dates: derive from `Date.now()`, never fixed calendar dates.
- `matchMedia` is mocked to mobile, and hidden responsive copies stay in the DOM. Scope with `within()` or test ids.

## Browser tests (Playwright)

Follow `.ai/rules/implementation-gate.md`. For example, have a hostess assign a reservation, verify a colleague sees
the assigned table, then verify the assignment survives reload. For a denied action verify that the original state
survives. Seeing the form or a success toast alone does not establish either outcome.

When a flow needs one is in `.ai/rules/testing-rules.md`. They live in `e2e/<feature>.spec.ts` and run the real app against
local emulators. Import `test` and `expect` from `./restaurant`, never from `@playwright/test`: ours also blocks every
request that would leave this machine.

```ts
import {expect, signIn, signInMember, test} from './restaurant';

test('a table booked by one host shows up at once for a colleague', async ({page, secondDevice: other, restaurant}) => {
    await signIn(page, restaurant);
    await signInMember(other, await restaurant.addMember({kind: 'hostess'}));
    // Both open their page. One of them books, and the other sees it without a reload: e2e/live.spec.ts.
});
```

- The fixtures (`restaurant`, `competitor`, `newcomer`, `secondDevice`), the functions that prepare data and how to run one
  spec are in `docs/guides/test-commands.md#end-to-end-tests`. Add a new spec to the table there. Only click through what the
  test is about; prepare the rest.
- Steps that exist already: `signIn`, `signInMember`, `openMenu`, `floorPlan`, `openTheTable`, `fillInGuest`.
- Find things by role and name. Wait with `await expect(...)`, never with a fixed pause.
- Name the test after what the person notices, and check once that it can fail.

## Commands

```bash
docker exec -w /usr/src/app tabletune-local-app-1 npx vitest run <path>   # targeted
docker exec -w /usr/src/app tabletune-local-app-1 npm run test:ci         # full suite
npm run test:rules                                                        # Firestore rules, needs Java 21+
docker compose -f compose.emulators.yml run --rm --build e2e              # browser tests, with their own emulators
```

`npm test` is watch mode in a terminal. Past mistakes: search `.ai/memory/lessons/testing.md`.
