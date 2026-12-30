# Speed for real users

The deployed app reports to **Firebase Performance Monitoring** how long people wait. It costs nothing, and there is nothing to switch on in the app. Everything else in
this folder is measured on one computer; this is the only place that knows about old phones and bad Wi-Fi.

**Not seen in production yet.** Checked with a production build in a real browser on 30 December 2026, with a made-up project and every request caught on the way out.

## What is reported

| Name in the console | From | To |
|---|---|---|
| `Start /dashboard` and other pages | The browser begins to load the app | The page is there with its data |
| `Open /operations/schedule` and other pages | The tap | The page is there with its data |
| `Save a new booking`, `Save a changed booking`, `Change the status of a booking`, `Free a table`, `Delete a booking` | The tap on Save | The database has answered |

Firebase adds by itself, for every start of the app: the first picture, the largest picture, how far things jump, how late a tap is answered, and the files that were downloaded.

Each time also says `environment` (production or staging, which share one project), `device` (phone, tablet or computer), `version` and, for a change, `result` (saved or failed).

- A page is there when no first read is open and no loader is on the screen, in two pictures in a row. After a minute it counts as it is.
- A page that somebody leaves or puts in the background before that is not reported.
- To report another change, give its mutation `meta: {speedName: 'Move a table'}`.

## Reading it

Firebase console, **Performance**, tab **Custom traces**. Filter by `environment` first, or your own tests on staging mix in.

- Look at the 90th or 95th percentile and not at the average: the slowest people are those who complain.
- Fewer than about 100 times for a name say little.
- The limits are in [Budgets](budgets.md).

## What Google receives

Times, the kind of device and connection, the country (worked out from the IP address), and an id that Firebase gives this installation. Also the address of the open page without what
follows a question mark, which can hold the internal id of a venue or a guest. No names, phone numbers or bookings. Google says it keeps data with an IP address for 30 days and
data with the installation id for 60 ([Privacy in Firebase](https://firebase.google.com/support/privacy)). The privacy policy of Table Tune has to mention it.

## Where it is

| File | Job |
|---|---|
| `src/SpeedReports.tsx` | Names the page of an address, without ids |
| `src/hooks/useSpeedReports.ts` | Measures pages and changes |
| `src/services/speedReports.ts` | Loads the library after the first page and sends the times. Silent on a developer's computer and with emulators |
| `vite.config.ts`, group `speed` | Keeps the library, 11 KiB, out of the start of the app |

Google calls the library for the web a beta. If it is blocked or fails, the app works as before and nothing is reported.
