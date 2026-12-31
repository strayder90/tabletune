# Test Workflow

## Running Tests

Host `npm test` fails on root-owned `node_modules/.cache` (Docker volume). Run tests inside the container:

```bash
docker exec -w /usr/src/app react_app npx vitest run <path>   # targeted (e.g. src/services)
docker exec -w /usr/src/app react_app npx vitest run          # all tests
```

`npm run lint` and `npm run typecheck:prod` work on the host. `npm run test:coverage` / `npm run test:watch` are host equivalents when the container filesystem allows writes. See `.ai/workflows/development-workflow.md`.

## Adding Tests

1. Apply `.ai/rules/implementation-gate.md` and `.ai/rules/testing-rules.md`. Map every changed journey to a Playwright spec.
2. Extend the existing test file if there is one. Otherwise use the `__tests__/` directory the surrounding code already
   uses, mirroring the source structure: `services/authService.ts` → `__tests__/services/authService.test.ts`.
3. Write the tests with the patterns in `.ai/skills/testing/SKILL.md` (Firebase mocking, providers, TanStack Query).
4. Verify each test detects a real failure. Run the affected tests and the coverage checks in `docs/guides/test-commands.md`.
