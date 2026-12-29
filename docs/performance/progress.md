# Progress

Everything is planned for **2,000 organizations**. With 15, 50 or 80 people each, that is about 100,000 people, of whom we assume that 10,000 work
at the same time. The first brief said 5,000 customers and more; the owner of the product set these numbers on 28 December 2026.

| Phase | State |
|---|---|
| 1. Measure: benchmarks, limits, datasets, baseline, backlog | Done on 29 December 2026. [Baseline](baseline.md) |
| 2. Firestore and data access | Not started, waits for approval. Plan: [roadmap](optimization-roadmap.md#phase-2) |
| 3. Schedule and reservations | Not started |
| 4. Start of the app and size of the download | Not started |
| 5. Dashboard, floor maps and floor editor | Not started |
| 6. Analytics and reports | Not started |
| 7. Load test and readiness for production | Not started |

No optimization has been made yet.

## Log

Add a row for every change: what was slow, why, what changed, before and after, and what is still over its limit.

| Date | Change | Run before | Run after | Before → after |
|---|---|---|---|---|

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
