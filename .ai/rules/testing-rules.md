# Testing Rules

## Structure
- Create a `__tests__/` directory at the top level of each module.
- Mirror the module's internal structure inside `__tests__/`:

  ```
  authorization/__tests__/
    services/authService.test.ts
    hooks/useLogin.test.ts
    components/AuthorizationGuard.test.tsx
  ```

- Source: `services/authService.ts` → Test: `__tests__/services/authService.test.ts`.

## Conventions
- Import `expect`, `test`, `describe`, `vi` from `vitest`.
- Test both happy path and error/failure paths.
- Mock Firebase calls — never hit real Firebase.
- Wrap components with the same providers they need in production (Redux store, Router).

## Coverage Target
- 85% global threshold (lines, functions, branches, statements) in `vitest.config.ts`; aim for ≥90% on each new file.
- Never lower thresholds to pass — add missing tests instead.

## Priority
| What                    | Priority |
|-------------------------|----------|
| Redux slices (reducers) | HIGH     |
| Selectors               | HIGH     |
| Zod form schemas        | HIGH     |
| Auth guard routing      | HIGH     |
| Service layer           | HIGH     |
| Page components         | MEDIUM   |
| Utility functions       | MEDIUM   |
