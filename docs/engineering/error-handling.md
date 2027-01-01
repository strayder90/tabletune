# Error handling

One way from a failure to what people read. For support: [Error catalog](error-catalog.md). For retries: [Error recovery](error-recovery.md).
How to add something: `.ai/skills/error-handling/SKILL.md`. What was measured and tested: [Results](error-handling-results.md).

## The way of an error

```
Firebase, the browser, a defect
   │
   ▼
src/services/*                 mapToFirestoreServiceError: keeps the code, not for people
   │                           RefusedError / InvalidInputError: sentences that the app wrote for people
   │                           confirmWrite: no answer to a save = "unconfirmed"
   ▼
TanStack Query / the form
   │
   ▼
src/utils/errors/              toAppError(error, operation) → AppError
   │                           code, title, message, result, may it be repeated, reference, time, page
   ▼
ErrorState · PageLoadError · ErrorBanner · ErrorDialog
   └─ ErrorDetails             closed until somebody asks; "Copy details"
```

| File | What it does |
|---|---|
| `src/services/errors.ts` | The classes and the questions `isPermissionDeniedError`, `isConnectionError`, `isUnconfirmedError` |
| `src/services/timedReads.ts` | 20 seconds for a read or a save |
| `src/services/createDocument.ts` | Adds a document with an id of its own, its times and the time limit |
| `src/utils/errors/appError.ts` | Turns whatever was thrown into an `AppError`. Never throws |
| `src/utils/errors/catalog.ts` | What people read for each code |
| `src/utils/errors/operations.ts` | What the app was doing, and "The event wasn’t saved" |
| `src/utils/errors/describeError.ts` | The lines that support may see |
| `src/utils/react-query/staleReads.ts`, `src/hooks/useConnection.ts` | Whether the page may be out of date |
| `src/hooks/useUnconfirmedReservation.ts` | Looks for a booking whose answer got lost |
| `src/modules/app/hooks/shownErrors.ts` | Which errors a page shows already, so that the window over the app stays away |
| `src/modules/app/hooks/useFormLock.ts` | Locks Save while something new may already be there |

All texts are complete sentences in two files, `catalog.ts` and `operations.ts`, so they can be translated. No logic compares them.

## Codes and references

A **code** such as `TT-RES-001` is stable: it is published, and never changes its meaning. A **reference** such as `7KQ2-M9XA` is made at
random for one occurrence and stays the same as long as the error is shown. It holds nothing about a person or a record and is not stored.

| Letters | Area | Letters | Area |
|---|---|---|---|
| APP | The app itself | TBL | Tables |
| NET | Connection | FLR | Floor maps |
| DB | Database | EVT | Events |
| PERM | Permissions | ORG | Customers of TableTune |
| AUTH | Login | USR | People and their logins |
| RES | Reservations | DEL | Deletions |
| GST | Guests | SUP | Support messages |

## Who shows it

| Situation | Component | Details |
|---|---|---|
| A page or a panel could not load | `ErrorState`, `PageLoadError`, and `FullPageError` for a list page that shows nothing without its venue | Yes |
| A save, a deletion or another action failed | `ErrorBanner` in the form or dialog, or above the list | For errors, and for results that are open |
| People can solve it themselves (a table is taken) | `ErrorBanner` as a warning | No |
| A field is not filled in right | The field | No |
| A read was refused and no page says so | `GlobalErrorModal`, one window for all. Its code is fetched when it is first needed | Yes |
| The page may be out of date | `ConnectionNotice` above the navigation | No |
| A page crashed or its code did not arrive | `AppErrorBoundary` with Reload | Yes |

**When several things go wrong**, this is the order: what has to do with access, an open or half-finished deletion, an open booking, a page that
cannot go on, a list that did not load, a refresh that did not work, the rest. In practice the places keep it: a dialog lies over the
page, the page's own error stands in for the window over the app, and the connection notice is never above a dialog. Five refused questions open one
window, and none while the page itself says that there is no access.

**After a logout** or a change of the person nothing stays: the query cache is emptied, and the window belongs to the person it was opened for.

## The details

Closed at first. `describeError` names each line, and there is no other way in:

| Line | Example | Why |
|---|---|---|
| Error code | TT-NET-003 | Finds the entry in the catalog |
| Reference | 7KQ2-M9XA | Ties a screenshot to a copied text |
| Operation | Create reservation | What was pressed |
| Result | Not confirmed | Whether something may have been changed |
| Category | Connection | |
| Cause | unconfirmed | One of the codes in `CODES`, never a text from outside |
| Time | 04 May 2030, 20:30:05 CEST | |
| Page | Operations / reservations / edit | Only words from a fixed list: an address can hold an id |
| Connection | Online | |
| App version | 1.4.0 | |
| Device | Chrome on Android | |

**Never in it:** names, phone numbers, email addresses, ids of any record, addresses with their search part, paths of the database, links to an
index, tokens, the words of Firebase and the stack. Nothing is logged, sent or stored.

## Add something

1. Find a code in `CODES`. If the failure is new there, add it. If no entry of the catalog fits, add one and describe it in
   `error-catalog.md`. `npm run docs:drift` compares both.
2. Name the work in `OPERATIONS`. `load-`, `create-` and `delete-` at the front have a meaning, see
   [Error recovery](error-recovery.md).
3. Show it with one of the components above. They take an `AppError`, and not an `Error`, so a raw message does not pass the type check. ESLint
   rejects `error={failure.message}`.
4. Test it, as the skill says.

## Find the cause of a report

The steps are at the top of the [catalog](error-catalog.md). Two things help beyond it: "Operation" and "Page" lead to the component, and "Cause"
to the line in `CODES`. Repeat it in the local app with the same role; the stack is in the console of your own browser.

## What is not there: a central record

Nobody at TableTune hears of an error unless the customer reports it. Firebase Performance Monitoring is switched on for
[speed](../performance/real-users.md) only. It counts how long something took and is not a list of errors, and it must not be read as one.

**Proposal, not built; needs a decision.**

| | |
|---|---|
| **How** | `toAppError` is the one place that every error passes. It would hand the code, operation, result, cause, page and app version to one reporter |
| **Where to** | *A:* an event in Google Analytics for Firebase: counts per code and version, no single cases. *B:* an error service such as Sentry, in an EU region: single cases with a stack. *C:* a collection in Firestore: no new service, but every error costs a write, fails exactly when the database does, and needs rules against abuse |
| **Privacy** | Only the lines of "The details". No user id. A stack (B) must have its addresses removed first. Needs a line in the privacy policy, for B also a contract for data processing |
| **Use** | Shows a new defect within minutes after a deploy, and how many customers it meets |
| **One case** | The reference would be sent along, so a screenshot of a customer finds its entry |
| **Cost** | A: free. B: a free plan or a monthly price, to be checked when it is decided. C: one write for each error |
| **Speed** | Loaded after the start and only sent when something fails. B adds to the download, which has to stay within its limit |
| **Kept for** | 90 days are enough |
| **Who sees it** | The team of TableTune only |
| **Recommendation** | Start with A if the numbers are enough, take B once customers report errors that cannot be repeated. Not C |
