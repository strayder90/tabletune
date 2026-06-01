# Add a New Module

> Workflow for creating a new feature module.
> See `.ai/skills/architecture/SKILL.md` for the standard module directory structure and dependency rules.

## Order of Operations

1. **Branch** — Create a feature branch from `main` (`git checkout -b feat/<feature-name>`).
2. **Types** — Define interfaces in `types.ts` (named exports only).
3. **Services** (if Firebase) — Create service in `services/` (import Firebase SDK here only).
4. **Forms** (if form needed) — Zod schema + React Hook Form hook in `forms/`.
5. **Hooks** — Business logic in `hooks/`. For Firestore data, use TanStack Query patterns from `.ai/skills/tanstack-query/SKILL.md` (not Redux thunks).
6. **Components + Pages** — Presentational in `components/`, containers in `pages/`.
7. **Routes** — Register route objects in `@modules/routes.tsx`.
8. **Redux** (if new UI state) — Slice in `@redux/<feature>/`, register in rootReducer.
9. **Tests** — Create `__tests__/` mirroring source structure. Follow patterns in `.ai/skills/testing/SKILL.md`.

## Verification

```bash
npm run lint && npm run typecheck:prod && npm test
```
