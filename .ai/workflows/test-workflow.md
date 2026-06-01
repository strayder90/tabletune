# Test Workflow

## Running Tests

```bash
npm test               # Run all tests
npm run test:coverage   # Run with coverage report
npm run test:watch      # Watch mode
```

## Adding Tests for a New Module

1. Create `__tests__/` at module root, mirroring the source structure:
   - `services/authService.ts` → `__tests__/services/authService.test.ts`
   - `hooks/useLogin.ts` → `__tests__/hooks/useLogin.test.ts`
   - `components/LoginPage.tsx` → `__tests__/components/LoginPage.test.tsx`
2. For detailed patterns (Firebase mocking, provider wrapping, user event, TanStack Query), see `.ai/skills/testing/SKILL.md`.

## Coverage Target

- 90% threshold (lines, functions, branches, statements). Never lower thresholds to pass.

## Test Priority

| Area                             | Priority |
|----------------------------------|----------|
| Redux slices / Selectors         | HIGH     |
| Zod form schemas                 | HIGH     |
| Auth guard routing behavior      | HIGH     |
| Service layer (Firebase mappers) | HIGH     |
| Page components                  | MEDIUM   |
| Utility functions                | MEDIUM   |
