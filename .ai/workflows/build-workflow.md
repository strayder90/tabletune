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

Uses `tsc --noEmit` with `tsconfig.json`, which covers the app code and the tests.

## Preview Production Build

```bash
npm run build    # Build first
npm run preview  # Serve the production build locally
```

## CI Sequence

The CI workflow runs package consistency, build and lint, the Docker build target,
full tests, migration and emulator tests, and the duplication checks before deployment.
