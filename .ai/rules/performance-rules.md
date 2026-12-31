# Performance Rules

> The single source of truth for what speed is required and what may be claimed about it. How to measure is in
> `.ai/skills/performance/SKILL.md`.

## Limits

The numbers are in `performance/metrics.ts` and explained in `docs/performance/budgets.md`. The most important ones:

| What | Limit |
|---|---|
| A page is ready, with its data | under 500 ms |
| Saving, checking in, switching venue or floor, a colleague's change | under 500 ms |
| A page visited before | under 200 ms |
| Tab | under 150 ms |
| Dialog, menu, search in loaded data | under 100 ms |
| A button or key reacts | under 50 ms |

1. **Never raise a limit, drop a sample or shrink a dataset to get a pass.** The slowest sample counts, not the average.
2. **A missed limit is FAILED**, also when it became twice as fast. What was not measured is NOT YET VERIFIED.
3. **Never write a number that no run produced.** Name the run, the size and the device.
4. **Emulator results are not production results.** They are good for before and after on the same computer. They say nothing
   about the bill, the network, or thousands of people at once.
5. **Never measure against live Firebase.** Staging shares its project with production.

## While building

1. **A read is bounded.** A list that grows with the years needs a `limit`, a date range or pages.
2. **No read per item of a list.** Ask for many at once, and check that the rules answer: they refuse a large question
   without an error on the screen, and the fallback reads one by one.
3. **One listener per question,** through `useLiveQuery`. Never listen to what nobody looks at.
4. **Don't load a collection to show a number or one page of it.**
5. **Long lists** draw what is on the screen, or pages.
6. **A page that few people open is loaded when it is opened.** Don't import it, or a large library, from shared code.
   Use `preloadable`, not `lazy` with `Suspense`: after such a loader React waits 300 ms before it shows what is there.
7. **`memo`, `useMemo` and `useCallback` need a measured reason.**
8. Faster must not mean less safe: tenant filters, rules, double-booking protection and error states stay.
9. New collections, fields, search services and Cloud Functions need the user's approval first.
10. **Build an `Intl` formatter once and keep it.** Building one takes far longer than using it. One per calculation was 925 of them for each opening of
   the booking form, a third of its time on a phone. For venue times use `utils/venue-time.ts`, which keeps one for each time zone.
11. **No background work by the clock.** Something that can wait starts when nothing is loading (`useIsFetching()`), like `RoleSeedBootstrap`. A new question in the middle
   of a large answer makes Firestore give that answer up on a slow connection.
