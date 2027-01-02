# Scalability

What happens when a restaurant, a team or the number of customers grows. Measured on 29 December 2026, after Phase 2, with
local emulators, so read the times as growth and not as production. The pages are faster since then, see [Phase 7](phase-7-results.md); how they grow is the same.
How it was before: [Phase 3](phase-3-results.md), [Phase 2](phase-2-results.md) and [Baseline](baseline.md). The plan is **2,000 organizations with 15, 50 or 80 people**, about 100,000 people in total.

## The short answer

| Grows | Holds? | Evidence |
|---|---|---|
| The number of organizations, up to 2,000 | **Yes, for the reads** | A restaurant reads exactly the same documents alone and among 2,000 complete organizations |
| Administration, up to 2,000 customers | Works, a little over the limit | 0.6–0.7 s on a computer. It still loads every organization, but owners and payments only for the 10 on the screen: about 2,000 documents instead of 6,002 |
| Reservations in one day | **Computer: yes. Phone: only up to a few hundred** | 1,000 a day: the list takes 0.8 s on a computer and 1.8 s on a phone, the schedule 1.0 and 1.9 s |
| Guests in the guest book | **Yes** | No page loads the guest book any more. With 100,000 guests Analytics opens in 0.8 s |
| A team of 80 on one evening | No lost or double bookings | 960 changes in 3 rounds, none lost. The times are mostly the emulator's |
| 10,000 people at work at once | **NOT YET VERIFIED** | Prepared as a [test in the cloud](cloud-load-test.md), see Phase 7 below |

## The datasets

| | S | M | L | XL |
|---|---|---|---|---|
| Reservations today | 30 | 150 | 300 | 1,000 |
| Guests in the guest book | 30 | 2,000 | 10,000 | 100,000 |
| Tables of the floor | 10 | 49 | 98 | 246 |
| Users | 5 | 20 | 50 | 80 |

XL is beyond what the plans are made for. It shows where the app breaks.

## A restaurant that grows

Middle value until the page is ready, on a computer. The limit is 500 ms.

| Page | S | M | L | XL | Documents S → XL |
|---|---|---|---|---|---|
| Dashboard | 465 | 508 | 558 | 817 | 62 → 1,436 |
| Reservations | 468 | 500 | 543 | 806 | 67 → 1,506 |
| Schedule | 482 | 548 | 625 | 1,034 | 67 → 1,506 |
| Floor map | 492 | 546 | 601 | 862 | 62 → 1,436 |
| Events | 416 | 422 | 435 | 489 | 21 → 179 |
| Staff | 433 | 447 | 458 | 512 | 29 → 262 |
| Analytics | 472 | 508 | 555 | 834 | 65 → 1,592 |

The documents are those of plain reads and of listening together. Each one arrives once. Before Phase 2 a live list was read **and** listened to. The
Firestore library joins two such questions into one, so that pair was one request already; what it cost was the work of going through the list twice.

What still grows is the number of bookings of the day: the pages load all of them. Since Phase 3 a phone draws the first 15 rows of the schedule at once and
the rest right after. The dashboard draws its floor preview with a third of the elements since Phase 5.

## More organizations

One restaurant with 300 reservations a day and 50 people, first alone and then among 2,000 complete organizations with 100,000 people:

| Page | Documents, alone | Documents, among 2,000 | Alone | Among 2,000 |
|---|---|---|---|---|
| Dashboard | 482 | 482 | 0.6 s | 0.8 s |
| Reservations | 522 | 522 | 0.6 s | 1.4 s |
| Schedule | 522 | 522 | 0.7 s | 1.5 s |
| Analytics | 522 | 522 | 0.6 s | 1.3 s |
| Events | 73 | 73 | 0.4 s | 0.5 s |
| Staff | 126 | 126 | 0.5 s | 1.1 s |

The app does the same work in both cases, so no query looks across organizations. The extra time comes from the emulator, which searches a
collection more slowly the more there is in it. Firestore answers from an index instead, so its time should follow the number of results. That is what
its documentation says; we have not measured it ourselves.

Administration, middle value on a computer:

| Customers | 100 | 500 | 1,000 | 2,000 | 2,000 complete organizations |
|---|---|---|---|---|---|
| Open the list | 0.50 s | 0.58 s | 0.61 s | 0.73 s | 0.84 s |
| Documents | 122 | 522 | 1,022 | 2,022 | 2,023 |
| Search in it | 16 ms | 18 ms | 16 ms | 17 ms | 17 ms |

The first search of a visit also loads all owners, once. A click in the moment they arrive waits for them: with 2,000 customers up to 0.2 s.

The Overview, measured on 1 January 2027. The [summary of payments](../pages/administration.md#what-it-reads) costs 1 document, however many customers there are:

| Customers | 10 | 50 | 200 | 1,000 |
|---|---|---|---|---|
| Open the Overview | 0.18 s | 0.19 s | 0.21 s | 0.29 s |
| Documents | 13 | 53 | 203 | 1,003 |
| Listeners | 4 | 4 | 4 | 4 |
| List every payment in its window | 74 ms | 107 ms | 122 ms | 0.26 s |

Every saved payment changes the one summary. When five administrators save in the same moment, one after another gets through: 0.7 s in
the middle, 3.7 s at most, 110 saves without an error.

## A team of 80

| 80 people with 200 reservations in their venue | Middle value | |
|---|---|---|
| Emulator alone, a write without the app | 984 ms | So the times below say little about the app |
| Save a change while everybody watches | 741–754 ms | |
| A colleague sees it | 1,181–1,216 ms | |
| 80 people save in the same moment, nobody watches | 147–280 ms | 960 changes, 0 errors, nothing lost |

- One change goes to the 16 people who look at that venue, not to the 80 of the organization.
- 80 people who book **the same** table at once: exactly one gets it, and all others read that the table is already taken.
  In 725 tries nobody saw "no permission" any more; before it were 82. They still wait about 2 s, because the emulator makes them queue.

On the screen, while the team works:

| | Computer: switch tab | Phone: switch tab | Phone: scroll |
|---|---|---|---|
| 300 reservations, 2 changes a second | 17 ms | 81 ms, the slowest 146 | 20 ms per frame |
| 1,000 reservations, 8 changes a second | 29 ms | **5 of 8 taps without an answer** | 181 ms per frame, 3 of 4 tries failed |

The limits are 150 ms for a tab and 16.7 ms per frame.

**The emulator makes this much heavier than it should be.** After one changed note in a list of 300 bookings it sends all 300 again: 420 KB, measured on
29 December 2026. With 1,000 bookings and 8 changes a second that is about 11 MB a second, and most of the phone's time goes into reading it.
Firestore documents that a listener gets only what changed; we have not measured that ourselves. So a phone on a very busy evening is
**NOT YET VERIFIED**, and only the separate project of Phase 7 can show it.

## What it would cost to read

An **estimate**, not a bill. Price: 0.03 US dollars for 100,000 reads
([Firestore pricing](https://cloud.google.com/firestore/pricing), Standard edition in us-central1, looked up in December 2026; other regions differ,
and we have not checked which one ours is). Reads by the security rules, writes, storage and the free quota are left out.

Assumption: everybody opens the reservations page 20 times a day, 30 days a month, and every time everything is read again.

| | Documents per visit | Reads a month | Per organization | 2,000 of them |
|---|---|---|---|---|
| 15 people, 150 reservations a day (M) | 252, was 402 | 2.3 million | about 0.70 dollars | about 1,400 dollars, was 2,200 |
| 50 people, 300 reservations a day (L) | 522, was 822 | 15.7 million | about 5 dollars | about 9,400 dollars, was 14,800 |
| 80 people, 1,000 reservations a day (XL) | 1,506, was 2,506 | 72 million | about 22 dollars | about 43,000 dollars, was 72,000 |

Phase 2 saves more than a third, because the name of a guest is no longer a read of its own. Bookings from before the change have no name
yet, so the saving grows as new ones replace them.

## Phase 7: 10,000 people at work

One computer cannot show this, because the people, the app and the database share it. What it could show on 30 December 2026: with 10 to 2,500 people nothing was
lost, doubled or shown to strangers, and the emulator gives up at 100 people with open lists. See [Phase 7](phase-7-results.md#people-at-work).

The test in a separate Firebase project is written, **not started and not approved**: steps, cost and what counts as passed are in [Load test in the cloud](cloud-load-test.md).
The 10,000 are an assumption: one person in ten.
