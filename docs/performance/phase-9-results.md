# Phase 9: faster pages on phones

Goal: every page of a large restaurant (L, 300 bookings a day) ready in half a second on a phone. Measured on 30 and 31 December 2026 with local emulators:
**a comparison on one computer, not a proof for production.**

## Verdict

**The goal is missed.** The main pages of L are 6 to 13% faster and take 0.8 to 1.0 s. By [our own rule](../../.ai/rules/performance-rules.md) a time counts
as better from 20% on, so no page time counts as proven. What is certain is less work for the database, and a page that could hang on a slow connection no longer does.

| | Before | After |
|---|---|---|
| Documents read once, dashboard, schedule and floor of L | 18, 69, 18 | **4, 4, 4** |
| Documents from live lists, the same pages | 462, 452, 462 | **411, 401, 411** |
| Slow connection: pages that never got their bookings | 4 of 24 | **0 of 24** |

## The runs

| Run | What | Code |
|---|---|---|
| `20261230T222035Z-mobile` | Before: phone, L, 20 samples | `42fa3c1f`, unchanged |
| `20261230T230600Z-mobile` | After: actions on a phone, L | Phase 9 |
| `20261230T231648Z-mobile` | After: phone, S and M | Phase 9 |
| `20261230T235942Z-baseline` | After: pages on a phone, L and XL, and actions on a computer, L | Phase 9, final |
| `20261230T233732Z-desktop` | After: pages on a computer, L | Phase 9 |
| `20261230T230157Z-bundle`, `20261230T234534Z-load` | Download, many people who save at once | Phase 9 |

- Phone: 390 × 844, touch, processor slowed down four times. Computer: Ryzen 5 7600X, Node 24.24. Nothing else ran.
- **The last change came after most runs:** the default roles are now added even later. It starts after every measured page is ready, so only the runs in which it had gone wrong were
  repeated, with the pages of L beside them. Those came out 1 to 3% slower than an hour earlier. That is how exact these numbers are.
- S, M and XL were not measured right before Phase 9. Their "before" is [Phase 7](phase-7-results.md), so it also contains the four releases in between.

## Pages on a phone

Milliseconds, middle value and 95th percentile. Limit 500.

| L | Phase 7 | Phase 8 | Before | After | Before, 95% | After, 95% | Middle | Under 800 |
|---|---|---|---|---|---|---|---|---|
| Dashboard | 898 | 903 | 881 | **811** | 1,023 | 833 | −8% | 2 of 20 |
| Reservations | 894 | 936 | 907 | **841** | 1,161 | 862 | −7% | 0 of 20 |
| Schedule | 919 | 955 | 920 | **798** | 1,033 | 816 | −13% | 10 of 20 |
| Floor map | 1,078 | 1,117 | 1,044 | **977** | 1,135 | 1,008 | −6% | 0 of 20 |
| Analytics, this week | 799 | 789 | 775 | **763** | 812 | 789 | −2% | 19 of 20 |
| Events | 535 | 553 | 546 | **531** | 591 | 552 | −3% | 20 of 20 |
| Staff | 514 | 533 | 536 | **525** | 604 | 540 | −2% | 20 of 20 |
| Tables | 415 | 433 | 437 | 412 | 494 | 449 | −6% | 20 of 20 |
| Settings | 371 | 387 | 381 | 378 | 421 | 393 | −1% | 20 of 20 |

**Bold** misses the limit. Tables and Settings kept it in every sample, before and after. The slowest samples fell too, for Dashboard from 1,165 to 836.

| Phase 7 → now | S | M | XL |
|---|---|---|---|
| Dashboard | 611 → 547 | 740 → 658 | 1,571 → 1,388 |
| Reservations | 672 → 617 | 762 → 701 | 1,491 → 1,445 |
| Schedule | 658 → 616 | 772 → 694 | 1,570 → 1,328 |
| Floor map | 789 → 688 | 928 → 826 | 1,743 → 1,575 |
| Analytics, this week | 709 → 636 | 752 → 692 | 1,089 → 1,033 |
| Events | 464 → 452 | 482 → 470 | 647 → 659 |
| Staff | 450 → 444 | 503 → 490 | 566 → 577 |
| Tables | 384 → 370 | 387 → 378 | 486 → 485 |
| Settings | 363 → 366 | 370 → 368 | 376 → 392 |

Dashboard with an empty browser cache: 1,062 → 1,007, over slow 4G 8.6 → 8.1 s. On a computer the pages of L take 100 to 299 ms, all under the limit.

### What the pages of a small restaurant say

S has 30 bookings and 10 tables, and still takes 547 to 688 ms. So the bookings are not what keeps the limit out of reach: even with hardly
any bookings the four main pages miss it on this phone. That is the answer to the [proposal for a small copy of the day](read-models-proposal.md).

## Everyday actions on a phone, L

| | Before | After | First goal | Met? |
|---|---|---|---|---|
| Log in, 5 samples | 456 | 350 | 500 | Yes |
| Open the booking form | 159 | 135 | 100, the limit | No |
| Create a booking | 486 | 429 | 500 | Yes, 2 of 20 took longer |
| Change a booking | 281 | 257 | 500 | Yes |
| Delete a booking | 282 | 246 | 500, the limit | Yes |
| Check in | 382 | 344 | 500 | Yes |
| Assign a table | 512 | 463 | 500 | Yes, 3 of 20 took longer |
| Switch venue | 530 | 520 | 500 | No |
| Dashboard to schedule, first time | 441 | 384 | 500 | Yes |
| Back to the dashboard | 162 | 148 | 200 | Yes |
| Schedule, second time | 99 | 98 | 200 | Yes |
| Switch the floor level | 118 | 105 | 200 | Yes |
| Open a table | 175 | 174 | 100 | No |
| Search a guest | 80 | 72 | 100 | Yes |
| A button answers | 87 | 80 | 50 | No |
| Scroll the schedule, per frame | 19.7 | 19.0 | 16.7 | No |

Several actions that Phase 9 did not touch are also 5 to 15% faster here. So a part of every difference is the computer and not the code.

## What changed

| | Before | Now | Effect |
|---|---|---|---|
| 9.1 Side by side | Every question waited for the page | As soon as Firebase has confirmed the person and their venues are read, the app asks for the events, the floor and its tables. The role of a team member is read beside the venues | One wait less. Together with 9.2, versions in turn: 38 to 76 ms |
| 9.1 Saving | Venue, event, table and lock read one after the other | Read together, in the same transaction, checked in the same order | Two waits less. Many people who save at once: unchanged |
| 9.2 Events | All events of the venue, also those of last year | Only confirmed and cancelled ones, wherever only tonight counts. Lists of events still have all | 51 documents less, and it no longer grows with the years (wrong: it did wherever nobody closes past events, corrected in [Phase 9.1](phase-9.1-results.md)) |
| 9.2 Schedule on a phone | Also asked for tomorrow and for event bookings, which only the computer shows | Only the day itself | One live list less |
| 9.3 Staff list | Read with the schedule and the event floor | Read when a window needs it | 50 documents less |
| 9.3 Default roles | Checked while the first page loads | Checked once nothing has been loading for 2 seconds | 13 documents less at the start |

The venue remembered on the phone is no permission: it only picks one of the venues that were just read for the confirmed person. No bookings and no guests are read before
the guards have let the page open. No rule, index, collection or library changed.

### A page that never loaded on a slow connection

The largest dataset over slow 4G found it: the dashboard waited for ever. The Firestore library gets everything through one long answer. If the app asks something new while a large answer is
still arriving, and that takes some seconds, the library drops the answer and starts again. With the emulator the bookings then never came.

The app itself did this at every start, with its check of the default roles. My first version of 9.3 made it worse, because it started them after a fixed 2 seconds.
Now they wait until nothing is loading. Three pages, two sizes, two speeds, empty and full cache:

| | Never loaded |
|---|---|
| Before Phase 9 | 4 of 24 |
| Now | 0 of 24 |

**Open:** somebody who taps on something in these first seconds can still cause it. Whether the real Firestore recovers by itself is **NOT YET VERIFIED**.

### A second mistake, found by the security review

The floor could have shown a table of tonight's event as free for a moment, because the floor no longer waited for the events. A save would have been refused, so nothing could be booked
twice. Now the floor and the dashboard wait until the bookings of the event are known, and offer Retry if they cannot be read. Before Phase 9 a failed read left the table looking free.

## Where the time goes

Processor time until the page is ready, in milliseconds, slowed down four times. Two recordings for each version, so small differences mean nothing.

| | Dashboard before | after | Floor before | after |
|---|---|---|---|---|
| Browser itself: layout, painting, reading files | 700 | 739 | 847 | 807 |
| Firestore library | 241 | 208 | 262 | 219 |
| MUI and its styles | 90 | 96 | 67 | 66 |
| React | 82 | 80 | 68 | 59 |
| Konva, the floor drawing | — | — | 54 | 47 |

- **The benchmark makes Firestore look slower than it is.** Its bookings have names of 44 equal characters, and the library compares them all the time: about 95 ms. Real names are random.
  With random names the pages are 60 to 130 ms faster, before and after alike. The numbers above keep the old names, so that they can be compared.
- The rest is spread over many small things. No other change that is safe would save 35 ms.

## Tried and dropped

| | Why |
|---|---|
| Fewer, larger files (200 → 101) | No time saved, and small pages loaded more: Tables 80 → 163 KiB |
| Asking for the bookings already before the page | At most 44 ms. It would read guests before the guard has allowed the page |
| Reading the venues of an owner before the profile | One wait less for owners, a useless read for everybody else |
| Default roles after a fixed time | See above |

## Still over the limit

| | Now | Limit | What is in the way |
|---|---|---|---|
| Main pages of L on a phone | 0.8–1.0 s | 0.5 | The browser and the start of the app, about 0.4 s |
| Main pages of XL on a phone | 1.0–1.6 s | 0.5 | The same, and 1,000 bookings |
| Slow 4G, first visit | L 8 s, XL 16 s | 0.5 | The connection |
| Open a table, booking form on a phone | 174, 135 ms | 100 | Drawing the window |
| A button answers on a phone | 80 ms | 50 | Not explained since Phase 7 |
| Scrolling the schedule on a phone | 19 ms | 16.7 | |
| All JavaScript | 1,050 KiB | 850 | Loaded page by page. The start needs 334 KiB, limit 400 |

## Needs the owner's yes

1. **Random names in the benchmark**, so that it stops blaming Firestore. All numbers then become smaller at once, so it needs a new baseline.
2. **[A small copy of the day](read-models-proposal.md).** Recommendation: not now.

The largest step left would be the start of the app itself. Look first at [the times of real users](real-users.md): a slowed-down emulator phone is not a phone in a club.

The desktop benchmark could not open a table since the Filters button came (TABLETUNE-33): it clicked while the filters were still fading out. It now waits for that, and what it measures is the same.
