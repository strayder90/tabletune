# TableTune speed report: baseline, 20261229T060156Z-baseline

- 327 of 517 measurements kept their limit in every sample, 190 did not.
- 12 got clearly slower than the baseline 20261228T210951Z-baseline.
- Every part ran to its end.
- App version 6ab6719+Phase-2. Local emulators on 12 × AMD Ryzen 5 7600X 6-Core Processor, Node v24.24.0. Milliseconds unless noted. Not a measurement of production.
- A dash means too few samples for that percentile, or nothing to compare with. 10,000 people at work at the same time: NOT YET VERIFIED.

## Download size

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| JavaScript at startup, compressed | 400 | 1 | 667 | — | — | — | 667 | 1 | — | 0 | 0 | FAILED | 667 | +0% |
| all JavaScript, compressed | 850 | 1 | 1049 | — | — | — | 1049 | 1 | — | 0 | 0 | FAILED | 1047 | +0% |
| file mui, at startup | 500 | 1 | 1004 | — | — | — | 1004 | 1 | — | 0 | 0 | FAILED | 1004 | 0% |
| file firebase, at startup | 500 | 1 | 581 | — | — | — | 581 | 1 | — | 0 | 0 | FAILED | 581 | 0% |
| file zoneGeometry | 500 | 1 | 339 | — | — | — | 339 | 0 | — | 0 | 0 | PASS | 339 | 0% |
| file index, at startup | 500 | 1 | 218 | — | — | — | 218 | 0 | — | 0 | 0 | PASS | 214 | +2% SLOWER |
| file vendor, at startup | 500 | 1 | 213 | — | — | — | 213 | 0 | — | 0 | 0 | PASS | 213 | 0% |
| file VenueFloorEditorPage | 500 | 1 | 102 | — | — | — | 102 | 0 | — | 0 | 0 | PASS | 102 | 0% |
| file AdministrationPage | 500 | 1 | 44.81 | — | — | — | 44.81 | 0 | — | 0 | 0 | PASS | 43.91 | +2% |
| file RestaurantSchedulePage | 500 | 1 | 44.76 | — | — | — | 44.76 | 0 | — | 0 | 0 | PASS | 44.79 | 0% |
| file chunk-RDDDY3DX, at startup | 500 | 1 | 37.43 | — | — | — | 37.43 | 0 | — | 0 | 0 | PASS | 37.43 | 0% |
| file useCanvasZoom | 500 | 1 | 37.04 | — | — | — | 37.04 | 0 | — | 0 | 0 | PASS | 37.04 | 0% |

| Work done, middle value | Files | Compressed KiB |
| --- | --- | --- |
| JavaScript at startup, compressed | 21 | — |
| all JavaScript, compressed | 141 | — |
| file mui, at startup | — | 308 |
| file firebase, at startup | — | 173 |
| file zoneGeometry | — | 104 |
| file index, at startup | — | 67.23 |
| file vendor, at startup | — | 65.61 |
| file VenueFloorEditorPage | — | 33.4 |
| file AdministrationPage | — | 14.86 |
| file RestaurantSchedulePage | — | 14.75 |
| file chunk-RDDDY3DX, at startup | — | 13.27 |
| file useCanvasZoom | — | 13.01 |

## database S

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| reservations of today | 500 | 20 | 16.63 | 21.08 | 26.23 | — | 34.13 | 0 | 0 | 0 | 0 | PASS | 18.69 | -11% |
| event bookings for a report | 500 | 20 | 7.89 | 8.22 | 8.71 | — | 10.09 | 0 | 0 | 0 | 0 | PASS | 10.65 | -26% |
| tables of a floor | 500 | 20 | 6.4 | 6.76 | 8.11 | — | 10.4 | 0 | 0 | 0 | 0 | PASS | 8.11 | -21% |
| events of a venue | 500 | 20 | 4.92 | 5.3 | 5.61 | — | 6.18 | 0 | 0 | 0 | 0 | PASS | 7.09 | -31% |
| users | 500 | 20 | 5.3 | 5.52 | 5.78 | — | 5.86 | 0 | 0 | 0 | 0 | PASS | 6.95 | -24% |
| 5 guests by id | 500 | 20 | 10.76 | 11.55 | 12.66 | — | 12.81 | 0 | 0 | 0 | 0 | PASS | 11.34 | -5% |
| 30 guests by id | 500 | 20 | 46.65 | 56.74 | 62.81 | — | 67.75 | 0 | 0 | 0 | 0 | PASS | 48.73 | -4% |

| Work done, middle value | Documents read |
| --- | --- |
| reservations of today | 30 |
| event bookings for a report | 10 |
| tables of a floor | 10 |
| events of a venue | 2 |
| users | 5 |
| 5 guests by id | 5 |
| 30 guests by id | 30 |

## database M

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| reservations of today | 500 | 20 | 32.7 | 39.15 | 47.93 | — | 58.96 | 0 | 0 | 0 | 0 | PASS | 30.26 | +8% |
| event bookings for a report | 500 | 20 | 14.47 | 15.07 | 16.4 | — | 16.57 | 0 | 0 | 0 | 0 | PASS | 19.31 | -25% |
| tables of a floor | 500 | 20 | 10.44 | 11.55 | 11.88 | — | 12.6 | 0 | 0 | 0 | 0 | PASS | 9.74 | +7% |
| events of a venue | 500 | 20 | 6.88 | 7.15 | 8.84 | — | 9.61 | 0 | 0 | 0 | 0 | PASS | 6.74 | +2% |
| users | 500 | 20 | 6.81 | 6.94 | 8.13 | — | 8.22 | 0 | 0 | 0 | 0 | PASS | 7.01 | -3% |
| 5 guests by id | 500 | 20 | 48.04 | 51.4 | 58.48 | — | 59.26 | 0 | 0 | 0 | 0 | PASS | 46 | +4% |
| 30 guests by id | 500 | 20 | 40.74 | 44.7 | 56.86 | — | 57.66 | 0 | 0 | 0 | 0 | PASS | 42.14 | -3% |

| Work done, middle value | Documents read |
| --- | --- |
| reservations of today | 150 |
| event bookings for a report | 50 |
| tables of a floor | 49 |
| events of a venue | 12 |
| users | 20 |
| 5 guests by id | 5 |
| 30 guests by id | 30 |

## database L

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| reservations of today | 500 | 20 | 57.36 | 61.63 | 71.58 | — | 96.78 | 0 | 0 | 0 | 0 | PASS | 57.29 | +0% |
| event bookings for a report | 500 | 20 | 26.47 | 28.16 | 30.84 | — | 32.82 | 0 | 0 | 0 | 0 | PASS | 40.34 | -34% |
| tables of a floor | 500 | 20 | 15.64 | 16.51 | 18.9 | — | 20.52 | 0 | 0 | 0 | 0 | PASS | 15.74 | -1% |
| events of a venue | 500 | 20 | 8.7 | 9.28 | 9.74 | — | 9.8 | 0 | 0 | 0 | 0 | PASS | 9.13 | -5% |
| users | 500 | 20 | 10.36 | 11.35 | 12.6 | — | 12.71 | 0 | 0 | 0 | 0 | PASS | 9.94 | +4% |
| 5 guests by id | 500 | 20 | 254 | 310 | 320 | — | 323 | 0 | 0 | 0 | 0 | PASS | 235 | +8% |
| 30 guests by id | 500 | 20 | 40.79 | 50.72 | 60.86 | — | 65.84 | 0 | 0 | 0 | 0 | PASS | 40.86 | 0% |

| Work done, middle value | Documents read |
| --- | --- |
| reservations of today | 300 |
| event bookings for a report | 100 |
| tables of a floor | 98 |
| events of a venue | 52 |
| users | 50 |
| 5 guests by id | 5 |
| 30 guests by id | 30 |

## database XL

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| reservations of today | 500 | 20 | 208 | 213 | 246 | — | 265 | 0 | 0 | 0 | 0 | PASS | 216 | -4% |
| event bookings for a report | 500 | 20 | 115 | 117 | 121 | — | 122 | 0 | 0 | 0 | 0 | PASS | 186 | -38% |
| tables of a floor | 500 | 20 | 38.74 | 40.37 | 43.71 | — | 48.12 | 0 | 0 | 0 | 0 | PASS | 39.93 | -3% |
| events of a venue | 500 | 20 | 23.12 | 23.57 | 24.6 | — | 26.2 | 0 | 0 | 0 | 0 | PASS | 24.45 | -5% |
| users | 500 | 20 | 21 | 21.47 | 23.85 | — | 25.41 | 0 | 0 | 0 | 0 | PASS | 22.03 | -5% |
| 5 guests by id | 500 | 20 | 4216 | 4267 | 4470 | — | 4511 | 20 | 20 | 0 | 0 | FAILED | 4258 | -1% |
| 30 guests by id | 500 | 20 | 38.87 | 47.9 | 55.05 | — | 57.82 | 0 | 0 | 0 | 0 | PASS | 39.71 | -2% |

| Work done, middle value | Documents read |
| --- | --- |
| reservations of today | 1000 |
| event bookings for a report | 334 |
| tables of a floor | 246 |
| events of a venue | 156 |
| users | 80 |
| 5 guests by id | 5 |
| 30 guests by id | 30 |

## administration, 100 customers

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 431 | 472 | — | — | 472 | 0 | 0 | 0 | 0 | PASS | 481 | -10% |
| open customers | 500 | 5 | 501 | 524 | — | — | 574 | 4 | 4 | 0 | 0 | FAILED | 486 | +3% |
| search a customer | 100 | 5 | 15.7 | 15.7 | — | — | 16.6 | 0 | 0 | 0 | 0 | PASS | 13.4 | +17% |
| any interaction, next paint | 200 | 10 | 15.7 | 18.7 | — | — | 19.1 | 0 | 0 | 0 | 0 | PASS | 16.3 | -4% |
| typing feedback | 50 | 5 | 15.7 | 15.7 | — | — | 16.7 | 0 | 0 | 0 | 0 | PASS | 13.4 | +17% |
| open a customer | 100 | 5 | 46.9 | 47 | — | — | 47 | 0 | 0 | 0 | 0 | PASS | 47.7 | -2% |
| button feedback | 50 | 5 | 18.7 | 18.9 | — | — | 19.1 | 0 | 0 | 0 | 0 | PASS | 19.5 | -4% |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| open customers layout shift | 0.1 | 5 | 0.03 | 0.03 | — | — | 0.03 | 0 | — | 0 | 0 | PASS | 0 | +109614% SLOWER |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 1 | 101 | 2 | 3 | 22.7 | 0 | 0 | 215 | 10.85 | 58 | 0 |
| open customers | 11 | 111 | 12 | 13 | 52.5 | 0 | 0 | 444 | 11.98 | 63 | 0 |

## administration, 500 customers

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 480 | 482 | — | — | 526 | 1 | 1 | 0 | 0 | FAILED | 684 | -30% |
| open customers | 500 | 5 | 582 | 597 | — | — | 613 | 5 | 5 | 0 | 0 | FAILED | 676 | -14% |
| search a customer | 100 | 5 | 18.1 | 18.4 | — | — | 18.5 | 0 | 0 | 0 | 0 | PASS | 10 | +81% |
| any interaction, next paint | 200 | 10 | 17.7 | 18.5 | — | — | 21.8 | 0 | 0 | 0 | 0 | PASS | 12.6 | +40% |
| typing feedback | 50 | 5 | 18.1 | 18.4 | — | — | 18.5 | 0 | 0 | 0 | 0 | PASS | 10.2 | +77% |
| open a customer | 100 | 5 | 57.8 | 63.3 | — | — | 66.5 | 0 | 0 | 0 | 0 | PASS | 51.8 | +12% |
| button feedback | 50 | 5 | 17.7 | 18.5 | — | — | 21.8 | 0 | 0 | 0 | 0 | PASS | 19.6 | -10% |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| open customers layout shift | 0.1 | 5 | 0.03 | 0.03 | — | — | 0.03 | 0 | — | 0 | 0 | PASS | 0 | +106495% SLOWER |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 1 | 501 | 2 | 3 | 28.3 | 0 | 0 | 418 | 11.96 | 58 | 0 |
| open customers | 11 | 511 | 12 | 13 | 54.9 | 0 | 0 | 444 | 12.97 | 63 | 0 |

## administration, 1000 customers

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 535 | 535 | — | — | 609 | 5 | 5 | 0 | 0 | FAILED | 921 | -42% |
| open customers | 500 | 5 | 611 | 623 | — | — | 729 | 5 | 5 | 0 | 0 | FAILED | 794 | -23% |
| search a customer | 100 | 5 | 16.1 | 16.3 | — | — | 16.5 | 0 | 0 | 0 | 0 | PASS | 11.5 | +40% |
| any interaction, next paint | 200 | 10 | 15.5 | 16.5 | — | — | 72.7 | 0 | 0 | 0 | 0 | PASS | 13.7 | +13% |
| typing feedback | 50 | 5 | 16.2 | 16.4 | — | — | 16.5 | 0 | 0 | 0 | 0 | PASS | 11.5 | +41% |
| open a customer | 100 | 5 | 42.1 | 44.7 | — | — | 117 | 1 | 0 | 0 | 0 | FAILED | 47 | -10% |
| button feedback | 50 | 5 | 13.8 | 16.5 | — | — | 72.7 | 1 | 0 | 0 | 0 | FAILED | 19.4 | -29% |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| open customers layout shift | 0.1 | 5 | 0.03 | 0.03 | — | — | 0.03 | 0 | — | 0 | 0 | PASS | 0 | +106495% SLOWER |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 1 | 1001 | 2 | 3 | 36.5 | 66 | 16 | 650 | 14.15 | 61 | 0 |
| open customers | 11 | 1011 | 12 | 13 | 54.7 | 66 | 16 | 444 | 14.06 | 63 | 0 |

## administration, 2000 customers

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 628 | 657 | — | — | 747 | 5 | 5 | 0 | 0 | FAILED | 1455 | -57% |
| open customers | 500 | 5 | 726 | 753 | — | — | 777 | 5 | 5 | 0 | 0 | FAILED | 1456 | -50% |
| search a customer | 100 | 5 | 17.1 | 17.9 | — | — | 18.6 | 0 | 0 | 0 | 0 | PASS | 12.8 | +34% |
| any interaction, next paint | 200 | 10 | 17.9 | 27.9 | — | — | 128 | 0 | 0 | 0 | 0 | PASS | 13.7 | +31% |
| typing feedback | 50 | 5 | 17.1 | 17.9 | — | — | 18.6 | 0 | 0 | 0 | 0 | PASS | 12.9 | +33% |
| open a customer | 100 | 5 | 174 | 186 | — | — | 202 | 3 | 0 | 0 | 0 | FAILED | 63.9 | +172% SLOWER |
| button feedback | 50 | 5 | 27.9 | 112 | — | — | 128 | 2 | 0 | 0 | 0 | FAILED | 19 | +47% |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| open customers layout shift | 0.1 | 5 | 0.03 | 0.03 | — | — | 0.03 | 0 | — | 0 | 0 | PASS | 0 | +103491% SLOWER |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 1 | 2001 | 2 | 3 | 60.7 | 135 | 85 | 1143 | 18.46 | 61 | 0 |
| open customers | 11 | 2011 | 12 | 13 | 59.5 | 130 | 80 | 444 | 16.18 | 63 | 0 |

## desktop S

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 125 | 127 | — | — | 155 | 0 | 0 | 0 | 0 | PASS | 192 | -35% |
| any interaction, next paint | 200 | 365 | 20.4 | 35.3 | 57.3 | 82.4 | 88.3 | 0 | 0 | 0 | 0 | PASS | 25.1 | -19% |
| button feedback | 50 | 345 | 20.5 | 35.5 | 57.5 | 82.4 | 88.3 | 39 | 0 | 0 | 0 | FAILED | 25.7 | -20% |
| dashboard | 500 | 20 | 465 | 472 | 481 | — | 489 | 0 | 0 | 0 | 0 | PASS | 529 | -12% |
| reservations | 500 | 20 | 468 | 480 | 516 | — | 519 | 3 | 3 | 0 | 0 | FAILED | 603 | -22% |
| schedule | 500 | 20 | 482 | 486 | 521 | — | 521 | 2 | 2 | 0 | 0 | FAILED | 619 | -22% |
| floor map | 500 | 20 | 492 | 501 | 509 | — | 512 | 8 | 8 | 0 | 0 | FAILED | 549 | -10% |
| analytics | 500 | 20 | 472 | 474 | 479 | — | 487 | 0 | 0 | 0 | 0 | PASS | 483 | -2% |
| events | 500 | 20 | 416 | 418 | 428 | — | 438 | 0 | 0 | 0 | 0 | PASS | 427 | -3% |
| tables | 500 | 20 | 409 | 410 | 415 | — | 419 | 0 | 0 | 0 | 0 | PASS | 417 | -2% |
| staff | 500 | 20 | 433 | 435 | 446 | — | 449 | 0 | 0 | 0 | 0 | PASS | 440 | -2% |
| settings | 500 | 20 | 384 | 386 | 388 | — | 393 | 0 | 0 | 0 | 0 | PASS | 386 | -1% |
| floor editor | 500 | 20 | 466 | 469 | 476 | — | 479 | 0 | 0 | 0 | 0 | PASS | 475 | -2% |
| dashboard, empty browser cache | 500 | 5 | 522 | 525 | — | — | 526 | 5 | 5 | 0 | 0 | FAILED | 582 | -10% |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 6813 | 6815 | — | — | 6939 | 5 | 5 | 0 | 0 | FAILED | 6994 | -3% |
| open booking form | 100 | 20 | 85.9 | 98.5 | 98.7 | — | 115 | 1 | 0 | 0 | 0 | FAILED | 116 | -26% |
| create reservation | 500 | 20 | 142 | 153 | 190 | — | 215 | 0 | 0 | 0 | 0 | PASS | 181 | -22% |
| update reservation | 500 | 20 | 97.8 | 100 | 106 | — | 129 | 0 | 0 | 0 | 0 | PASS | 142 | -31% |
| delete reservation | 500 | 20 | 117 | 121 | 143 | — | 156 | 0 | 0 | 0 | 0 | PASS | 123 | -5% |
| check in | 500 | 20 | 178 | 213 | 242 | — | 243 | 0 | 0 | 0 | 0 | PASS | 232 | -23% |
| status tab | 150 | 40 | 16.1 | 16.3 | 16.6 | — | 21.6 | 0 | 0 | 0 | 0 | PASS | 24.6 | -35% |
| search a guest | 100 | 20 | 8.3 | 8.5 | 11.3 | — | 15.6 | 0 | 0 | 0 | 0 | PASS | 19.5 | -57% |
| typing feedback | 50 | 20 | 8.3 | 8.5 | 11.3 | — | 15.7 | 0 | 0 | 0 | 0 | PASS | 19.5 | -57% |
| open details | 100 | 20 | 48.4 | 48.6 | 50.8 | — | 52.2 | 0 | 0 | 0 | 0 | PASS | 70.1 | -31% |
| close details | 100 | 20 | 36.3 | 37.2 | 42 | — | 43.1 | 0 | 0 | 0 | 0 | PASS | 38.6 | -6% |
| open row menu | 100 | 20 | 31.8 | 32 | 32.2 | — | 32.2 | 0 | 0 | 0 | 0 | PASS | 31.4 | +1% |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| switch floor level | 500 | 20 | 32.7 | 32.9 | 33.2 | — | 33.2 | 0 | 0 | 0 | 0 | PASS | 32.6 | +0% |
| open a table | 100 | 20 | 84.2 | 85.5 | 89.7 | — | 89.8 | 0 | 0 | 0 | 0 | PASS | 99 | -15% |
| assign table | 500 | 20 | 147 | 155 | 164 | — | 166 | 0 | 0 | 0 | 0 | PASS | 170 | -14% |
| scroll the schedule | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| scroll the schedule sideways | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| drag a table in the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| zoom the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.77 | 1 | 0 | 0 | 0 | FAILED | 16.67 | +0% |
| dashboard to schedule, first visit | 500 | 20 | 81.1 | 87.4 | 124 | — | 126 | 0 | 0 | 0 | 0 | PASS | 155 | -48% |
| back to dashboard | 200 | 20 | 26.2 | 27.6 | 30.8 | — | 37.2 | 0 | 0 | 0 | 0 | PASS | 54.8 | -52% |
| dashboard to schedule, second visit | 200 | 20 | 45.9 | 47.1 | 50.3 | — | 54.8 | 0 | 0 | 0 | 0 | PASS | 112 | -59% |
| schedule, next day | 500 | 20 | 35.2 | 36.2 | 48.5 | — | 82 | 0 | 0 | 0 | 0 | PASS | 84.9 | -59% |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0.01 | -100% |
| schedule layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| floor map layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| analytics layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| events layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| tables layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| staff layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| settings layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| floor editor layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 18 | 44 | 18 | 5 | 47.7 | 0 | 0 | 721 | 12.6 | 92 | 0 | — | — |
| reservations | 23 | 44 | 19 | 5 | 53.1 | 0 | 0 | 604 | 12.71 | 103 | 0 | — | — |
| schedule | 23 | 44 | 19 | 6 | 59.8 | 0 | 0 | 464 | 12.81 | 107 | 0 | — | — |
| floor map | 18 | 44 | 19 | 5 | 52.6 | 0 | 0 | 171 | 13.6 | 105 | 0 | — | — |
| analytics | 62 | 3 | 19 | 2 | 54.9 | 51 | 1 | 723 | 13.56 | 73 | 0 | — | — |
| events | 17 | 4 | 17 | 3 | 24.7 | 0 | 0 | 154 | 10.49 | 90 | 0 | — | — |
| tables | 17 | 4 | 17 | 3 | 18.9 | 0 | 0 | 153 | 10.07 | 78 | 0 | — | — |
| staff | 26 | 3 | 19 | 2 | 32 | 0 | 0 | 343 | 11.16 | 91 | 0 | — | — |
| settings | 16 | 1 | 18 | 1 | 13.2 | 0 | 0 | 167 | 10.57 | 71 | 0 | — | — |
| floor editor | 16 | 12 | 16 | 3 | 35.6 | 0 | 0 | 358 | 13.47 | 73 | 0 | — | — |
| dashboard, empty browser cache | 18 | 44 | 18 | 5 | 56.3 | 0 | 0 | 721 | 12.03 | 92 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 14 | 44 | 15 | 5 | 67.7 | 0 | 0 | 721 | 11.93 | 66 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule sideways | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| drag a table in the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| zoom the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## mobile S

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 521 | 534 | — | — | 547 | 4 | 4 | 0 | 0 | FAILED | 501 | +4% |
| any interaction, next paint | 200 | 325 | 65.8 | 83.9 | 118 | 131 | 142 | 0 | 0 | 0 | 0 | PASS | 100 | -34% |
| button feedback | 50 | 305 | 69.4 | 85.2 | 118 | 131 | 142 | 195 | 0 | 0 | 0 | FAILED | 103 | -33% |
| dashboard | 500 | 20 | 927 | 943 | 983 | — | 1073 | 20 | 20 | 0 | 0 | FAILED | 1219 | -24% |
| reservations | 500 | 20 | 998 | 1012 | 1071 | — | 1098 | 20 | 20 | 0 | 0 | FAILED | 1441 | -31% |
| schedule | 500 | 20 | 1022 | 1035 | 1045 | — | 1045 | 20 | 20 | 0 | 0 | FAILED | 1407 | -27% |
| floor map | 500 | 20 | 1094 | 1114 | 1239 | — | 1275 | 20 | 20 | 0 | 0 | FAILED | 1302 | -16% |
| analytics | 500 | 20 | 1032 | 1042 | 1119 | — | 1151 | 20 | 20 | 0 | 0 | FAILED | 1049 | -2% |
| events | 500 | 20 | 732 | 737 | 773 | — | 774 | 20 | 20 | 0 | 0 | FAILED | 761 | -4% |
| tables | 500 | 20 | 701 | 713 | 724 | — | 726 | 20 | 20 | 0 | 0 | FAILED | 728 | -4% |
| staff | 500 | 20 | 779 | 791 | 799 | — | 801 | 20 | 20 | 0 | 0 | FAILED | 805 | -3% |
| settings | 500 | 20 | 623 | 633 | 646 | — | 657 | 19 | 19 | 0 | 0 | FAILED | 637 | -2% |
| dashboard, empty browser cache | 500 | 5 | 1107 | 1120 | — | — | 1168 | 5 | 5 | 0 | 0 | FAILED | 1330 | -17% |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 7323 | 7338 | — | — | 7402 | 5 | 5 | 0 | 0 | FAILED | 7437 | -2% |
| open booking form | 100 | 20 | 332 | 347 | 403 | — | 428 | 20 | 0 | 0 | 0 | FAILED | 482 | -31% |
| create reservation | 500 | 20 | 451 | 460 | 510 | — | 536 | 3 | 3 | 0 | 0 | FAILED | 610 | -26% |
| update reservation | 500 | 20 | 212 | 228 | 273 | — | 282 | 0 | 0 | 0 | 0 | PASS | 364 | -42% |
| delete reservation | 500 | 20 | 174 | 178 | 204 | — | 226 | 0 | 0 | 0 | 0 | PASS | 345 | -50% |
| check in | 500 | 20 | 417 | 430 | 489 | — | 520 | 1 | 1 | 0 | 0 | FAILED | 703 | -41% |
| status tab | 150 | 40 | 77.4 | 82.5 | 89.3 | — | 125 | 0 | 0 | 0 | 0 | PASS | 132 | -41% |
| search a guest | 100 | 20 | 42.6 | 44.4 | 49.9 | — | 55.7 | 0 | 0 | 0 | 0 | PASS | 97.2 | -56% |
| typing feedback | 50 | 20 | 42.6 | 44.4 | 50 | — | 55.7 | 2 | 0 | 0 | 0 | FAILED | 97.2 | -56% |
| open details | 100 | 20 | 115 | 136 | 178 | — | 186 | 20 | 0 | 0 | 0 | FAILED | 216 | -47% |
| close details | 100 | 20 | 90.6 | 94.1 | 119 | — | 126 | 4 | 0 | 0 | 0 | FAILED | 153 | -41% |
| open row menu | 100 | 20 | 32.9 | 41.8 | 48 | — | 49.2 | 0 | 0 | 0 | 0 | PASS | 49.4 | -33% |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.96 | -2% |
| switch floor level | 500 | 20 | 108 | 111 | 133 | — | 135 | 0 | 0 | 0 | 0 | PASS | 164 | -34% |
| open a table | 100 | 20 | 486 | 495 | 507 | — | 522 | 20 | 4 | 0 | 0 | FAILED | 526 | -8% |
| assign table | 500 | 20 | 371 | 411 | 437 | — | 452 | 0 | 0 | 0 | 0 | PASS | 494 | -25% |
| scroll the schedule | 16.7 | 5 | 16.66 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.97 | -2% |
| dashboard to schedule, first visit | 500 | 20 | 325 | 329 | 351 | — | 367 | 0 | 0 | 0 | 0 | PASS | 666 | -51% |
| back to dashboard | 200 | 20 | 117 | 123 | 133 | — | 137 | 0 | 0 | 0 | 0 | PASS | 265 | -56% |
| dashboard to schedule, second visit | 200 | 20 | 154 | 157 | 175 | — | 178 | 0 | 0 | 0 | 0 | PASS | 413 | -63% |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| schedule layout shift | 0.1 | 20 | 0.02 | 0.02 | 0.02 | — | 0.02 | 0 | — | 0 | 0 | PASS | 0.02 | 0% |
| floor map layout shift | 0.1 | 20 | 0.04 | 0.04 | 0.04 | — | 0.04 | 0 | — | 0 | 0 | PASS | 0.04 | 0% |
| analytics layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| events layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| tables layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| staff layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| settings layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 18 | 44 | 18 | 5 | 224 | 64 | 20 | 728 | 12.83 | 92 | 0 | — | — |
| reservations | 23 | 44 | 19 | 5 | 238 | 212 | 168 | 689 | 12.7 | 103 | 0 | — | — |
| schedule | 23 | 44 | 19 | 6 | 284 | 116 | 126 | 546 | 13.15 | 106 | 0 | — | — |
| floor map | 18 | 44 | 19 | 5 | 258 | 144 | 124 | 171 | 13.54 | 102 | 0 | — | — |
| analytics | 62 | 3 | 19 | 2 | 262 | 230 | 219 | 702 | 13.63 | 72 | 0 | — | — |
| events | 17 | 4 | 17 | 3 | 101 | 94 | 50 | 154 | 10.53 | 90 | 0 | — | — |
| tables | 17 | 4 | 17 | 3 | 78.1 | 74 | 37 | 147 | 10.11 | 78 | 0 | — | — |
| staff | 26 | 3 | 19 | 2 | 123 | 124 | 82 | 317 | 10.86 | 91 | 0 | — | — |
| settings | 17 | 1 | 18 | 1 | 60.5 | 56 | 8 | 185 | 10.69 | 71 | 0 | — | — |
| dashboard, empty browser cache | 18 | 44 | 18 | 5 | 298 | 84 | 94 | 728 | 12.15 | 88 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 15 | 44 | 16 | 5 | 279 | 82 | 80 | 728 | 12.2 | 67 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## desktop M

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 125 | 136 | — | — | 168 | 0 | 0 | 0 | 0 | PASS | 123 | +2% |
| any interaction, next paint | 200 | 385 | 20.7 | 37.7 | 58.1 | 75.7 | 81.7 | 0 | 0 | 0 | 0 | PASS | 25.1 | -18% |
| button feedback | 50 | 365 | 20.9 | 37.9 | 58.6 | 75.7 | 81.7 | 40 | 0 | 0 | 0 | FAILED | 25.9 | -19% |
| dashboard | 500 | 20 | 508 | 533 | 565 | — | 598 | 15 | 15 | 0 | 0 | FAILED | 643 | -21% |
| reservations | 500 | 20 | 500 | 505 | 511 | — | 511 | 12 | 12 | 0 | 0 | FAILED | 816 | -39% |
| schedule | 500 | 20 | 548 | 563 | 604 | — | 615 | 18 | 18 | 0 | 0 | FAILED | 976 | -44% |
| floor map | 500 | 20 | 546 | 568 | 580 | — | 590 | 20 | 20 | 0 | 0 | FAILED | 732 | -25% |
| analytics | 500 | 20 | 508 | 514 | 523 | — | 526 | 20 | 20 | 0 | 0 | FAILED | 821 | -38% |
| events | 500 | 20 | 422 | 426 | 430 | — | 442 | 0 | 0 | 0 | 0 | PASS | 443 | -5% |
| tables | 500 | 20 | 410 | 413 | 430 | — | 432 | 0 | 0 | 0 | 0 | PASS | 415 | -1% |
| staff | 500 | 20 | 447 | 450 | 458 | — | 458 | 0 | 0 | 0 | 0 | PASS | 450 | -1% |
| settings | 500 | 20 | 382 | 384 | 386 | — | 391 | 0 | 0 | 0 | 0 | PASS | 382 | +0% |
| floor editor | 500 | 20 | 484 | 487 | 534 | — | 547 | 2 | 2 | 0 | 0 | FAILED | 487 | -1% |
| dashboard, empty browser cache | 500 | 5 | 582 | 593 | — | — | 617 | 5 | 5 | 0 | 0 | FAILED | 822 | -29% |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 8077 | 8090 | — | — | 8099 | 5 | 5 | 0 | 0 | FAILED | 8348 | -3% |
| open booking form | 100 | 20 | 98 | 98.6 | 114 | — | 114 | 2 | 0 | 0 | 0 | FAILED | 132 | -26% |
| create reservation | 500 | 20 | 168 | 173 | 179 | — | 222 | 0 | 0 | 0 | 0 | PASS | 204 | -18% |
| update reservation | 500 | 20 | 124 | 126 | 143 | — | 163 | 0 | 0 | 0 | 0 | PASS | 163 | -24% |
| delete reservation | 500 | 20 | 127 | 130 | 136 | — | 138 | 0 | 0 | 0 | 0 | PASS | 138 | -8% |
| check in | 500 | 20 | 214 | 228 | 246 | — | 264 | 0 | 0 | 0 | 0 | PASS | 240 | -11% |
| status tab | 150 | 40 | 16.1 | 16.6 | 21 | — | 24.4 | 0 | 0 | 0 | 0 | PASS | 25.2 | -36% |
| search a guest | 100 | 20 | 8.6 | 9.1 | 12.7 | — | 14.8 | 0 | 0 | 0 | 0 | PASS | 18.1 | -52% |
| typing feedback | 50 | 20 | 8.6 | 9.1 | 12.7 | — | 14.8 | 0 | 0 | 0 | 0 | PASS | 18.1 | -52% |
| open details | 100 | 20 | 48.4 | 48.6 | 48.8 | — | 55.9 | 0 | 0 | 0 | 0 | PASS | 64.9 | -25% |
| close details | 100 | 20 | 35.9 | 36.5 | 37.4 | — | 40.4 | 0 | 0 | 0 | 0 | PASS | 36.8 | -2% |
| open row menu | 100 | 20 | 31.6 | 31.7 | 31.8 | — | 32.3 | 0 | 0 | 0 | 0 | PASS | 31.4 | +1% |
| scroll the list | 16.7 | 5 | 16.66 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| switch floor level | 500 | 20 | 34.4 | 34.7 | 35.1 | — | 35.1 | 0 | 0 | 0 | 0 | PASS | 34.1 | +1% |
| open a table | 100 | 20 | 96.9 | 97.8 | 99.6 | — | 99.7 | 0 | 0 | 0 | 0 | PASS | 105 | -8% |
| assign table | 500 | 20 | 183 | 200 | 227 | — | 227 | 0 | 0 | 0 | 0 | PASS | 306 | -40% |
| scroll the schedule | 16.7 | 5 | 16.66 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| scroll the schedule sideways | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| drag a table in the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| zoom the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| dashboard to schedule, first visit | 500 | 20 | 126 | 131 | 138 | — | 157 | 0 | 0 | 0 | 0 | PASS | 357 | -65% |
| back to dashboard | 200 | 20 | 38 | 38.6 | 42.3 | — | 43.6 | 0 | 0 | 0 | 0 | PASS | 100 | -62% |
| dashboard to schedule, second visit | 200 | 20 | 88.1 | 89.1 | 91 | — | 96.6 | 0 | 0 | 0 | 0 | PASS | 310 | -72% |
| schedule, next day | 500 | 20 | 49.3 | 93.5 | 97.5 | — | 99.2 | 0 | 0 | 0 | 0 | PASS | 182 | -73% |
| switch venue | 500 | 20 | 147 | 154 | 188 | — | 188 | 0 | 0 | 0 | 0 | PASS | 250 | -41% |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0.01 | -100% |
| schedule layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| floor map layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| analytics layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| events layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| tables layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| staff layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| settings layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| floor editor layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 19 | 223 | 18 | 5 | 57.9 | 0 | 0 | 1664 | 14.22 | 92 | 0 | — | — |
| reservations | 39 | 213 | 19 | 5 | 58.8 | 0 | 0 | 614 | 13.5 | 103 | 0 | — | — |
| schedule | 39 | 213 | 19 | 6 | 85.6 | 58 | 8 | 1204 | 15.73 | 108 | 0 | — | — |
| floor map | 19 | 223 | 19 | 5 | 57.3 | 0 | 0 | 171 | 14.58 | 105 | 0 | — | — |
| analytics | 238 | 13 | 19 | 2 | 61.6 | 58 | 8 | 824 | 14.42 | 73 | 0 | — | — |
| events | 18 | 14 | 17 | 3 | 26 | 0 | 0 | 154 | 10.57 | 90 | 0 | — | — |
| tables | 18 | 14 | 17 | 3 | 18.7 | 0 | 0 | 153 | 10.13 | 78 | 0 | — | — |
| staff | 42 | 13 | 19 | 2 | 41.2 | 0 | 0 | 578 | 12.19 | 91 | 0 | — | — |
| settings | 16 | 1 | 19 | 1 | 15.1 | 0 | 0 | 167 | 10.31 | 71 | 0 | — | — |
| floor editor | 16 | 51 | 16 | 3 | 35.6 | 0 | 0 | 358 | 13.94 | 73 | 0 | — | — |
| dashboard, empty browser cache | 19 | 223 | 18 | 5 | 65.8 | 0 | 0 | 1664 | 13.57 | 92 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 16 | 223 | 16 | 5 | 79.2 | 0 | 0 | 1664 | 13.5 | 68 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule sideways | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| drag a table in the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| zoom the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## mobile M

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 527 | 534 | — | — | 538 | 5 | 5 | 0 | 0 | FAILED | 547 | -4% |
| any interaction, next paint | 200 | 345 | 75.6 | 88.5 | 166 | 191 | 205 | 1 | 0 | 0 | 0 | FAILED | 100 | -25% |
| button feedback | 50 | 325 | 76.8 | 91 | 166 | 191 | 205 | 210 | 0 | 0 | 0 | FAILED | 104 | -26% |
| dashboard | 500 | 20 | 1064 | 1080 | 1119 | — | 1130 | 20 | 20 | 0 | 0 | FAILED | 2013 | -47% |
| reservations | 500 | 20 | 1069 | 1081 | 1191 | — | 1207 | 20 | 20 | 0 | 0 | FAILED | 2065 | -48% |
| schedule | 500 | 20 | 1293 | 1318 | 1375 | — | 1401 | 20 | 20 | 0 | 0 | FAILED | 2853 | -55% |
| floor map | 500 | 20 | 1298 | 1320 | 1353 | — | 1421 | 20 | 20 | 0 | 0 | FAILED | 2298 | -44% |
| analytics | 500 | 20 | 1136 | 1143 | 1150 | — | 1164 | 20 | 20 | 0 | 0 | FAILED | 2184 | -48% |
| events | 500 | 20 | 749 | 763 | 856 | — | 910 | 20 | 20 | 0 | 0 | FAILED | 843 | -11% |
| tables | 500 | 20 | 709 | 720 | 754 | — | 809 | 20 | 20 | 0 | 0 | FAILED | 733 | -3% |
| staff | 500 | 20 | 833 | 850 | 921 | — | 933 | 20 | 20 | 0 | 0 | FAILED | 861 | -3% |
| settings | 500 | 20 | 624 | 628 | 671 | — | 699 | 20 | 20 | 0 | 0 | FAILED | 637 | -2% |
| dashboard, empty browser cache | 500 | 5 | 1221 | 1224 | — | — | 1236 | 5 | 5 | 0 | 0 | FAILED | 1869 | -35% |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 8527 | 8535 | — | — | 8537 | 5 | 5 | 0 | 0 | FAILED | 9109 | -6% |
| open booking form | 100 | 20 | 332 | 348 | 416 | — | 430 | 20 | 0 | 0 | 0 | FAILED | 573 | -42% |
| create reservation | 500 | 20 | 481 | 497 | 556 | — | 599 | 5 | 5 | 0 | 0 | FAILED | 777 | -38% |
| update reservation | 500 | 20 | 295 | 302 | 333 | — | 391 | 0 | 0 | 0 | 0 | PASS | 509 | -42% |
| delete reservation | 500 | 20 | 271 | 291 | 316 | — | 342 | 0 | 0 | 0 | 0 | PASS | 472 | -43% |
| check in | 500 | 20 | 453 | 472 | 529 | — | 591 | 2 | 2 | 0 | 0 | FAILED | 780 | -42% |
| status tab | 150 | 40 | 82.1 | 86.2 | 104 | — | 127 | 0 | 0 | 0 | 0 | PASS | 128 | -36% |
| search a guest | 100 | 20 | 44.7 | 46.9 | 63.3 | — | 67.1 | 0 | 0 | 0 | 0 | PASS | 95.1 | -53% |
| typing feedback | 50 | 20 | 44.7 | 46.9 | 63.3 | — | 67.1 | 3 | 0 | 0 | 0 | FAILED | 95.1 | -53% |
| open details | 100 | 20 | 131 | 135 | 206 | — | 224 | 20 | 0 | 0 | 0 | FAILED | 198 | -34% |
| close details | 100 | 20 | 90.1 | 91.8 | 99.2 | — | 99.9 | 0 | 0 | 0 | 0 | PASS | 148 | -39% |
| open row menu | 100 | 20 | 32.5 | 46.9 | 48.9 | — | 49 | 0 | 0 | 0 | 0 | PASS | 47.4 | -31% |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 17.9 | 1 | 0 | 0 | 0 | FAILED | 16.66 | +0% |
| switch floor level | 500 | 20 | 129 | 141 | 185 | — | 213 | 0 | 0 | 0 | 0 | PASS | 204 | -37% |
| open a table | 100 | 20 | 544 | 562 | 630 | — | 633 | 20 | 20 | 0 | 0 | FAILED | 609 | -11% |
| assign table | 500 | 20 | 581 | 615 | 683 | — | 708 | 17 | 17 | 0 | 0 | FAILED | 930 | -38% |
| scroll the schedule | 16.7 | 5 | 16.97 | 16.97 | — | — | 21.03 | 4 | 0 | 0 | 0 | FAILED | 17.59 | -4% |
| dashboard to schedule, first visit | 500 | 20 | 518 | 534 | 548 | — | 593 | 20 | 20 | 0 | 0 | FAILED | 1363 | -62% |
| back to dashboard | 200 | 20 | 185 | 188 | 204 | — | 219 | 5 | 0 | 0 | 0 | FAILED | 507 | -63% |
| dashboard to schedule, second visit | 200 | 20 | 409 | 421 | 439 | — | 442 | 20 | 0 | 0 | 0 | FAILED | 1409 | -71% |
| switch venue | 500 | 20 | 490 | 521 | 568 | — | 685 | 9 | 9 | 0 | 0 | FAILED | 1011 | -52% |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| schedule layout shift | 0.1 | 20 | 0.02 | 0.02 | 0.02 | — | 0.02 | 0 | — | 0 | 0 | PASS | 0.02 | 0% |
| floor map layout shift | 0.1 | 20 | 0.04 | 0.04 | 0.04 | — | 0.04 | 0 | — | 0 | 0 | PASS | 0.04 | 0% |
| analytics layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| events layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| tables layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| staff layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| settings layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0.05 | -100% |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 19 | 223 | 18 | 5 | 254 | 79 | 54 | 1671 | 14.35 | 92 | 0 | — | — |
| reservations | 39 | 213 | 19 | 5 | 259 | 240 | 207 | 699 | 13.51 | 103 | 0 | — | — |
| schedule | 39 | 213 | 19 | 6 | 408 | 250 | 306 | 1855 | 16.57 | 106 | 0 | — | — |
| floor map | 19 | 223 | 19 | 5 | 269 | 198 | 245 | 171 | 14.56 | 102 | 0 | — | — |
| analytics | 238 | 13 | 19 | 2 | 273 | 245 | 284 | 758 | 14.44 | 72 | 0 | — | — |
| events | 18 | 14 | 17 | 3 | 110 | 102 | 62 | 154 | 10.64 | 89 | 0 | — | — |
| tables | 18 | 14 | 17 | 3 | 77 | 72 | 28 | 147 | 10.2 | 78 | 0 | — | — |
| staff | 42 | 13 | 19 | 2 | 154 | 159 | 116 | 503 | 11.54 | 90 | 0 | — | — |
| settings | 17 | 1 | 19 | 1 | 61.9 | 55 | 7 | 185 | 10.42 | 70 | 0 | — | — |
| dashboard, empty browser cache | 19 | 223 | 18 | 5 | 335 | 95 | 129 | 1671 | 13.67 | 88 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 16 | 223 | 16 | 5 | 323 | 89 | 104 | 1671 | 13.75 | 68 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 33.4 | 1 |

## desktop L

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 135 | 136 | — | — | 176 | 0 | 0 | 0 | 0 | PASS | 151 | -11% |
| any interaction, next paint | 200 | 385 | 20.6 | 41.1 | 58.5 | 76.4 | 85 | 0 | 0 | 0 | 0 | PASS | 26.7 | -23% |
| button feedback | 50 | 365 | 21 | 42 | 59.1 | 76.4 | 85 | 61 | 0 | 0 | 0 | FAILED | 27.1 | -23% |
| dashboard | 500 | 20 | 558 | 572 | 600 | — | 602 | 19 | 19 | 0 | 0 | FAILED | 727 | -23% |
| reservations | 500 | 20 | 543 | 557 | 562 | — | 577 | 20 | 20 | 0 | 0 | FAILED | 1772 | -69% |
| schedule | 500 | 20 | 625 | 634 | 663 | — | 681 | 20 | 20 | 0 | 0 | FAILED | 1622 | -61% |
| floor map | 500 | 20 | 601 | 605 | 616 | — | 647 | 20 | 20 | 0 | 0 | FAILED | 1305 | -54% |
| analytics | 500 | 20 | 555 | 561 | 578 | — | 589 | 20 | 20 | 0 | 0 | FAILED | — | — |
| events | 500 | 20 | 435 | 438 | 445 | — | 450 | 0 | 0 | 0 | 0 | PASS | 744 | -41% |
| tables | 500 | 20 | 418 | 420 | 430 | — | 435 | 0 | 0 | 0 | 0 | PASS | 425 | -2% |
| staff | 500 | 20 | 458 | 460 | 468 | — | 524 | 1 | 1 | 0 | 0 | FAILED | 464 | -1% |
| settings | 500 | 20 | 382 | 385 | 393 | — | 404 | 0 | 0 | 0 | 0 | PASS | 381 | +0% |
| floor editor | 500 | 20 | 507 | 511 | 514 | — | 537 | 19 | 19 | 0 | 0 | FAILED | 509 | 0% |
| dashboard, empty browser cache | 500 | 5 | 718 | 718 | — | — | 719 | 5 | 5 | 0 | 0 | FAILED | 1383 | -48% |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 9706 | 9708 | — | — | 9716 | 5 | 5 | 0 | 0 | FAILED | 10986 | -12% |
| open booking form | 100 | 20 | 98.5 | 98.6 | 102 | — | 115 | 2 | 0 | 0 | 0 | FAILED | 149 | -34% |
| create reservation | 500 | 20 | 183 | 191 | 209 | — | 315 | 0 | 0 | 0 | 0 | PASS | 270 | -32% |
| update reservation | 500 | 20 | 156 | 162 | 182 | — | 197 | 0 | 0 | 0 | 0 | PASS | 194 | -19% |
| delete reservation | 500 | 20 | 130 | 138 | 147 | — | 150 | 0 | 0 | 0 | 0 | PASS | 163 | -21% |
| check in | 500 | 20 | 234 | 240 | 272 | — | 321 | 0 | 0 | 0 | 0 | PASS | 295 | -20% |
| status tab | 150 | 40 | 16.2 | 16.4 | 17.4 | — | 25.9 | 0 | 0 | 0 | 0 | PASS | 27.2 | -40% |
| search a guest | 100 | 20 | 14.7 | 15.5 | 17.3 | — | 20.1 | 0 | 0 | 0 | 0 | PASS | 26 | -43% |
| typing feedback | 50 | 20 | 14.7 | 15.5 | 17.3 | — | 20.1 | 0 | 0 | 0 | 0 | PASS | 26 | -43% |
| open details | 100 | 20 | 48.5 | 48.6 | 48.8 | — | 52.8 | 0 | 0 | 0 | 0 | PASS | 64.9 | -25% |
| close details | 100 | 20 | 37.1 | 37.7 | 40 | — | 41.7 | 0 | 0 | 0 | 0 | PASS | 38.4 | -3% |
| open row menu | 100 | 20 | 31.5 | 31.7 | 31.9 | — | 31.9 | 0 | 0 | 0 | 0 | PASS | 31.4 | +0% |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| switch floor level | 500 | 20 | 36.2 | 36.5 | 36.8 | — | 37.2 | 0 | 0 | 0 | 0 | PASS | 36.7 | -1% |
| open a table | 100 | 20 | 96.3 | 99.7 | 112 | — | 112 | 5 | 0 | 0 | 0 | FAILED | 112 | -14% |
| assign table | 500 | 20 | 498 | 668 | 707 | — | 785 | 10 | 10 | 0 | 0 | FAILED | 606 | -18% |
| scroll the schedule | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| scroll the schedule sideways | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| drag a table in the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| zoom the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| dashboard to schedule, first visit | 500 | 20 | 182 | 186 | 211 | — | 222 | 0 | 0 | 0 | 0 | PASS | 2227 | -92% |
| back to dashboard | 200 | 20 | 54.1 | 54.7 | 56.9 | — | 59.1 | 0 | 0 | 0 | 0 | PASS | 160 | -66% |
| dashboard to schedule, second visit | 200 | 20 | 127 | 128 | 132 | — | 139 | 0 | 0 | 0 | 0 | PASS | 553 | -77% |
| schedule, next day | 500 | 20 | 72.5 | 74 | 81.7 | — | 111 | 0 | 0 | 0 | 0 | PASS | 310 | -77% |
| switch venue | 500 | 20 | 182 | 186 | 206 | — | 233 | 0 | 0 | 0 | 0 | PASS | 351 | -48% |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0.01 | -100% |
| schedule layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| floor map layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| analytics layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| tables layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| staff layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| settings layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| floor editor layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 20 | 462 | 18 | 5 | 68.9 | 0 | 0 | 2670 | 15.91 | 92 | 0 | — | — |
| reservations | 70 | 452 | 19 | 5 | 57.3 | 0 | 0 | 614 | 14.41 | 103 | 0 | — | — |
| schedule | 70 | 452 | 19 | 6 | 111 | 73 | 23 | 2072 | 19.1 | 107 | 0 | — | — |
| floor map | 20 | 462 | 19 | 5 | 62.5 | 0 | 0 | 171 | 15.72 | 105 | 0 | — | — |
| analytics | 469 | 53 | 19 | 2 | 59.9 | 58 | 13 | 838 | 15.22 | 73 | 0 | — | — |
| events | 19 | 54 | 17 | 3 | 31.6 | 0 | 0 | 154 | 10.75 | 90 | 0 | — | — |
| tables | 19 | 54 | 17 | 3 | 19.6 | 0 | 0 | 153 | 10.29 | 78 | 0 | — | — |
| staff | 73 | 53 | 19 | 2 | 39.8 | 0 | 0 | 584 | 12.47 | 91 | 0 | — | — |
| settings | 17 | 1 | 20 | 1 | 13.2 | 0 | 0 | 167 | 10.4 | 71 | 0 | — | — |
| floor editor | 16 | 100 | 16 | 3 | 36.6 | 0 | 0 | 358 | 14.52 | 73 | 0 | — | — |
| dashboard, empty browser cache | 20 | 462 | 18 | 5 | 78.6 | 80 | 30 | 2670 | 15.25 | 92 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 17 | 462 | 16 | 5 | 90.6 | 82 | 32 | 2670 | 15.19 | 69 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule sideways | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| drag a table in the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| zoom the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## mobile L

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 563 | 570 | — | — | 693 | 5 | 5 | 0 | 0 | FAILED | 578 | -3% |
| any interaction, next paint | 200 | 345 | 78.1 | 89.1 | 239 | 249 | 268 | 20 | 0 | 0 | 0 | FAILED | 115 | -32% |
| button feedback | 50 | 325 | 78 | 91.6 | 239 | 249 | 268 | 207 | 0 | 0 | 0 | FAILED | 109 | -28% |
| dashboard | 500 | 20 | 1280 | 1295 | 1311 | — | 1320 | 20 | 20 | 0 | 0 | FAILED | 2915 | -56% |
| reservations | 500 | 20 | 1214 | 1240 | 1333 | — | 1359 | 20 | 20 | 0 | 0 | FAILED | 3637 | -67% |
| schedule | 500 | 20 | 1610 | 1627 | 1674 | — | 1678 | 20 | 20 | 0 | 0 | FAILED | 5447 | -70% |
| floor map | 500 | 20 | 1536 | 1545 | 1570 | — | 1596 | 20 | 20 | 0 | 0 | FAILED | 4614 | -67% |
| analytics | 500 | 20 | 1282 | 1289 | 1297 | — | 1306 | 20 | 20 | 0 | 0 | FAILED | — | — |
| events | 500 | 20 | 791 | 798 | 822 | — | 895 | 20 | 20 | 0 | 0 | FAILED | 1198 | -34% |
| tables | 500 | 20 | 724 | 740 | 760 | — | 774 | 20 | 20 | 0 | 0 | FAILED | 766 | -5% |
| staff | 500 | 20 | 868 | 879 | 912 | — | 938 | 20 | 20 | 0 | 0 | FAILED | 905 | -4% |
| settings | 500 | 20 | 626 | 634 | 646 | — | 654 | 20 | 20 | 0 | 0 | FAILED | 634 | -1% |
| dashboard, empty browser cache | 500 | 5 | 1384 | 1408 | — | — | 1411 | 5 | 5 | 0 | 0 | FAILED | 2975 | -53% |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 10213 | 10222 | — | — | 10234 | 5 | 5 | 0 | 0 | FAILED | 12663 | -19% |
| open booking form | 100 | 20 | 349 | 365 | 399 | — | 442 | 20 | 0 | 0 | 0 | FAILED | 603 | -42% |
| create reservation | 500 | 20 | 555 | 562 | 590 | — | 665 | 20 | 20 | 0 | 0 | FAILED | 934 | -41% |
| update reservation | 500 | 20 | 368 | 378 | 397 | — | 491 | 0 | 0 | 0 | 0 | PASS | 570 | -35% |
| delete reservation | 500 | 20 | 356 | 360 | 395 | — | 423 | 0 | 0 | 0 | 0 | PASS | 554 | -36% |
| check in | 500 | 20 | 533 | 548 | 601 | — | 607 | 19 | 19 | 0 | 0 | FAILED | 865 | -38% |
| status tab | 150 | 40 | 81.9 | 85.6 | 94.5 | — | 125 | 0 | 0 | 0 | 0 | PASS | 125 | -34% |
| search a guest | 100 | 20 | 78.2 | 81.3 | 86.9 | — | 129 | 1 | 0 | 0 | 0 | FAILED | 125 | -37% |
| typing feedback | 50 | 20 | 78.2 | 81.3 | 86.9 | — | 130 | 20 | 0 | 0 | 0 | FAILED | 125 | -37% |
| open details | 100 | 20 | 130 | 132 | 134 | — | 170 | 20 | 0 | 0 | 0 | FAILED | 185 | -30% |
| close details | 100 | 20 | 91.3 | 93.9 | 97.4 | — | 107 | 1 | 0 | 0 | 0 | FAILED | 138 | -34% |
| open row menu | 100 | 20 | 32.8 | 47.7 | 51 | — | 64 | 0 | 0 | 0 | 0 | PASS | 36 | -9% |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| switch floor level | 500 | 20 | 152 | 159 | 205 | — | 210 | 0 | 0 | 0 | 0 | PASS | 247 | -38% |
| open a table | 100 | 20 | 551 | 565 | 591 | — | 610 | 20 | 20 | 0 | 0 | FAILED | 776 | -29% |
| assign table | 500 | 20 | 758 | 865 | 936 | — | 955 | 20 | 20 | 0 | 0 | FAILED | 1588 | -52% |
| scroll the schedule | 16.7 | 5 | 16.97 | 16.98 | — | — | 30.63 | 4 | 0 | 0 | 0 | FAILED | 18.18 | -7% |
| dashboard to schedule, first visit | 500 | 20 | 756 | 764 | 799 | — | 802 | 20 | 20 | 0 | 0 | FAILED | 5379 | -86% |
| back to dashboard | 200 | 20 | 261 | 264 | 272 | — | 288 | 20 | 0 | 0 | 0 | FAILED | 793 | -67% |
| dashboard to schedule, second visit | 200 | 20 | 704 | 729 | 780 | — | 780 | 20 | 20 | 0 | 0 | FAILED | 2654 | -73% |
| switch venue | 500 | 20 | 638 | 662 | 701 | — | 754 | 20 | 20 | 0 | 0 | FAILED | 1578 | -60% |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| schedule layout shift | 0.1 | 20 | 0.02 | 0.02 | 0.02 | — | 0.02 | 0 | — | 0 | 0 | PASS | 0.02 | 0% |
| floor map layout shift | 0.1 | 20 | 0.04 | 0.04 | 0.04 | — | 0.04 | 0 | — | 0 | 0 | PASS | 0.04 | 0% |
| analytics layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| tables layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| staff layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| settings layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0.05 | -100% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 20 | 462 | 18 | 5 | 305 | 138 | 139 | 2677 | 16.01 | 92 | 0 | — | — |
| reservations | 70 | 452 | 19 | 5 | 266 | 234 | 296 | 699 | 14.39 | 102 | 0 | — | — |
| schedule | 70 | 452 | 19 | 6 | 544 | 404 | 554 | 3470 | 20.72 | 106 | 0 | — | — |
| floor map | 20 | 462 | 19 | 5 | 265 | 236 | 366 | 171 | 15.77 | 104 | 0 | — | — |
| analytics | 469 | 53 | 19 | 2 | 274 | 248 | 414 | 813 | 15.2 | 73 | 0 | — | — |
| events | 19 | 54 | 17 | 3 | 131 | 122 | 79 | 154 | 10.79 | 90 | 0 | — | — |
| tables | 19 | 54 | 17 | 3 | 77.3 | 70 | 28 | 147 | 10.34 | 78 | 0 | — | — |
| staff | 73 | 53 | 19 | 2 | 158 | 166 | 125 | 516 | 11.8 | 91 | 0 | — | — |
| settings | 17 | 1 | 20 | 1 | 60.9 | 55 | 7 | 185 | 10.48 | 71 | 0 | — | — |
| dashboard, empty browser cache | 20 | 462 | 18 | 5 | 373 | 139 | 209 | 2677 | 15.35 | 88 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 17 | 462 | 16 | 5 | 370 | 131 | 193 | 2677 | 15.43 | 69 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 33.3 | 1 |

## desktop XL

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 3 | 162 | — | — | — | 336 | 0 | 0 | 0 | 0 | PASS | 233 | -30% |
| any interaction, next paint | 200 | 98 | 23.9 | 43.5 | 88.8 | — | 91.3 | 0 | 0 | 0 | 0 | PASS | 31.4 | -24% |
| button feedback | 50 | 93 | 24.3 | 43.7 | 88.8 | — | 91.3 | 21 | 0 | 0 | 0 | FAILED | 31.8 | -24% |
| dashboard | 500 | 5 | 817 | 857 | — | — | 860 | 5 | 5 | 0 | 0 | FAILED | 1282 | -36% |
| reservations | 500 | 5 | 806 | 806 | — | — | 822 | 5 | 5 | 0 | 0 | FAILED | 15768 | -95% |
| schedule | 500 | 5 | 1034 | 1037 | — | — | 1122 | 5 | 5 | 0 | 0 | FAILED | 17244 | -94% |
| floor map | 500 | 5 | 862 | 873 | — | — | 884 | 5 | 5 | 0 | 0 | FAILED | 1538 | -44% |
| analytics | 500 | 5 | 834 | 838 | — | — | 889 | 5 | 5 | 0 | 0 | FAILED | — | — |
| events | 500 | 5 | 489 | 494 | — | — | 525 | 1 | 1 | 0 | 0 | FAILED | 773 | -37% |
| tables | 500 | 5 | 461 | 466 | — | — | 467 | 0 | 0 | 0 | 0 | PASS | 483 | -5% |
| staff | 500 | 5 | 512 | 512 | — | — | 519 | 5 | 5 | 0 | 0 | FAILED | 538 | -5% |
| settings | 500 | 5 | 383 | 384 | — | — | 388 | 0 | 0 | 0 | 0 | PASS | 390 | -2% |
| floor editor | 500 | 5 | 555 | 556 | — | — | 558 | 5 | 5 | 0 | 0 | FAILED | 574 | -3% |
| dashboard, empty browser cache | 500 | 3 | 1093 | — | — | — | 1104 | 3 | 3 | 0 | 0 | FAILED | 1579 | -31% |
| dashboard, empty browser cache, slow 4G | 500 | 3 | 15885 | — | — | — | 15931 | 3 | 3 | 0 | 0 | FAILED | 17879 | -11% |
| open booking form | 100 | 5 | 98.8 | 102 | — | — | 130 | 2 | 0 | 0 | 0 | FAILED | 199 | -50% |
| create reservation | 500 | 5 | 344 | 391 | — | — | 555 | 1 | 1 | 0 | 0 | FAILED | 576 | -40% |
| update reservation | 500 | 5 | 305 | 318 | — | — | 356 | 0 | 0 | 0 | 0 | PASS | 422 | -28% |
| delete reservation | 500 | 5 | 284 | 302 | — | — | 308 | 0 | 0 | 0 | 0 | PASS | 353 | -20% |
| check in | 500 | 5 | 471 | 512 | — | — | 517 | 2 | 2 | 0 | 0 | FAILED | 537 | -12% |
| status tab | 150 | 10 | 17.2 | 18.2 | — | — | 25.2 | 0 | 0 | 0 | 0 | PASS | 28.3 | -39% |
| search a guest | 100 | 5 | 16.7 | 17.3 | — | — | 19.9 | 0 | 0 | 0 | 0 | PASS | 29.4 | -43% |
| typing feedback | 50 | 5 | 16.7 | 17.3 | — | — | 19.9 | 0 | 0 | 0 | 0 | PASS | 29.4 | -43% |
| open details | 100 | 5 | 48.6 | 50.1 | — | — | 50.6 | 0 | 0 | 0 | 0 | PASS | 65 | -25% |
| close details | 100 | 5 | 34.6 | 35.2 | — | — | 35.5 | 0 | 0 | 0 | 0 | PASS | 38.9 | -11% |
| open row menu | 100 | 5 | 31.4 | 31.5 | — | — | 31.5 | 0 | 0 | 0 | 0 | PASS | 31.6 | -1% |
| scroll the list | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| switch floor level | 500 | 5 | 43.6 | 43.8 | — | — | 48.6 | 0 | 0 | 0 | 0 | PASS | 47.4 | -8% |
| open a table | 100 | 5 | 109 | 122 | — | — | 126 | 5 | 0 | 0 | 0 | FAILED | 5231 | -98% |
| assign table | 500 | 5 | 1079 | 1242 | — | — | 1770 | 5 | 5 | 0 | 0 | FAILED | 1226 | -12% |
| scroll the schedule | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| scroll the schedule sideways | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| drag a table in the editor | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| zoom the editor | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| dashboard to schedule, first visit | 500 | 5 | 457 | 482 | — | — | 490 | 0 | 0 | 0 | 0 | PASS | 8298 | -94% |
| back to dashboard | 200 | 5 | 90.7 | 91.2 | — | — | 91.2 | 0 | 0 | 0 | 0 | PASS | 394 | -77% |
| dashboard to schedule, second visit | 200 | 5 | 296 | 298 | — | — | 314 | 5 | 0 | 0 | 0 | FAILED | 1377 | -79% |
| schedule, next day | 500 | 5 | 224 | 225 | — | — | 233 | 0 | 0 | 0 | 0 | PASS | 1067 | -79% |
| switch venue | 500 | 5 | 423 | 454 | — | — | 456 | 0 | 0 | 0 | 0 | PASS | 830 | -49% |
| dashboard layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0.01 | -100% |
| schedule layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| floor map layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| analytics layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| tables layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| staff layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| settings layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| floor editor layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache layout shift | 0.1 | 3 | 0 | — | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 3 | 0 | — | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 22 | 1414 | 18 | 5 | 97.6 | 108 | 58 | 5294 | 21.28 | 92 | 0 | — | — |
| reservations | 102 | 1404 | 19 | 5 | 66.1 | 105 | 62 | 614 | 17.56 | 102 | 0 | — | — |
| schedule | 102 | 1404 | 19 | 6 | 208 | 144 | 175 | 5980 | 33.13 | 107 | 0 | — | — |
| floor map | 22 | 1414 | 19 | 5 | 75.7 | 109 | 61 | 171 | 19.47 | 105 | 0 | — | — |
| analytics | 1435 | 157 | 19 | 2 | 64.3 | 174 | 137 | 827 | 17.6 | 72 | 0 | — | — |
| events | 21 | 158 | 17 | 3 | 42.3 | 0 | 0 | 154 | 11.07 | 89 | 0 | — | — |
| tables | 21 | 158 | 17 | 3 | 19.4 | 0 | 0 | 153 | 10.61 | 78 | 0 | — | — |
| staff | 105 | 157 | 19 | 2 | 40.4 | 0 | 0 | 588 | 12.81 | 91 | 0 | — | — |
| settings | 16 | 1 | 22 | 1 | 13.7 | 0 | 0 | 167 | 10.14 | 71 | 0 | — | — |
| floor editor | 16 | 248 | 16 | 3 | 36.3 | 51 | 1 | 358 | 15.72 | 73 | 0 | — | — |
| dashboard, empty browser cache | 22 | 1414 | 18 | 5 | 110 | 288 | 242 | 5294 | 20.67 | 92 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 1029 | 1414 | 17 | 5 | 127 | 302 | 266 | 5294 | 20.68 | 68 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule sideways | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| drag a table in the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| zoom the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## mobile XL

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 3 | 660 | — | — | — | 717 | 3 | 3 | 0 | 0 | FAILED | 958 | -31% |
| any interaction, next paint | 200 | 3 | 71.8 | — | — | — | 81.7 | 0 | 0 | 0 | 0 | PASS | 97.3 | -26% |
| button feedback | 50 | 3 | 71.8 | — | — | — | 81.7 | 3 | 0 | 0 | 0 | FAILED | 97.3 | -26% |
| dashboard | 500 | 5 | 2058 | 2060 | — | — | 2139 | 5 | 5 | 0 | 0 | FAILED | 4104 | -50% |
| reservations | 500 | 5 | 1794 | 1803 | — | — | 1870 | 5 | 5 | 0 | 0 | FAILED | — | — |
| schedule | 500 | 5 | 3114 | 3168 | — | — | 3257 | 5 | 5 | 0 | 0 | FAILED | — | — |
| floor map | 500 | 5 | 2270 | 2334 | — | — | 2434 | 5 | 5 | 0 | 0 | FAILED | 27055 | -92% |
| analytics | 500 | 5 | 2073 | 2076 | — | — | 2179 | 5 | 5 | 0 | 0 | FAILED | — | — |
| events | 500 | 5 | 910 | 924 | — | — | 933 | 5 | 5 | 0 | 0 | FAILED | 2112 | -57% |
| tables | 500 | 5 | 790 | 793 | — | — | 808 | 5 | 5 | 0 | 0 | FAILED | 857 | -8% |
| staff | 500 | 5 | 942 | 948 | — | — | 960 | 5 | 5 | 0 | 0 | FAILED | 1004 | -6% |
| settings | 500 | 5 | 635 | 645 | — | — | 646 | 5 | 5 | 0 | 0 | FAILED | 639 | -1% |
| dashboard, empty browser cache | 500 | 3 | 2167 | — | — | — | 2190 | 3 | 3 | 0 | 0 | FAILED | 4394 | -51% |
| dashboard, empty browser cache, slow 4G | 500 | 3 | 16888 | — | — | — | 16988 | 3 | 3 | 0 | 0 | FAILED | 20135 | -16% |
| dashboard layout shift | 0.1 | 5 | 0.05 | 0.05 | — | — | 0.05 | 0 | — | 0 | 0 | PASS | 0.05 | 0% |
| reservations layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| schedule layout shift | 0.1 | 5 | 0.02 | 0.02 | — | — | 0.02 | 0 | — | 0 | 0 | PASS | — | — |
| floor map layout shift | 0.1 | 5 | 0.04 | 0.04 | — | — | 0.04 | 0 | — | 0 | 0 | PASS | 0.04 | 0% |
| analytics layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| tables layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| staff layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| settings layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache layout shift | 0.1 | 3 | 0.05 | — | — | — | 0.05 | 0 | — | 0 | 0 | PASS | 0.05 | 0% |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 3 | 0.05 | — | — | — | 0.05 | 0 | — | 0 | 0 | PASS | 0.05 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 22 | 1414 | 18 | 5 | 438 | 469 | 657 | 5301 | 21.47 | 92 | 0 |
| reservations | 102 | 1404 | 19 | 5 | 292 | 437 | 728 | 699 | 17.59 | 103 | 0 |
| schedule | 102 | 1404 | 19 | 6 | 1247 | 1268 | 1890 | 12395 | 41.73 | 106 | 0 |
| floor map | 22 | 1414 | 19 | 5 | 354 | 475 | 936 | 171 | 19.57 | 102 | 0 |
| analytics | 1435 | 157 | 19 | 2 | 302 | 794 | 1013 | 929 | 17.62 | 72 | 0 |
| events | 21 | 158 | 17 | 3 | 181 | 175 | 131 | 154 | 11.17 | 89 | 0 |
| tables | 21 | 158 | 17 | 3 | 78.7 | 71 | 29 | 147 | 10.71 | 77 | 0 |
| staff | 105 | 157 | 19 | 2 | 156 | 164 | 129 | 520 | 12.21 | 91 | 0 |
| settings | 17 | 1 | 22 | 1 | 58.4 | 55 | 9 | 185 | 10.69 | 71 | 0 |
| dashboard, empty browser cache | 22 | 1414 | 18 | 5 | 500 | 473 | 717 | 5301 | 20.79 | 83 | 828 |
| dashboard, empty browser cache, slow 4G | 1030 | 1414 | 18 | 5 | 529 | 461 | 738 | 5301 | 20.94 | 70 | 828 |

## two browsers M

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| check in reaches a colleague | 500 | 20 | 163 | 191 | 233 | — | 283 | 0 | 0 | 0 | 0 | PASS | 205 | -20% |

## 15 people

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| log in | 500 | 15 | 100 | 103 | — | — | 105 | 0 | 0 | 0 | 0 | PASS | 101 | -1% |
| book the same table | 500 | 75 | 2111 | 2138 | 2546 | — | 2554 | 67 | 67 | 0 | 0 | FAILED | 2122 | 0% |
| book different tables | 500 | 75 | 105 | 133 | 159 | — | 169 | 0 | 0 | 0 | 0 | PASS | 104 | +1% |
| start listening to 101 tables | 500 | 15 | 210 | 211 | — | — | 211 | 0 | 0 | 0 | 0 | PASS | 208 | +1% |
| see a change | 500 | 150 | 98.28 | 119 | 125 | 135 | 137 | 0 | 0 | 0 | 0 | PASS | 96.34 | +2% |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| book the same table | 11 | 2 |
| book different tables | 5 | 1 |

## 50 people

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| log in | 500 | 50 | 46 | 68.83 | 74.8 | — | 75.54 | 0 | 0 | 0 | 0 | PASS | 45.96 | +0% |
| book the same table | 500 | 250 | 2168 | 2192 | 2560 | 2562 | 2563 | 231 | 231 | 0 | 0 | FAILED | 2178 | 0% |
| book different tables | 500 | 250 | 201 | 258 | 311 | 328 | 337 | 0 | 0 | 0 | 0 | PASS | 215 | -7% |
| start listening to 101 tables | 500 | 50 | 319 | 428 | 429 | — | 430 | 0 | 0 | 0 | 0 | PASS | 330 | -3% |
| see a change | 500 | 500 | 224 | 258 | 272 | 274 | 274 | 0 | 0 | 0 | 0 | PASS | 239 | -6% |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| book the same table | 11 | 2 |
| book different tables | 5 | 1 |

## 80 people

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| log in | 500 | 80 | 67.13 | 79.75 | 88.53 | — | 90.94 | 0 | 0 | 0 | 0 | PASS | 59.51 | +13% |
| book the same table | 500 | 400 | 2236 | 2266 | 2781 | 2789 | 2792 | 386 | 386 | 0 | 0 | FAILED | 2244 | 0% |
| book different tables | 500 | 400 | 302 | 383 | 468 | 522 | 539 | 10 | 10 | 0 | 0 | FAILED | 316 | -4% |
| start listening to 101 tables | 500 | 80 | 663 | 664 | 665 | — | 665 | 59 | 59 | 0 | 0 | FAILED | 690 | -4% |
| see a change | 500 | 800 | 431 | 438 | 442 | 444 | 444 | 0 | 0 | 0 | 0 | PASS | 427 | +1% |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| book the same table | 11 | 2 |
| book different tables | 5 | 1 |

## 80 people at work

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open the list of 200 reservations | 500 | 80 | 2319 | 2859 | 3001 | — | 3010 | 80 | 80 | 0 | 0 | FAILED | 2660 | -13% |

## 80 people with their list open

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| the emulator alone, a write without the app | 500 | 20 | 984 | 1095 | 1217 | — | 1264 | 20 | 20 | 0 | 0 | FAILED | 1114 | -12% |
| create a reservation | 500 | 20 | 754 | 1027 | 1129 | — | 2114 | 20 | 20 | 0 | 0 | FAILED | 529 | +43% SLOWER |
| create a reservation, seen by a colleague | 500 | 20 | 1216 | 1483 | 1613 | — | 2247 | 20 | 20 | 0 | 0 | FAILED | 1120 | +9% |
| change the number of guests | 500 | 20 | 743 | 995 | 1187 | — | 1216 | 20 | 20 | 0 | 0 | FAILED | 585 | +27% SLOWER |
| change the number of guests, seen by a colleague | 500 | 20 | 1196 | 1244 | 1306 | — | 1423 | 20 | 20 | 0 | 0 | FAILED | 1084 | +10% |
| check in | 500 | 20 | 741 | 1029 | 1177 | — | 1318 | 20 | 20 | 0 | 0 | FAILED | 555 | +34% SLOWER |
| check in, seen by a colleague | 500 | 20 | 1211 | 1254 | 1310 | — | 1423 | 20 | 20 | 0 | 0 | FAILED | 1106 | +10% |
| guests leave | 500 | 20 | 754 | 971 | 1086 | — | 1110 | 20 | 20 | 0 | 0 | FAILED | 529 | +43% SLOWER |
| guests leave, seen by a colleague | 500 | 20 | 1181 | 1206 | 1389 | — | 1394 | 20 | 20 | 0 | 0 | FAILED | 1088 | +9% |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| create a reservation | 3 | 1 |
| change the number of guests | 5 | 1 |
| check in | 5 | 1 |
| guests leave | 5 | 1 |

## 80 people at the same moment

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| create a reservation | 500 | 240 | 280 | 821 | 979 | 1015 | 1041 | 74 | 74 | 0 | 0 | FAILED | 231 | +21% SLOWER |
| change the number of guests | 500 | 240 | 225 | 270 | 355 | 448 | 457 | 0 | 0 | 0 | 0 | PASS | 237 | -5% |
| check in | 500 | 240 | 217 | 255 | 289 | 319 | 343 | 0 | 0 | 0 | 0 | PASS | 227 | -4% |
| guests leave | 500 | 240 | 147 | 186 | 256 | 289 | 305 | 0 | 0 | 0 | 0 | PASS | 150 | -2% |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| create a reservation | 3 | 1 |
| change the number of guests | 5 | 1 |
| check in | 5 | 1 |
| guests leave | 5 | 1 |

## desktop on a busy evening, 300 reservations and 2 changes a second

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| status tab | 150 | 40 | 16.7 | 18.8 | 26.2 | — | 40.1 | 0 | 0 | 0 | 0 | PASS | 26.7 | -37% |
| any interaction, next paint | 200 | 40 | 16.6 | 18.8 | 26.1 | — | 40.1 | 0 | 0 | 0 | 0 | PASS | 26.7 | -38% |
| button feedback | 50 | 40 | 16.6 | 18.8 | 26.1 | — | 40.1 | 0 | 0 | 0 | 0 | PASS | 26.7 | -38% |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |

| Work done, middle value | Slowest frame ms | Dropped frames |
| --- | --- | --- |
| scroll the list | 16.8 | 0 |

## mobile on a busy evening, 300 reservations and 2 changes a second

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| status tab | 150 | 40 | 92.2 | 105 | 179 | — | 184 | 7 | 0 | 0 | 0 | FAILED | 198 | -54% |
| any interaction, next paint | 200 | 40 | 92.2 | 105 | 179 | — | 184 | 0 | 0 | 0 | 0 | PASS | 199 | -54% |
| button feedback | 50 | 40 | 92.2 | 105 | 179 | — | 184 | 40 | 0 | 0 | 0 | FAILED | 199 | -54% |
| scroll the list | 16.7 | 5 | 21.79 | 21.79 | — | — | 22.22 | 5 | 0 | 0 | 0 | FAILED | 35.41 | -38% |

| Work done, middle value | Slowest frame ms | Dropped frames |
| --- | --- | --- |
| scroll the list | 133 | 2 |

## desktop on an extreme evening, 1000 reservations and 8 changes a second

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| status tab | 150 | 40 | 26 | 44.8 | 74.8 | — | 84.4 | 0 | 0 | 0 | 0 | PASS | 142 | -82% |
| any interaction, next paint | 200 | 40 | 26 | 44.8 | 74.8 | — | 84.3 | 0 | 0 | 0 | 0 | PASS | 142 | -82% |
| button feedback | 50 | 40 | 26 | 44.8 | 74.8 | — | 84.3 | 8 | 0 | 0 | 0 | FAILED | 142 | -82% |
| scroll the list | 16.7 | 5 | 17.14 | 18.39 | — | — | 18.52 | 3 | 0 | 0 | 0 | FAILED | 49.3 | -65% |

| Work done, middle value | Slowest frame ms | Dropped frames |
| --- | --- | --- |
| scroll the list | 33.2 | 1 |

## mobile on an extreme evening, 1000 reservations and 8 changes a second

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| status tab | 150 | 11 | 457 | 1005 | — | — | 1203 | 4 | 2 | 7 | 4 | FAILED | 1424 | -68% |
| any interaction, next paint | 200 | 4 | 458 | 1006 | — | — | 1203 | 3 | 2 | 0 | 0 | FAILED | 1424 | -68% |
| button feedback | 50 | 4 | 458 | 1006 | — | — | 1203 | 4 | 2 | 0 | 0 | FAILED | 1424 | -68% |
| scroll the list | 16.7 | 5 | 23.42 | — | — | — | 152 | 3 | 0 | 2 | 2 | FAILED | 266 | -91% |

| Work done, middle value | Slowest frame ms | Dropped frames |
| --- | --- | --- |
| scroll the list | 167 | 2 |

## one organization alone

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 500 | 5 | 612 | 621 | — | — | 638 | 5 | 5 | 0 | 0 | FAILED | 793 | -23% |
| reservations | 500 | 5 | 575 | 593 | — | — | 606 | 5 | 5 | 0 | 0 | FAILED | 1946 | -70% |
| schedule | 500 | 5 | 656 | 664 | — | — | 666 | 5 | 5 | 0 | 0 | FAILED | 1690 | -61% |
| events | 500 | 5 | 447 | 450 | — | — | 450 | 0 | 0 | 0 | 0 | PASS | 531 | -16% |
| analytics | 500 | 5 | 571 | 577 | — | — | 584 | 5 | 5 | 0 | 0 | FAILED | — | — |
| staff | 500 | 5 | 483 | 507 | — | — | 523 | 2 | 2 | 0 | 0 | FAILED | 470 | +3% |
| dashboard layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0.01 | -100% |
| schedule layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| events layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| analytics layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| staff layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 20 | 462 | 18 | 5 | 77.4 | 0 | 0 | 2670 | 15.87 | 91 | 0 |
| reservations | 70 | 452 | 19 | 5 | 59.4 | 52 | 2 | 614 | 14.29 | 103 | 0 |
| schedule | 70 | 452 | 19 | 6 | 117 | 76 | 26 | 2072 | 18.99 | 107 | 0 |
| events | 19 | 54 | 17 | 3 | 33.8 | 0 | 0 | 154 | 10.58 | 90 | 0 |
| analytics | 469 | 53 | 19 | 2 | 61.3 | 59 | 16 | 838 | 15.03 | 73 | 0 |
| staff | 73 | 53 | 19 | 2 | 42.4 | 0 | 0 | 584 | 12.27 | 91 | 0 |

## administration, 2000 complete organizations

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 1225 | 1233 | — | — | 1314 | 5 | 5 | 0 | 0 | FAILED | 1973 | -38% |
| open customers | 500 | 5 | 837 | 837 | — | — | 861 | 5 | 5 | 0 | 0 | FAILED | 2199 | -62% |
| search a customer | 100 | 5 | 16.8 | 18.6 | — | — | 22.2 | 0 | 0 | 0 | 0 | PASS | 11 | +53% |
| any interaction, next paint | 200 | 10 | 18.7 | 19.2 | — | — | 22.2 | 0 | 0 | 0 | 0 | PASS | 12.6 | +48% |
| typing feedback | 50 | 5 | 16.9 | 18.7 | — | — | 22.2 | 0 | 0 | 0 | 0 | PASS | 11 | +54% |
| open a customer | 100 | 5 | 47.1 | 49.4 | — | — | 51 | 0 | 0 | 0 | 0 | PASS | 63.3 | -26% |
| button feedback | 50 | 5 | 19 | 19.2 | — | — | 19.2 | 0 | 0 | 0 | 0 | PASS | 18.7 | +2% |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| open customers layout shift | 0.1 | 5 | 0.03 | 0.03 | — | — | 0.03 | 0 | — | 0 | 0 | PASS | 0 | +103491% SLOWER |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 1 | 2002 | 2 | 3 | 49.2 | 125 | 75 | 1143 | 19.5 | 58 | 0 |
| open customers | 11 | 2012 | 12 | 13 | 60.9 | 132 | 82 | 444 | 16.16 | 63 | 0 |

## one of 2000 organizations

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 500 | 5 | 788 | 792 | — | — | 839 | 5 | 5 | 0 | 0 | FAILED | 978 | -19% |
| reservations | 500 | 5 | 1374 | 1383 | — | — | 1399 | 5 | 5 | 0 | 0 | FAILED | 3725 | -63% |
| schedule | 500 | 5 | 1517 | 1542 | — | — | 1612 | 5 | 5 | 0 | 0 | FAILED | 2618 | -42% |
| events | 500 | 5 | 501 | 506 | — | — | 506 | 3 | 3 | 0 | 0 | FAILED | 595 | -16% |
| analytics | 500 | 5 | 1338 | 1339 | — | — | 1340 | 5 | 5 | 0 | 0 | FAILED | — | — |
| staff | 500 | 5 | 1146 | 1157 | — | — | 1192 | 5 | 5 | 0 | 0 | FAILED | 1239 | -7% |
| dashboard layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0.01 | -100% |
| schedule layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| events layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| analytics layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| staff layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 20 | 462 | 18 | 5 | 75.6 | 0 | 0 | 2670 | 15.87 | 91 | 0 |
| reservations | 70 | 452 | 19 | 5 | 56.8 | 0 | 0 | 614 | 14.29 | 103 | 0 |
| schedule | 70 | 452 | 19 | 6 | 109 | 74 | 24 | 2072 | 18.99 | 107 | 0 |
| events | 19 | 54 | 17 | 3 | 33 | 0 | 0 | 154 | 10.58 | 90 | 0 |
| analytics | 469 | 53 | 19 | 2 | 65.6 | 65 | 19 | 838 | 15.05 | 73 | 0 |
| staff | 73 | 53 | 19 | 2 | 40.6 | 0 | 0 | 584 | 12.27 | 91 | 0 |

## Errors and timeouts

- `mobile on an extreme evening, 1000 reservations and 8 changes a second: status tab: locator.click: Timeout 15000ms exceeded.`
- `mobile on an extreme evening, 1000 reservations and 8 changes a second: scroll the list: locator.boundingBox: Timeout 15000ms exceeded.`
- `mobile on an extreme evening, 1000 reservations and 8 changes a second: status tab: Already on the screen before the action`
