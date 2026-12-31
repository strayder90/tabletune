# Performance

How fast Table Tune is, how we know, and what comes next.

| Question | Read |
|---|---|
| What is slow now, and what did the last phases change? | [Phase 9.1](phase-9.1-results.md) and [Phase 9](phase-9-results.md) for phones, [Phase 7](phase-7-results.md) and [Phase 6](phase-6-results.md), before them [Phase 5](phase-5-results.md), [Phase 4](phase-4-results.md), [Phase 3](phase-3-results.md) and [Phase 2](phase-2-results.md) |
| How slow was it at the start? | [Baseline](baseline.md) |
| What do we do about it, and in which order? | [Optimization roadmap](optimization-roadmap.md) |
| How far have we come? | [Progress](progress.md) |
| How fast does it have to be? | [Budgets](budgets.md) |
| How many venues, guests and customers can it hold? | [Scalability](scalability.md) |
| Would a small copy of the day make it faster? | [Proposal](read-models-proposal.md), not built |
| How long do real users wait? | [Speed for real users](real-users.md) |
| How is it measured, and what do the numbers not say? | [Methodology](methodology.md) |

For agents: the skill `.ai/skills/performance/SKILL.md` and the rules `.ai/rules/performance-rules.md`.

## One command

Docker has to run. Nothing else needs to be started.

```sh
npm run perf:verify
```

| Command | Measures | Sizes |
|---|---|---|
| `npm run perf:baseline` | Everything | S, M, L, XL and up to 2,000 customers |
| `npm run perf:verify` | Everything, shorter. The only one that **fails** while a limit is missed | S, L, and 100 and 2,000 customers |
| `npm run perf:desktop`, `npm run perf:mobile` | Pages and actions in the browser | S, L |
| `npm run perf:firestore` | Database queries, and Administration | S, M, L, XL and up to 2,000 customers |
| `npm run perf:customers` | Only Administration | Up to 2,000 customers |
| `npm run perf:load` | A colleague's screen, and many people who book at once | 15, 50 and 80 people, like the three plans |
| `npm run perf:scale` | A team of 80 at work, and one organization among 2,000 complete ones | 80 people; 2,000 organizations with about 100,000 people |
| `npm run perf:reports` | Reports over a week and up to three years | One venue with 88,000 bookings |
| `npm run perf:workday` | People at work: saving, a colleague's screen, lost connection, login, and a check that nothing is lost or doubled | 10 people and up, until this computer gives up. `PERF_PEOPLE=10,50`, `PERF_SECONDS=30` |
| `npm run perf:slow` | What somebody ends up looking at who taps on, reloads or loses the connection while a page loads over slow 4G. **Fails** when a loader never ends | L, XL |
| `npm run perf:cloud` | The same in a Firebase project made for it. **Costs money**, see [the plan](cloud-load-test.md) | Up to 10,000 people |
| `npm run perf:bundle` | The size of the download | |
| `npm run perf:repeat -- <run>` | The parts of a run that broke off, again and into the same report. `PERF_PARTS='desktop-L mobile-L-actions'` adds parts by name | Those of the run |
| `npm run perf:report` | Shows the last report again, or the one you name: `npm run perf:report -- <run>` | |

These make a run smaller or larger: `PERF_SIZES=S,XL`, `PERF_SAMPLES=5`, `PERF_ORGS=100,1000`, `PERF_CLIENTS=15,80`, for example
`PERF_SIZES=M PERF_SAMPLES=5 npm run perf:desktop`. `PERF_FIXTURE_PROFILE=realistic` takes [other data](methodology.md#two-kinds-of-data). `PERF_PARTS=desktop-L-actions npm run perf:baseline` runs that part alone;
the names of the parts are those of the logs of a run.

Every run has a folder in `.performance/`, which git ignores: `report.md` to read, `report.json` for tools, `samples.jsonl` with
every single measurement, a log per part, and a browser trace of what failed.

`npm run perf:report -- --save` makes the last complete run the baseline. It writes `performance/baseline.json`, which later runs
are compared with, and `performance/baseline.md`, the whole report. Do that only at the end of an agreed phase.

## Why it cannot harm anything

- **Not live Firebase.** `target.ts` lets the load test reach only the emulators, or a project called `tabletune-load-…` that is named twice. The build for the measurements refuses to start without the emulator switch and with any environment file.
  It is checked for the demo project's name afterwards, and its pages may only connect to the own computer.
- **Not the demo data.** Every part starts empty emulators of its own inside a container that is thrown away afterwards.
- **Not the product.** The app refuses emulators in a production build, on purpose. Only `performance/vite.config.ts` lifts that, for a
  build that stays in the container. `src/` has no code for the measurements.

## Where things are

| File in `performance/` | Job |
|---|---|
| `run.sh` | Starts the container, the emulators and the parts, one after the other |
| `metrics.ts` | The limits, percentiles and the comparison with the baseline |
| `fixtures.ts` | The datasets |
| `page.ts` | The stopwatch inside the browser |
| `pages.spec.ts`, `customers.spec.ts`, `live.spec.ts` | Venue pages and actions, Administration, two browsers |
| `administration.ts` | What is measured in Administration, for `customers.spec.ts` and `platform.spec.ts` |
| `reports.spec.ts` | Reports over long periods |
| `workday.ts`, `workday.load.ts` | People at work, in growing steps, and the check of the data afterwards |
| `administration.load.ts` | Five administrators who change customers at once |
| `target.ts`, `target.test.ts` | Which database a load test may use, and the proof |
| `write.ts` | Fills the database |
| `cloud.sh` | One computer of the test in the cloud |
| `busy.spec.ts` | A screen on which a team of 80 keeps changing things |
| `platform.spec.ts` | One organization among 2,000 complete ones |
| `queries.load.ts`, `contention.load.ts`, `team.load.ts`, `clients.ts` | Database without a browser |
| `bundle.ts`, `download.ts`, `report.ts`, `record.ts`, `repeat.ts` | Download size, reports, doing parts of a run again |
| `vite.config.ts` | The isolated build, with counters for reads, listeners and drawing |
