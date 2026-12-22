# Test Workflow

## Running Tests

Host `npm test` fails on root-owned `node_modules/.cache` (Docker volume). Run tests inside the container:

```bash
docker exec -w /usr/src/app react_app npx vitest run <path>   # targeted (e.g. src/services)
docker exec -w /usr/src/app react_app npx vitest run          # all tests
```

`npm run lint` and `npm run typecheck:prod` work on the host. `npm run test:coverage` / `npm run test:watch` are host equivalents when the container filesystem allows writes. See `.ai/skills/docker/SKILL.md`.

## Adding Tests for a New Module

1. Create `__tests__/` at module root, mirroring the source structure:
   - `services/authService.ts` → `__tests__/services/authService.test.ts`
   - `hooks/useLogin.ts` → `__tests__/hooks/useLogin.test.ts`
   - `components/LoginPage.tsx` → `__tests__/components/LoginPage.test.tsx`
2. For detailed patterns (Firebase mocking, provider wrapping, user event, TanStack Query), see `.ai/skills/testing/SKILL.md`.

## Coverage Target

- 85% global threshold (lines, functions, branches, statements) in `vitest.config.ts`; aim for ≥90% on each new file. Never lower thresholds to pass.

## Test Priority

| Area                             | Priority |
|----------------------------------|----------|
| Redux slices / Selectors         | HIGH     |
| Zod form schemas                 | HIGH     |
| Auth guard routing behavior      | HIGH     |
| Service layer (Firebase mappers) | HIGH     |
| Page components                  | MEDIUM   |
| Utility functions                | MEDIUM   |
