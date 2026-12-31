# Proposal: a small copy of the day

**Not built. It needs the owner's yes**, because it adds collections, rules and a program that runs at Google. Written in Phase 9 as the answer to one question:
would the pages open in half a second if they did not have to load every booking of the day?

## What each page needs today

All pages also need the profile and role, the venue, and the confirmed and cancelled events (they decide between Day to day and Event).

| Page | Needed for the first picture | Can come later | Needs the complete list of bookings for |
|---|---|---|---|
| Dashboard | Bookings of today and of the day before, active floor map, its tables | Guests without a name on their booking | The four numbers, and the colour of every table. The day before, because its guests can still sit there |
| Reservations | Bookings of the chosen day or event, table names | Names of the staff who took them, on the cards | The number on each status card, search, sorting, pages |
| Schedule, phone | Bookings of the chosen day, floor map, tables | Staff list, only with a window open | The order of the day, the waiting list |
| Schedule, computer | The same, with the days around it and the bookings of events | Staff list | Gaps between bookings, overlaps, nights that cross midnight |
| Restaurant floor | Floor map, tables, bookings of today and of the day before, bookings of tonight's event | Names that somebody searches for | The state of every table. **A table must never look free because a booking is missing** |
| Event floor | Floor map, tables, bookings of the event, day-to-day guests who are still there | Staff list, only with a table open | The same |
| Details | One booking, its guest | Who took it | Nothing, but it is opened from a list that is there already |
| Assign a table | Floor map, tables, all bookings that touch the wanted time | — | Which tables fit. The save checks it again in a transaction |

So nothing here can show half of a list. What Phase 9 could leave out, it did: old events, tomorrow's bookings on phones, and the staff list. The bookings themselves stay.

## The idea

| | |
|---|---|
| What | One document per venue and day, `venues/{venueId}/days/{date}`, with the bookings of that day in short form: id, table, status, start, end, guest name, number of guests, event. The totals of the dashboard are counted from it on the phone |
| Who writes it | A Cloud Function after every change of a booking. Never the app: what a phone can write, a phone can get wrong |
| Who reads it | Dashboard, both floors, the list and the schedule. The full booking is read when somebody opens it |
| What still decides | `writeReservationAtomically` and `reservationTableLocks`, exactly as now. The copy is only for looking |

## Is it worth it?

| Question | Answer |
|---|---|
| Documents to open the dashboard of L | About 60 instead of 400 |
| Time on a phone | At best what a small restaurant (S, 30 bookings) reaches today, see [Phase 9](phase-9-results.md#what-the-pages-of-a-small-restaurant-say). That is **still over half a second** |
| Size | About 250 bytes for a booking, an estimate: 75 KB for L, 250 KB for XL. The limit of a document is 1 MB |
| Live updates | **Worse.** Today a phone gets the one booking that changed. With the copy, everybody gets the whole day again after every change |
| Writes | At least one more for every change of a booking, and the run of the function |
| Many changes at once | They all change the same document. Firestore recommends about one change a second for one document; a full club may have more. It would need several documents for a day |
| Two truths | The copy is late by the time the function needs, and can miss a change. It needs a nightly check and a script that builds it again |
| A table that looks free for a moment | Possible, because the copy is late. The save would refuse it, but the hostess has already told the guest |
| Without connection | No difference. The app keeps nothing on the phone |
| Tenants and rules | New rules with `organizationId` and the lock of the organization, and new tests for them |
| Bringing it in | Function, rules, a script for the bookings of the coming days, then the app. Until all phones have the new app, both ways must work |
| 2,000 organizations, 10,000 people at once | Fewer reads when a page opens, more bytes for every change. Which one costs more is **NOT YET VERIFIED** and depends on how often people open pages |

## The alternatives

| | What it gives | Why not |
|---|---|---|
| Only totals for a day | Four numbers of the dashboard at once | The floor preview under them needs all bookings anyway |
| One small document per table with who sits there now | The colours of the floor, without the day | Must change by the clock, not only when somebody saves: a guest who does not come loses the table after an hour |
| Pages of 25 bookings from the server | A short list on the reservations page | The numbers on the status cards and the search need all of them. Bigger clubs than XL would need it |
| Firestore's own store on the phone | The second visit without a network | It keeps names and phone numbers of guests on a shared device. Only with the owner's explicit yes |

**Recommendation: not now.** It would not reach the goal of half a second, makes live changes heavier, and adds a second truth to the one thing that must never be
wrong. Look first at the [times of real users](real-users.md). If loading the bookings is slow there, start with a copy for the dashboard only, where a delay of a
second harms nobody.
