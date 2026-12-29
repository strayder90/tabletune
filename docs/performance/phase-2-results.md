# Phase 2: Firestore and data access

Done on 29 December 2026. What was slow, what we changed, what came out of it, and what is still too slow.

Measured with `npm run perf:baseline` on the same computer, with the same limits and the same amounts of data, before
(`20261228T210951Z-baseline`) and after (`20261229T060156Z-baseline`). Local emulators, so the times show the difference and not what
production will be. Times are middle values in milliseconds; **bold** ones are over the limit.

**Missed limits: 190 of 517 measurements, before 236 of 513.** A measurement only passes when every sample of it did.

## Pages

Until the page is ready, before → after. The limit is 500.

| Computer | S | M | L | XL |
|---|---|---|---|---|
| Dashboard | 529 → 465 | 643 → **508** | 727 → **558** | 1,282 → **817** |
| Reservations | 603 → 468 | 816 → **500** | 1,772 → **543** | 15,768 → **806** |
| Schedule | 619 → 482 | 976 → **548** | 1,622 → **625** | 17,244 → **1,034** |
| Floor map | 549 → 492 | 732 → **546** | 1,305 → **601** | 1,538 → **862** |
| Analytics | 483 → 472 | 820 → **508** | over 30 s → **555** | over 30 s → **834** |
| Events | 427 → 416 | 443 → 422 | 744 → 435 | 773 → 489 |
| Staff | 440 → 433 | 450 → 447 | 464 → 458 | 538 → **512** |

| Phone | S | M | L | XL |
|---|---|---|---|---|
| Dashboard | 1,219 → **927** | 2,013 → **1,064** | 2,914 → **1,280** | 4,104 → **2,058** |
| Reservations | 1,441 → **998** | 2,065 → **1,069** | 3,637 → **1,214** | over 30 s → **1,794** |
| Schedule | 1,407 → **1,022** | 2,853 → **1,293** | 5,447 → **1,610** | over 30 s → **3,114** |
| Floor map | 1,302 → **1,094** | 2,298 → **1,298** | 4,614 → **1,536** | 27,055 → **2,270** |
| Analytics | 1,048 → **1,032** | 2,184 → **1,136** | over 30 s → **1,282** | over 30 s → **2,073** |
| Events | 761 → **732** | 843 → **749** | 1,198 → **791** | 2,112 → **910** |
| Staff | 805 → **779** | 861 → **833** | 905 → **868** | 1,004 → **942** |

## Actions

| | Limit | Computer L | Computer XL | Phone S | Phone L |
|---|---|---|---|---|---|
| Dashboard to schedule, first visit | 500 | 2,227 → 182 | 8,298 → 457 | 666 → 325 | 5,379 → **756** |
| The same, second visit | 200 | 552 → 127 | 1,377 → **296** | 413 → 154 | 2,654 → **704** |
| Switch venue | 500 | 351 → 182 | 830 → 423 | | 1,578 → **638** |
| Open the booking form | 100 | 149 → 98 | 198 → 99 | 482 → **332** | 603 → **349** |
| Create a reservation | 500 | 270 → 183 | 576 → 344 | 610 → 451 | 934 → **555** |
| Change a reservation | 500 | 194 → 156 | 422 → 304 | 364 → 212 | 570 → 368 |
| Check in | 500 | 295 → 234 | 537 → 471 | 703 → 417 | 865 → **533** |
| Open a table on the floor plan | 100 | 112 → 96 | 5,231 → **109** | 526 → **486** | 776 → **551** |
| Assign a table | 500 | 606 → 498 | 1,226 → **1,079** | 494 → 371 | 1,588 → **758** |
| Status tab | 150 | 27 → 16 | 28 → 17 | 132 → 77 | 124 → 82 |
| Search a guest | 100 | 26 → 15 | 29 → 17 | 97 → 43 | 125 → 78 |

| Administration, 2,000 customers | Before | After |
|---|---|---|
| Open the requests | 1,455 | **628** |
| Open the customers | 1,456 | **726** |
| Documents | 6,002 | 2,022 |

## What we changed

| Step | Change | Effect |
|---|---|---|
| 1 | The name of the guest is on the reservation (`guestName`). Without one the app looks it up as before, so old bookings need no migration. Renaming a guest renames their coming bookings | Reservations L: 822 → 522 documents; XL: 2,506 → 1,506 |
| 2 | Live lists come from the listener alone. The plain read stays for when listening is refused, or silent for 5 seconds | A list is worked through once instead of twice |
| 3 | Analytics reads only the guests it names, not the whole guest book | L and XL open; before there was no answer within 30 s |
| 4 | Administration loads owners and payments only for the 10 customers on the screen | 2,000 customers: a third of the documents |
| 5 | Two people book one table: after a refusal the app looks again and says "already taken" | "No permission" 82 of 725 times → never. Still exactly one booking |
| 6 | After a change by a colleague only that document is prepared again, not the whole day | Phone on a busy evening: tab 198 → 92, scrolling 35 → 22 ms per frame |
| Extra | One clock per time zone is kept (`utils/venue-time.ts`). Before, the booking form built 925 of them each time it opened | Booking form on a phone about 40% faster, and every page with times gains |

The clock was not in the plan. It was found while looking for the reason why the booking form of a small restaurant had become slower.

## What got slower

The report marks 12 rows as slower. One is a real price, the others are not felt:

| What | Before → after | Why |
|---|---|---|
| Administration with 2,000 customers: open a customer right after the first search | 64 → **174 ms**; the 5 samples lie between 53 and 202 | **Real.** The owners are now loaded at the first search instead of on every visit. A click in the moment they arrive waits. The page itself opens 0.7 s sooner |
| Team of 80 with their lists open: save a change (4 rows), and 80 people who create a booking at once | 529–585 → **741–754 ms**; 231 → 280 ms | **The emulator, not the app.** Measured again in turns, two runs each: old app 496–531 and 631–827 ms, new app 759–832 and 585–637 ms. Both swing equally and do the same work: one attempt, 3 to 5 reads |
| Administration: layout shift (5 rows) | 0.00 → 0.03 | Owner and payment appear a moment after the row. The limit is 0.1 |
| File `index` | 214 → 218 KiB | The new code |

A colleague sees a change about 7% later in the emulator (about 1,120 → 1,200 ms in the same four runs). Probably because every booking now carries a name
and the emulator goes through every open list at every change. For Firestore itself we have not measured it.

## What still misses its limit

| What | Now | Limit | Planned for |
|---|---|---|---|
| Every page on a phone | 623 ms (Settings) to 3.1 s (schedule XL) | 500 ms | 3, 4, 5 |
| Pages with reservations of M, L and XL on a computer | 0.5–1.0 s | 500 ms | 3, 4, 5 |
| First start on slow 4G | 6.8 s (S) to 15.9 s (XL) | 500 ms | 4 |
| Download | 667 KiB at the start, 1,049 KiB in all | 400 and 850 KiB | 4 |
| Booking form, and a table on the floor plan, on a phone | 332–349 and 486–551 ms | 100 ms | 3 |
| Phone with 1,000 reservations and 8 changes a second | 7 of 11 taps without an answer | 150 ms | 3 |
| Administration with 2,000 customers | 0.6–0.7 s | 500 ms | 4; each customer is still loaded |
| Many people book the same table at once | About 2.1 s until the losers know | 500 ms | Mostly the queue of the emulator; to be checked in 7 |
| 10,000 people at work | **NOT YET VERIFIED** | | 7 |

The full list is in the [whole report](../../performance/baseline.md), which holds the numbers of the last finished phase.

## Checked

- All unit tests, all 99 browser tests, and the tests of the security rules against the emulators.
- **The new app also works with the old rules**, so it does not matter which of the two goes live first. The emulator tests and 21 browser tests
  ran that way too.
- A security review of the difference: no way into the data of another organization.
- One older test was changed on purpose. It expected that a table booked from 12:00 to 13:00 can't be booked for 18:00. The app has allowed that
  for a while; the test passed only because of the wrong refusal that step 5 repaired.

## Good to know

- A guest's name now also stands on their bookings. Whoever deletes a guest on request has to clear it there as well. The app has no button for
  deleting guests yet.
- Somebody who may edit guests but not reservations can rename a guest; the bookings then keep the old name.
- The Firestore library joins a plain read and a listener for the same question into one request. Step 2 therefore saves work on the device, but no
  reads on the bill.
