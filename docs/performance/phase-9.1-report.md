# Phase 9.1: final report

How each thing was found and tried is in [Phase 9.1](phase-9.1-results.md). This page is the summary with all tables. Local emulators on one computer: **a
comparison, not a proof for production.** NOT MEASURED means that there is no number, and none was guessed.

## Summary

- **Ordinary pages are as fast as before**, on phones and computers and in every size. The goal of 500 ms for the main pages of a large restaurant is still missed.
- **Years of old events no longer slow the app down.** The dashboard with 1,000 of them: 2.1 s → 0.7 s.
- **A first visit on slow 4G is about 20% faster**: 8.2 → 6.6 s for a large restaurant, 16.3 → 12.7 s for a very large one.
- **A table no longer looks free** while an event, its bookings or its venue is unknown, and the dashboard no longer loads forever when the events cannot be read.
- **The final measurement found a slowdown that Phase 9.1 itself had caused:** right after a page load the booking form opened 45 ms later on a phone. It is repaired.

| Run | What | Code |
|---|---|---|
| `20261231T075444Z-mobile` | Phone, S, M, L, XL | Before, `331cdc55` |
| `20261231T203140Z-mobile` | Phone, S, M, L, XL | `a23f25a7`, before the repair of the form. S, M and XL below |
| `20261231T213524Z-mobile` | Phone, L | Final. L below |
| `20261231T210437Z-mobile`, `20261231T211436Z-mobile` | Phone, M, one after the other, to confirm the slower form | Before, `a23f25a7` |
| `20261231T201718Z-desktop`, `20261231T202442Z-desktop` | Computer, L | Before, `a23f25a7` |
| `20261231T094659Z-slow` | Slow connections, L and XL | Phase 9.1 |
| `20261231T103335Z-bundle` | Download | Phase 9.1 |

20 samples for each page and action, 5 for login and first visits, 5 for XL pages and 3 for its first visits. Faster or slower needs 20% and 35 ms. Green is under 500 ms, yellow under
800, orange up to 1,200, red above.

## 1. Findings

| Finding | Confirmed | Fixed | Tests | Result |
|---|---|---|---|---|
| Dashboard availability | Yes, a defect | Yes | `availability.spec.ts`, unit tests | IMPLEMENTED AND VERIFIED |
| Historical event growth | Yes, a defect | Yes | `currentEvents.emulator.test.ts`, unit and browser tests | IMPLEMENTED AND VERIFIED |
| Unnecessary route preloading | Yes, 1 to 4 small documents | No, it costs no time | | NO MEASURABLE BENEFIT |
| Slow connection recovery | No endless loader found. The restart of large answers comes from the emulator | Not needed; protected by tests | `slow-start.spec.ts`, `perf:slow` | NOT REPRODUCED; against real Firestore NOT YET VERIFIED |
| Unrealistic fixtures | Yes | Yes, as a second data set | `realistic.test.ts` | IMPLEMENTED AND VERIFIED |
| Employee directory reads | Yes, the whole team was read | Yes | `reservations.spec.ts`, unit tests | IMPLEMENTED AND VERIFIED |
| Listener document volume | Measured: all needed | Old events only | | Less needs a new index: REQUIRES SEPARATE ARCHITECTURAL CHANGE |
| Application startup CPU | Measured: nothing of the app stands out | The code of other pages waits for the data | `slow-start.spec.ts` | IMPLEMENTED AND VERIFIED on slow lines, NO MEASURABLE BENEFIT on fast ones |

## 2. Phone, large restaurant (middle value, ms)

| Page | Before | After | Saved ms | Change | Verdict |
|---|---|---|---|---|---|
| Dashboard | 797 | 834 | -37 | +5% | Same, orange |
| Reservations | 836 | 844 | -8 | +1% | Same, orange |
| Schedule | 789 | 822 | -33 | +4% | Same, orange |
| Floor map | 957 | 1,012 | -56 | +6% | Same, orange |
| Analytics | 748 | 783 | -35 | +5% | Same, yellow |
| Events | 521 | 548 | -27 | +5% | Same, yellow |
| Staff | 509 | 537 | -28 | +6% | Same, yellow |
| Tables | 393 | 416 | -23 | +6% | Same, green |
| Settings | 366 | 388 | -22 | +6% | Same, green |

**The last run was slower as a whole, not the app.** It came right after all the tests, and nearly everything in it took about 5% longer, pages without any change included. The run
before it, `20261231T203140Z-mobile`, was within 1% of the old code on eight of these nine pages and 4% faster on Reservations. Old and new in turn show the same, see [12](#12-old-and-realistic-data-phone-l-middle-value-ms).

## 3. Phone, large restaurant (p95, ms)

| Page | Before p95 | After p95 | Change | Verdict |
|---|---|---|---|---|
| Dashboard | 821 | 864 | +5% | Same, orange |
| Reservations | 854 | 872 | +2% | Same, orange |
| Schedule | 854 | 851 | -0% | Same, orange |
| Floor map | 1,002 | 1,052 | +5% | Same, orange |
| Analytics | 817 | 806 | -1% | Same, orange |
| Events | 552 | 580 | +5% | Same, yellow |
| Staff | 544 | 566 | +4% | Same, yellow |
| Tables | 415 | 432 | +4% | Same, green |
| Settings | 387 | 407 | +5% | Same, green |

## 4. All sizes on a phone (middle value, ms)

| Page | S | M | L | XL (5 samples) |
|---|---|---|---|---|
| Dashboard | 552 → 536 | 713 → 644 | 797 → 834 | 1,358 → 1,393 |
| Reservations | 634 → 604 | 762 → 695 | 836 → 844 | 1,479 → 1,359 |
| Schedule | 638 → 607 | 733 → 688 | 789 → 822 | 1,331 → 1,303 |
| Floor map | 714 → 703 | 885 → 820 | 957 → 1,012 | 1,605 → 1,509 |
| Analytics | 650 → 635 | 735 → 687 | 748 → 783 | 1,034 → 1,033 |

## 5. First visits on a phone, dashboard (ms)

| Scenario | Samples | Before | After | Saved ms | Change |
|---|---|---|---|---|---|
| Empty cache S | 5 | 759 | 732 | 27 | -4% |
| Empty cache M | 5 | 851 | 843 | 8 | -1% |
| Empty cache L | 5 | 1,000 | 1,066 | -65 | +7% |
| Empty cache XL | 3 | 1,562 | 1,574 | -11 | +1% |
| Slow 4G S | 5 | 3,991 | 3,992 | -1 | +0% |
| Slow 4G M | 5 | 5,369 | 5,188 | 181 | -3% |
| Slow 4G L | 5 | 8,204 | 6,626 | 1578 | -19% |
| Slow 4G XL | 3 | 16,297 | 12,676 | 3621 | -22% |

S and M gain little: their data is there before the code of other pages used to start.

## 6. Computer, large restaurant (middle value, ms)

| Page | Before | After | Change | Verdict |
|---|---|---|---|---|
| Dashboard | 232 | 225 | -3% | Same, green |
| Reservations | 253 | 243 | -4% | Same, green |
| Schedule | 295 | 298 | +1% | Same, green |
| Floor map | 255 | 252 | -1% | Same, green |
| Analytics | 225 | 224 | -1% | Same, green |
| Events | 141 | 144 | +2% | Same, green |
| Staff | 158 | 163 | +3% | Same, green |
| Tables | 119 | 118 | -1% | Same, green |
| Settings | 98 | 100 | +2% | Same, green |
| First visit, empty cache | 360 | 274 | -24% | Faster, 5 samples |
| First visit, slow 4G | 7,880 | 6,158 | -22% | Faster, 5 samples |

## 7. Firestore documents, large restaurant

Before → after. Old data / realistic data.

| Page | Read once | Live | Fewer |
|---|---|---|---|
| Dashboard | 4 → 4 / 4 → 4 | 411 → 411 / 424 → 413 | 0 / 11 |
| Reservations | 54 → 4 / 54 → 11 | 401 → 401 / 414 → 403 | 50 / 54 |
| Schedule | 4 → 4 / 4 → 4 | 401 → 401 / 414 → 403 | 0 / 11 |
| Floor map | 4 → 4 / 4 → 4 | 411 → 411 / 424 → 413 | 0 / 11 |
| Analytics | 154 → 154 / 154 → 154 | 54 → 54 / 33 → 22 | 0 / 11 |
| Events | 4 → 4 / 4 → 4 | 55 → 55 / 34 → 23 | 0 / 11 |
| Staff | 58 → 58 / 58 → 58 | 2 → 2 / 15 → 4 | 0 / 11 |
| Settings | 7 → 7 / 7 → 4 | 2 → 2 / 15 → 1 | 0 / 17 |

Opening the booking form still reads the whole team once (50 here), because anybody can be chosen there. Whoever only looks at bookings no longer pays for that. Opening the details
of a booking reads nobody new.

## 8. What the live documents are

Realistic data, after. All are needed on these pages; the full table is in [the results](phase-9.1-results.md#what-each-page-listens-to).

| Page | Bookings | Tables | Floor plan | Events | Needed? |
|---|---|---|---|---|---|
| Dashboard, floor map | 310, 396 KiB | 98, 78 KiB | 1, 19 KiB | 3, 3 KiB | Yes. 10 bookings are yesterday's, for guests still there after midnight |
| Reservations, schedule | 300, 384 KiB | 98, 78 KiB | 1, 19 KiB | 3, 3 KiB | Yes |
| Events | | | 1, 19 KiB | 21, 19 KiB | The list yes. It grows with the history |
| Analytics | 100, 112 KiB, read once | | | 21, 19 KiB | Yes |
| Staff, settings | | | | 3, 3 KiB | No, but it saves the wait for the dashboard |

The organization is one more document everywhere.

## 9. Years of events, dashboard on a phone

| Old events | Live documents before | After | ms before | After |
|---|---|---|---|---|
| 0 | 411 | 411 | 693 | 672 |
| 100 | 511 | 411 | 788 | 702 |
| 500 | 911 | 411 | 1,398 | 701 |
| 1,000 | 1,411 | 411 | 2,118 | 685 |
| Mixed five-year history | NOT MEASURED | NOT MEASURED | NOT MEASURED | NOT MEASURED |

The row of 1,000 is from the finished code, the others from the day's earlier runs. In all of them one event in five was cancelled. 1,000 cancelled ones alone: 1,226 → 697.

## 10. Everyday work on a phone, large restaurant (ms)

| Action | Before | After | p95 | Change | Verdict |
|---|---|---|---|---|---|
| Login | 356 | 425 | NOT MEASURED | +19% | Same |
| Open reservation form | 134 | 144 | 150 | +7% | Same |
| Create reservation | 423 | 515 | 583 | +22% | **Slower** |
| Edit reservation | 263 | 258 | 308 | -2% | Same |
| Delete reservation | 247 | 249 | 276 | +1% | Same |
| Check in | 341 | 356 | 391 | +4% | Same |
| Assign table | 480 | 484 | 558 | +1% | Same |
| Switch venue | 527 | 533 | 557 | +1% | Same |
| Dashboard to schedule | 396 | 405 | 441 | +2% | Same |
| Return to dashboard | 164 | 177 | 205 | +8% | Same |
| Schedule second visit | 98 | 105 | 124 | +7% | Same |
| Switch floor | 114 | 116 | 121 | +1% | Same |
| Open table | 166 | 179 | 199 | +8% | Same |
| Guest search | 74 | 80 | 95 | +8% | Same |

**Creating a booking is not slower**, although it says so above. The test robot fills in the form within a moment and now meets the team being read. Both versions in turn, 20 rounds, ms:

| | Before | Pushed version, `a23f25a7` | Now |
|---|---|---|---|
| Open the form right after a page load | 234 | 277 | 236 |
| Create, at the speed of the robot | 505 | 474 | 517 |
| Create, after one second in the form | 468 | 459 | 466 |

**Missed goals:** a form or table should open in 100 ms and a button answer in 50. They take 134 or more and about 80, as before Phase 9.1.

## 11. Processor and network, first visit to the dashboard of L

Empty cache, old data, middle value of 9. "Fast" is a good line, "slow" is slow 4G.

| | Before, fast | After, fast | Before, slow | After, slow |
|---|---|---|---|---|
| Code fetched, KiB | 436 | 437 | 684 | **437** |
| Files of code | 30 | 30 | 121 | **30** |
| Database, KiB | 452 | 452 | 541 | 541 |
| Database requests | 7 | 7 | 6 | 6 |
| Login confirmed at, ms | 156 | 162 | 2,353 | 2,358 |
| Database first asked at, ms | 181 | 185 | 2,397 | 2,400 |
| Database done at, ms | 643 | 659 | 7,627 | **6,251** |
| React, ms | 147 | 155 | 135 | 139 |
| Layout and styles, ms | 64 | 69 | 104 | 93 |
| Longest task, ms | 144 | 143 | 137 | 132 |
| Memory, MB | 65 | 80 | 84 | 73 |
| **Page complete, ms** | 861 | 890 | 7,891 | **6,490** |

- Starting code: 335 KiB, limit 400. All code: 1,052 KiB, limit 850. That limit was missed before Phase 9.1 as well, with 1,051.
- Start of the Firebase library alone and data preparation alone: NOT MEASURED. About 160 ms pass until it confirms the login, code included.
- Memory is whatever had not been cleaned up yet at that moment. It goes up in one column and down in the other, so it says nothing.

## 12. Old and realistic data, phone, L (middle value, ms)

20 rounds, old and new code in turn in one browser.

| Page | Old code, old data | New code, old data | Old code, realistic | New code, realistic |
|---|---|---|---|---|
| Dashboard | 691 | 695 | 635 | 642 |
| Reservations | 708 | 674 | 665 | 661 |
| Schedule | 669 | 669 | 637 | 622 |
| Floor map | 798 | 805 | 739 | 729 |
| Analytics | 583 | 581 | 595 | 588 |
| Events | 425 | 423 | 409 | 406 |
| Staff | 428 | 423 | 454 | 449 |

The code changes nothing here. The 40 to 60 ms between the two data sets on the big pages come from the data alone and are **no** improvement of the app.

## 13. Slow connections, realistic data

One try each, so small differences mean nothing. "Goes to" is while the dashboard loads.

| Scenario | Before | After | Failures after | How it recovers |
|---|---|---|---|---|
| L, slow 4G: only waits | 5 s | 5 s | None | |
| L, slow 4G: goes to the reservations | 8 s | 8 s | None | |
| L, slow 4G: eight seconds without a connection | 14 s | 14 s | None | By itself |
| XL, slow 4G: goes to the reservations | Error, 45 s more after Retry | 20 s | None | |
| XL, slow 4G: eight seconds without a connection | 23 s | 23 s | None | By itself |
| XL, half of slow 4G: goes on, there and back, or reloads | NOT MEASURED | Error | 3 of 5 | Retry is offered |
| Opened without any connection | NOT MEASURED | Error | | Retry works without a reload (`slow-start.spec.ts`) |

No loader was endless in any of the 20 scenes.

## 14. Goals on a phone

| Page | Under 500 ms | 500 to 800 ms | Above 800 ms | Errors |
|---|---|---|---|---|
| Dashboard S | 0 of 20, 0% | 20 of 20, 100% | 0 of 20, 0% | 0 |
| Reservations S | 0 of 20, 0% | 20 of 20, 100% | 0 of 20, 0% | 0 |
| Schedule S | 0 of 20, 0% | 20 of 20, 100% | 0 of 20, 0% | 0 |
| Floor map S | 0 of 20, 0% | 19 of 20, 95% | 1 of 20, 5% | 0 |
| Analytics S | 0 of 20, 0% | 20 of 20, 100% | 0 of 20, 0% | 0 |
| Events S | 20 of 20, 100% | 0 of 20, 0% | 0 of 20, 0% | 0 |
| Staff S | 20 of 20, 100% | 0 of 20, 0% | 0 of 20, 0% | 0 |
| Tables S | 20 of 20, 100% | 0 of 20, 0% | 0 of 20, 0% | 0 |
| Settings S | 20 of 20, 100% | 0 of 20, 0% | 0 of 20, 0% | 0 |
| Dashboard M | 0 of 20, 0% | 19 of 20, 95% | 1 of 20, 5% | 0 |
| Reservations M | 0 of 20, 0% | 20 of 20, 100% | 0 of 20, 0% | 0 |
| Schedule M | 0 of 20, 0% | 20 of 20, 100% | 0 of 20, 0% | 0 |
| Floor map M | 0 of 20, 0% | 1 of 20, 5% | 19 of 20, 95% | 0 |
| Analytics M | 0 of 20, 0% | 20 of 20, 100% | 0 of 20, 0% | 0 |
| Events M | 19 of 20, 95% | 1 of 20, 5% | 0 of 20, 0% | 0 |
| Staff M | 15 of 20, 75% | 5 of 20, 25% | 0 of 20, 0% | 0 |
| Tables M | 20 of 20, 100% | 0 of 20, 0% | 0 of 20, 0% | 0 |
| Settings M | 20 of 20, 100% | 0 of 20, 0% | 0 of 20, 0% | 0 |
| Dashboard L | 0 of 20, 0% | 0 of 20, 0% | 20 of 20, 100% | 0 |
| Reservations L | 0 of 20, 0% | 0 of 20, 0% | 20 of 20, 100% | 0 |
| Schedule L | 0 of 20, 0% | 0 of 20, 0% | 20 of 20, 100% | 0 |
| Floor map L | 0 of 20, 0% | 0 of 20, 0% | 20 of 20, 100% | 0 |
| Analytics L | 0 of 20, 0% | 16 of 20, 80% | 4 of 20, 20% | 0 |
| Events L | 0 of 20, 0% | 20 of 20, 100% | 0 of 20, 0% | 0 |
| Staff L | 0 of 20, 0% | 20 of 20, 100% | 0 of 20, 0% | 0 |
| Tables L | 20 of 20, 100% | 0 of 20, 0% | 0 of 20, 0% | 0 |
| Settings L | 20 of 20, 100% | 0 of 20, 0% | 0 of 20, 0% | 0 |
| Dashboard XL | 0 of 5, 0% | 0 of 5, 0% | 5 of 5, 100% | 0 |
| Reservations XL | 0 of 5, 0% | 0 of 5, 0% | 5 of 5, 100% | 0 |
| Schedule XL | 0 of 5, 0% | 0 of 5, 0% | 5 of 5, 100% | 0 |
| Floor map XL | 0 of 5, 0% | 0 of 5, 0% | 5 of 5, 100% | 0 |
| Analytics XL | 0 of 5, 0% | 0 of 5, 0% | 5 of 5, 100% | 0 |
| Events XL | 0 of 5, 0% | 5 of 5, 100% | 0 of 5, 0% | 0 |
| Staff XL | 0 of 5, 0% | 5 of 5, 100% | 0 of 5, 0% | 0 |
| Tables XL | 4 of 5, 80% | 1 of 5, 20% | 0 of 5, 0% | 0 |
| Settings XL | 5 of 5, 100% | 0 of 5, 0% | 0 of 5, 0% | 0 |

## 15. Automated tests

On this computer. Counts from before Phase 9.1 were not kept: NOT MEASURED.

| Suite | Passed | Failed | Skipped |
|---|---|---|---|
| Types, lint, copied code, unused code, docs, AI setup | All | 0 | 0 |
| Unit and component tests | 5,849 | 0 | 96, which need an emulator and run below |
| Emulator tests | 96 | 0 | 0 |
| Security rules, migrations | All | 0 | 0 |
| Playwright | 135 | 0 | 0 |
| CI tooling | 37 | 1 | `download-size.test.mjs` does not run on the old Node version of this computer |
| Production build | Built by the download benchmark | 0 | 0 |
| Download check for pull requests | NOT RUN here. The same build has 335 and 1,052 KiB; 336 and 1,051 are agreed, with room for 8 and 20 | | |
| GitHub Actions | Not visible from this computer | | |

New: `e2e/availability.spec.ts`, `e2e/slow-start.spec.ts`, two tests in `e2e/reservations.spec.ts`, `src/services/__tests__/currentEvents.emulator.test.ts`, `performance/realistic.test.ts`,
`performance/slow.spec.ts`, and unit tests beside the changed files.

## 16. Coverage

| | After, % | Required | Status |
|---|---|---|---|
| Statements | 95.1 | 90 | Pass |
| Branches | 91.6 | 90 | Pass |
| Functions | 94.5 | 90 | Pass |
| Lines | 96.4 | 90 | Pass |
| Changed lines, lowest file | 94 | Over 90 | Pass |
| Changed journeys in Playwright | All | All | Pass |

With the emulator tests, before the repair of the form. After it, without the emulator tests: 93.7, 90.6, 92.6 and 95.2. Every line of the repair is covered. Before Phase 9.1: NOT MEASURED.

## 17. Tried and dropped

| Experiment | Hoped for | Result | Why dropped |
|---|---|---|---|
| Ask for all tables of the venue beside the floor plan | One wait less | 4 to 51 ms, longest task 109 → 145 ms | NO MEASURABLE BENEFIT, more documents for venues with several floors |
| Ask for events only on pages that show them | Fewer listeners | 1 to 4 documents, no time | NO MEASURABLE BENEFIT |
| Make functions of the app cheaper | Less processor time | The most expensive takes 22 of 1,250 ms | NO MEASURABLE BENEFIT |
| Avoid the restart of large answers | Faster on slow lines | Caused by a number that the emulator invents | NOT YET VERIFIED against real Firestore |
| Leave out yesterday's finished bookings | 10 documents less | Not built | REQUIRES SEPARATE ARCHITECTURAL CHANGE: a new index |

**Kept with a price:** pages of an event show their floor only once the bookings are known, which can be a moment later than before. IMPLEMENTED FOR CORRECTNESS WITH MEASURED TRADEOFF
does not apply yet, because the moment itself is NOT MEASURED.

## 18. What remains

| Issue | Impact | Expected benefit | Risk | Priority |
|---|---|---|---|---|
| Check that the index `events` (`organizationId`, `startDate`) is live | Without it the app reads all events, as before | Old events stay harmless | None | High |
| Check whether old live events store their start as a date object instead of text | Such an event of today would be missing | Certainty | None, reading only | High |
| Look at the times of real users after the release | All numbers here are local | Knows what to do next | None | High |
| A slow phone against real Firestore | Tapping on may start answers again | Possibly seconds on slow lines | Low | Medium |
| Main pages of L and XL over 500 ms | 0.8 to 1.5 s on a slow phone | About 0.1 s | Medium: fewer or smaller documents | Low until real times ask for it |
| All code is over its limit | Slower only for pages opened the first time | Little | Low | Low |

## Where things are

| What | Where |
|---|---|
| Reports | `docs/performance/phase-9.1-report.md`, `docs/performance/phase-9.1-results.md` |
| Raw measurements | `.performance/<run>/samples.jsonl` and `report.json`, on this computer only |
| Processor recordings, request times, comparing tools | Not in the repository: `phase-9.1-raw` in the working folder of the assistant |
| Test data | `performance/fixtures.ts`, `performance/realistic.ts` |

## The 25 questions

1. **All five findings investigated?** Yes, and the three added ones.
2. **Genuine defects?** Dashboard availability, the growing event list, and two found on the way: the endless dashboard loader and event pages that ignored another venue's guests.
3. **Performance opportunities?** The team list, the code of other pages, and the unrealistic test data. Preloading and listeners turned out to be fine.
4. **Did the availability problem exist?** Yes. Its tests fail on the old code.
5. **Can a failed event lookup still make a reserved table look available?** Not in any case we tested. The page shows an error with Retry. The rules refuse a double booking in any case.
6. **Can old events still increase the reads forever?** Not on the dashboard, reservations, schedule and floor. The Events page, the tables overview, analytics and the form for event bookings still read the whole list, on purpose. Without the live index the old behaviour returns.
7. **Unneeded subscriptions removed safely?** None had to be removed: they cost no time.
8. **Navigation on phones preserved?** Yes, same times, and tested.
9. **Can the app recover from slow and broken connections?** Yes. After about 25 seconds it says so and offers Retry.
10. **Fewer team reads on Reservations?** Yes, 50 → 0 to 7. The booking form still reads the team.
11. **What are the 401 to 411 live documents?** 300 bookings of today, 98 tables, the floor plan, one event and the organization: 401. The dashboard and floor add 10 bookings of yesterday.
12. **How much lower can they go?** By about 10 with a new index. Everything else decides which tables are free.
13. **Remaining cost of the Firebase start?** About 160 ms until the login is confirmed on a phone with a good line. The library alone: NOT MEASURED.
14. **How much is database work?** On a first visit about 470 of 860 ms pass between the first question and the last answer. The phone works during that time too, so it is not all waiting.
15. **How much is browser and frontend?** Of about 1,250 ms processor time the browser takes 630 to 730, Firestore 140, styles 65 to 140, React 60 to 85.
16. **What came from code changes?** Old events (2.1 → 0.7 s), slow first visits (about 20%), 50 documents less.
17. **What came only from the data?** 40 to 60 ms on the big pages.
18. **Did anything become slower?** The booking form did, by 45 ms, and is repaired. Nothing else by our rule. Event floors wait for their bookings.
19. **Any security concern left?** None known. Rules are unchanged, and the security review found no leak. It read the code before the last repair, which does not touch access.
20. **Do all tests and coverage requirements pass?** Yes on this computer, except one CI script test that needs a newer Node.
21. **Would GitHub Actions pass?** Expected, not confirmed.
22. **Is Phase 9 complete?** Yes. The goal of 500 ms is missed and stays missed.
23. **What next?** The three rows marked High above. No further speed work before real times ask for it.
24. **Good enough for the first 200 organizations?** From what we measured, yes: in Phase 7 a restaurant among 2,000 complete organizations read exactly the same documents as alone. Production itself is NOT YET VERIFIED.
25. **Anything that should stop the merge?** Commit the repair of the booking form first, and wait for GitHub Actions to be green.
