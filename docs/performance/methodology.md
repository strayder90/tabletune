# How speed is measured

## What a number means

**Start.** For a page: the moment the browser begins to load the address. For an action: the first event of it, a finger or a key
that goes down.

**End.** The moment the **data** is on the screen: a guest's name in the list, all tables on the canvas, a chart. No spinner is left.
The page looks for it before every frame and reads the clock after that frame is painted.

**Reaction.** For every action also the time until the first frame after it. It counts for "button feedback", "typing feedback" and
"any interaction".

**Movement.** The average time between two frames while a list scrolls, a table is dragged or the floor is zoomed. The slowest frame and the
number of dropped ones are in the second table. The browser in the container draws 60 frames per second at most, so 16.67 is the best
possible result.

### Why not with Playwright's own waiting

`waitFor()` and `toBeVisible()` look after 0, 20, 70, 170, 270 and then every 500 ms. Content that was there after 306 ms was reported
as 804 ms, and content after 806 ms as 1,303 ms. The first audit and the first version of this harness measured that way, so **their
numbers of about 900 ms cannot be compared with these.**

## Devices

| | Desktop | Mobile |
|---|---|---|
| Screen | 1440 × 900 | 390 × 844, touch, three pixels per point |
| Processor | As it is | Four times slower |
| Network | Local | Local. The cold start is also measured with slow 4G: 150 ms, 1.6 Mbit/s |

The browser cache is filled before the page loads are measured. The two "empty browser cache" rows clear it each time.

## Data

The same size always gives the same data, apart from ids and today's date.

| | S | M | L | XL |
|---|---|---|---|---|
| Venues | 1 | 2 | 3 | 5 |
| Tables on the floor | 10 | 50 | 100 | 250 |
| Reservations today | 30 | 150 | 300 | 1,000 |
| Reservations before that | 0 | 300 | 1,800 | 10,950 |
| Guests | 30 | 2,000 | 10,000 | 100,000 |
| Team | 5 | 20 | 50 | 80 |
| Events | 2 | 12 | 52 | 156 |

### Two kinds of data

`PERF_FIXTURE_PROFILE` chooses what is in it. The numbers in the table above are the same for both.

| | `legacy`, the default | `realistic` |
|---|---|---|
| Guests | Smith0, Smith1 and so on, all with an email address and none with a phone number | Bosnian, Croatian, Serbian, German and English names with their own letters. 40% without a phone number, most without an email address |
| Bookings | 2 to 4 guests, no notes, all taken by the owner | 1 to 12 guests, notes, tags, every status, taken by several people of the team |
| Events that are over | All `completed` | Most still `confirmed`, because nobody closes them. Some cancelled, two later ones, one of them a draft |
| Venues of the events | All at the first one | Spread over all venues |
| Ids | Long, and alike for the first 44 characters | 20 random characters, as Firestore makes them |

**Every number before Phase 9.1, the baseline and the limits come from `legacy`, so it never changes.** `realistic` shows costs that `legacy` hides, such as
old events and names of the team. Long ids that are alike take the library longer to compare, so pages open faster with `realistic`: that is
the data, not the app. Compare only runs with the same kind of data. The report names it, and `perf:report -- --save` refuses anything but `legacy`.

Administration is measured with 100, 500, 1,000 and 2,000 customers, each with an owner, some with payments and requests: the Overview, the
requests, the customers, and the window that lists every payment. 2,000 is the number
TableTune is planned for, decided by the owner of the product on 28 December 2026. A customer is an **organization**, not a person. Every
number of customers gets an emulator of its own.

Reports have a venue of their own: 156 weekly events with 333 bookings each, 51,948 in three years, and 36,500 restaurant bookings that a report has to leave out.

More tests are about people:

| Test | What happens |
|---|---|
| `team.load.ts` | 80 people, the largest plan, in 5 venues with 1,000 reservations today. All have their list open while 20 of them take a guest from booking to leaving, one after another. Then all 80 do that at the same moment, three times, and nobody's work may be lost |
| `platform.spec.ts` | An organization of size L is visited alone, and again among 2,000 complete ones with 15, 50 or 80 people each, about 100,000 together. Its pages may not read more documents than before |
| `busy.spec.ts` | A desktop and a phone switch tabs and scroll the list of a venue while others change it. Busy: 300 reservations and two changes a second, so each of 80 people changes something every 40 seconds. Extreme: 1,000 reservations and eight changes a second |
| `workday.load.ts` | People in organizations of 16, half restaurants and half clubs, keep four lists open and work through the services of the app. Each changes something every 5 minutes, but there are never fewer than 2 changes a second. Afterwards everybody loses the connection at once and comes back, and the stored bookings are compared with what was saved: lost, doubled, outdated on a screen, or visible to a stranger. The number of people grows step by step until more than 5 of 100 changes fail or the computer runs out of memory. It runs a second time without open lists, because those are what the emulator gives up on first |
| `administration.load.ts` | Five administrators and 2,000 customers: extend a trial, turn on a plan, pause, record payments, and the same request approved by several at once |

The people of the 2,000 organizations exist in the database but are **not** at work. See [Scalability](scalability.md) for what that leaves open.

## Statistics

- 20 samples for most rows, 5 for logins and cold starts, and 5 for every row of XL, whose pages take up to half a minute.
- p95 needs 20 samples and p99 needs 100. With fewer there is a dash, because the number would only repeat the slowest sample.
- **PASS means that every single sample kept its limit** and none failed. The table also counts samples of 500 ms or more.
- On a phone, XL has only logins, page loads and cold starts: its lists do not open within the time limit, so there is nothing to act on.
- A timeout is 30 seconds. After two in a row the rest of that row is skipped. Timeouts and errors are never counted as times.
- Nothing is slower than the baseline until its middle value is 20% **and** 35 ms worse.
- Milliseconds come from steady clocks only, never from the clock on the wall. See [the flaky tests](progress.md#why-browser-tests-failed-now-and-then).

## The computer of the baseline

AMD Ryzen 5 7600X with 12 threads and 15 GB for WSL 2, which runs Docker. **Its steady clock runs 2.8% fast**, measured against Windows,
so every time in the baseline is about 3% too long. That does not matter for before and after on this computer. Limits that are missed
by less than 3% may be kept in reality. A run on another computer needs a baseline of its own.

## A trap: the emulator never forgets a browser

The emulator checks every open list on every write, one after another, and it goes on doing that for pages that are long gone. Closing
the page, the window or the connection does not help. Only stopping each listener does. Measured with 300 reservations:

| | One write takes |
|---|---|
| Nobody listens | 3 ms |
| 20 people listen | 522 ms, and 2 ms again when they stop |
| 32 more page loads, left as usual | 34 ms grew to 682 ms |
| 16 more page loads, listeners stopped first | 35 ms grew to 68 ms and stayed there |

So the longer a run took, the slower saving became, until it did not end within 30 seconds. The benchmarks now stop the listeners of a page
before they leave it (`stopListeningBeforeLeaving` in `page.ts`). Reads that still run cannot be stopped: after 20 visits to the schedule of L,
saving a new booking took 17 seconds instead of a fraction of one. Leaving the dashboard of XL while it still read made every later save 0.1 s
slower, so a test waits for a page before it leaves it. `pages.spec.ts` measures saving first, on fresh emulators, and moving between pages last. Browser tests in `e2e/` do not, but they are short.

For the same reason the times of 80 people with an open list say more about the emulator than about TableTune. That is why the report has a
row for **a write without the app** next to them: only what is above it belongs to TableTune.

## What these numbers do not say

- **How fast production is.** The emulator is one process on the same computer. It has no distance to a data centre, but it answers large
  questions and security rules more slowly than Firestore does. Use the numbers for before and after, and to see what grows with the data.
- **The bill.** Documents read are counted in the page, so they show the pattern. Real billing also counts rules that look up other
  documents, and it counts index entries. See the estimates in [Scalability](scalability.md).
- **Real phones.** A processor that is four times slower stands in for a middle-class phone. Memory, heat and a real radio are not in it.
- **Fonts.** The isolated page may not reach Google Fonts, so the time for them is missing. In production they hold up the first paint.
- **Thousands of people at once.** All of them would share one computer with the database.
- The build carries counters and React's profiler, which cost a little. The download size is measured without them.
