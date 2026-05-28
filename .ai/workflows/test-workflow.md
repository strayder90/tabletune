# Test Workflow

## Run All Tests

```bash
npm test
```

## Run with Coverage

```bash
npm run test:coverage
```

## Run in Watch Mode

```bash
npm run test:watch
```

## Add Tests for a New Module

1. Create `__tests__/` at the module root: `mkdir -p modules/<feature>/__tests__/`
2. Mirror the source structure inside `__tests__/`:

```
modules/<feature>/__tests__/
  services/<name>.test.ts
  hooks/<name>.test.ts
  components/<name>.test.tsx
```

3. Source: `services/authService.ts` → Test: `__tests__/services/authService.test.ts`

## Standards

- Import from `vitest`: `import { describe, expect, test, vi } from 'vitest'`
- Mock Firebase: `vi.mock('firebase/auth', ...)` and `vi.mock('@/firebase/firebase', ...)`
- Wrap components with real providers (Redux store, Router) — no shallow rendering.
- Test both happy path and error/failure paths.

## Coverage Target

- 90% threshold (lines, functions, branches, statements).
- Never lower thresholds to pass.
