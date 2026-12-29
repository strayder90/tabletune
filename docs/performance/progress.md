# Progress

Everything is planned for **2,000 organizations**. With 15, 50 or 80 people each, that is about 100,000 people, of whom we assume that 10,000 work
at the same time. The first brief said 5,000 customers and more; the owner of the product set these numbers on 28 December 2026.

| Phase | State |
|---|---|
| 1. Measure: benchmarks, limits, datasets, baseline, backlog | Done on 29 December 2026. [Baseline](baseline.md) |
| 2. Firestore and data access | Done on 29 December 2026. [Results](phase-2-results.md) |
| 3. Schedule and reservations | Done on 29 December 2026; the schedule of L on a phone missed its goal of 1 s. [Results](phase-3-results.md) |
| 4. Start of the app and size of the download | Done on 29 December 2026; all JavaScript together missed its goal of 850 KiB. [Results](phase-4-results.md) |
| 5. Dashboard, floor maps and floor editor | Done on 29 December 2026; the dashboard of L on a phone opens in 0.8 s. [Results](phase-5-results.md) |
| 6. Analytics and reports | Not started |
| 7. Load test and readiness for production | Not started |

## Mobile startup

The shared MUI bundle loaded controls that the first page did not use. Splitting by entry point, loading the drawer
and venue form on demand, and separating SVG floor previews from the canvas editor reduced the gzipped startup
download from **669.3 KiB to 382.2 KiB**. The requested page module can load during session restoration.
Roboto loads without blocking the first paint. What came after that: [Phase 4](phase-4-results.md).

| Route | Cold performance score | Cold largest contentful paint | Warm score, exploratory | Warm largest contentful paint |
|---|---:|---:|---:|---:|
| `/dashboard` | 72 → 78 | 7.7 → 5.2 s | 95 | 1.8 s |
| `/venues` | 75 → 84 | 6.9 → 4.6 s | 100 | 1.8 s |

Lighthouse 13.9.1 simulated mobile conditions with a signed-in test restaurant in light mode. The comparison used
one cold run per route for commit `134bfb03` and one for the working tree under matching conditions, with compressed
production builds connected to isolated `demo-tabletune` emulators. The runs produced 35-second timeout warnings.
Both cold scores remain below 90. These single observations cannot establish production performance or verify
the project's performance budgets.

In a separate comparison of `d833b350` with the working tree, Lighthouse 13.9.1 ran each route once per build
with a cold cache under the same signed-in mobile conditions in light mode on the local emulators. The dashboard
loaded the floor preview and snapshot validator on demand. Initial dashboard JavaScript transfer, including HTTP
headers and excluding the deferred preview, fell from 452 to 376 KiB. The `/dashboard` score rose from 78 to 81
and largest contentful paint fell from 4.9 to 4.3 s. On `/venues`, the score rose from 85 to 86 and largest
contentful paint fell from 4.3 to 4.2 s. The runs produced 35-second timeout warnings. Both scores remained
below 90, and these single runs cannot predict production performance.

## Log

Add a row for every change: what was slow, why, what changed, before and after, and what is still over its limit.

The rows of one phase were measured together, so a page can owe its new time to several of them. What is still over its limit:
[Phase 3](phase-3-results.md#what-still-misses-its-limit) and [Phase 5](phase-5-results.md#what-still-misses-its-limit).

| Date | Change | Run before | Run after | Before → after |
|---|---|---|---|---|
| 29 Dec 2026 | The guest's name is on the reservation, so the app no longer reads every guest | `20261228T210951Z` | `20261229T060156Z` | Reservations on a computer: L 1.8 → 0.5 s, XL 15.8 → 0.8 s |
| 29 Dec 2026 | Live lists come from the listener alone | same | same | Dashboard to schedule, first visit, L: 2.2 → 0.2 s, together with the row above |
| 29 Dec 2026 | Analytics reads only the guests it names | same | same | L: no answer in 30 s → 0.6 s |
| 29 Dec 2026 | Administration loads owners and payments for 10 customers | same | same | 2,000 customers: 1.5 → 0.7 s |
| 29 Dec 2026 | A refused booking looks at the table again | same | same | "No permission": 82 of 725 → 0 |
| 29 Dec 2026 | Only changed documents are prepared again | same | same | Phone on a busy evening: tab 198 → 92 ms |
| 29 Dec 2026 | One clock per time zone is kept instead of building hundreds | same | same | Booking form on a phone, L: 603 → 349 ms |
| 29 Dec 2026 | The page behind a window is kept, not built again | `20261229T060156Z` | `20261229T102121Z` | Phone L: open details 130 → 98 ms, close 91 → 58 |
| 29 Dec 2026 | The lower fields of a booking form follow after it has appeared | same | same | Phone L: booking form 349 → 148 ms |
| 29 Dec 2026 | The floor plan is not drawn again under a window | same | same | Phone L: open a table 551 → 168 ms |
| 29 Dec 2026 | The schedule of a phone draws 15 rows first | same | same | Phone: schedule L 1.6 → 1.2 s, XL 3.1 → 1.9 s |
| 29 Dec 2026 | Only the changed row is drawn again; opening hours once per day | same | same | Phone L: check in 533 → 405 ms, create 555 → 461 |
| 29 Dec 2026 | Pages load without the 300 ms that React waits after a `Suspense`; every address fetches its code early | short benchmark, see [Phase 5](phase-5-results.md) | same | Computer L, together with the row below: floor map 558 → 273 ms, editor 465 → 183 |
| 29 Dec 2026 | The canvas knows its size and fits the floor before it draws it first | same | same | Phone L, together with the row above: floor map 1,267 → 899 ms |
| 29 Dec 2026 | The floor preview draws all chairs of a table as one picture | same | same | Phone L: elements of the dashboard 2,636 → 941, list of floor maps 692 → 419 ms |

## Why browser tests failed now and then

The first audit saw seven browser tests fail and then pass alone: login, offline, deleting an event, copying a floor and trials. Files of
traces were missing as well. No waits or retries were added. What was found on 28 December 2026:

| Cause | Proof | State |
|---|---|---|
| **The clock of WSL is set back by about a second, every 31 seconds.** Its steady clock runs 2.8% fast, and the time service corrects the other one | Four jumps of −861 to −1,161 ms in 2 minutes. In one minute of Windows time, Linux counted 61.3 seconds for 59.6 | A fault of the computer, not of the app. Restarting WSL (`wsl --shutdown`) or updating it may help; not tried |
| **`bulkWriter()` of the Firestore library throws when the clock goes back**: "Request time should not be before the last token refill time". The clean-up after every test used it | Called with a clock 50 ms back, it throws every time | Fixed in `e2e/organization.ts`: plain batches |
| **Two test runs at once share `.playwright/`**, and each one empties it at its start. The other one then misses its trace files | Happened with groups started side by side | Give each run a folder of its own: `-v "<new folder>:/usr/src/app/.playwright"` |
| **Unknown.** `npm run test:rules` failed once: two checks for organizations expected a refusal, but the write was allowed | The log was not kept. 86 more runs of that suite passed, with the rules unchanged | **Open.** Not explained. If it comes back, keep the log: a rule that lets something through would be serious |

Afterwards all 89 tests passed, in two groups at once and with four clock jumps meanwhile. That fits the explanation but does not prove
that each of the seven failures had one of these causes: their logs are gone. If one comes back, look at the clock first.
