# Lint Workflow

## Run Linter

```bash
npm run lint
```

Exits with non-zero on any warning (max-warnings 0).

## Auto-Fix

```bash
npm run lint-fix
```

## Common Violations to Watch For

- `React.FC` usage — use function declarations instead.
- Relative imports — use path aliases.
- File extensions in imports — omit `.ts`, `.tsx`.
- `console.log` or `debugger` — remove before committing.
- `@ts-ignore` — use `@ts-expect-error` with a comment instead.
- `any` type — use `unknown`.
- Unused variables — prefix with `_` if intentional.
