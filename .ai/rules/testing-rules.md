# Testing Rules

> The single source of truth for **what** to test, for every AI agent and every contributor. How to write the tests
> (mocks, wrappers, examples) is in `.ai/skills/testing/SKILL.md`.

**Tools:** Vitest + React Testing Library + `@testing-library/jest-dom`. Vitest has a Jest-style API (`vi.fn()` instead
of `jest.fn()`). Do not add Jest or another test runner.

## Always

- **Write `test(...)`, never `it(...)`**, including `test.each`, `test.skipIf` and the other variants. Existing tests all do.
- **Put every import at the top of the file**, above `vi.mock` and `vi.hoisted`. Vitest runs those two first wherever they
  stand, so a mock never needs an import below it.
- Import `describe`, `test`, `expect`, `vi`, `beforeEach` and the rest from `vitest`; don't rely on globals.
- **Tests must pass the type check.** `typecheck:prod` and `npm run build` cover them. Give a fixture every required field,
  or use a factory, instead of casting it. Never use `any` or `@ts-ignore`.

## The one question

Before writing a test, finish this sentence: **"This test fails when a user or a caller would notice that ___ is
broken."** If you can't, don't write it. A change with no testable behaviour needs no test: say so in one line.

## Write a test for

| What | Examples |
|---|---|
| Business logic | Reservation conflicts, table status, occupancy, venue-time and midnight rules, aggregations |
| Permissions and guards | Denied role can't see or reach it, redirects, unresolved versus denied |
| Validation | Zod rules and boundaries, cross-field rules, messages the user has to act on |
| Services | Tenant filters, payload written, error mapping, missing document |
| Hooks with logic | Branching, `enabled` conditions, cache invalidation, derived state |
| User flows | Fill in and submit, error then retry, confirm a destructive action, filter a list |
| Conditional UI | Loading, error, empty and success, when the component itself decides between them |
| Errors | The code for a failure, what people read, how they go on, and what must not be there: raw text, an empty list, a second save |
| Bug fixes | One regression test that fails without the fix. Always required |

## Browser tests (Playwright)

Every new or changed user journey requires a permanent Playwright test in `e2e/`, including single-page actions.
Extend an existing spec when possible. Use the actual UI and isolated emulators. Act as the intended role and assert
the business outcome. For writes verify persistence after reload or visibility to another session. Exercise denial,
failure and retry, concurrency, device-specific interactions and navigation where relevant. A route opening, title
appearing or button being clickable is insufficient. Verify phone interactions on a phone viewport.

List each changed journey and the spec that proves it. Run the affected specs. Require all journeys covered.
Pure internal logic without a browser journey needs unit or emulator tests and a short explanation.
See `.ai/skills/testing/SKILL.md`.

## Don't write a test for

- **Styling:** colours, spacing, fonts, `sx`, CSS rules, MUI class names, theme tokens. Check these in a browser.
  Exception: a style that *is* the behaviour, such as an element being hidden.
- **Static content:** that a title, label or icon renders. The interaction tests already find those elements.
- **Presentational components** with no conditions, state or handlers. The page's test covers them.
- **Constants, types, config, re-exports** and one-line pass-throughs.
- **Libraries:** that MUI opens a dialog, React Query caches, or React Router navigates.
- **Your own mocks:** a test that only proves a mock returned what it was told to return.
- **Implementation details:** internal state, private helpers, render counts, hook call order.
- **The same thing twice:** a rule proven in a util's test isn't repeated in the hook, component and page tests.
- **Coverage alone.** Snapshots are not used here.

## How many

- Prefer a few tests that each cover a real scenario over many one-assertion tests. Several related assertions in one
  scenario are fine.
- Test at the lowest level that proves the behaviour: logic in a util test, wiring in a component or page test.
- Use `test.each` for input/output tables. Keep the boundaries and drop cases that take the same path.
- Extend an existing test file before creating a new one. Not every source file needs its own.

## Quality bar

- Query as a user would: `getByRole` with a name, then `getByLabelText`, then `getByText`. Use `getByTestId` only when
  nothing else works (canvas, duplicated responsive markup). No `querySelector` on class names.
- Assert the outcome the user sees. Assert a mock call only where that call *is* the outcome, such as the payload sent to
  a service or `onConfirm` firing.
- Name the behaviour: `keeps the dialog open and shows the error when saving fails`, not `renders correctly`.
- A negative test must perform the action. "Does not close while submitting" has to try to close it.
- Check that a new test can fail: break the code or the expectation once, then restore it.

## Coverage

- Vitest keeps its 90% whole-app minimum for lines, branches, statements and functions.
- Each instrumented source file must exceed 90% on its changed executable lines. Exactly 90% fails.
  Cover real outcomes, including negative paths. Never write filler, exclude code or weaken the gate.
- Playwright measures journey completion separately. Follow `.ai/rules/implementation-gate.md` for evidence.

## Existing tests

- Many older tests break these rules. Don't copy them.
- Never delete, skip or weaken an existing test just to get a pass or because it is low value. When your change breaks a
  styling or static-content test, update it, or propose removing it and let the user decide.

## Placement

- Use the `__tests__/` directory the surrounding code already uses, and mirror the source path inside it:
  `services/authService.ts` → `__tests__/services/authService.test.ts`.
- Never call real Firebase. Rules tests go in `scripts/rules-tests/`.
- Behaviour that only the rules or a real transaction decides, such as refusing a double booking, goes in a
  `*.emulator.test.ts` suite.
- A flow that needs a real browser goes in `e2e/` (Playwright). See "Browser tests" above.
