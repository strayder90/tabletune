# Phase 3: schedule and reservations, the phone first

Done on 29 December 2026. What was slow, what we changed, what came out of it, and what is still too slow.

Measured with `npm run perf:baseline` on the same computer, with the same limits and the same data, before (`20261229T060156Z-baseline`) and after
(`20261229T102121Z-baseline`). Local emulators, so the times show the difference and not what production will be. The phone is a browser with the
screen of a phone and a processor made four times slower, not a real one. Times are middle values in milliseconds; **bold** ones are over the limit.

**Missed limits: 170 of 517 measurements, before 190.** A measurement only passes when every sample of it did, so a middle value under the limit can
still be a miss.

Five parts of the run after were measured a second time, because browser tests of another project ran on the computer meanwhile: the actions of
computer S and L and of phone S and M, and the pages of phone L. They were chosen by the clock, not by their result.

## Actions on a phone

| | Limit | S | M | L | Slowest of L |
|---|---|---|---|---|---|
| Open the booking form | 100 | 332 → **156** | 332 → **158** | 349 → **148** | 165 |
| Open a table on the floor plan | 100 | 486 → **201** | 544 → **153** | 551 → **168** | 208 |
| Open the details | 100 | 115 → 99 | 131 → 99 | 130 → 98 | **114** |
| Close the details | 100 | 91 → 58 | 90 → 60 | 91 → 58 | 68 |
| Create a reservation | 500 | 451 → 360 | 481 → 388 | 555 → 461 | **577** |
| Change a reservation | 500 | 212 → 170 | 295 → 202 | 368 → 268 | 360 |
| Delete a reservation | 500 | 174 → 127 | 271 → 187 | 356 → 268 | 299 |
| Check in | 500 | 417 → 288 | 452 → 338 | 533 → 405 | 458 |
| Assign a table | 500 | 371 → 421 | 580 → 485 | 758 → **1,107** | **1,649**, see below |
| Dashboard to schedule, first visit | 500 | 325 → 270 | 518 → 310 | 756 → 430 | 500 |
| The same, second visit | 200 | 154 → 108 | 409 → 113 | 704 → 158 | 183 |
| Back to the dashboard | 200 | 116 → 111 | 185 → 131 | 261 → **212** | **257** |
| Switch venue | 500 | | 490 → 471 | 638 → **646** | **707** |
| Status tab | 150 | 77 → 80 | 82 → 87 | 82 → 84 | 109 |
| First reaction to a tap | 50 | 69 → **62** | 77 → **53** | 78 → **53** | **185** |

"Slowest" is the value that 95 of 100 stay under.

## Pages on a phone

Until the page is ready. The limit is 500.

| | S | M | L | XL |
|---|---|---|---|---|
| Schedule | 1,022 → **894** | 1,293 → **1,059** | 1,610 → **1,174** | 3,114 → **1,854** |
| Reservations | 998 → **951** | 1,069 → **1,058** | 1,214 → **1,170** | 1,794 → **1,777** |
| Floor map | 1,094 → **1,049** | 1,298 → **1,291** | 1,536 → **1,430** | 2,270 → **2,212** |

**The goal of this phase was the schedule of L under 1 s, and that is not reached: 1.17 s.** The other half was a tab under 150 ms on a busy evening:
the middle is 81 ms and the slowest 146, but single taps still take longer, so its row counts as missed too.

On a computer the booking form went from 98 to 57 ms and a table on the floor plan from 96 to 41 (L). Its pages stayed as they were.

## What we changed

| Change | Effect |
|---|---|
| Opening the details or a form no longer builds the whole page behind it again. All these addresses share one place in `routes.tsx` | Details and forms; also, whoever edits a booking on page 2 of the list stays on page 2 |
| Below its first fields a booking form fills in right after it has appeared (`LaterFields`). Their space is kept, so nothing jumps | Booking form, a table on the floor plan |
| The floor plan is not drawn again when a window opens over it or a finger taps without moving it | A table on the floor plan |
| The schedule of a phone draws 15 rows at once and the rest in small portions (`useGrowingList`) | Schedule, dashboard to schedule |
| A row or card is only drawn again when something in it changed (`createRowCache`) | Create, change, check in, scrolling on a busy evening |
| The filter sheet builds its fields when it is opened the first time | Reservations, staff |
| The opening hours are worked out once per day and not per booking (`utils/venue-time.ts`) | Every page with times |
| Profiles of waiting guests are read only when somebody wants to seat one | Fewer reads when a table opens |

Tried and taken out again: collecting live changes and drawing them together. It made no measurable difference.

## Assigning a table: slower in the report, not in the app

The report shows 758 → 1,107 ms for L, and nothing disturbed that part. Single values grew from 0.7 s to 1.6 s over the 20 rounds. A second pair of runs
showed the same: old code 874, new code 1,054.

| 20 rounds each | Without a pause between two reloads | With 3 seconds of pause |
|---|---|---|
| Old code | 874 | 1,012 |
| New code | 1,054, growing with every round | **895, not growing** |

The test loads the whole page twice per round, and since this phase it gets through a round faster. The browser then works longer
each time. **Why exactly is not found.** It is not the database, which answered in 3 to 7 ms throughout, and not memory left behind by the old pages.

Nobody reloads the app every few seconds at work. With equal pauses the new code is about a tenth faster. **It is still over its limit of 500 ms**, and it is to
be measured again in the final check, with a pause in the test itself.

## Two faults repaired on the way

Both were found by the security review of this phase, and both are older than it for the most part. Each has a test that fails without the repair.

- Somebody who may only **view** reservations could open the edit form through a changed address, such as `…/details/` with a slash at the end, and
  see phone number and email there. Saving was always refused by the rules.
- Choosing a waiting guest before their profile had arrived could **erase their phone number and email** on saving.

## What still misses its limit

| What | Now | Limit | Planned for |
|---|---|---|---|
| Every page on a phone | 627 ms (Settings) to 2.2 s (floor map XL) | 500 ms | 4, 5 |
| Pages of M, L and XL on a computer | 0.5–1.0 s | 500 ms | 4, 5 |
| Booking form, and a table on the floor plan, on a phone | 148–201 ms | 100 ms | 4: switching pages, about 20 ms |
| Assign a table, L | 0.9–1.1 s on a phone, 0.5 s on a computer | 500 ms | Final check |
| Switch venue on a phone, L | 646 ms | 500 ms | 5 |
| Scrolling the schedule on a phone, L | 22 ms per frame, before 17: **slower than before** | 16.7 ms | Final check. Probably the rows that are still being added |
| First reaction to a tap | Phone 53–62 ms, the slowest 119–185. Computer 21–24, the slowest 55–71 | 50 ms | Final check |
| First start on slow 4G | 6.8 s (S) to 16.9 s (XL) | 500 ms | 4 |
| Download | 667 KiB at the start, 1,049 KiB in all | 400 and 850 KiB | 4 |
| Administration with 2,000 customers | 0.6–0.8 s | 500 ms | 4 |
| Phone with 1,000 reservations and 8 changes a second | 5 of 8 taps without an answer, scrolling worse than before | 150 ms | 7. **NOT YET VERIFIED** outside the emulator, which sends the whole list after every change; see [Scalability](scalability.md) |
| Many people book the same table at once | About 2.1 s until the losers know | 500 ms | 7 |
| 10,000 people at work | **NOT YET VERIFIED** | | 7 |

Also a little slower, and within its limit: the menu of a row on a phone opens one frame later (33 → 49 ms, limit 100).

Slower in this run and **not examined**: login on a phone with M (527 → 623 ms) and the first start on a phone with S (1,107 → 1,238), both with only
5 samples, and 80 people who let guests leave at the same moment (147 → 179). Login and start are the subject of Phase 4.

The full list is in the [whole report](../../performance/baseline.md), which now holds the numbers after this phase.

## Checked

- All 5,680 unit tests, all 99 browser tests, the tests of the security rules and the 89 tests against the emulators.
- Two older tests of the staff page were changed on purpose: they expected the fields of the filter sheet before anybody opens it.
- Nothing in Firebase changed: no rules, no indexes, no data.
- Not checked: a real phone.
