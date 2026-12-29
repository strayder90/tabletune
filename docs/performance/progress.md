# Progress

Everything is planned for **2,000 organizations**. With 15, 50 or 80 people each, that is about 100,000 people, of whom we assume that 10,000 work
at the same time. The first brief said 5,000 customers and more; the owner of the product set these numbers on 28 December 2026.

| Phase | State |
|---|---|
| 1. Measure: benchmarks, limits, datasets, baseline, backlog | Done on 29 December 2026. [Baseline](baseline.md) |
| 2. Firestore and data access | Done on 29 December 2026. [Results](phase-2-results.md) |
| 3. Schedule and reservations | Done on 29 December 2026; the schedule of L on a phone missed its goal of 1 s. [Results](phase-3-results.md) |
| 4. Start of the app and size of the download | Not started. Plan: [roadmap](optimization-roadmap.md#phases-3-to-7) |
| 5. Dashboard, floor maps and floor editor | Not started |
| 6. Analytics and reports | Not started |
| 7. Load test and readiness for production | Not started |

## Log

Add a row for every change: what was slow, why, what changed, before and after, and what is still over its limit.

The rows of one phase were measured together, so a page can owe its new time to several of them. What is still over its limit:
[Phase 3](phase-3-results.md#what-still-misses-its-limit).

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
