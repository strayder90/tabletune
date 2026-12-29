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
