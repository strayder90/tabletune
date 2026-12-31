---
name: performance
description: Plan the performance of every implementation before editing. Measure affected paths and check for regressions before review.
---

# Performance

The limits and what may be claimed are in `.ai/rules/performance-rules.md`. How the numbers come about is in
`docs/performance/methodology.md`, what is slow now in `docs/performance/phase-9-results.md`, with the earlier phases beside it, and what to do about it, in order, in
`docs/performance/optimization-roadmap.md`.

Apply `.ai/rules/implementation-gate.md` before editing. For a new flow, compare the cost of the closest existing flow
and add a representative fixture. If there is no prior equivalent, report the measured budget and mark the baseline N/A.

## Improve something

1. **Find its row** in `performance/baseline.md`, the report of the last finished phase. If there is none, add the benchmark first and measure the old code.
2. **Explain the time** before changing anything. The second table of each report says where it goes:

| The number that stands out | Usual cause |
|---|---|
| Documents read, reads | One read per item, a whole collection for one page, no `limit` |
| Documents from listeners | A list that nobody looks at, or a period that is too long. `useLiveQuery` takes the first answer from its listener, so the same documents under "read" mean that listening was refused |
| React ms, elements | A long list drawn in full, a context or store that redraws everything |
| Longest task, blocking ms | Work over all data at once: sorting, grouping, dates, JSON |
| Downloaded KiB, requests | Code or fonts that this page does not need |
| None of them | Requests that wait for each other. Look at the order in the trace, not at the size |

3. **Change one thing.** Measure the same command with the same size again.
4. **Compare** the middle value and the slowest one with the baseline. A change below 20% or 35 ms is noise.
5. **Prove that it still works:** the affected tests, and the browser tests of the flow.
6. **Write it down** in `docs/performance/progress.md`: before, after, cause, change, and what is still over its limit.

## Commands

They run in a container with emulators of its own. The demo data and live Firebase are out of reach.

```bash
npm run perf:desktop      # pages and actions at S and L; perf:mobile is the same on a slowed-down phone
npm run perf:firestore    # database queries, and Administration with up to 2,000 customers
npm run perf:load         # two browsers, and many people who book at once
npm run perf:scale        # a team of 80, and one organization among 2,000 complete ones
npm run perf:reports      # reports over a week and up to three years
npm run perf:workday      # people at work in growing steps; checks that nothing is lost, doubled or leaked
npm run perf:bundle       # size of the download
npm run perf:verify       # everything, shorter; fails while a limit is missed or something became slower
npm run perf:baseline     # everything at S, M, L and XL; more than an hour
npm run perf:report       # shows the last report again
```

While you work on one thing, make it smaller: `PERF_SIZES=L PERF_SAMPLES=5 npm run perf:desktop`. Use 20 samples for a number
you report. **Run nothing else meanwhile**: two runs at once slow each other down, and so does a test suite.

A new baseline is a decision, not a step: only after an agreed phase, from a complete `perf:baseline`, with
`npm run perf:report -- --save`.

The emulator sends a live list as a whole after every change, 420 KB for one note among 300 bookings. In a profile that shows as `__PRIVATE_onWatchStreamChange`
and as `comparator` of the Firestore library. Don't try to repair that in the app, and don't call a crowded evening fast or slow because of it.

A list that has to draw more than a screenful uses `useGrowingList`. Its rows are `memo`, and `createRowCache` keeps their data the same object. A long form
draws its first fields at once and the rest inside `LaterFields`. What only that rest needs is read with `useHasAppeared`, or the answer draws the form again while it opens.

## Add a benchmark

- A page or an action: `performance/pages.spec.ts`. A query: `performance/queries.load.ts`. Something that several people do:
  `performance/contention.load.ts` or `performance/live.spec.ts`.
- `watch.open(name, url, sights)` measures a page, `watch.act(name, metric, action, sights)` something a person does.
- `sights` is what has to be **on the screen** at the end. Name data, not the frame: a guest, a drawn table, a number. Never
  only a heading, and add `settled` so that no spinner is left.
- An action has to change something: a sight that is already there is reported as an error.
- Never use `waitFor`, `expect(…).toBeVisible()` or `waitForTimeout` for a time you report. They look at growing intervals,
  so 306 ms becomes 804 ms.
- Another browser page needs `stopListeningBeforeLeaving(page)`, or every later write gets slower. The stopwatch does that for its own page.
- Try it with `PERF_SAMPLES=2` on both desktop and mobile. Phones show cards, and tables on desktop.
