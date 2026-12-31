# Optimization roadmap

What to repair, in which order, and what we expect from it. Based on the [baseline](baseline.md) of 28 December 2026. Phases 2 to
6 and the local part of 7 are done, see the results of [Phase 2](phase-2-results.md), [Phase 3](phase-3-results.md), [Phase 4](phase-4-results.md), [Phase 5](phase-5-results.md),
[Phase 6](phase-6-results.md) and [Phase 7](phase-7-results.md). **Every phase starts only after the owner of the product has approved its plan.**

## Findings, most important first

"L" is a restaurant with 300 reservations a day, 10,000 guests and 50 people; "XL" has 1,000, 100,000 and 80. Times are middle values from before
Phase 2. Solved since then: 1, 2, 4, 6 and 9. Better, but not under the limit: 3, 5, 7, 8 and 10. Untouched: 11. How it is now: [Phase 7](phase-7-results.md).

| # | Problem | Measured | Cause | Phase |
|---|---|---|---|---|
| 1 | Reservations, schedule and floor map get slow with every booking | L 1.3–1.8 s, XL 1.5–17 s on a computer; XL does not open on a phone | The name of every guest is read on its own. `getGuestsByIds` asks for 30 at once, the rules refuse that, and then 300 single reads follow | 2 |
| 2 | Analytics does not open in a large restaurant | L and XL: no answer within 30 s | `useAnalyticsData` loads the whole guest book, although it shows the names of a few guests | 2 |
| 3 | The first start is slow on a mobile connection | 7 s (S) to 11 s (L) on slow 4G | 667 KiB of compressed JavaScript before the first page, limit 400 | 4 |
| 4 | Live lists arrive twice | L reservations page: 822 documents read, 452 of them again by listening | `useLiveQuery` reads **and** listens | 2 |
| 5 | Administration loads all customers on every visit | 2,000 customers: 6,002 documents, 1.5–2.2 s | Organizations, owners and payments are loaded whole for every tab | 2 |
| 6 | Two people book the same table at once: one waits 2 s and may read "no permission" | 82 of 725 tries with 15 to 80 people | The transaction is refused by the rules before the app sees that the table is taken. There was never a double booking | 2 |
| 7 | Phones are 2 to 5 times slower than computers on the same page | L: dashboard 2.9 s, floor map 4.6 s, schedule 5.4 s | Too much is drawn at once: the dashboard has 2,670 elements, the schedule 2,072 | 3, 5 |
| 8 | Dialogs open late on a phone | L booking form 603 ms, a table on the floor plan 776 ms, limit 100 | Partly the clocks that were built for every time on the form, repaired in Phase 2. The rest is for Phase 3 to find | 3 |
| 9 | A table on the floor plan of XL opens after 5 seconds, also on a computer | 5,231 ms; L 112 ms | The guest names of problem 1, which were still loading. Now 109 ms | 2 |
| 10 | A busy evening is heavy for a phone | Tab 198 ms, scrolling 35 ms per frame; with 1,000 bookings most clicks get no answer | Every change formats and draws the whole day again (`liveReads.ts`) | 2, 3 |
| 11 | Fonts hold up the first picture | Seen in `index.html`, not measured: the test may not reach Google | Two style sheets of Google Fonts load before anything is drawn | 4 |

Seen on the way, about use and not speed, for the owner to decide:

- Repaired on 30 December 2026: the list of reservations followed the internal ids. Now the earliest guests come first.
- Repaired in Phase 3: whoever edited a booking on page 2 of the list was back on page 1 after saving.

## Phase 2

**Done.** This was the plan; what came out of it is in the [results](phase-2-results.md).

**Firestore and data access.** One step at a time, each with a test, a measurement before and after, and a row in [Progress](progress.md).

| Step | Change | Files | Expected | Needs approval |
|---|---|---|---|---|
| 1 | Keep the guest's name on the reservation. New and changed bookings carry it; where it is missing the app looks it up as today, so old data needs no migration. Editing a guest renames their coming bookings | `types/firestore.ts`, `services/reservations.ts`, `reservation-transactions.ts`, `guests.ts`, `hooks/guests.hooks.ts`, the pages that call `useBookingGuests`, `firestore.rules` and its tests | L reservations 822 → about 520 documents, 1.8 s → under 1 s. XL 2,506 → about 1,500, 16 s → 2–3 s | **Yes: new field in the database, and a rule for it** |
| 2 | Show live lists from the listener alone. The plain read stays for when listening is refused or silent | `hooks/liveQuery.ts`, `services/liveReads.ts` | Every live list arrives once instead of twice | No |
| 3 | Analytics reads only the guests it names | `useAnalyticsData.ts`, `analyticsGuestAggregations.ts`, `hooks/guests.hooks.ts` | L: from no answer to about 1 s | No. Guests deleted meanwhile would count in "repeat guests" |
| 4 | Administration loads what the open tab shows: payments and owners only for the 10 customers on the screen, and all owners once somebody searches | `administration.hooks.ts`, `services/payments.ts`, `services/users.ts`, `AdministrationPage.tsx` | 2,000 customers: 6,002 → about 2,000 documents, 1.5 s → under 1 s | No. A search for an owner takes a moment longer the first time |
| 5 | Two people, one table: check the table again after a refusal, and say "already taken" | `reservation-transactions.ts` | No "no permission" any more | No |
| 6 | Format only the documents that changed | `services/liveReads.ts` | Less work for every change by a colleague | No |

The expected values are estimates. Only two of them rest on a trial: reading guests one by one, without the refused question first, took L from 1.42
to 1.31 s and XL from about 22 to 6.6 s. In XL about 5 of the remaining 7 seconds were still spent on those guests, which is why step 1 does
away with them.

**If the new field is not wanted:** read the guests one by one, first those on the screen. That needs no change to the database and helps XL, but L
only by about 0.1 s, and no document is saved.

**What Phase 2 will not reach:** pages under 500 ms everywhere. Even Settings, which reads almost nothing, takes 386 ms on a computer and 637 on a
phone, because the app itself has to start first. That is Phase 4.

**Done when** every step is measured with `npm run perf:baseline`, no row is slower than before, all tests pass, the rules tests cover the new field,
and what still misses its limit is listed.

## Phases 3 to 7

| Phase | First things to do | Goal |
|---|---|---|
| 3. Schedule and reservations, **done** | Draw only the rows and bookings on the screen; keep the booking form ready; redraw only the booking that changed; load the profiles of waiting guests only when somebody is picked (`useSeatableReservations`); work out the opening hours once per day, not per booking (`getServicePeriods`) | Schedule L under 1 s on a phone, tab under 150 ms on a busy evening |
| 4. Start and download, **done** | Split the code by entry point; show a loader at once; fonts from the app itself; a smaller offline copy ([results](phase-4-results.md)) | Start under 400 KiB, all under 850 KiB |
| 5. Dashboard, floor maps, editor, **done** | Draw the floor preview with a third of the elements; draw the canvas once and at the right size; no fixed wait before a page ([results](phase-5-results.md)) | Dashboard L under 1 s on a phone |
| 6. Analytics and reports, **done** | Only event bookings, read month by month ([results](phase-6-results.md)). Totals kept in the database are [a proposal](phase-6-results.md#a-proposal-saved-totals) | A year of XL opens |
| 7. Load test and readiness, **local part done** | [Results](phase-7-results.md). Still open: [10,000 people at work](cloud-load-test.md) in a separate project | Proof for 2,000 organizations |
| 9. Pages on a phone, **done**, goal missed | Ask before the page is there, ask for less, read in one go ([results](phase-9-results.md)) | L under 0.5 s on a phone |
| 9.1 Hardening, **code done**, last measurements open | Pages that stay as fast when a venue has years of events, no free table while something is unknown, fewer people read ([results](phase-9.1-results.md)) | Nothing slower than Phase 9 |

### Next, if wanted

1. The [test in the cloud](cloud-load-test.md), the only way to know about 10,000 people. About 6 to 15 dollars for one run, proposed budget 50.
2. Look at a year of reports with real Firestore, then decide about saved totals.
3. Leave yesterday's finished bookings out of the dashboard and the restaurant floor. It needs a new index for the status and saves little on a normal day.
4. Try a slow phone against real Firestore, to see whether tapping on while a large answer arrives makes it start again as the emulator does ([results](phase-9.1-results.md#slow-connections)).

## Checks

The first one runs since 30 December 2026. The weekly one is a proposal.

| When | What | Blocks a merge? |
|---|---|---|
| Every pull request | `npm run check:download` after the build: seconds. See [Budgets](budgets.md#on-every-pull-request) | When the download clearly grows. The limit itself is missed today |
| Once a week, or by hand | `npm run perf:verify`, with the report as an attachment | No. Computers in the cloud are too uneven for milliseconds |
| Before the end of a phase | `npm run perf:baseline` on the same computer as before | The owner decides with the report |
