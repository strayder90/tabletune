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

## SASS Compile

```bash
npm run build-css      # One-off compile
npm run watch-css      # Watch mode
```

## CI Sequence

1. `npm run lint`
2. `npm run typecheck:prod`
3. `npm test`
4. `npm run build`
