# Baseline

How fast Table Tune was before any optimization: 28 December 2026, version `f6b5edf` with the welcome message, on local emulators.
This page stays as it is, so that every phase can be compared with the start. How it is now: [Phase 2](phase-2-results.md).

**236 of 513 measurements missed their limit.** A measurement only passes when every sample of it did.

`performance/baseline.md` and `performance/baseline.json` hold the numbers of the last finished phase. The whole report of this page is their version
in commit `6ab6719`. What the numbers do not say is in the [Methodology](methodology.md#what-these-numbers-do-not-say). Times are middle values in milliseconds; **bold** ones are over the limit.

S, M, L and XL are restaurants with 30, 150, 300 and 1,000 reservations a day. See [Scalability](scalability.md#the-datasets).

## Good

| | Limit | Computer, S to XL | Phone, S to L |
|---|---|---|---|
| Create, change, delete a reservation, check in | 500 | 123–295 up to L; XL 353–**576** | 344–**934** |
| Change the status tab | 150 | 25–28 | 124–132 |
| Search a guest in the list | 100 | 18–29 | 95–**125** |
| Open and close the details | 100 | 37–70 | **138–216** |
| Scroll the list, drag and zoom in the floor editor | 16.7 per frame | 16.7 | 16.7 for the list, the editor is not for phones |
| A colleague sees a check-in (M) | 500 | 205 | |

On a phone a few single samples of these miss their limit as well, so most of its rows count as failed.

## Slow

Until the page is ready. The limit is 500 ms.

| Page | S | M | L | XL | Phone S | Phone M | Phone L | Phone XL |
|---|---|---|---|---|---|---|---|---|
| Dashboard | **529** | **643** | **727** | **1,282** | **1,219** | **2,013** | **2,914** | **4,104** |
| Reservations | **603** | **816** | **1,772** | **15,768** | **1,441** | **2,065** | **3,637** | **over 30 s** |
| Schedule | **619** | **976** | **1,622** | **17,244** | **1,407** | **2,853** | **5,447** | **over 30 s** |
| Floor map | **549** | **732** | **1,305** | **1,538** | **1,302** | **2,298** | **4,614** | **27,055** |
| Analytics | 483 | **820** | **over 30 s** | **over 30 s** | **1,048** | **2,184** | **over 30 s** | **over 30 s** |
| Events | 427 | 443 | **744** | **773** | **761** | **843** | **1,198** | **2,112** |
| Staff | 440 | 450 | 464 | **538** | **805** | **861** | **905** | **1,004** |
| Settings | 386 | 382 | 381 | 390 | **637** | **637** | **634** | **639** |

| Action | Limit | S | M | L | XL | Phone S | Phone M | Phone L |
|---|---|---|---|---|---|---|---|---|
| Dashboard to schedule, first visit | 500 | 154 | 357 | **2,227** | **8,298** | **666** | **1,362** | **5,379** |
| The same, second visit | 200 | 112 | **310** | **552** | **1,377** | **413** | **1,409** | **2,654** |
| Open the booking form | 100 | **116** | **132** | **149** | **198** | **482** | **573** | **603** |
| Open a table on the floor plan | 100 | 99 | **105** | **112** | **5,231** | **526** | **609** | **776** |
| Assign a table | 500 | 170 | 306 | **606** | **1,226** | 494 | **930** | **1,588** |
| Switch venue | 500 | | 250 | 351 | **830** | | **1,011** | **1,578** |
| First start, slow 4G | 500 | **6,994** | **8,348** | **10,986** | **17,879** | **7,437** | **9,109** | **12,663** |

## Download

| | Limit | Now |
|---|---|---|
| JavaScript at the start, compressed | 400 KiB | **667** |
| All JavaScript, compressed | 850 KiB | **1,047** |
| Largest file, not compressed | 500 KiB | **1,004** (`mui`) and **581** (`firebase`) |

## Many people and many customers

See [Scalability](scalability.md) for a team of 80, 2,000 organizations and Administration.

## How this run was made

`npm run perf:baseline`, run `20261228T210951Z-baseline`. Seven parts, the actions in the browser, were measured again right afterwards with
`npm run perf:repeat`: three had broken off, and in all of them the emulator had made saving look slower than it is
([why](methodology.md#a-trap-the-emulator-never-forgets-a-browser)). The other parts are from the first go.
