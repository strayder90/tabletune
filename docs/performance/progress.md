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
| 6. Analytics and reports | Done on 30 December 2026; a year of a very large club opens, but takes 15 s with the emulator. [Results](phase-6-results.md) |
| 7. Load test and readiness for production | Local part done on 30 December 2026. 10,000 people at once: **NOT YET VERIFIED**, the [test in the cloud](cloud-load-test.md) waits for the owner. [Results](phase-7-results.md) |
| 8. Less work for each page of a phone | Done on 30 December 2026, see below |
| 9. Pages on a phone | Done on 31 December 2026; the goal of 0.5 s for a large restaurant is **missed**, its main pages take 0.8 to 1.0 s. [Results](phase-9-results.md) |
| 9.1 Hardening | Done on 31 December 2026; ordinary pages are as fast as before, old events and slow first visits no longer cost what they did, see the [report](phase-9.1-report.md) |

## Phase 8 mobile L check

The local emulator run `20261230T164531Z-mobile` used `PERF_SIZES=L npm run perf:mobile` on develop at
`58f10204` with the Phase 8 edits. Compare directly with `20261230T103003Z-baseline` (`f2f67e2f` with source changes).
The generated report's automatic comparison uses an older baseline. The intervening commits include reservation sorting,
monitoring, caching and a benchmark correction that waits for the dashboard before starting actions. This comparison
cannot isolate any one edit.

| Direct load, warm cache, 4× CPU slowdown | Median ms before → after | p95 ms before → after | Max ms before → after |
|---|---|---|---|
| Dashboard | 898 → 903 | 1040 → 963 | 1202 → 981 |
| Reservations | 894 → 936 | 1180 → 1004 | 1186 → 1009 |
| Schedule | 919 → 955 | 1064 → 999 | 1124 → 1010 |
| Floor map | 1078 → 1117 | 1206 → 1188 | 1328 → 1195 |
| Weekly analytics | 799 → 789 | 907 → 850 | 951 → 875 |

**FAILED** the 500 ms page budget in all 100 samples in both runs. Twelve of the new samples finished under
800 ms, up from eleven. No median timing change reached both 20% and 35 ms. In-app navigation to the schedule
took 476 ms on first opening and 110 ms on return, previously 428 and 106 ms.

Reusing authorized venue documents removed one plain read on each of the first four pages. Listener volume stayed
at 452–462 documents. The schedule now skips desktop grid calculations on phones and showed zero median layout shift
instead of 0.02. Deferring the closed analytics filter reduced the median element count from 815 to 708.
Measure individual changes against the same commit before attributing any timing gain. Production phone latency
remains unverified.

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

### The start of 29 December 2026: above 90, with one exception

Compared with `bcbdd4b9`, first visit, signed in, Lighthouse 13.9.1 for phones, local emulators behind an added delay per round trip:

| | `/dashboard` before | after | `/venues` before | after |
|---|---:|---:|---:|---:|
| Score, 100 ms delay | 77, 78 | 95, 97 | 85, 85 | 100, 100 |
| Largest contentful paint, 100 ms | 4.5 s | 0.6 s | 4.4 s | 0.6 s |
| Score, 40 ms delay | 83 | **97, then 86–87 in three repeats** | 86 | 100, 100 |
| **Data on the screen of a really slowed phone, 100 ms** | 4.0–4.1 s | **3.5–3.6 s** | 3.2 s | **2.9 s** |

The dashboard's last row comes from eight runs per version, taken in turns and without Lighthouse. Measured right after a Lighthouse run in the
same browser, the same step showed 3.7 s before and 3.9 s after; that order is not trusted, because the clean runs contradict it every time.

The score rose far more than the data did, and for one reason: the heading is now drawn at once instead of after the last check. Look at the
last row for how long somebody waits. What changed:

- Firebase Auth starts as a small file of its own, before the rest of the app (`src/session.ts`).
- The profile, then the venues beside the organization, are read as soon as Firebase has answered.
- The heading stands in `index.html`, in the measurements of Roboto, so nothing moves when the font arrives.
- The stylesheet of the app no longer holds back the first picture (`fast-start` in `vite.config.ts`).

The exception: in the repeats the browser itself still names the early heading as the largest paint, after about 50 ms, but the trace that
Lighthouse reads lacks it. That happened only when the app replaced the heading very quickly, never with 100 ms of delay. The reason is
inside Chrome and not proven. A score below 90 on the dashboard is therefore possible on a very fast connection. Loading the font early was tried
as well and made the dashboard slower.

## Log

Add a row for every change: what was slow, why, what changed, before and after, and what is still over its limit.

The rows of one phase were measured together, so a page can owe its new time to several of them. What is still over its limit:
[Phase 9](phase-9-results.md#still-over-the-limit).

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
| 30 Dec 2026 | Reports leave restaurant bookings in the database and read month by month | `20261230T095841Z` | `20261230T103003Z` | A year of a very large club: no answer in 30 s → 15 s, on a phone 23 s |
| 30 Dec 2026 | The deployed app reports how long real users wait, see [Speed for real users](real-users.md) | | built twice | Start 331 → 332 KiB, all JavaScript 1,032 → 1,044 KiB |
| 30 Dec 2026 | Browsers keep the files of the app for 30 days instead of an hour, see [Hosting](../codebase/02-infrastructure/hosting-and-domains.md) | | tried in the hosting emulator | Not measured: it helps visits before the app is installed on the device |
| 30 Dec 2026 | The test waits for the dashboard before it leaves it. The app did not change | short runs, see [Phase 7](phase-7-results.md) | same | XL: create 479 → 339 ms, which is what it always took |
| 30 Dec 2026 | Everything after Phase 7 together: sorted list, speed reports, caching. Stopped by the owner after an hour, so it is **not** saved as the baseline: S, M and L are complete, XL and reports partly, many people at once is missing | `20261230T103003Z` | `20261230T150902Z`, XL actions `20261230T161425Z` | 449 of 452 numbers unchanged, none slower; saving in XL as in the row above |
| 30 Dec 2026 | Every pull request checks the size of the download | | | See [Budgets](budgets.md#on-every-pull-request) |
| 31 Dec 2026 | Events, floor and tables are asked for before the page is there; only confirmed and cancelled events; staff list and default roles later | `20261230T222035Z` | `20261230T235942Z` | Phone L: dashboard 881 → 811 ms, schedule 920 → 798. Under the 20% that count as proof. Documents: 480 → 415 and 521 → 405 |
| 31 Dec 2026 | A booking reads its venue, table and lock together | same | `20261230T230600Z` | Phone L: create 486 → 429 ms, assign 512 → 463. Not proven either |
| 31 Dec 2026 | The check of the default roles waits until nothing is loading | short runs, see [Phase 9](phase-9-results.md#a-page-that-never-loaded-on-a-slow-connection) | same | Slow connection: pages that never loaded 4 of 24 → 0 of 24 |
| 31 Dec 2026 | The test waits until the filters have faded out before it opens a table. The app did not change | `20261230T233732Z` | `20261230T235942Z` | Computer L: no answer → 42 ms |
| 31 Dec 2026 | Only events of the last three days and later, instead of all that nobody closed | short runs, see [Phase 9.1](phase-9.1-results.md#old-events-no-longer-slow-anything-down) | same | Phone L with 1,000 old events: dashboard 2,118 → 685 ms |
| 31 Dec 2026 | The code of other pages waits until nothing is loading | `20261231T075444Z` | `20261231T213524Z` | Phone, first visit, slow 4G: L 8.2 → 6.6 s, XL 16.3 → 12.7 |
| 31 Dec 2026 | Reservations reads only the people who took a booking | short runs | same | Documents read once, L: 54 → 4 to 11. The time did not change |
| 31 Dec 2026 | The booking form asks for the team once it is on the screen. The row above had made it slower | short runs | same | Phone L, right after a page load: 277 → 236 ms, before Phase 9.1 234 |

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
