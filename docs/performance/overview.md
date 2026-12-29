# Performance

How fast Table Tune is, how we know, and what comes next.

| Question | Read |
|---|---|
| What is slow now, and what did the last phases change? | [Phase 5](phase-5-results.md), before it [Phase 4](phase-4-results.md), [Phase 3](phase-3-results.md) and [Phase 2](phase-2-results.md) |
| How slow was it at the start? | [Baseline](baseline.md) |
| What do we do about it, and in which order? | [Optimization roadmap](optimization-roadmap.md) |
| How far have we come? | [Progress](progress.md) |
| How fast does it have to be? | [Budgets](budgets.md) |
| How many venues, guests and customers can it hold? | [Scalability](scalability.md) |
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
| `npm run perf:bundle` | The size of the download | |
| `npm run perf:repeat -- <run>` | The parts of a run that broke off, again and into the same report. `PERF_PARTS='desktop-L mobile-L-actions'` adds parts by name | Those of the run |
| `npm run perf:report` | Shows the last report again, or the one you name: `npm run perf:report -- <run>` | |

These make a run smaller or larger: `PERF_SIZES=S,XL`, `PERF_SAMPLES=5`, `PERF_ORGS=100,1000`, `PERF_CLIENTS=15,80`, for example
`PERF_SIZES=M PERF_SAMPLES=5 npm run perf:desktop`. `PERF_PARTS=desktop-L-actions npm run perf:baseline` runs that part alone;
the names of the parts are those of the logs of a run.

Every run has a folder in `.performance/`, which git ignores: `report.md` to read, `report.json` for tools, `samples.jsonl` with
every single measurement, a log per part, and a browser trace of what failed.

`npm run perf:report -- --save` makes the last complete run the baseline. It writes `performance/baseline.json`, which later runs
are compared with, and `performance/baseline.md`, the whole report. Do that only at the end of an agreed phase.

## Why it cannot harm anything

- **Not live Firebase.** The build for the measurements refuses to start without the emulator switch and with any environment file.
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
| `busy.spec.ts` | A screen on which a team of 80 keeps changing things |
| `platform.spec.ts` | One organization among 2,000 complete ones |
| `queries.load.ts`, `contention.load.ts`, `team.load.ts`, `clients.ts` | Database without a browser |
| `bundle.ts`, `report.ts`, `record.ts`, `repeat.ts` | Download size, reports, doing parts of a run again |
| `vite.config.ts` | The isolated build, with counters for reads, listeners and drawing |
