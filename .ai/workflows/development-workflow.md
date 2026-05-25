# Development Workflow

## 1. Start Dev Server

```bash
npm start
```

Starts Vite dev server with HMR. Opens at `http://localhost:5173`.

## 2. Make Changes

- Follow module structure: place code inside the correct module directory.
- Use path aliases (`@modules/`, `@redux/`, `@utils/`, `@assets/`) — never relative imports.
- Add tests alongside in the module's `__tests__/` directory.
- Run lint and typecheck before committing.

## 3. Verify

```bash
npm run lint              # No warnings allowed (max-warnings 0)
npm run typecheck:prod    # tsc --noEmit
npm test                  # Run all tests
```

## 4. Commit

```bash
git add <files>
git commit -m "type: description"
```

No `console.log`, `debugger`, or `@ts-ignore` in committed code.
