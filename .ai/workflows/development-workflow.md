# Development Workflow

## 1. Start Dev Server

```bash
npm start
```

Starts Vite dev server with HMR. Opens at `http://localhost:5173`.

## 2. Make Changes

Apply `.ai/rules/implementation-gate.md` before editing. Follow the module structure in `.ai/rules/module-rules.md`.

## 3. Verify

- Run `npm run lint` — see `.ai/workflows/lint-workflow.md` for common violations
- Run `npm run typecheck:prod` — see `.ai/workflows/build-workflow.md` for build process
- Run relevant tests, Playwright journeys and changed-line coverage per `.ai/workflows/test-workflow.md`.
