# Budgets

What the owner of the product asked for. `performance/metrics.ts` is what the benchmarks use; if the two differ, that is a bug.

| What | Limit | Name in the code |
|---|---|---|
| Page ready with its data, first visit | under 500 ms | `operation` |
| Create, change, cancel, delete, assign, check in | under 500 ms | `operation` |
| A colleague sees a change | under 500 ms | `operation` |
| Login; switching organization, venue or floor | under 500 ms | `operation` |
| Remote search | under 500 ms | `operation` |
| Page visited before | under 200 ms | `cached` |
| Any interaction until the next paint (INP) | under 200 ms | `inp` |
| Tab | under 150 ms | `tab` |
| Open or close a dialog | under 100 ms | `modal` |
| Dropdown or menu | under 100 ms | `dropdown` |
| Search or filter in loaded data | under 100 ms | `search` |
| A button reacts | under 50 ms | `feedback` |
| Typing | under 50 ms | `input` |
| Frame while something moves | 16.7 ms, 60 per second | `frame` |
| Layout shift (CLS) | under 0.1 | `cls` |
| JavaScript at startup, compressed | under 400 KiB | `initialKiB` |
| All JavaScript, compressed | under 850 KiB | `totalKiB` |
| One JavaScript file, not compressed | under 500 KiB | `chunkKiB` |

## What happens when one is missed

- The row says FAILED. `perf:verify` ends with an error for as long as there is such a row. That is correct today.
- Limits are never raised to get a pass, and slow samples are never left out.
- The limit for one file counts the uncompressed size, like Vite's own warning. That is the strict reading.
- A dialog counts as open when its content is painted, and as closed when it is gone, including the animation.

## On every pull request

The build job in CI compares the download with the sizes in `scripts/ci/download-size.json` and shows both in the quality report. It fails when the start
of the app grows by more than 8 KiB or the whole app by more than 20 KiB, and when one of them crosses its limit.

- First load the new code only where it is needed. If everybody should download it, raise the size in that file in the same pull request.
- When the app became smaller, lower the size, or the next one may grow unseen.
- The agreed total was raised on purpose on 2027-01-01, from 1,051 to 1,075 KiB, for the error handling and for edits that keep a colleague's
  changes. New features add pages, and a page is only downloaded when somebody opens it. The start stays at 336, because everybody waits
  for it. The goal of 850 KiB for the whole app is unchanged and still missed.
- It was raised again on 2027-01-02, to 1,096 KiB, for the Overview of Administration. Only the admin of TableTune downloads most of that.
- By hand: `npm run build -- --manifest && npm run check:download`. `perf:bundle` reads about 5 KiB less, because it builds for the emulators.
