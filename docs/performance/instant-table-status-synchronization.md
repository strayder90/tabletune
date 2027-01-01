# Instant table status after a save

After somebody saved a booking, its table could still look free until Firebase reported the change. This page says why, what was done about it, and what was
measured. Local emulators on one computer: **a comparison, not a proof for production.** "Before" is commit `f9353f9a`.

## Summary

- **A saved booking now shows on every page in the same drawing in which the app says that it is saved**, whatever the listeners do. This holds for making, assigning, moving, checking
  in, freeing, cancelling, completing and deleting, in the restaurant and at events, and for deleting an event.
- With a report that comes one second late, a large restaurant on a phone waited 1,257 ms for the right colour. Now it is 44 ms.
- **A normal save costs no extra read, write or listener.** Nothing is polled, stored in the browser or added to the database.
- The transactions, table locks and security rules are unchanged. They still decide who gets a table.

## A. Root cause

A transaction and a listener are two different roads. `writeReservationAtomically` returns when the database has **accepted** a booking. The pages, however, showed what
their listener had **reported** last, and Firestore does not put the writes of a transaction into the listeners of the device by itself, as it does with a simple write. After a save the hooks
only invalidated their queries, and a query with a listener answered that with the last report: the one from before the save.

| Question | Answer |
|---|---|
| Confirmed | The app said "Reservation created." while the table was drawn free, in unit, page and browser tests on the old code |
| Confirmed | A list that did not hold the booking before, or was loaded for other days, showed nothing until its own listener spoke |
| Confirmed | `RestaurantFloorPage` had a repair of its own, for one assigned booking that was already in its list. It is why assigning from the list often looked right and the rest did not |
| Ruled out | The transaction, the locks and the calculation of the status. The database was right at every moment |
| Ruled out | The canvas. It draws what it is given, and is not built anew by a save |
| Why only sometimes | On a fast connection the report comes 30 to 40 ms after the answer. On a slow or busy one it comes later, and the gap becomes visible |
| How it was reproduced | A database double that accepts a save and reports it as two steps; and a browser test that holds the stream of the listeners back |
| Affected | Every way to save a booking, except assigning from the list while the floor of that day was open |

## B. Solution

| Part | What it does |
|---|---|
| `src/services/reservation-transactions.ts` | After the commit, and only then, it tells `observeSavedReservations` what the booking was before and what it is now |
| `src/hooks/showingSaved.ts` | Runs a save, and puts the result into every query that shows bookings, in one drawing |
| `src/hooks/liveSaves.ts` | Remembers per listener which saves it has not reported yet, and puts them into older reports and older reads |
| `src/hooks/savedBookings.ts` | The rules, as pure functions: what is outdated, what is reported, where a booking belongs |
| `src/hooks/liveQuery.ts` | A query names its `bookings` scope: which bookings it holds, and in which order |

- **Missing bookings and other days.** The scope repeats the filters of the query: organization, venue, event, kind and days. A booking goes into every loaded query that would find it, and out of all
  others. A query that nobody has loaded stays unloaded, so it is never taken for an empty one.
- **Changed times.** What is shown is what the transaction stored, with its adjusted times, and not what the form had asked for.
- **Which one is newer.** The transaction has read the version that it replaces. A report with that version or an older one does not know of the save, and any later one does. Only times of the server are
  compared, never the clock of the device.
- **Changes of colleagues** win as soon as they are reported. If a colleague deletes the booking before its first report, no list can tell that from an old list. After 5 seconds the one booking is then
  read, at most four times, each time after twice as long.
- **Failed saves** publish nothing, so there is nothing to take back.
- **Uncertain saves.** If the line breaks right after a new booking was accepted, the app asks the database once whether it has the booking. That also covers people who may only create bookings, for whom Firestore's own second try ends in a refusal.
- **Limits.** What is kept belongs to one signed-in person and lives in memory. It ends with the report, with a refused listener, at the latest 155 seconds after the save, and at once on sign-out.

## C. Behaviour

"Late" means that the test holds the report back. Browser tests ran on a computer and on a phone.

| Scenario | Before | After | Verified by |
|---|---|---|---|
| Create reservation on table | Free after the success message | Reserved with it | Unit, page, browser |
| Assign existing reservation | Right only if the floor already held the booking | Reserved at once | Unit, page, browser |
| Assign from schedule | Free until the report | Reserved at once, also in the scheduler | Browser |
| Select scheduled guest in the table's form | Free until the report | Reserved at once, with the new times of late guests | Unit, page, browser |
| Move reservation | Old table reserved, new one free | Both change in one drawing | Unit, page, browser (scheduler, computer) |
| Check in | Reserved until the report | Occupied at once | Unit, page, browser |
| Free table | Occupied until the report | Free at once | Unit, page, browser |
| Cancel, complete, delete | Reserved until the report | Free at once | Unit, page, browser |
| Event reservation, new, assigned, checked in | Free until the report | Right at once, on all event floors | Unit, page, browser |
| Delete an event | Tables held until the reports, for a team member | Free at once | Unit |
| Delayed listener | The gap itself | No effect | All of the above |
| Stale snapshot or late read | Could show the old state | Gets the save put into it | Unit |
| Concurrent employees | One winner | One winner. The other is told, and sees the guests of the winner | Unit, page, emulator, browser |
| Rapid assignments | All free until the reports | All reserved | Unit, browser |
| Failed save | Table free, form keeps its text | The same, and the next try takes the table | Page, browser |
| Guest details not saved after the booking | Table free until the report | Table reserved, the form says what is missing, no second booking | Page |
| Answer lost after a new booking was accepted | Reported as failed, the next try could book twice | Found and shown | Unit, page, emulator |

## D. Speed

Old and new code as production builds, in turn on the same data and in the same browser. A phone is a computer slowed down four times.

### One save

Large restaurant (L), phone, reports arriving as they do. 20 saves each, middle value and in brackets p95.

| ms | Before | After | Difference |
|---|---|---|---|
| Create: tap to progress bar | 90 (149) | 91 (157) | Same |
| Create: tap to saved | 523 (570) | 510 (558) | Same |
| **Create: saved to right table** | **129 (190)** | **50 (106)** | **-79** |
| **Check in: saved to right table** | **123 (183)** | **45 (99)** | **-78** |
| **Free: saved to right table** | **122 (182)** | **44 (95)** | **-78** |
| Assign: saved to right table | 53 (56) | 49 (99) | Same |
| **Wrong colour after the success message**, create, check in, free | **81 to 82** | **0** | **Gone** |
| Saved to report of the listener, create | 36 (108) | 41 (131) | Same |

The same with reports that come one second late (middle values, 8 saves each at L, 6 at XL, 10 for the lists; too few for a p95):

| Saved to right on screen, ms | Before | After |
|---|---|---|
| Create, L / XL | 1,257 / 1,722 | 44 / 49 |
| Check in, L / XL | 1,250 / 1,772 | 38 / 42 |
| Free, L / XL | 1,251 / 1,750 | 38 / 44 |
| Assign, L / XL | 48 / 59 | 42 / 48 |
| Reservation list, L | 1,174 | 79 |
| Scheduler, L | 1,295 | 249 |
| List of a colleague, L (their reports are not late) | 117 | 100 |
| Scheduler of a colleague, L | 252 | 257 |

On a computer (L, 10 saves each) it is 26 → 7 ms for create, 20 → 6 for check in and 23 → 6 for free, and 15 to 19 ms of a wrong colour became none.

Moving guests was tested, but not timed on its own: it is the same save as assigning. S and M were only used to try out the measurement.

| Per save | Before | After |
|---|---|---|
| Extra Firestore reads | 0 | 0 |
| Writes | The booking and the locks of its tables | The same |
| Extra listeners | 0, but 1 with about 310 bookings for the first assignment on a floor | 0 |
| React commits (create / check in / free / assign) | 12 / 8 / 8 / 9 | 12 / 8 / 8 / 9 |
| React work, phone L | 94 / 37 / 37 / 45 ms | 99 / 39 / 37 / 42 ms |
| Redraws of canvas layers | 2, assign 3 | 3 |
| New canvases | 0 | 0 |

The one extra redraw is the report that follows the save and brings the server's own times.

### The app as a whole

The project's own benchmark, large restaurant, 20 samples on the phone and 10 on the computer. A change counts from 20% **and** 35 ms.

| Middle value, ms | Phone before | Phone after | Computer before | Computer after | Verdict |
|---|---|---|---|---|---|
| Dashboard | 820 | 817 | 230 | 234 | Same |
| Reservations | 825 | 844 | 251 | 251 | Same |
| Schedule | 813 | 818 | 305 | 310 | Same |
| Floor | 988 | 991 | 259 | 252 | Same |
| Create a reservation | 511 | 459 | 179 | 168 | Same |
| Edit a reservation | 260 | 269 | 138 | 146 | Same |
| Delete a reservation | 262 | 226 | 137 | 129 | Same |
| Check in | 355 | 345 | 228 | 192 | Same |
| **Assign a table, until the message** | **476** | **578** | 195 | 190 | **Slower on the phone**, see below |
| First visit on slow 4G | 6,617 | 6,654 | 6,175 | 6,189 | Same |
| Download at startup / all, KiB | 335 / 1,052 | 337 / 1,054 | | | Same |

All other rows of the benchmark are the same too, on both devices.

**The slower message after an assignment** is real, and it is the price of a right floor. The benchmark stops at the words "Table assigned." Until now the page asked for a shorter list of days at that moment, so **the floor was gone from the screen while the message appeared**, in 10 of 10 rounds.
It came back later. Now the message and the floor with the right table are drawn together. The same steps, old and new in turn, 10 rounds each on the phone:

| ms | Before | After |
|---|---|---|
| Until the message | 509 | 577 |
| **Until the message and the right table** | **797** | **577** |
| Listeners opened and bookings loaded for it | 1 and about 310 | 0 and 0 |

Runs: `20261231T234051Z-mobile` and `20270101T000241Z-desktop` before, `20261231T235138Z-mobile` and `20270101T000630Z-desktop` after, `20261231T234044Z-bundle` and `20261231T234047Z-bundle`. The pages of S, M and XL were not measured again, and the
benchmark has no event floor: that page is NOT MEASURED.

## E. Tests

| What | Result |
|---|---|
| Unit and page tests | 5,894 passed. New: 33 in `savedReservations.hooks.test.tsx`, 12 in `instantTables.test.tsx` |
| Emulator tests with the real rules | 101 passed. New: 5 in `reservation-transactions.emulator.test.ts` |
| Tests of the security rules | All passed |
| Browser tests | 157 passed. New: 22 in `e2e/instant-tables.spec.ts`: 10 journeys on a computer and on a phone, and 2 on a computer |
| Repeated browser tests | The 22 new ones five times in a row on the final code: 110 of 110 passed |
| Coverage of changed lines | 100% in all eight files: `events.hooks` 1/1, `liveQuery` 17/17, `reservations.hooks` 24/24, `RestaurantFloorPage` 8/8, `reservation-transactions` 31/31, `liveSaves` 25/25, `savedBookings` 18/18, `showingSaved` 58/58 |
| Coverage of all unit tests | 94.6% statements, 91.4% branches, 93.9% functions, 96.0% lines, without the emulator tests |
| Typecheck, lint, duplication | No errors, no warnings, no new duplicates |

**They fail on the old code.** The first 20 tests of the hooks: 17 failed. The first 10 of the pages: 9 failed. The browser tests: 17 of 22 failed. The rest had been right before and stays protected. The tests that came after
the review were checked the other way round: each repair was taken out of a copy, and its test failed.

One older test changed: in `RestaurantFloorPage.test.tsx` the double of the save now also changes the bookings, as the real one does. Its assertion is the same.

## F. Security and integrity

| Question | Answer |
|---|---|
| Transactions and table locks | Unchanged. What is shown is never used to decide a save |
| Firestore rules, indexes, schema | Not touched |
| Authorization checks | Unchanged |
| Organization and venue isolation | A booking only goes into queries that name its organization, and its venue, event or id. Tested with other organizations, venues and events |
| Other people on the same device | A save that is still under way at sign-out shows nothing to the next person. Tested, also while that person saves something |
| Lost access | The kept bookings go with the refused listener, and the page shows its error. Tested |
| Data in the browser | Memory only |
| Extra writes in normal use | None |
| Live Firebase | Never used. Emulators and invented data only |

An independent review and a security review read the whole change. They found no leak and no fault in the normal case, but several rare gaps in time. All of those that could show or save something wrong were closed, each with a test.

## G. What remains

- **A colleague deletes or moves a booking before its first report arrives here:** the table can look reserved for 5 seconds, until the booking is read again. The transaction decides correctly meanwhile.
- **The answer is lost and the line stays dead:** the app cannot find out whether the booking exists, and reports a failure. Trying again can then book guests without a table twice. A real cure needs a key per
  booking attempt, which this task excluded.
- **Slow phones:** the progress bar of a new booking appears after 90 ms in the middle, but after 157 ms at p95, and after 154 ms in a very large restaurant (173 before). Under 100 ms is not always reached. This is older than this change.
- **The scheduler takes about 250 ms** to show a new booking in a large restaurant on a phone, because it draws the whole day.
- **The message after an assignment** comes about 70 to 100 ms later on a phone, together with the floor (section D). At 578 ms it is over the 500 ms limit of the benchmark; before it was just under it.
- Real Firestore, real phones and mobile networks were **not measured**.
