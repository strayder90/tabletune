# Phase 4: start and download

What this phase changed, and what it did not reach. Measured on 29 December 2026.

## First start on a phone with slow 4G

A restaurant of size S, a phone four times slower than this computer, an empty browser cache. Middle of 5 starts before and 3 after; single
starts differ by up to 0.2 s.

| | Before | After |
|---|---|---|
| Something is on the screen | 2.4 s | **0.5 s** |
| Login form ready | 3.4 s | **3.2 s** |
| `/dashboard` ready with its data | 4.3 s | **4.1 s** |
| App opened from the home screen, signed in: dashboard ready | 4.9 s | **4.3 s** |

"Before" already has the first part of this phase, the [split by entry point](progress.md#mobile-startup). With Phase 3 it was 6.8 s to the dashboard,
in a run of its own, so the two are not strictly comparable. "After" also loads the font, which the benchmark refused while it came from Google.

**Later starts** take the app from the phone itself, through the service worker. The benchmark switches that off, so they are not in this table.

## Download, compressed

| | Start of Phase 4 | After the split | Now | Limit |
|---|---|---|---|---|
| JavaScript at the start | 667 KiB | 352 KiB | **304 KiB** | 400, **kept** |
| All JavaScript | 1,049 KiB | 1,038 KiB | **989 KiB** | 850, **missed** |

## What changed

| Change | Why it helps |
|---|---|
| A loader in `index.html`, in the colours of the chosen theme | The screen was empty until all code had arrived |
| `re2js` is replaced by a stand-in, see `src/firebase/re2js.ts` | Firestore brings 42 KiB for searching with regular expressions, in a kind of query this app does not use |
| `initializeAuth` instead of `getAuth` | Leaves out logins in a pop-up window. The session is stored in the same places, so nobody is logged out |
| The login form is apart from its page | Somebody who is signed in passes `/` without loading the form and its checks |
| `/` fetches the dashboard early | Signed in: at once. As a guest: while they type |
| Roboto comes with the app | No connection to Google before text looks right, and the font works without a connection too |
| The offline copy leaves out icons, screenshots and the Cyrillic font | About 0.5 MB less after the first visit |

## Added afterwards: pages change without a loader

Every page used to fetch its code on the first tap. Until it came, the bar at the bottom was gone and a loader was on the screen. Measured on a
slowed phone with 100 ms of delay, for 16 page changes in the order of a normal tour:

| First visit to a page | Before | Now |
|---|---|---|
| The bar at the bottom is gone | 0.3–0.8 s on nearly every page | **never** |
| A loader is on the screen | 0.3–0.8 s on nearly every page | **never** |

- One bar in `DashboardLayout` instead of one in every page, so it has no reason to disappear.
- The code of the other pages comes in the background after the start (`preloadOtherPages`). It is not part of the first download above.
- `LoadingSpinner` waits 250 ms before it appears, and loaders that follow each other look like one.

## What still misses its limit

| What | Now | Limit | Why, and what next |
|---|---|---|---|
| First start on slow 4G | 3.2–4.3 s | 500 ms | 500 KiB take 2.5 s on such a connection, whatever the app does |
| All JavaScript | 989 KiB | 850 KiB | Charts, the floor canvas and the calendar need about 260 KiB and load only when somebody opens them. Less means other libraries |
| Administration with 2,000 customers | 0.6–0.8 s | 500 ms | Not touched in this phase |
| Booking form, and a table on the floor plan, on a phone | 148–201 ms | 100 ms | Not touched in this phase |

**A proposal, not applied:** Firebase Hosting lets browsers keep files for an hour. Files under `/assets/` never change their content, so they could be
kept for a year. That is a change of `firebase.json`, which belongs to the deployment.

## Checked

- All 5,726 unit tests and all 108 browser tests. The full runs came before the last two edits, a shorter list of letters in `fonts.css` and one more
  unit test; after those the tests of the start, the login and the routes ran again.
- New browser tests in `e2e/start.spec.ts`: the loader in both themes, fonts from the app itself, and no login form for somebody who is signed in.
- Nothing in Firebase changed: no rules, no indexes, no data.
