# Project Conventions

## Purpose

This page records the architectural conventions that govern source changes. It is written for developers adding code and for reviewers enforcing module and state boundaries.

## Overview

Feature code is placed in a feature directory under `src/modules/`. Cross-module imports go through barrel files or shared `src/utils/`, `src/hooks/`, and `src/redux/`; importing another module's internals is avoided. Firebase SDK access is confined to `src/firebase/` and `src/services/`.

| Rule | Convention |
|---|---|
| Dependency direction | `pages → components → hooks → services → utils` |
| Server state | TanStack Query only |
| Redux contents | Authentication and selected venue only |
| Query keys | Hierarchical (`['collection', id]`) |
| Imports | Prefer aliases; no file extensions |

## Architecture

Components render pages and call hooks; hooks wrap services and hold query keys; services call Firestore through `db`; utilities are pure helpers. Route guards are composed in `src/modules/routes.tsx`. Persisted Redux slices use `redux-persist` whitelists for auth and venue state.

## Implementation Details

- Functional components are used throughout; classes are reserved for error boundaries.
- Firebase is used in modular SDK style; components never import Firebase SDK or call Firestore directly.
- Zod 4 top-level validators are preferred; custom `@utils/zodResolver` is used by Event and Reservation dialogs while other forms validate manually in `onSubmit`.
- `any` and `object` are avoided as types in app code.
- Mutations invalidate hierarchical query keys; no Firestore documents are stored in Redux.
- Tests are co-located in `__tests__/` directories or as sibling `.test.ts(x)` files.
- `npm run lint && npm run typecheck:prod` runs before commits.

## Source Code References

- `AGENTS.md`
- `src/redux/rootReducer.ts` (`rootReducer`)
- `src/services/errors.ts` (`FirestoreServiceError`)
- `tsconfig.test.json`
- `eslint.config.mjs`

## Dependencies and Relationships

Conventions are grounded in [Naming Conventions](../11-development-guidelines/naming-conventions.md) and [Adding New Features](../11-development-guidelines/adding-new-features.md). State rules are described in [State Management](../../stack/state-management.md). External reference is [Rules](../../../.ai/rules/).

## Important Considerations

- `tsconfig.test.json` is looser than app config; test-only patterns may not compile in app code.
- Some source-internal cross-module imports exist (for example `useOnboardingGate` importing a venues hook directly); they are consistency notes, not build violations.
- Route-level `React.lazy()` is treated as an anti-pattern and is absent.
- Global coverage is enforced at 85% despite the 90% per-artifact project instruction.

## Related Documentation

- [State Management](../../stack/state-management.md)
- [Rules](../../../.ai/rules/)
- [Adding New Features](../11-development-guidelines/adding-new-features.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Module boundaries, state placement, forms, imports, and tests.
> **Verified against:** `src/redux/rootReducer.ts` (`rootReducer`), `AGENTS.md`
> **Not covered / gaps:** Minor cross-module import inconsistencies are noted.
