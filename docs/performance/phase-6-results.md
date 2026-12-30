# Phase 6: analytics and reports

What this phase changed, and what it did not reach. Measured on 30 December 2026.

## Before and after

A very large club and restaurant in one: 1,000 bookings a day. Its three years of reports hold 51,948 event bookings, 16,913 of them from the last year, and 36,500
restaurant bookings beside them. From the click on a period until its numbers are on the screen:

| | Before, both devices | Now, computer | Now, phone | Bookings read now |
|---|---|---|---|---|
| This week | not measured | 1.2 s | 1.8 s | 81 |
| The last year | **no answer in 30 s** | 15.2 s | 22.8 s | 16,913 |
| The last 2 years, opened after it | not reached | 16.0 s | 25.4 s | 17,458 more |
| The last 3 years, opened after that | not reached | 16.4 s | 27.7 s | 17,444 more |

Middle of 4 samples each, runs `20261230T095841Z-reports` and `20261230T103003Z-baseline`. The limit of 500 ms is missed in every row.

**Most of these seconds belong to the emulator.** It looks through all 88,000 bookings for every question, about one second each time, and a year is asked for in
13 questions. Firestore answers from an index instead. How long a year takes there is **NOT YET VERIFIED**.

**A part of them is the app's own.** Receiving, preparing and counting so many bookings keeps the browser busy for 2 to 3 seconds in all on a computer and 9 to 15 on a phone.
Real Firestore will not take that away. A year of a very large club is a report for a computer.

## What changed

| Change | Why it helps |
|---|---|
| The database leaves out restaurant bookings (`eventId >= ''`) | Reports never counted them, but read them all. By calculation that is 365,000 documents for a year with 1,000 a day |
| A long period is read month by month, four at a time, and each month is kept for 5 minutes | Another period, or Retry after a lost connection, reads only what is missing |
| A report keeps 7 fields of a booking instead of all | Less memory for years of bookings |
| The day of a booking is found by searching a list of day starts, not by calculating with dates | Three years are counted without a long pause |

## What is correct now and was not before

- **Days follow the time zone of the venue.** They used to follow the device, so an owner abroad saw other numbers than the team.
- A booking counts on the day it was **made**. Editing, cancelling or a late update does not move it, and a deleted one disappears. That was so before, and tests hold it now.
- If one month cannot be read, the report shows an error and Retry, never a part of a year as if it were all of it.
- A period may be ten years long at most. While somebody types a year, it passes through "0202", which would be 1,800 years.

Not changed: reports count bookings for **events** only. A restaurant without events sees an empty report.

## What still takes long

Every event booking of the period is still read, because the database cannot count the best and the returning guests by itself. So the time and the reads grow with the
period: 16,913 reads for a year of this very large club, about half a US cent.

## A proposal: saved totals

**Not built. It needs the owner's yes**, because it adds collections, rules and a program that runs at Google.

| | |
|---|---|
| What | One document per venue and day (`organizations/{organizationId}/analyticsDaily`) and per month (`analyticsMonthly`), with the number of bookings for each event and guest |
| Who writes it | A Cloud Function after every change of a booking. The app itself must not: a total that a phone can write is a total that a phone can get wrong |
| What it saves | A year is about 12 documents instead of 17,000 |
| What it costs | At least one more write for every new, moved or deleted booking. With 2,000 organizations and 150 new bookings a day each: 9 million a month, about 8 US dollars, plus the function itself |
| What must be deployed | The function, new rules, and once a script that counts all old bookings |
| Risks | Two truths that can drift apart: a function can run twice or late. It needs a nightly check against the bookings. One guest list a month can outgrow the 1 MB of a document |

**Recommendation: not now.** First see how long a year takes with real Firestore. Half a cent for a yearly report of the largest club is no reason to build it.

## Has to be deployed

One new index for `reservations`: `organizationId, venueId, createdAt, eventId`. The normal deploy of the app brings it along. Until Firebase has built it, reports
show the same numbers and only read more. No rules and no data changed.

## Checked

- 5,724 unit tests and all 109 browser tests, the rules tests and the emulator suites.
- All 70 changed lines of the app that can be tested are run by a test.
- Types, lint, duplicates and unused code without a finding. Coverage of the whole app reads 89.67% for branches on this computer, under the 90% of the CI, because
  the emulator suites do not count there.
- New: four years of bookings counted by the report and one by one, days with a change of the clocks, a browser test for a year with both kinds of bookings, and the
  filters against the real security rules.
- A security review found one mistake, repaired before release: with no index at all, a report over several months counted every booking once per month.
