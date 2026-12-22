# Add a New Module

> Workflow for creating a new feature module.
> See `.ai/rules/module-rules.md` for the standard module directory structure and dependency rules.

## Order of Operations

1. **Agree the scope** with the user. Branches and commits are theirs.
2. **Types** — Define interfaces in `types.ts` (named exports only).
3. **Services** (if Firestore) — Create the service in `src/services/`, not in the module. Only services import the Firebase SDK.
4. **Forms** (if form needed) — Zod schema + React Hook Form hook in `forms/`.
5. **Hooks** — Query hooks in `src/hooks/`, module logic in the module's `hooks/`. For Firestore data, use TanStack Query patterns from `.ai/skills/data-firestore/SKILL.md` (not Redux thunks).
6. **Components + Pages** — Presentational in `components/`, containers in `pages/`.
7. **Routes** — Register route objects in `@modules/routes.tsx`.
8. **Redux** (if new UI state) — Slice in `@redux/<feature>/`, register in rootReducer.
9. **Tests** — Create `__tests__/` mirroring source structure. Follow patterns in `.ai/skills/testing/SKILL.md`.

## Verification

```bash
npm run lint && npm run typecheck:prod && npm test
```
