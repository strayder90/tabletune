# Phase 5: dashboard, floor maps and editor

What this phase changed, and what it did not reach. Measured on 29 December 2026.

## Before and after

A restaurant of size L (300 reservations a day, 10,000 guests, 50 people). The phone is four times slower than this computer. Middle of 9 rounds each,
one version right after the other. The slowest round is up to 42% above the middle.

These numbers come from a short benchmark made for this phase, with a build that is not minified, so that a profile can be read. Compare them only
with each other and not with the reports of `npm run perf:baseline`. The full measurement follows at the final check.

| On a phone | Before | After | |
|---|---|---|---|
| Floor map, opened directly | 1,267 ms | **899 ms** | −29% |
| List of floor maps | 692 ms | **419 ms** | −39% |
| Dashboard to floor map, first time | 400 ms | **266 ms** | −34% |
| Dashboard to floor map, again | 248 ms | **197 ms** | −21% |
| Dashboard, opened directly | 826 ms | 796 ms | no real change |
| Settings to dashboard | 543 ms | 511 ms | no real change |
| Floor map to dashboard | 191 ms | 162 ms | no real change |
| Switch venue | 534 ms | 516 ms | no real change |
| Switch floor level | 116 ms | 122 ms | no real change |

| On a computer | Before | After | |
|---|---|---|---|
| Floor map, opened directly | 558 ms | **273 ms** | −51% |
| Floor editor | 465 ms | **183 ms** | −61% |
| Dashboard, opened directly | 248 ms | 232 ms | no real change |
| List of floor maps | 103 ms | 113 ms | no real change |
| Switch venue | 175 ms | 154 ms | no real change |

"No real change" is less than 20% or 35 ms, which this benchmark cannot tell from chance.

**The goal, the dashboard of L under 1 s on a phone, is kept: 0.8 s, 0.93 s in the slowest round.** It was kept before this phase as well. The 2.9 s of
the [baseline](baseline.md) went away with Phases 2 to 4.

## What changed

| Change | Why it helps |
|---|---|
| Pages load without React's `lazy` and `Suspense` (`utils/preloadable.tsx`) | After such a loader React waits 300 ms before it shows the page, even if the code came after 20 |
| `preloadEntryPage` works at every address | Only `/`, `/dashboard` and `/venues` fetched their code while the session was restored |
| The canvas fits the floor before it draws it first (`useCanvasZoom`) | It painted every table at full size and then again at the right one |
| The size of the canvas is known at once (`useContainerSize`) | The first frame was empty |
| All chairs of a table are one picture, all furniture shares one set of colours, tables bring no style rules of their own (`FloorDrawing`) | The dashboard of L on a phone has 941 elements instead of 2,636 |
| The restaurant half of the dashboard loads while the app finds out whether there is an event | One waited for the other |

Parts of the dashboard that load only when they come into view, as the roadmap proposed, were not built. The floor preview was the only
heavy part, and that is light now.

## What still misses its limit

| What | Now | Limit | Why, and what next |
|---|---|---|---|
| Floor map of L on a phone, opened directly | 0.9 s | 500 ms | The start of the app takes 0.3 s of it, the rest is reading the day and drawing |
| Dashboard of L on a phone, opened directly | 0.8 s | 500 ms | The same. The Firestore library alone works 0.1 s on the bookings of the day |
| Settings to dashboard, switch venue, on a phone | about 0.5 s | 500 ms | At the limit. The tables can only be asked for once the floor is known |
| All JavaScript | 989 KiB | 850 KiB | Unchanged, see [Phase 4](phase-4-results.md) |

## Checked

- All 5,692 unit tests and all 110 browser tests.
- Pictures of the old and the new version side by side, on phone and computer and in both themes. The floor map is the same to the pixel. In the
  previews at most 0.15% of the pixels differ, at the edges of chairs.
- New: a browser test for a page whose code does not arrive, and unit tests for the first fit, the size, the pictures of chairs and the page at every
  address.
- Nothing in Firebase changed: no rules, no indexes, no data.
