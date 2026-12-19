# Build Workflow

## Typecheck + Build

```bash
npm run build
```

Runs `tsc -b` first (typecheck), then `vite build` (production bundle).

## Typecheck Only

```bash
npm run typecheck:prod
```

Uses `tsc --noEmit` with the production tsconfig (excludes test files).

## Preview Production Build

```bash
npm run build    # Build first
npm run preview  # Serve the production build locally
```

## SASS

Vite compiles the styles imported by `src/main.tsx` and updates them during development.
Use `npm start` for hot reload and `npm run build` for the production bundle.

## CI Sequence

The CI workflow runs package consistency, build and lint, the Docker build target,
full tests, migration and emulator tests, and the duplication checks before deployment.
