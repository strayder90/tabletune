---
name: error-handling
description: What can fail, what people read and how they go on. Use for every new or changed service, query, mutation, page, form, dialog, login step, administrative action or deletion, and when somebody reports an error code (TT-…).
---

# Error handling

How it is built: `docs/engineering/error-handling.md`. Every code: `docs/engineering/error-catalog.md`. Which retry is safe:
`docs/engineering/error-recovery.md`.

## Answer these before you write code

| | |
|---|---|
| **What fails?** | 1. What can fail? 2. Which failures belong to the business (a table is taken)? 3. Which are technical? 4. Which are about permissions? |
| **What is known?** | 5. What does the user need to know? 6. Was the work confirmed? 7. Is a retry safe? 8. Could a retry make something twice? |
| **Who shows it?** | 9. Can the user's work be kept? 10. Which component owns the error? 11. Does it need details for support? 12. Could those give away something private? |
| **And then?** | 13. How does support find the problem? 14. How does the user go on? 15. Which test proves it? 16. What does it cost when nothing fails? It should be nothing. |

## The path of an error

```
service   mapToFirestoreServiceError(error, 'Failed to …')     its own refusals: new RefusedError('table/reserved', 'A sentence for people.')
          confirmWrite(write)                                   every plain write; a missing answer becomes "unconfirmed", not "failed"
page      toLoadError(query.error, 'load-events')               → <ErrorState error onRetry />
form      toShownError(error, 'create-event')                   → <ErrorBanner error />
```

1. **Service.** Keep the code, add no words for people. A plain write goes through `confirmWrite`.
2. **New kind of failure?** Add its code to `CODES` in `src/utils/errors/appError.ts`. Only if none fits, add an entry to `catalog.ts` and
   to `docs/engineering/error-catalog.md` (`npm run docs:drift` compares them). A published code never changes its meaning.
3. **New kind of work?** Add it to `OPERATIONS`. The first word decides what an unknown result means: `load-`, `create-`, `delete-`, or any other
   for work that can be repeated without harm.
4. **Show it once, where the work was done.** The window over the app (`GlobalErrorModal`) is only for refusals that no page shows.

| Where | Use |
|---|---|
| A page or panel has no data | `ErrorState`, or `PageLoadError` with the page's header |
| A form, a dialog, an action on a page | `ErrorBanner`, next to what was typed. The dialog stays open |
| A field is not filled in right | The field itself: `new InvalidInputError('…')` or the Zod schema. No code, no details |
| The data on screen may be old | `ConnectionNotice`. It is there already, do nothing |
| Nothing can go on | `ErrorDialog` |

## Rules

- Never show `error.message` of Firebase or of an exception. Only `RefusedError` and `InvalidInputError` carry words for people.
- Never decide by comparing English words. Compare codes, or use `isPermissionDeniedError`, `isConnectionError`, `isUnconfirmedError`.
- Never swallow a failure that matters, and never leave it only in a message that disappears by itself.
- Never draw missing data as an empty list, a zero or a free table.
- Never repeat by itself something that makes a new thing. A new booking without an answer: `useUnconfirmedReservation`.
- Never say "saved" or "not saved" without knowing. The result is `failed`, `unknown` or `partial`.
- Never throw away what somebody typed.
- Never log, and never add a line to `describeError` that could name a person, a record, an address or a link.
- No extra read, listener or write for the sake of errors while nothing fails.

## Tests

- Every new path of an error gets a test that fails without it: the code in a unit test, what people see and how they go on in a component
  test, the whole way in `e2e/errors.spec.ts` or the spec of the page.
- A failure in the browser: change the question on its way, as `failFor` in `e2e/availability.spec.ts` does. Never add a switch to the app.
- Check what is *not* there: no raw text, no second message, no empty list, no second booking.
