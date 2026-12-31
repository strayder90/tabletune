# Phase 9.1: hardening after the start got faster

**Status: finished** on 2026-12-31, started from `331cdc55`. All numbers and the answers to the questions of the brief are in the [final report](phase-9.1-report.md).

| Stage | State |
|---|---|
| A. Review and fresh baseline | Done: phone run `20261231T075444Z-mobile` (S, M, L, XL, no errors). It repeats Phase 9 within 2% |
| B. Dashboard never shows a table as free without knowing | Done, with unit tests and `e2e/availability.spec.ts`. Its tests fail on the old code |
| C. Event list that does not grow with the years | Done, with unit tests, `currentEvents.emulator.test.ts` and a browser test. Growth is measured (see below) |
| D. What the start loads for each page | Done: measured, and left as it is (see below) |
| E. Slow connections | Done: `npm run perf:slow`, `e2e/slow-start.spec.ts` and unit tests |
| F. Realistic benchmark data | In the repository: `performance/realistic.ts`, `PERF_FIXTURE_PROFILE=realistic` |
| G. Fewer people read on Reservations | Done: 11 documents instead of 54 |
| H. Listeners, processor time, cold start | Done: one improvement kept, one rejected (see below) |
| I. All checks and coverage | Done on this computer, see [Checks](#checks). GitHub Actions has not run |
| J. Before and after | Done: phone in all sizes, computer in L, everyday actions. It found one slowdown, [repaired](#the-booking-form-slower-and-repaired) |
| K. Documentation and report | Done |

Rules for measuring: `src/`, `e2e/` and `performance/` are shared with the benchmark container. Change `src/` only after the app of a run has been
built (the first `==` line), and `e2e/` and `performance/` only after the run has ended. Run nothing else meanwhile.

## What the start loads for each page

Everything here is asked for by `startSession.ts` before the page is on the screen, and only at a venue that the signed-in person may work in.
Every page also needs the profile, the venues and, for the team, the role.

| Page | Current events | Floor and tables | Used by the page |
|---|---|---|---|
| Dashboard | Yes | Yes | Both |
| Schedule, restaurant floor | Yes | Yes | Both |
| Reservations | Yes | No | Events decide which half shows. The tables come from a list of the whole venue |
| Venue selection, welcome | Yes | No | Not itself. The dashboard comes next and finds the events there |
| Events, event floor, tables, analytics | Yes | No | No: these pages have their own list with all events, or one event |
| Staff, roles, settings, floor maps, floor editor, guests, administration | Yes | No | No |

**The events stay on every page.** A version that asks for them only in the first four rows was measured against this one (phone, large
venue, realistic data, 12 rounds each): it saves one listener and 1 to 4 small documents, and no time.

| Page | Everywhere | Only where shown |
|---|---|---|
| Events | 434 ms | 427 ms |
| Staff | 502 ms | 466 ms |
| Settings | 327 ms | 336 ms |
| Tables | 354 ms | 362 ms |

The differences go both ways and are below the 35 ms that count as noise here. What it would cost: a list of paths that somebody has to keep right, and
an extra wait for whoever goes from one of these pages to the dashboard. The listener ends by itself after a minute.

## A fault that the new tests found

When tonight's event could not be loaded, the dashboard of a restaurant showed its spinner for as long as it was open and asked the database about twice a
second. The page drew the restaurant half in one place while loading and in another afterwards. On a failure it was taken down and built again, building it asked
again, and asking put the page back into loading. This was in the app before Phase 9.1. The restaurant half now has one place, says what is missing and
waits for Retry. `e2e/availability.spec.ts` counts the questions, so it cannot come back unnoticed.

## Old events no longer slow anything down

Nobody closes an event that is over: it stays `confirmed`. The old list asked for all confirmed and cancelled events of the venue, so it grew every week.
The new one asks for events that started in the last three days or start later.

Phone, large venue, old data profile, 12 rounds for each number (8 with cancelled events), old and new code in turn in the same browser. Middle value in ms:

| Old events | Dashboard | Reservations | Schedule | Floor | Live documents on the dashboard |
|---|---|---|---|---|---|
| 0 | 693 → 672 | 672 → 659 | 653 → 662 | 826 → 792 | 411 → 411 |
| 100 | 788 → 702 | 789 → 678 | 755 → 662 | 912 → 828 | 511 → 411 |
| 500 | 1,398 → 701 | 1,153 → 671 | 1,383 → 682 | 1,517 → 830 | 911 → 411 |
| 1,000 | 2,136 → 723 | 1,678 → 703 | 2,153 → 693 | 2,302 → 843 | 1,411 → 411 |
| 1,000 cancelled | 1,226 → 697 | 1,172 → 701 | 1,124 → 662 | 1,261 → 845 | 1,411 → 411 |

A venue with two events a week has 100 after a year, 500 after five and 1,000 after ten. The benchmark of the earlier phases could not show this, because its old
events are all `completed`.

- **No event gets lost.** Three days cover an event that runs through the night, guests who still have its tables after it, and every time zone. Older events
  that a link or a booking names are read one by one.
- **The limit is fixed when the page starts to listen.** It does not move while the page is open, so nothing listens anew every minute. An app that stays
  open for weeks keeps a few more events than it needs.
- **It uses an index that is in `firestore.indexes.json`** (`organizationId`, `startDate`). Whether the live project has it was not checked. While it is
  missing the app falls back to all events of the organization.
- **It covers all venues of the organization.** One by venue would need a new index. The events of other venues that come along are a few small documents.

## What each page listens to

Large venue, realistic data, owner, new code. "Other" is the profile, the venues and the organization, about 8 KiB, and the check of the default roles two seconds after
everything is there: 15 documents, 13 KiB, for owners and managers only.

| Page | Bookings | Tables | Floor plan | Events | People | All together | Before |
|---|---|---|---|---|---|---|---|
| Dashboard | 310, 396 KiB | 98, 78 KiB | 1, 19 KiB | 3, 3 KiB | | 524 KiB | 536 KiB |
| Reservations | 300, 384 KiB | 98, 78 KiB | 1, 19 KiB | 3, 3 KiB | 7, 8 KiB | 519 KiB | 575 KiB |
| Schedule | 300, 384 KiB | 98, 78 KiB | 1, 19 KiB | 3, 3 KiB | | 511 KiB | 521 KiB |
| Restaurant floor | 310, 396 KiB | 98, 79 KiB | 1, 19 KiB | 3, 3 KiB | | 525 KiB | 534 KiB |
| Events, tables | | | 1, 19 KiB | 21, 19 KiB | | 60 KiB | 69 KiB |
| Floor maps | | 98, 78 KiB | 1, 19 KiB | 3, 3 KiB | 50, 53 KiB | 177 KiB | 187 KiB |
| Analytics | 100, 112 KiB | | | 21, 19 KiB | 50, 53 KiB | 209 KiB | 219 KiB |
| Staff | | | | 3, 3 KiB | 50, 53 KiB | 87 KiB | 97 KiB |
| Settings | | | | 3, 3 KiB | | 31 KiB | 41 KiB |

- **Nothing is listened to twice**, and only analytics and the lists of all events grow with the history.
- **Three quarters of the operational pages are the bookings of today.** They have to be live, because they decide which tables are free. The dashboard and the floor also read
  yesterday's, for guests who are still there after midnight. Leaving out those that are over would need a new index.
- A booking takes 1.3 KiB on the wire, mostly because the emulator sends JSON with a name and a type for every field.

## Slow connections

`npm run perf:slow` does on a phone what people do while a page loads, and looks at what they see in the end. It fails when that is a loader that never
stops. Realistic data, new code, run `20261231T094659Z-slow`:

| What somebody does | L, slow 4G | L, half of that | XL, slow 4G | XL, half of that |
|---|---|---|---|---|
| Only waits | 5 s | 11 s | 12 s | 23 s |
| Goes to the reservations while the dashboard loads | 8 s | 18 s | 20 s | Error with Retry |
| Goes there and back twice | 9 s | 12 s | 14 s | Error with Retry |
| Reloads the floor after five seconds | 9 s | 18 s | 16 s | Error with Retry |
| Loses the connection for eight seconds | 14 s | 20 s | 22 s | 30 s |

No loader was endless in any of the 20. The old code did the same in the 15 that were compared, except for one: going to the reservations of XL on slow 4G ended in
an error, and a tap on Retry took another 45 seconds. That was one try each, so it is a hint and no proof.

**Why tapping on costs so much.** All questions of a browser to Firestore share one connection. Together with every new question the server says how much of the
running answer is still on its way. When it is less than 37,500 bytes and the browser still misses a part six seconds later, the Firebase library takes the
connection for dead and starts the answer again. **The emulator always says 7 bytes**, also when 800,000 were still to come (`.performance/phase-9.1-emulator-bytes.log`,
kept on this computer only). So on the emulator every tap during a large answer starts it again. Whether the real Firestore reports the true number
is NOT YET VERIFIED. Nothing in the app was changed for it, because a repair for the emulator could make the real thing slower.

What protects the user in each case, and which test keeps it:

| Case | What happens | Test |
|---|---|---|
| Tapping on before the bookings are there | A loader, never an empty list, then all bookings. No question is asked twice | `slow-start` |
| First visit over slow 4G, empty cache, menu opened | The page comes, and the default roles follow | `slow-start` |
| Another venue, or logging out, while bookings load | Nothing of the first venue or person appears | `slow-start`, `startSession.test.tsx` |
| Opened without a connection | An error with Retry, and it works without a reload once the connection is back | `slow-start`, `connection` |
| Listening is refused, or an index is missing | A plain read, and listening again every 30 seconds | `liveQuery.test.ts`, the service tests |
| The listener says nothing for 5 seconds | A plain read as well. Whichever is newer counts | `liveQuery.test.ts` |
| Something keeps loading or failing | The default roles still come: only loading holds them back, not a failure | `RoleSeedBootstrap.test.tsx` |

A page waits 5 seconds for the listener and 20 for the plain read. After about 25 seconds without an answer it says so and offers Retry.

## Where the time of a first visit goes

Dashboard of the large venue, realistic data, a phone with a processor four times slower than this computer, middle value of 7. Milliseconds from the tap:

| | Empty cache, fast line | Empty cache, slow 4G | Files in the cache, slow 4G |
|---|---|---|---|
| The page itself (HTML) is there | 23 | 175 | 174 |
| Something is on the screen | 52 | 196 | 200 |
| Font, 42 KiB | 56 | 2,012 | 348 |
| Firebase confirms the login | 159 | 2,352 | 467 |
| Profile and venues are read | 251 | 2,967 | 1,046 |
| Bookings, events and floor plan are there | 507 | 6,774 | 3,615 |
| Tables are there | 596 | 7,381 | 4,171 |
| **The page is complete** | **823** | **7,597** | **4,365** |
| Code, compressed | 437 KiB | 658 KiB | |
| Data | 563 KiB | 517 KiB | 523 KiB |
| React, long tasks over 50 ms | 150, 156 | 136, 136 | 144, 123 |

Slow 4G moves 200 KiB a second. The code of the start and the data together are about 950 KiB, so nothing below 5 seconds is possible there without
sending less. The emulator does not compress its answers, the real Firestore does, so customers should be faster. That is NOT YET VERIFIED.

### Kept: the code of other pages waits for the data

On slow 4G the app fetched 658 KiB of code, but the dashboard needs 437. The rest was for the pages behind the bottom bar: it started two seconds after the
login, in the middle of the bookings, and took part of the line. It now starts once nothing has been loading for two seconds, and pauses when a page loads
something.

| First visit, slow 4G, empty cache | Before | Now |
|---|---|---|
| Code fetched before the page is complete | 658 KiB | 437 KiB |
| Page complete | 7.8 s | 6.3 s |

On a fast line nothing changes: the page is complete long before those two seconds. `e2e/slow-start.spec.ts` keeps it, and fails on the old code.

### Rejected: all tables of the venue at once

The tables are asked for only when the floor plan is known. A version asked for all tables of the venue beside the plan, 14 rounds each:

| Page | One after the other | Side by side |
|---|---|---|
| Dashboard | 630 | 616 |
| Reservations | 652 | 648 |
| Schedule | 620 | 603 |
| Restaurant floor | 780 | 729 |
| Dashboard, empty cache | 842 | 797 |

That is 4 to 51 ms, 1 to 7%, under the 20% that count here. The page had to work longer in one go (longest task of the dashboard 109 → 145 ms), and a
venue with several floor plans would listen to the tables of all of them. NO MEASURABLE BENEFIT for that price.

### Processor time

Five recordings per page. Of about 1,250 ms on the slowed-down phone the browser itself takes 630 to 730 (reading files, layout, painting), Firestore about 140,
styles 65 to 140, React 60 to 85, Konva 50 on the floor. The most expensive functions of the app are measuring the size of the floor preview (22 ms), clock times in the time zone of the venue
(9 ms) and the name of the weekday (5 ms). None is worth a change. This confirms Phase 9: less work for the processor now means fewer or smaller documents.

### Realistic goals

| Situation | Now, large venue | Realistic goal |
|---|---|---|
| Tap from page to page | under 0.3 s | keep |
| Opening a page, files on the phone | 0.6 to 0.8 s | 0.5 to 0.7 s |
| First visit, good line | 0.8 to 1 s | 0.8 s |
| First visit, slow 4G | 6 to 8 s | 5 s |

## Before and after, in turn

A phone, large venue. "Before" is `331cdc55`, "now" is the finished code. Old and new in turn in the same browser, 20 rounds, middle value in ms:

| Page | Old data, before | Old data, now | Realistic data, before | Realistic data, now |
|---|---|---|---|---|
| Dashboard | 691 | 695 | 635 | 642 |
| Reservations | 708 | 674 | 665 | 661 |
| Schedule | 669 | 669 | 637 | 622 |
| Restaurant floor | 798 | 805 | 739 | 729 |
| Analytics | 583 | 581 | 595 | 588 |
| Events | 425 | 423 | 409 | 406 |
| Tables | 346 | 346 | 347 | 346 |
| Staff | 428 | 423 | 454 | 449 |
| Settings | 322 | 319 | 321 | 324 |

**Ordinary pages are as fast as before, not faster.** All differences are noise. The realistic data opens the four big pages about 15 to 70 ms sooner, with the old code
as well: that is the data, not the app.

| Situation | Rounds | Before | Now |
|---|---|---|---|
| First visit, slow 4G, realistic data | 9 | 7,763 | 6,311 |
| First visit, slow 4G, old data | 9 | 7,891 | 6,490 |
| First visit, good line, realistic and old data | 9 | 814, 861 | 815, 890 |
| Dashboard with 1,000 old events | 8 | 2,118 | 685 |
| Reservations with 1,000 old events | 8 | 1,659 | 676 |
| Schedule with 1,000 old events | 8 | 2,108 | 724 |
| Restaurant floor with 1,000 old events | 8 | 2,277 | 813 |
| Hostess: dashboard, reservations, schedule, floor | 12 | 664, 684, 647, 754 | 622, 653, 626, 756 |

Documents read once for Reservations: 54 → 4 with the old data, 54 → 11 with the realistic one.

## Two gaps that the review found

- **A table of day-to-day guests could look free on the event floor**, its tables page and the two pages that assign a table: when the venues could not be read, or when somebody had
  another venue chosen and came back to the event. Saving was still refused. These pages now go by the venue of the event and show no floor before it is known.
- **A link to an event of somebody else** left the Reservations page on an error that Retry could not solve. It now opens without that event.

Both have a test in `e2e/availability.spec.ts` that fails without the repair.

A page of an event now shows its forms and details only once the bookings are known. Before, they could open a moment earlier over a floor that was not complete.

## Checks

On this computer, on 2026-12-31, with the finished code:

| Check | Result |
|---|---|
| Types, lint, copied code, unused code, docs, AI setup | Pass |
| Unit tests | 5,849 pass |
| Emulator tests, rules, migrations | 96 pass, all rule suites pass, pass |
| Browser tests | 135 pass |
| Coverage with the emulator tests | Statements 95.1%, branches 91.6%, functions 94.5%, lines 96.4% |
| Changed lines | Every file above 90%, the lowest 94% |
| `test:ci:scripts` | 37 pass, 1 fails: `download-size.test.mjs` does not run on the old Node version of this computer |

## The booking form, slower and repaired

The final measurement showed that the form opened later on a phone, right after a page load: 134 → 182 ms in L, and the same in S and M. Reservations no longer reads the whole
team, so the form asked for it while it was opening, and the answer drew it a second time. **A short test did not show it, because it left the page open between two rounds.** Only
the first opening after a page load is affected.

`useHasAppeared` now lets the form ask once it is on the screen. Old code, pushed version and repaired version in turn, 20 rounds: 234, 277, 236 ms.
Two unit tests and one browser test in `e2e/reservations.spec.ts` keep the order and the full team list.

## What is still open

Nothing in the code. What only the live project can answer is in [the final report](phase-9.1-report.md#18-what-remains).
