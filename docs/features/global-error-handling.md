# Feature: Global Error Handling

The window over the whole app when something is refused. Everything else about errors, such as codes, details, retries and the parts to
use, is in [Error handling](../engineering/error-handling.md).

## When it opens

`GlobalErrorModal` is mounted once in `src/App.tsx`. `usePermissionDeniedNotification` listens to the query cache. When a read is refused
(`permission-denied`, with or without `firestore/` in front) and no page has shown it within 0.1 seconds, the window opens:
"You don’t have access", with details for support and "Go to Dashboard" as the only way on.

| Situation | Result |
|---|---|
| Several reads are refused together | One window |
| The page or the form shows the same refusal (`useShowsError`) | No window, also not later on another page |
| The query has `meta: {showsRefusalItself: true}` | No window: a part of a page must not block the rest |
| The account is turned off, deleted or not approved | No window: that page explains it, and has the Log Out button |
| Another error, such as a lost connection | No window: the page shows it |
| A refusal from before, still in the cache | Nothing until the read fails again |
| Somebody else logs in | It is gone |

Escape and a click beside it do not close it: the page behind has nothing to show.

## Tests

`GlobalErrorModal.test.tsx`, `usePermissionDeniedNotification.test.tsx`, `e2e/errors.spec.ts` (five refusals, one window) and
`e2e/availability.spec.ts`.
