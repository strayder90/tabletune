# Scalability

What happens when a restaurant, a team or the number of customers grows. Measured on 28 December 2026 with local emulators, so read the
times as growth and not as production. The plan is **2,000 organizations with 15, 50 or 80 people**, about 100,000 people in total.

## The short answer

| Grows | Holds? | Evidence |
|---|---|---|
| The number of organizations, up to 2,000 | **Yes, for the reads** | A restaurant reads exactly the same documents alone and among 2,000 complete organizations |
| Administration, up to 2,000 customers | Works, but too slowly | It loads every organization, owner and payment on every visit: 6,002 documents, and 4,001 of them a second time by listening |
| Reservations in one day | **No, not above a few hundred** | 1,000 a day: the list takes 16 s on a computer and does not open within 30 s on a phone |
| Guests in the guest book | **No, not above a few thousand** | Analytics loads all of them: 2,000 take 0.8 s, 10,000 do not load within 30 s |
| A team of 80 on one evening | No lost or double bookings | 960 changes in 3 rounds, none lost. The times are mostly the emulator's |
| 10,000 people at work at once | **NOT YET VERIFIED** | Needs a separate Firebase project, see Phase 7 below |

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
| Dashboard | 529 | 643 | 727 | 1,282 | 63 → 1,436 |
| Reservations | 603 | 816 | 1,772 | 15,768 | 97 → 2,506 |
| Schedule | 619 | 976 | 1,622 | 17,244 | 97 → 2,506 |
| Floor map | 549 | 732 | 1,305 | 1,538 | 63 → 1,437 |
| Events | 427 | 443 | 744 | 773 | 21 → 179 |
| Staff | 440 | 450 | 464 | 538 | 29 → 262 |
| Analytics | 483 | 820 | over 30 s | over 30 s | 77 → everything |

The documents are those the app asks for. It also **listens** to most of them, and so gets them a second time: on the reservations page of L 822 are
read and 452 of these also arrive by listening. Whether Firestore bills such a pair once or twice is not known yet; Phase 2 finds out.

Two things grow with the data and explain most of it: a separate read for the name of every guest of the day, and the whole guest book for
Analytics. Pages that need neither stay flat.

## More organizations

One restaurant with 300 reservations a day and 50 people, first alone and then among 2,000 complete organizations with 100,000 people:

| Page | Documents, alone | Documents, among 2,000 | Alone | Among 2,000 |
|---|---|---|---|---|
| Dashboard | 482 | 482 | 0.8 s | 1.0 s |
| Reservations | 822 | 822 | 1.9 s | 3.7 s |
| Schedule | 822 | 822 | 1.7 s | 2.6 s |
| Events | 73 | 73 | 0.5 s | 0.6 s |
| Staff | 126 | 126 | 0.5 s | 1.2 s |

The app does the same work in both cases, so no query looks across organizations. The extra time comes from the emulator, which searches a
collection more slowly the more there is in it. Firestore answers from an index instead, so its time should follow the number of results. That is what
its documentation says; we have not measured it ourselves.

Administration, middle value on a computer:

| Customers | 100 | 500 | 1,000 | 2,000 | 2,000 complete organizations |
|---|---|---|---|---|---|
| Open the list | 0.49 s | 0.68 s | 0.79 s | 1.46 s | 2.20 s |
| Documents | 302 | 1,502 | 3,002 | 6,002 | 6,004 |
| Search in it | 13 ms | 10 ms | 12 ms | 13 ms | 11 ms |

## A team of 80

| 80 people with 200 reservations in their venue | Middle value | |
|---|---|---|
| Emulator alone, a write without the app | 1,114 ms | So the times below say little about the app |
| Save a change while everybody watches | 529–585 ms | |
| A colleague sees it | 1,084–1,120 ms | |
| 80 people save in the same moment, nobody watches | 150–237 ms | 960 changes, 0 errors, nothing lost |

- One change goes to the 16 people who look at that venue, not to the 80 of the organization.
- 80 people who book **the same** table at once: exactly one gets it. The others wait about 2 s, and some see "no permission"
  instead of "this table is already taken".

On the screen, while the team works:

| | Computer: switch tab | Phone: switch tab | Phone: scroll |
|---|---|---|---|
| 300 reservations, 2 changes a second | 27 ms | 198 ms | 35 ms per frame |
| 1,000 reservations, 8 changes a second | 142 ms | 1.4 s, and most clicks without an answer | 266 ms per frame |

The limits are 150 ms for a tab and 16.7 ms per frame.

## What it would cost to read

An **estimate**, not a bill. Price: 0.03 US dollars for 100,000 reads
([Firestore pricing](https://cloud.google.com/firestore/pricing), Standard edition in us-central1, looked up in December 2026; other regions differ,
and we have not checked which one ours is). Reads by the security rules, writes, storage and the free quota are left out.
If the documents that arrive twice are billed twice, add about half.

Assumption: everybody opens the reservations page 20 times a day, 30 days a month, and every time everything is read again.

| | Documents per visit | Reads a month | Per organization | 2,000 of them |
|---|---|---|---|---|
| 15 people, 150 reservations a day (M) | 402 | 3.6 million | about 1 dollar | about 2,200 dollars |
| 50 people, 300 reservations a day (L) | 822 | 24.7 million | about 7 dollars | about 14,800 dollars |
| 80 people, 1,000 reservations a day (XL) | 2,506 | 120 million | about 36 dollars | about 72,000 dollars |

So fewer documents per visit is about money as well as speed. Guest names alone are about 300 of the 822 in L.

## Phase 7: 10,000 people at work

One computer cannot show this, because the people, the app and the database would share it. The plan, **not started and not approved**:

1. A separate Firebase project only for tests, never `tabletuneio`. It costs money: agree a budget and an alert first.
2. The data of `platform.spec.ts`: 2,000 organizations and 100,000 people.
3. Simulated people from several machines: 100, then 1,000, then 10,000 at work, each with about 5 open lists and one change every 5 minutes. That is
   about 33 changes and, with 16 viewers each, about 530 updates a second.
4. Look at the time to save, the time until a colleague sees it, refusals, and the reads that are billed.
5. Stop at the first step that misses a limit, repair it, and repeat that step.

The 10,000 are an assumption: one person in ten.
