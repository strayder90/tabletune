# Error handling: results

What the error handling of January 2027 changed, how it was tested and measured, and what is open. Starting point: commit `40e69c28`.
How it works: [Error handling](error-handling.md). Codes: [Error catalog](error-catalog.md). Retries: [Error recovery](error-recovery.md).

## Summary

- Every failure now takes one way to the screen: a code, a title that says what wasn't done, a sentence that says what to do, and
  details to copy for support.
- The words of Firebase no longer reach customers. The type check and a lint rule keep it that way.
- A save without an answer is no longer called a failure. Where a second save would make a second entry, the app offers a look instead.
- Two older defects were repaired on the way: a refused deletion that looked like a success, and an approved sign-up that could become declined.
- Nothing was added to the database, the rules, the dependencies or the reads of a page that works.

## Progress

| Phase | | State |
|---|---|---|
| EH-0 | Inventory of 136 places, measurements before | Done |
| EH-1 | Codes, catalog, normalization | Done |
| EH-2 | Dialogs, banners, details, recovery | Done |
| EH-3 | Login, permissions, connection, Firebase | Done |
| EH-4 | Reservations, schedule, tables, events, floor editor | Done |
| EH-5 | The other modules | Done |
| EH-6 | Tests, coverage, security review | Done |
| EH-7 | Speed and pictures | Done |
| EH-8 | Documents, skill, report | Done |

## 1. What was wrong

| Problem | Before | After | Status |
|---|---|---|---|
| Raw Firebase messages | 60 places read `error.message`, and the services put the words of the SDK into it | No place outside the login service and the app's own sentences. ESLint and the types reject new ones | Solved |
| Unknown error | The text of whatever was thrown | `TT-APP-001`: a sentence of our own and a reference | Solved |
| Technical information | Ids, paths and links to an index could be read | A fixed list of 11 lines, closed at first | Solved |
| Different windows | Three windows and five ways to write a message | One window, one banner, one page, one set of details | Solved |
| The same error twice | The floor editor opened two windows, and a refused page got a window on top of its own message | One message for one problem | Solved |
| Unsafe retry | Every save could be pressed again after a timeout | Locked where a second entry would appear | Solved |
| Connection failures | "An unexpected error occurred" | Says that the server can't be reached, and a notice when the page may be out of date | Solved |
| Open results of a save | Called a failure | "We couldn’t confirm that this was saved", and a booking can be looked up | Solved |
| Silent failures | A refused deletion looked like a success. Some lists looked empty | The reason is shown, and the question stays open | Solved |
| Lost input | Some dialogs closed on a failure | Every form and the floor draft stay as they were | Solved |
| No way on | Pages without Retry or a way back | Retry, Go Back or Reload everywhere | Solved |
| Copying | Said "Copied" before the browser had copied | Waits for the browser, and says when it refuses | Solved |

## 2. By module

"Places" are the calls that turn a failure into something people read.

| Module | Places | What is better | Open |
|---|---|---|---|
| Login and guards | 11 | Same answer for a wrong password and an unknown address. A connection problem is not called a wrong password | A lost answer while an account is made can leave a login without a profile |
| Dashboard | 4 | No numbers without data. Notice when the connection is lost | None |
| Reservations | 12 | Codes instead of compared English sentences. A lost booking can be looked up. The next guest starts with an empty form | Saving an edit sends all fields and can undo a colleague's change |
| Schedule | 15 | Same as Reservations | None |
| Floor editor | 25 | The draft survives every failure. One window instead of two | Two people who make a floor the active one at the same moment can leave two active |
| Floor maps | 11 | Says why a floor can't be deleted or imported | None |
| Events | 6 | "May have been deleted" only when that is so | None |
| Guests | 2 | Says that the booking is saved and only the details are not | None |
| Venues | 8 | The same in the first steps and in the list | None |
| Employees | 5 | Says that the email is in use | See Login |
| Permissions | 5 | Names why a role can't be deleted | None |
| Settings | 10 | A lost answer to a new password no longer says "wasn't changed" | None |
| Analytics | 1 | No totals without data | None |
| Administration | 8 | A request that was answered by a colleague says so | None |
| Payments | 1 | The same payment can't be counted twice after a lost answer | None |
| Support | 3 | Says to wait 5 minutes when that is the reason | None |

## 3. Codes

All 40, with their message, category, recovery and whether a retry is safe, are in the [Error catalog](error-catalog.md). `npm run docs:drift`
compares it with the code.

## 4. What is shown where

| Situation | Component | First button | Details |
|---|---|---|---|
| A list or page can't load | `ErrorState`, `PageLoadError`, `FullPageError` | Retry | Yes |
| A save failed | `ErrorBanner` in the form | The form's own button | Yes |
| A new booking without an answer | `ErrorBanner` in the form | Check reservation | Yes |
| The table was taken meanwhile | `ErrorBanner` as a warning | The form's own button | No |
| No access, and the page does not say so | `GlobalErrorModal` | Go to Dashboard | Yes |
| The connection is gone | `ConnectionNotice` | None, it goes away by itself | No |
| The page crashed | `AppErrorBoundary` | Reload | Yes |

## 5. What the details hold

Nothing is logged, stored or sent. What is copied is what is shown.

| Field | Shown | Copied | Logged | Why |
|---|---|---|---|---|
| Code, reference, time | Yes | Yes | No | Find the entry and the occurrence |
| Operation, result, category, cause | Yes | Yes | No | Words from fixed lists |
| Page | Yes | Yes | No | Only known words: an address can hold an id |
| Connection, app version, device | Yes | Yes | No | Repeat the problem. Browser and system only |
| Names, phones, emails, notes | No | No | No | Personal |
| Ids, paths, addresses, links to an index | No | No | No | Lead to data of a customer |
| Words of Firebase, stack, tokens | No | No | No | Can hold all of the above |

## 6. Tests

| Suite | Before | After | Passed | Failed | Skipped |
|---|---|---|---|---|---|
| Unit (no screen) | 2,399 | 2,449 | 2,449 | 0 | 0 |
| Component (one screen or hook) | 4,011 | 4,001 | 4,000, and 1 known defect | 0 | 0 |
| Integration (the whole app at an address) | 339 | 340 | 340 | 0 | 0 |
| Services against the Firestore emulator | 116 | 117 | 116, and 1 known defect | 0 | 0 |
| Firestore rules (suites) | 7 | 7 | 7 | 0 | 0 |
| Playwright | 181 | 199 | 198, and 1 known defect | 0 | 0 |
| Types, lint, CI scripts, migrations, duplicates, dead code, docs drift, AI setup, merged coverage | | | All | 0 | |
| Production build | Passed | Passed | Yes | 0 | |

A "known defect" is a test that expects the right behaviour and is marked as failing until the defect is repaired, see section 11. All of it ran
on this computer. GitHub Actions has not run. There are fewer component tests because the old message helpers and their tests are gone.

The 22 browser scenarios that the work was ordered with are all there, most of them in `e2e/errors.spec.ts`:

| Scenario | File |
|---|---|
| Wrong password, login after it, login without a connection | `errors.spec.ts` |
| Table taken: the guest stays in the form, another time, another table | `errors.spec.ts` |
| Lost answer before and after the save: a look, and never two bookings | `errors.spec.ts` |
| Two people press Create at once, a right is taken away during a save | `same-moment.spec.ts` |
| Dashboard and floors without tonight's event: no table looks free, Retry works | `availability.spec.ts` |
| Connection lost and back, page code that does not arrive | `errors.spec.ts`, `connection.spec.ts` |
| A floor that can't be saved keeps its changes | `errors.spec.ts` |
| A report that fails shows no totals | `errors.spec.ts` |
| Several refusals at once, a refusal the page says nothing about | `errors.spec.ts` |
| Details: keyboard only, copied text, refused copy, 320 px, both themes, nothing personal in them | `errors.spec.ts` |
| The next person on the same device sees nothing of it | `errors.spec.ts` |

## 7. Coverage

| Metric | Before | After | Required | Status |
|---|---|---|---|---|
| Statements | 98.87% | 98.88% | 90% | Met |
| Lines | 99.53% | 99.56% | 90% | Met |
| Functions | 99.17% | 99.19% | 90% | Met |
| Branches | 96.64% | 96.63% | 90% | Met |
| Changed lines, each file | | 90.5% and more | Over 90% | Met |
| Changed lines, all together | | 99% | | |
| `src/utils/errors/` | | 100% of lines and functions | 95% | Met |
| Journeys in Playwright | | 22 of 22 scenarios | 22 | Met |

`npm run check:coverage` measures the changed lines. The lowest file is `ScheduleReservationEditor.tsx` with 19 of 21: the two lines
are a second safeguard, as the form keeps its button disabled in both cases.

## 8. Speed

The same measurement on the same computer before and after, 20 samples each (login and an empty browser cache 5), nothing else running.
Middle values in milliseconds: a phone with a large restaurant, and a computer with the same one. A difference counts from 20% and 35 ms on.

| What | Phone before | After | Computer before | After | Verdict |
|---|---|---|---|---|---|
| Dashboard | 846 | 806 | 243 | 230 | Same |
| Reservations | 860 | 827 | 253 | 242 | Same |
| Schedule | 846 | 813 | 314 | 294 | Same |
| Floor map | 1,024 | 983 | 267 | 253 | Same |
| Analytics | 814 | 776 | 252 | 237 | Same |
| Login | 380 | 356 | 109 | 109 | Same |
| Create a reservation | 497 | 509 | 169 | 161 | Same |
| Change a reservation | 276 | 264 | 145 | 138 | Same |
| **Delete a reservation** | 229 | 266 | 131 | 301 | **Slower, on purpose** |
| Back to the dashboard | 183 | 171 | 41 | 41 | Same |

| | Before | After | Verdict |
|---|---|---|---|
| JavaScript to start the app, compressed | 341 KiB | 341 KiB | Same |
| All JavaScript, compressed | 1,061 KiB | 1,070 KiB | +9 KiB. The build check fails above 1,071 |
| Documents read and from listeners, every page | | | The same everywhere |

**Why a deletion takes longer:** the question used to close at once, before the database had answered. A refused deletion looked like a success
that way. Now it closes when the booking is gone. With a small restaurant the difference is +126 ms on a phone and +104 ms on a computer. The
limit is 500 ms.

**Targets that were missed before and still are:** the large pages on a phone take longer than the wanted 500 ms, and all JavaScript together is over
the wanted 850 KiB. The phone missed 38 of 89 targets before and 37 now, the computer 4 of 101 both times. Only 1 KiB is left until the build
check fails, so the next larger feature has to make room first.

Pages and download were measured again after the last repair. Firestore and load were measured before the last two small ones.

Reports: `.performance/20270101T100525Z-bundle`, `…T100529Z-mobile`, `…T102457Z-desktop`, `…T071310Z-firestore` and `…T071620Z-load`, and `…T030338Z-mobile` from
before. Git ignores that folder. The other three reports from before were made from a copy of the old code and are not kept.

## 9. Security review

A separate review of the finished change found five things. All are repaired, each with a test.

| Found | Weight | Now |
|---|---|---|
| A payment could be written down twice after a lost answer, when the list had refreshed meanwhile | High | It takes the place of the first one |
| The message and the lock of a lost booking stayed in the form for the next guest | Medium | Every opening starts without them |
| A booking could be called "not saved" when only its second attempt had failed | Low | What was sent once stays open until somebody has looked |
| A window could lie over a page that had said the same | Low | No window while the page says that there is no access |
| A lost answer to a new password said "wasn't changed" | Low | Says to try the new one first |

## 10. Pictures

32 pictures of the real app: a taken table, no connection, the open details, a dashboard that failed, a booking without an answer, no access, a
crashed page and the notice offline; each in the light and the dark theme, on a phone and on a computer. They are in
`.playwright/shots/`, which git ignores.

They showed two mistakes that no test had found. Both are repaired:

- When the app started without a connection, the error page turned back into the loading circle after 2 seconds, with the details that
  somebody was reading. The helper that adds the default roles asked for the account again. This is older than the error handling.
- A page that could not load said "Check what was entered".

## 11. What is open

| Risk | Priority | Recommendation | Needs a decision |
|---|---|---|---|
| Saving an edited booking sends every field and can undo what a colleague changed meanwhile | Medium | Send only what was changed | No |
| Two active floors after two people press at the same moment | Low | Change both floors in one transaction | No |
| Double tap is measured with the clock of the device | Low | Use the time of the event | No |
| A login without a profile after a lost answer | Low | Let Administration finish or remove it. Needs a server function | Yes |
| Nobody hears of an error unless the customer reports it | Medium | Count the codes, see the [proposal](error-handling.md#what-is-not-there-a-central-record) | Yes |

The first three are defects 3 to 5 of the [test hardening report](../guides/test-hardening-report.md#g-application-bugs).
