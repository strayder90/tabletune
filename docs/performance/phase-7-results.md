# Phase 7: load test and readiness

What Table Tune carries, what it does not, and what nobody has measured yet. Measured on 30 December 2026, after [Phase 6](phase-6-results.md), run
`20261230T103003Z-baseline`. Everything ran on one computer with local emulators: **a comparison, not a proof for production.**

## Verdict

**Ready for a careful growth, not yet proven for 10,000 people at once.**

| Question | Answer | Why |
|---|---|---|
| Do 2,000 organizations slow a restaurant down? | **No sign of it** | Its pages read exactly the same documents alone and among 2,000 complete organizations with 100,000 people |
| Are bookings lost, doubled or shown to strangers? | **Never seen** | 10 to 2,500 people, 830 changes in the final run, checked one by one against the database. One table asked for by up to 80 people at once always went to one |
| Is it fast on a computer? | **Yes**, up to 300 bookings a day | Every page under 0.4 s |
| Is it fast on a phone? | **Good, but over the limit** | 0.4 to 1.1 s with 300 bookings a day, limit 0.5 |
| 10,000 people at work at once | **NOT YET VERIFIED** | One computer cannot show it. The [test in the cloud](cloud-load-test.md) is prepared and waits for the owner |

## Pages, before all phases and now

Middle values in milliseconds, "before" from the [baseline](baseline.md) of 28 December. The limit is 500; **bold** misses it in the middle value.

| Computer | S | M | L | XL |
|---|---|---|---|---|
| Dashboard | 529 → 171 | 643 → 209 | 727 → 258 | 1,282 → **521** |
| Reservations | 603 → 188 | 816 → 214 | 1,772 → 262 | 15,768 → **524** |
| Schedule | 619 → 196 | 976 → 259 | 1,622 → 333 | 17,244 → **737** |
| Floor map | 549 → 205 | 732 → 242 | 1,305 → 289 | 1,538 → **568** |
| Analytics, this week | 483 → 180 | 820 → 198 | over 30 s → 218 | over 30 s → 387 |

| Phone | S | M | L | XL |
|---|---|---|---|---|
| Dashboard | 1,219 → **611** | 2,013 → **740** | 2,914 → **898** | 4,104 → **1,571** |
| Reservations | 1,441 → **672** | 2,065 → **762** | 3,637 → **894** | over 30 s → **1,491** |
| Schedule | 1,407 → **658** | 2,853 → **772** | 5,447 → **919** | over 30 s → **1,570** |
| Floor map | 1,302 → **789** | 2,298 → **928** | 4,614 → **1,078** | 27,055 → **1,743** |
| Analytics, this week | 1,048 → **709** | 2,184 → **752** | over 30 s → **799** | over 30 s → **1,089** |

## People at work

Everybody changes something every 5 minutes, but all together at least twice a second. "With open lists" is how the app works: every person keeps four lists open.

| | 10 | 50 | 100 | 1,000 | 2,500 |
|---|---|---|---|---|---|
| With open lists: failed or seen too late | 0 of 60 | 0 of 60 | 6 of 60 | not reached | not reached |
| A colleague sees it, middle | 77 ms | 412 ms | 5.7 s | | |
| Only saving: failed | 0 of 60 | 0 of 60 | 0 of 60 | 0 of 100 | 147 of 250 |
| **Lost, doubled, seen by strangers** | **0** | **0** | **0** | **0** | **0** |

- **The emulator gives up at 100 people with open lists**, because it goes through every open list for every change. The computer was at 17% then. This says nothing
  about Firestore, good or bad.
- With 2,500 people it answered 7 changes too late: the app reported an error, and the change was saved after all. The first run counted 10 such changes as
  lost. In the repeat the test tells the two apart, and none was lost. A person sees the true state in the list.
- After a lost connection all people came back and had what had changed meanwhile: 50 people in 0.5 s, 100 in 1.0 s.

## At the same moment

| | Result |
|---|---|
| One table for up to 80 people | One gets it, the others read that it is taken. They wait about 2.2 s, because the emulator queues them |
| The same booking sent twice at once | Stored once |
| 5 administrators approve one request at once | One customer is created. The slowest waited 2.1 s |
| 5 administrators change 2,000 customers | Every action correct, 0 errors |

## The two open questions of the roadmap

| Question | Answer |
|---|---|
| "Assign a table" got slower with every round | It was the test, which reloaded without a pause. With 3 seconds between two rounds, L takes 217 ms on a computer (506 before) and **539 ms** on a phone (1,107). A part of that comes from Phase 5 |
| Scrolling the schedule of L on a phone | Still **22 ms** per frame, limit 16.7, the slowest frame 133 ms. You notice a small jerk when the later rows are drawn |

## What still misses its limit

| What | Now | Limit | Worth doing? |
|---|---|---|---|
| Pages of L on a phone | 0.8–1.1 s | 0.5 s | Not now. The start of the app alone takes 0.4 s of it |
| First visit with slow 4G, L | 8 s | 0.5 s | The limit cannot be kept on such a connection. The app itself loads 331 KiB, down from 667 |
| First answer to a tap on a phone, L | 79 ms | 50 ms | It was 53 in Phase 3. Not explained |
| Booking form and table window on a phone, L | 130 and 179 ms | 100 ms | Small |
| Phone with 1,000 bookings and 8 changes a second | Most taps without an answer | 150 ms | First see it with real Firestore, which sends only what changed |
| All JavaScript | 1,032 KiB | 850 KiB | Charts, floor and calendar load only when needed. It was 989 after Phase 5 |
| A year of reports of a very large club | 15 s, phone 23 s | 0.5 s | See [Phase 6](phase-6-results.md) |
| Customers, 2,000 | 0.41 s, slowest 0.51 | 0.5 s | No |

### Saving in a restaurant of size XL seemed slower since Phase 5: a fault of the test

An earlier version of this page said that Phase 5 made saving 0.1 s slower. **That was wrong. The app never became slower.** Since Phase 5 the
dashboard starts to read its bookings earlier. The test left it at exactly that moment, the emulator went on with those 2,000 bookings, and every
later write waited for it. 1,000 bookings a day, on a computer, middle of 4 samples in milliseconds:

| | Before Phase 5 | Phase 5, as measured | Phase 5, test waits for the dashboard |
|---|---|---|---|
| Create a booking | 342 | 479 | **339** |
| Change a booking | 278 | 414 | **276** |
| Delete a booking | 293 | 382 | **276** |
| Check in | 418 | 557 | **402** |

The app is the same in the last two columns, and it read and drew the same for each save in all three. `pages.spec.ts` and `busy.spec.ts` now wait.
The XL times for saving in every report between Phase 5 and 30 December 2026 are too high for this reason.

## Not covered by any test

- Real Firestore: its speed, its bill, and 10,000 people. Creating real logins in large numbers.
- Real phones, real networks, and a phone that sleeps for hours with the app open.
- Old event bookings without the field `eventId`. New reports would leave them out. The code always writes it, but only a look into the live data can show that none is missing.

## Checked

- 5,724 unit tests and all 109 browser tests, the rules tests and the emulator suites.
- All 70 changed lines of the app that can be tested are run by a test.
- Types, lint, duplicates and unused code without a finding. Coverage of the whole app reads 89.67% for branches on this computer, under the 90% of the CI, because
  the emulator suites do not count there.
