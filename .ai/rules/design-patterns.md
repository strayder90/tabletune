# Clean code and design patterns

How to keep the codebase small, readable and easy to change. The short version is in `CLAUDE.md` under "Clean code"; this
file adds the reasoning and the examples to copy. When this file and the code disagree, the code wins: fix this file.

## Reuse first

Before writing a function, hook or component, search for one that already does the job:

| You need | Look in |
|---|---|
| A calculation or a rule | `src/utils/`, then the feature's `utils/` |
| Data from Firestore | `src/hooks/*.hooks.ts` and `src/services/` |
| A page frame, dialog, form part, table, card or banner | `src/modules/app/components/` |
| A colour or spacing | `src/utils/mui/theme.ts`, `src/utils/layout/constants` |

Then decide:

- **A rule has one home from the first use.** If two places work out the same date, status, permission or price, they will
  disagree one day. The Reservations page once worked out "today" by itself and moved to the next day while the restaurant
  was still open; now every page calls `getCurrentWorkDate()`.
- **Layout and glue code** move to a shared function or component on the second real use, not before.
- **Two blocks that only look alike** and change for different reasons stay apart. Joining them behind flags is worse than
  the repetition.
- Put the shared part at the lowest level that all users can import: the feature's `utils/` or `components/`, then
  `src/utils`, `src/hooks` or `modules/app`. See `.ai/rules/module-rules.md` for what may import what.

## SOLID, as used here

| Principle | In this codebase |
|---|---|
| Single responsibility | A page arranges, a component shows, a hook coordinates, a service talks to Firestore, a util calculates. If you need "and" to describe a unit, split it. |
| Open/closed | Extend with props, children or a new entry in a list (`DataTable` columns), not with another `if` inside a shared part. |
| Liskov substitution | A variant keeps the promises of the original: a banner built on `AppBanner` takes the same messages and closes the same way. |
| Interface segregation | Pass only what is used. `getCurrentWorkDate` asks for the time zone and opening hours, not a whole venue. |
| Dependency inversion | Components depend on hooks, hooks on services. Only `src/services` knows Firebase, so tests replace one layer at a time. |

## Splitting code

Split when a component nears 300 lines, when a function no longer fits on a screen, when a part has its own state, or when a
name for the part comes to mind easily. Keep it together when the pieces would only make sense side by side.

- Move calculations out of components into pure functions; they are the easiest thing to test.
- Move state and effects that belong together into a hook.
- Prefer early returns to nested conditions, and a named constant to a bare number.

## Patterns that fit here

Use a pattern because the problem has that shape. These are in use; copy them before inventing another:

| Pattern | Use it for | Example |
|---|---|---|
| Composition | Shared frames with different contents | `FormDialog` + `FormSection` + `FormField`; `PageShell` + `PageHeader` |
| Wrapper component | A check that several parts share | `VenueAccessGate`, used by `DashboardGuard` and `OnboardingGuard` |
| Facade | Hiding an SDK behind app types | `src/services/*`, `services/formattedReads.ts` |
| Decorator | Adding behaviour without changing callers | `services/timedReads.ts` adds a time limit to Firestore reads |
| Strategy | Choosing behaviour by configuration | `DataTable` columns with their own `render`; Zod schemas |
| Command | Actions that can be undone | `useFloorEditorHistory` |
| Observer | One listener, many readers | `AuthStateBootstrap` for login, TanStack Query for data |
| Factory | Building the same object in several places | `createPermissionGate` in tests |

There is no class hierarchy and no service locator. Compose functions and components instead of inheriting.

## Errors

```
service  → throws FirestoreServiceError (mapToFirestoreServiceError)
hook     → exposes error and refetch from TanStack Query
component → ErrorBanner or PageLoadError with Retry
```

Login and logout are the exception: they go through a thunk and `authService`. Never swallow an error, and never leave a
spinner without an end: every wait succeeds, fails or times out.

## Avoid

- A near copy of an existing function "for now".
- Shared components that collect flags until nobody knows which combinations work.
- An abstraction, option or parameter with one user and no second in sight.
- Module internals imported from another module without a line in `module-rules.md`.
- Repeated raw strings for statuses, query keys or routes; use the typed constant.
- Code left behind "just in case". Git remembers it.

## Check your work

```bash
docker exec -w /usr/src/app tabletune-local-app-1 npx fallow dupes      # repeated blocks
docker exec -w /usr/src/app tabletune-local-app-1 npx fallow dead-code  # unused files, exports, dependencies
```

Clean up what your change added; report older findings instead of removing them. "Unused export" may still be used inside
its own file, so check before deleting. Leave the migration scripts in `scripts/` alone unless the task is about them: they
change real data and most have no tests.
