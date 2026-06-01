# Development Workflow

## 1. Start Dev Server

```bash
npm start
```

Starts Vite dev server with HMR. Opens at `http://localhost:5173`.

## 2. Make Changes

Follow the module structure in `.ai/skills/architecture/SKILL.md`.

## 3. Verify

- Run `npm run lint` — see `.ai/workflows/lint-workflow.md` for common violations
- Run `npm run typecheck:prod` — see `.ai/workflows/build-workflow.md` for build process
- Run `npm test` — see `.ai/workflows/test-workflow.md` for test structure
