# TableTune speed report: baseline, 20261229T102121Z-baseline

- 347 of 517 measurements kept their limit in every sample, 170 did not.
- 3 got clearly slower than the baseline 20261229T060156Z-baseline.
- Every part ran to its end.
- These parts were measured again later, because they broke off or were wrong at first: desktop-S-actions, mobile-S-actions, mobile-M-actions, desktop-L-actions, mobile-L.
- App version 521526e+phase3. Local emulators on 12 × AMD Ryzen 5 7600X 6-Core Processor, Node v24.24.0. Milliseconds unless noted. Not a measurement of production.
- A dash means too few samples for that percentile, or nothing to compare with. 10,000 people at work at the same time: NOT YET VERIFIED.

## Download size

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| JavaScript at startup, compressed | 400 | 1 | 667 | — | — | — | 667 | 1 | — | 0 | 0 | FAILED | 667 | +0% |
| all JavaScript, compressed | 850 | 1 | 1049 | — | — | — | 1049 | 1 | — | 0 | 0 | FAILED | 1049 | +0% |
| file mui, at startup | 500 | 1 | 1004 | — | — | — | 1004 | 1 | — | 0 | 0 | FAILED | 1004 | 0% |
| file firebase, at startup | 500 | 1 | 581 | — | — | — | 581 | 1 | — | 0 | 0 | FAILED | 581 | 0% |
| file zoneGeometry | 500 | 1 | 339 | — | — | — | 339 | 0 | — | 0 | 0 | PASS | 339 | +0% |
| file index, at startup | 500 | 1 | 218 | — | — | — | 218 | 0 | — | 0 | 0 | PASS | 218 | +0% |
| file vendor, at startup | 500 | 1 | 213 | — | — | — | 213 | 0 | — | 0 | 0 | PASS | 213 | 0% |
| file VenueFloorEditorPage | 500 | 1 | 102 | — | — | — | 102 | 0 | — | 0 | 0 | PASS | 102 | 0% |
| file RestaurantSchedulePage | 500 | 1 | 45.03 | — | — | — | 45.03 | 0 | — | 0 | 0 | PASS | 44.76 | +1% |
| file AdministrationPage | 500 | 1 | 44.8 | — | — | — | 44.8 | 0 | — | 0 | 0 | PASS | 44.81 | 0% |
| file chunk-RDDDY3DX, at startup | 500 | 1 | 37.43 | — | — | — | 37.43 | 0 | — | 0 | 0 | PASS | 37.43 | 0% |
| file useCanvasZoom | 500 | 1 | 37.04 | — | — | — | 37.04 | 0 | — | 0 | 0 | PASS | 37.04 | 0% |

| Work done, middle value | Files | Compressed KiB |
| --- | --- | --- |
| JavaScript at startup, compressed | 21 | — |
| all JavaScript, compressed | 141 | — |
| file mui, at startup | — | 308 |
| file firebase, at startup | — | 173 |
| file zoneGeometry | — | 104 |
| file index, at startup | — | 67.38 |
| file vendor, at startup | — | 65.61 |
| file VenueFloorEditorPage | — | 33.4 |
| file RestaurantSchedulePage | — | 14.89 |
| file AdministrationPage | — | 14.87 |
| file chunk-RDDDY3DX, at startup | — | 13.27 |
| file useCanvasZoom | — | 13.03 |

## database S

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| reservations of today | 500 | 20 | 18.23 | 23.59 | 29.06 | — | 38.39 | 0 | 0 | 0 | 0 | PASS | 16.63 | +10% |
| event bookings for a report | 500 | 20 | 8.3 | 8.85 | 9.2 | — | 10.85 | 0 | 0 | 0 | 0 | PASS | 7.89 | +5% |
| tables of a floor | 500 | 20 | 7.19 | 7.79 | 8.96 | — | 12.64 | 0 | 0 | 0 | 0 | PASS | 6.4 | +12% |
| events of a venue | 500 | 20 | 5.23 | 6.15 | 6.8 | — | 7.47 | 0 | 0 | 0 | 0 | PASS | 4.92 | +6% |
| users | 500 | 20 | 5.86 | 6.16 | 6.66 | — | 6.97 | 0 | 0 | 0 | 0 | PASS | 5.3 | +11% |
| 5 guests by id | 500 | 20 | 11.31 | 12.47 | 13.4 | — | 13.8 | 0 | 0 | 0 | 0 | PASS | 10.76 | +5% |
| 30 guests by id | 500 | 20 | 49.78 | 59.88 | 71.7 | — | 86.51 | 0 | 0 | 0 | 0 | PASS | 46.65 | +7% |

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
| reservations of today | 500 | 20 | 32.51 | 43.15 | 49.49 | — | 58.6 | 0 | 0 | 0 | 0 | PASS | 32.7 | -1% |
| event bookings for a report | 500 | 20 | 14.63 | 15.74 | 17.03 | — | 18.93 | 0 | 0 | 0 | 0 | PASS | 14.47 | +1% |
| tables of a floor | 500 | 20 | 10.27 | 12.09 | 12.61 | — | 13.92 | 0 | 0 | 0 | 0 | PASS | 10.44 | -2% |
| events of a venue | 500 | 20 | 6.37 | 6.88 | 7.03 | — | 7.04 | 0 | 0 | 0 | 0 | PASS | 6.88 | -7% |
| users | 500 | 20 | 6.78 | 7.3 | 7.6 | — | 7.68 | 0 | 0 | 0 | 0 | PASS | 6.81 | 0% |
| 5 guests by id | 500 | 20 | 48.33 | 51.95 | 55.08 | — | 56.26 | 0 | 0 | 0 | 0 | PASS | 48.04 | +1% |
| 30 guests by id | 500 | 20 | 42.08 | 46.75 | 60.58 | — | 62.9 | 0 | 0 | 0 | 0 | PASS | 40.74 | +3% |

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
| reservations of today | 500 | 20 | 59.23 | 63.79 | 80.22 | — | 93.7 | 0 | 0 | 0 | 0 | PASS | 57.36 | +3% |
| event bookings for a report | 500 | 20 | 26.94 | 29.03 | 39.34 | — | 43.36 | 0 | 0 | 0 | 0 | PASS | 26.47 | +2% |
| tables of a floor | 500 | 20 | 16.02 | 16.36 | 18.56 | — | 18.97 | 0 | 0 | 0 | 0 | PASS | 15.64 | +2% |
| events of a venue | 500 | 20 | 9.03 | 9.64 | 10.57 | — | 11.75 | 0 | 0 | 0 | 0 | PASS | 8.7 | +4% |
| users | 500 | 20 | 10.03 | 11.35 | 12.61 | — | 14.74 | 0 | 0 | 0 | 0 | PASS | 10.36 | -3% |
| 5 guests by id | 500 | 20 | 252 | 263 | 279 | — | 287 | 0 | 0 | 0 | 0 | PASS | 254 | -1% |
| 30 guests by id | 500 | 20 | 43.77 | 46.37 | 54.87 | — | 57.92 | 0 | 0 | 0 | 0 | PASS | 40.79 | +7% |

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
| reservations of today | 500 | 20 | 208 | 213 | 260 | — | 275 | 0 | 0 | 0 | 0 | PASS | 208 | +0% |
| event bookings for a report | 500 | 20 | 119 | 122 | 136 | — | 137 | 0 | 0 | 0 | 0 | PASS | 115 | +4% |
| tables of a floor | 500 | 20 | 40.89 | 42.82 | 46.87 | — | 48.05 | 0 | 0 | 0 | 0 | PASS | 38.74 | +6% |
| events of a venue | 500 | 20 | 25.32 | 26.24 | 27.62 | — | 29.22 | 0 | 0 | 0 | 0 | PASS | 23.12 | +10% |
| users | 500 | 20 | 22.03 | 22.77 | 23.68 | — | 25.42 | 0 | 0 | 0 | 0 | PASS | 21 | +5% |
| 5 guests by id | 500 | 20 | 4319 | 4374 | 4427 | — | 4561 | 20 | 20 | 0 | 0 | FAILED | 4216 | +2% |
| 30 guests by id | 500 | 20 | 39.81 | 46.68 | 57.11 | — | 67.91 | 0 | 0 | 0 | 0 | PASS | 38.87 | +2% |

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
| open requests | 500 | 5 | 432 | 434 | — | — | 474 | 0 | 0 | 0 | 0 | PASS | 431 | +0% |
| open customers | 500 | 5 | 529 | 549 | — | — | 633 | 4 | 4 | 0 | 0 | FAILED | 501 | +6% |
| search a customer | 100 | 5 | 15.4 | 16.4 | — | — | 17.1 | 0 | 0 | 0 | 0 | PASS | 15.7 | -2% |
| any interaction, next paint | 200 | 10 | 16.4 | 19 | — | — | 19.4 | 0 | 0 | 0 | 0 | PASS | 15.7 | +4% |
| typing feedback | 50 | 5 | 15.5 | 16.4 | — | — | 17.1 | 0 | 0 | 0 | 0 | PASS | 15.7 | -1% |
| open a customer | 100 | 5 | 47 | 47.4 | — | — | 47.6 | 0 | 0 | 0 | 0 | PASS | 46.9 | +0% |
| button feedback | 50 | 5 | 19 | 19.3 | — | — | 19.4 | 0 | 0 | 0 | 0 | PASS | 18.7 | +2% |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| open customers layout shift | 0.1 | 5 | 0.03 | 0.03 | — | — | 0.03 | 0 | — | 0 | 0 | PASS | 0.03 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 1 | 101 | 2 | 3 | 22.8 | 0 | 0 | 215 | 10.86 | 58 | 0 |
| open customers | 11 | 111 | 12 | 13 | 53 | 0 | 0 | 444 | 11.99 | 63 | 0 |

## administration, 500 customers

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 476 | 512 | — | — | 527 | 2 | 2 | 0 | 0 | FAILED | 480 | -1% |
| open customers | 500 | 5 | 594 | 607 | — | — | 650 | 5 | 5 | 0 | 0 | FAILED | 582 | +2% |
| search a customer | 100 | 5 | 16.3 | 16.6 | — | — | 17.1 | 0 | 0 | 0 | 0 | PASS | 18.1 | -10% |
| any interaction, next paint | 200 | 10 | 15.9 | 16.7 | — | — | 17.8 | 0 | 0 | 0 | 0 | PASS | 17.7 | -10% |
| typing feedback | 50 | 5 | 16.4 | 16.7 | — | — | 17.1 | 0 | 0 | 0 | 0 | PASS | 18.1 | -9% |
| open a customer | 100 | 5 | 51.2 | 52.4 | — | — | 62.6 | 0 | 0 | 0 | 0 | PASS | 57.8 | -11% |
| button feedback | 50 | 5 | 8.3 | 11.5 | — | — | 17.8 | 0 | 0 | 0 | 0 | PASS | 17.7 | -53% |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| open customers layout shift | 0.1 | 5 | 0.03 | 0.03 | — | — | 0.03 | 0 | — | 0 | 0 | PASS | 0.03 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 1 | 501 | 2 | 3 | 28.4 | 0 | 0 | 418 | 13 | 58 | 0 |
| open customers | 11 | 511 | 12 | 13 | 53.9 | 0 | 0 | 444 | 12.99 | 63 | 0 |

## administration, 1000 customers

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 535 | 539 | — | — | 606 | 5 | 5 | 0 | 0 | FAILED | 535 | +0% |
| open customers | 500 | 5 | 614 | 618 | — | — | 661 | 5 | 5 | 0 | 0 | FAILED | 611 | +0% |
| search a customer | 100 | 5 | 16.9 | 17 | — | — | 17.4 | 0 | 0 | 0 | 0 | PASS | 16.1 | +5% |
| any interaction, next paint | 200 | 10 | 17 | 17.2 | — | — | 18.8 | 0 | 0 | 0 | 0 | PASS | 15.5 | +10% |
| typing feedback | 50 | 5 | 17 | 17.1 | — | — | 17.4 | 0 | 0 | 0 | 0 | PASS | 16.2 | +5% |
| open a customer | 100 | 5 | 45.2 | 45.5 | — | — | 46.9 | 0 | 0 | 0 | 0 | PASS | 42.1 | +7% |
| button feedback | 50 | 5 | 17.2 | 17.2 | — | — | 18.8 | 0 | 0 | 0 | 0 | PASS | 13.8 | +25% |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| open customers layout shift | 0.1 | 5 | 0.03 | 0.03 | — | — | 0.03 | 0 | — | 0 | 0 | PASS | 0.03 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 1 | 1001 | 2 | 3 | 34.4 | 67 | 17 | 650 | 14.15 | 58 | 0 |
| open customers | 11 | 1011 | 12 | 13 | 54.9 | 66 | 16 | 444 | 14.07 | 63 | 0 |

## administration, 2000 customers

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 647 | 650 | — | — | 740 | 5 | 5 | 0 | 0 | FAILED | 628 | +3% |
| open customers | 500 | 5 | 757 | 765 | — | — | 791 | 5 | 5 | 0 | 0 | FAILED | 726 | +4% |
| search a customer | 100 | 5 | 16.8 | 17.5 | — | — | 18.9 | 0 | 0 | 0 | 0 | PASS | 17.1 | -2% |
| any interaction, next paint | 200 | 10 | 16.7 | 18.9 | — | — | 19.9 | 0 | 0 | 0 | 0 | PASS | 17.9 | -7% |
| typing feedback | 50 | 5 | 16.8 | 17.5 | — | — | 18.9 | 0 | 0 | 0 | 0 | PASS | 17.1 | -2% |
| open a customer | 100 | 5 | 59.4 | 63.1 | — | — | 208 | 1 | 0 | 0 | 0 | FAILED | 174 | -66% |
| button feedback | 50 | 5 | 14.4 | 19.1 | — | — | 19.9 | 0 | 0 | 0 | 0 | PASS | 27.9 | -48% |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| open customers layout shift | 0.1 | 5 | 0.03 | 0.03 | — | — | 0.03 | 0 | — | 0 | 0 | PASS | 0.03 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 1 | 2001 | 2 | 3 | 65.4 | 134 | 84 | 1143 | 18.47 | 61 | 0 |
| open customers | 11 | 2011 | 12 | 13 | 59.8 | 132 | 82 | 444 | 16.18 | 63 | 0 |

## desktop S

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 122 | 124 | — | — | 154 | 0 | 0 | 0 | 0 | PASS | 125 | -2% |
| any interaction, next paint | 200 | 365 | 20.9 | 36.7 | 58.6 | 82.9 | 97.8 | 0 | 0 | 0 | 0 | PASS | 20.4 | +2% |
| button feedback | 50 | 345 | 22.8 | 37.3 | 59.1 | 82.9 | 97.8 | 54 | 0 | 0 | 0 | FAILED | 20.5 | +11% |
| dashboard | 500 | 20 | 464 | 470 | 480 | — | 506 | 1 | 1 | 0 | 0 | FAILED | 465 | 0% |
| reservations | 500 | 20 | 469 | 474 | 493 | — | 520 | 1 | 1 | 0 | 0 | FAILED | 468 | +0% |
| schedule | 500 | 20 | 480 | 483 | 489 | — | 495 | 0 | 0 | 0 | 0 | PASS | 482 | 0% |
| floor map | 500 | 20 | 490 | 493 | 502 | — | 505 | 3 | 3 | 0 | 0 | FAILED | 492 | -1% |
| analytics | 500 | 20 | 474 | 477 | 488 | — | 490 | 0 | 0 | 0 | 0 | PASS | 472 | +0% |
| events | 500 | 20 | 416 | 420 | 428 | — | 430 | 0 | 0 | 0 | 0 | PASS | 416 | 0% |
| tables | 500 | 20 | 408 | 411 | 415 | — | 416 | 0 | 0 | 0 | 0 | PASS | 409 | 0% |
| staff | 500 | 20 | 431 | 434 | 438 | — | 438 | 0 | 0 | 0 | 0 | PASS | 433 | 0% |
| settings | 500 | 20 | 383 | 385 | 388 | — | 394 | 0 | 0 | 0 | 0 | PASS | 384 | 0% |
| floor editor | 500 | 20 | 467 | 471 | 477 | — | 478 | 0 | 0 | 0 | 0 | PASS | 466 | +0% |
| dashboard, empty browser cache | 500 | 5 | 522 | 522 | — | — | 533 | 5 | 5 | 0 | 0 | FAILED | 522 | +0% |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 6813 | 6830 | — | — | 6935 | 5 | 5 | 0 | 0 | FAILED | 6813 | +0% |
| open booking form | 100 | 20 | 59.3 | 66 | 73.1 | — | 80.1 | 0 | 0 | 0 | 0 | PASS | 85.9 | -31% |
| create reservation | 500 | 20 | 137 | 173 | 201 | — | 217 | 0 | 0 | 0 | 0 | PASS | 142 | -3% |
| update reservation | 500 | 20 | 90.6 | 94.2 | 136 | — | 145 | 0 | 0 | 0 | 0 | PASS | 97.8 | -7% |
| delete reservation | 500 | 20 | 123 | 129 | 151 | — | 166 | 0 | 0 | 0 | 0 | PASS | 117 | +5% |
| check in | 500 | 20 | 162 | 174 | 244 | — | 246 | 0 | 0 | 0 | 0 | PASS | 178 | -9% |
| status tab | 150 | 40 | 16.1 | 16.3 | 18.3 | — | 22.3 | 0 | 0 | 0 | 0 | PASS | 16.1 | 0% |
| search a guest | 100 | 20 | 7.7 | 8 | 12.8 | — | 15 | 0 | 0 | 0 | 0 | PASS | 8.3 | -7% |
| typing feedback | 50 | 20 | 7.7 | 8 | 12.9 | — | 15 | 0 | 0 | 0 | 0 | PASS | 8.3 | -7% |
| open details | 100 | 20 | 48.2 | 48.4 | 48.5 | — | 48.5 | 0 | 0 | 0 | 0 | PASS | 48.4 | 0% |
| close details | 100 | 20 | 36.4 | 37.3 | 38.6 | — | 42.4 | 0 | 0 | 0 | 0 | PASS | 36.3 | +0% |
| open row menu | 100 | 20 | 31.4 | 31.6 | 31.9 | — | 32 | 0 | 0 | 0 | 0 | PASS | 31.8 | -1% |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| switch floor level | 500 | 20 | 32.6 | 32.8 | 33.1 | — | 33.3 | 0 | 0 | 0 | 0 | PASS | 32.7 | 0% |
| open a table | 100 | 20 | 45.1 | 46.2 | 48 | — | 51.5 | 0 | 0 | 0 | 0 | PASS | 84.2 | -46% |
| assign table | 500 | 20 | 157 | 167 | 177 | — | 180 | 0 | 0 | 0 | 0 | PASS | 147 | +7% |
| scroll the schedule | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| scroll the schedule sideways | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| drag a table in the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| zoom the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| dashboard to schedule, first visit | 500 | 20 | 80.4 | 83.8 | 89.1 | — | 118 | 0 | 0 | 0 | 0 | PASS | 81.1 | -1% |
| back to dashboard | 200 | 20 | 26.3 | 27.1 | 29.4 | — | 29.4 | 0 | 0 | 0 | 0 | PASS | 26.2 | +0% |
| dashboard to schedule, second visit | 200 | 20 | 44.2 | 44.8 | 47.7 | — | 49.5 | 0 | 0 | 0 | 0 | PASS | 45.9 | -4% |
| schedule, next day | 500 | 20 | 34.1 | 35 | 40.4 | — | 42.4 | 0 | 0 | 0 | 0 | PASS | 35.2 | -3% |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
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
| dashboard | 18 | 44 | 18 | 5 | 45.2 | 0 | 0 | 721 | 12.67 | 92 | 0 | — | — |
| reservations | 23 | 44 | 19 | 5 | 52.2 | 0 | 0 | 604 | 12.73 | 103 | 0 | — | — |
| schedule | 23 | 44 | 19 | 6 | 55 | 0 | 0 | 464 | 12.75 | 107 | 0 | — | — |
| floor map | 18 | 44 | 19 | 5 | 39.6 | 0 | 0 | 171 | 13.34 | 105 | 0 | — | — |
| analytics | 62 | 3 | 19 | 2 | 55.5 | 51 | 1 | 723 | 13.56 | 73 | 0 | — | — |
| events | 17 | 4 | 17 | 3 | 24.8 | 0 | 0 | 154 | 10.49 | 90 | 0 | — | — |
| tables | 17 | 4 | 17 | 3 | 18.4 | 0 | 0 | 153 | 10.07 | 78 | 0 | — | — |
| staff | 26 | 3 | 19 | 2 | 32.1 | 0 | 0 | 343 | 11.16 | 91 | 0 | — | — |
| settings | 16 | 1 | 18 | 1 | 12.9 | 0 | 0 | 167 | 10.57 | 71 | 0 | — | — |
| floor editor | 16 | 12 | 16 | 3 | 35.9 | 0 | 0 | 358 | 13.47 | 73 | 0 | — | — |
| dashboard, empty browser cache | 18 | 44 | 18 | 5 | 53.6 | 0 | 0 | 721 | 12.03 | 92 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 14 | 44 | 15 | 5 | 63.8 | 0 | 0 | 721 | 11.93 | 66 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule sideways | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| drag a table in the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| zoom the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## mobile S

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 537 | 562 | — | — | 568 | 4 | 4 | 0 | 0 | FAILED | 521 | +3% |
| any interaction, next paint | 200 | 325 | 52.6 | 84.7 | 119 | 129 | 191 | 0 | 0 | 0 | 0 | PASS | 65.8 | -20% |
| button feedback | 50 | 305 | 62.4 | 86.3 | 119 | 129 | 191 | 183 | 0 | 0 | 0 | FAILED | 69.4 | -10% |
| dashboard | 500 | 20 | 938 | 972 | 999 | — | 1045 | 20 | 20 | 0 | 0 | FAILED | 927 | +1% |
| reservations | 500 | 20 | 951 | 992 | 1083 | — | 1487 | 20 | 20 | 0 | 0 | FAILED | 998 | -5% |
| schedule | 500 | 20 | 894 | 950 | 1081 | — | 1577 | 20 | 20 | 0 | 0 | FAILED | 1022 | -13% |
| floor map | 500 | 20 | 1049 | 1101 | 1334 | — | 1504 | 20 | 20 | 0 | 0 | FAILED | 1094 | -4% |
| analytics | 500 | 20 | 1032 | 1101 | 1141 | — | 1231 | 20 | 20 | 0 | 0 | FAILED | 1032 | +0% |
| events | 500 | 20 | 747 | 795 | 827 | — | 852 | 20 | 20 | 0 | 0 | FAILED | 732 | +2% |
| tables | 500 | 20 | 718 | 742 | 856 | — | 894 | 20 | 20 | 0 | 0 | FAILED | 701 | +2% |
| staff | 500 | 20 | 764 | 791 | 810 | — | 816 | 20 | 20 | 0 | 0 | FAILED | 779 | -2% |
| settings | 500 | 20 | 627 | 668 | 690 | — | 783 | 20 | 20 | 0 | 0 | FAILED | 623 | +1% |
| dashboard, empty browser cache | 500 | 5 | 1238 | 1239 | — | — | 1272 | 5 | 5 | 0 | 0 | FAILED | 1107 | +12% |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 7398 | 7409 | — | — | 7517 | 5 | 5 | 0 | 0 | FAILED | 7323 | +1% |
| open booking form | 100 | 20 | 156 | 164 | 184 | — | 190 | 20 | 0 | 0 | 0 | FAILED | 332 | -53% |
| create reservation | 500 | 20 | 360 | 379 | 438 | — | 439 | 0 | 0 | 0 | 0 | PASS | 451 | -20% |
| update reservation | 500 | 20 | 170 | 190 | 211 | — | 226 | 0 | 0 | 0 | 0 | PASS | 212 | -20% |
| delete reservation | 500 | 20 | 127 | 138 | 160 | — | 173 | 0 | 0 | 0 | 0 | PASS | 174 | -27% |
| check in | 500 | 20 | 288 | 317 | 362 | — | 372 | 0 | 0 | 0 | 0 | PASS | 417 | -31% |
| status tab | 150 | 40 | 80.5 | 86.1 | 104 | — | 129 | 0 | 0 | 0 | 0 | PASS | 77.4 | +4% |
| search a guest | 100 | 20 | 40.6 | 42.3 | 52.6 | — | 55.2 | 0 | 0 | 0 | 0 | PASS | 42.6 | -5% |
| typing feedback | 50 | 20 | 41 | 42.3 | 52.6 | — | 55.2 | 2 | 0 | 0 | 0 | FAILED | 42.6 | -4% |
| open details | 100 | 20 | 99 | 99.9 | 130 | — | 160 | 5 | 0 | 0 | 0 | FAILED | 115 | -14% |
| close details | 100 | 20 | 58.5 | 63.8 | 68.2 | — | 69.1 | 0 | 0 | 0 | 0 | PASS | 90.6 | -35% |
| open row menu | 100 | 20 | 48.6 | 49.3 | 64.6 | — | 65.5 | 0 | 0 | 0 | 0 | PASS | 32.9 | +48% |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| switch floor level | 500 | 20 | 128 | 138 | 183 | — | 200 | 0 | 0 | 0 | 0 | PASS | 108 | +18% |
| open a table | 100 | 20 | 201 | 206 | 224 | — | 230 | 20 | 0 | 0 | 0 | FAILED | 486 | -59% |
| assign table | 500 | 20 | 421 | 437 | 490 | — | 492 | 0 | 0 | 0 | 0 | PASS | 371 | +14% |
| scroll the schedule | 16.7 | 5 | 16.67 | 16.96 | — | — | 16.96 | 2 | 0 | 0 | 0 | FAILED | 16.66 | +0% |
| dashboard to schedule, first visit | 500 | 20 | 270 | 279 | 297 | — | 306 | 0 | 0 | 0 | 0 | PASS | 325 | -17% |
| back to dashboard | 200 | 20 | 111 | 114 | 120 | — | 129 | 0 | 0 | 0 | 0 | PASS | 117 | -5% |
| dashboard to schedule, second visit | 200 | 20 | 108 | 109 | 129 | — | 133 | 0 | 0 | 0 | 0 | PASS | 154 | -30% |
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
| dashboard | 18 | 44 | 18 | 5 | 216 | 63 | 22 | 728 | 12.8 | 91 | 0 | — | — |
| reservations | 23 | 44 | 19 | 5 | 202 | 158 | 115 | 648 | 12.21 | 103 | 0 | — | — |
| schedule | 23 | 44 | 19 | 6 | 181 | 67 | 27 | 420 | 12.29 | 106 | 0 | — | — |
| floor map | 18 | 44 | 19 | 5 | 216 | 120 | 88 | 171 | 13.25 | 100 | 0 | — | — |
| analytics | 62 | 3 | 19 | 2 | 265 | 244 | 231 | 702 | 13.55 | 73 | 0 | — | — |
| events | 17 | 4 | 17 | 3 | 105 | 99 | 61 | 154 | 10.52 | 90 | 0 | — | — |
| tables | 17 | 4 | 17 | 3 | 79.8 | 76 | 36 | 147 | 10.11 | 77 | 0 | — | — |
| staff | 26 | 3 | 19 | 2 | 112 | 94 | 56 | 289 | 10.7 | 91 | 0 | — | — |
| settings | 17 | 1 | 18 | 1 | 59.7 | 56 | 11 | 185 | 10.63 | 70 | 0 | — | — |
| dashboard, empty browser cache | 15 | 44 | 16 | 5 | 328 | 95 | 123 | 728 | 12.21 | 78 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 15 | 44 | 16 | 5 | 300 | 93 | 105 | 728 | 12.21 | 68 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## desktop M

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 136 | 160 | — | — | 177 | 0 | 0 | 0 | 0 | PASS | 125 | +9% |
| any interaction, next paint | 200 | 385 | 20.7 | 37.9 | 55.3 | 80.1 | 82.3 | 0 | 0 | 0 | 0 | PASS | 20.7 | 0% |
| button feedback | 50 | 365 | 21.1 | 38.8 | 55.3 | 80.1 | 82.3 | 53 | 0 | 0 | 0 | FAILED | 20.9 | +1% |
| dashboard | 500 | 20 | 515 | 545 | 567 | — | 639 | 16 | 16 | 0 | 0 | FAILED | 508 | +1% |
| reservations | 500 | 20 | 505 | 517 | 572 | — | 621 | 17 | 17 | 0 | 0 | FAILED | 500 | +1% |
| schedule | 500 | 20 | 548 | 587 | 626 | — | 662 | 20 | 20 | 0 | 0 | FAILED | 548 | +0% |
| floor map | 500 | 20 | 538 | 552 | 623 | — | 791 | 20 | 20 | 0 | 0 | FAILED | 546 | -1% |
| analytics | 500 | 20 | 517 | 525 | 645 | — | 719 | 20 | 20 | 0 | 0 | FAILED | 508 | +2% |
| events | 500 | 20 | 426 | 430 | 452 | — | 497 | 0 | 0 | 0 | 0 | PASS | 422 | +1% |
| tables | 500 | 20 | 415 | 420 | 453 | — | 454 | 0 | 0 | 0 | 0 | PASS | 410 | +1% |
| staff | 500 | 20 | 452 | 462 | 525 | — | 526 | 2 | 2 | 0 | 0 | FAILED | 447 | +1% |
| settings | 500 | 20 | 386 | 391 | 416 | — | 419 | 0 | 0 | 0 | 0 | PASS | 382 | +1% |
| floor editor | 500 | 20 | 491 | 536 | 556 | — | 596 | 6 | 6 | 0 | 0 | FAILED | 484 | +1% |
| dashboard, empty browser cache | 500 | 5 | 587 | 592 | — | — | 592 | 4 | 4 | 0 | 0 | FAILED | 582 | +1% |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 7982 | 7988 | — | — | 8093 | 5 | 5 | 0 | 0 | FAILED | 8077 | -1% |
| open booking form | 100 | 20 | 58.3 | 59 | 62.6 | — | 79.5 | 0 | 0 | 0 | 0 | PASS | 98 | -41% |
| create reservation | 500 | 20 | 146 | 171 | 185 | — | 254 | 0 | 0 | 0 | 0 | PASS | 168 | -13% |
| update reservation | 500 | 20 | 103 | 113 | 138 | — | 167 | 0 | 0 | 0 | 0 | PASS | 124 | -17% |
| delete reservation | 500 | 20 | 124 | 125 | 128 | — | 143 | 0 | 0 | 0 | 0 | PASS | 127 | -3% |
| check in | 500 | 20 | 170 | 177 | 230 | — | 234 | 0 | 0 | 0 | 0 | PASS | 214 | -20% |
| status tab | 150 | 40 | 16 | 16.4 | 19.9 | — | 26.2 | 0 | 0 | 0 | 0 | PASS | 16.1 | -1% |
| search a guest | 100 | 20 | 7.8 | 8.2 | 8.6 | — | 13.8 | 0 | 0 | 0 | 0 | PASS | 8.6 | -9% |
| typing feedback | 50 | 20 | 7.8 | 8.2 | 8.6 | — | 13.9 | 0 | 0 | 0 | 0 | PASS | 8.6 | -9% |
| open details | 100 | 20 | 48.2 | 48.4 | 48.8 | — | 55.2 | 0 | 0 | 0 | 0 | PASS | 48.4 | 0% |
| close details | 100 | 20 | 37.5 | 39 | 39.9 | — | 41.5 | 0 | 0 | 0 | 0 | PASS | 35.9 | +4% |
| open row menu | 100 | 20 | 31.6 | 31.7 | 31.8 | — | 31.9 | 0 | 0 | 0 | 0 | PASS | 31.6 | +0% |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.66 | +0% |
| switch floor level | 500 | 20 | 34.4 | 34.6 | 35.1 | — | 35.9 | 0 | 0 | 0 | 0 | PASS | 34.4 | 0% |
| open a table | 100 | 20 | 42.5 | 42.7 | 44.2 | — | 60.2 | 0 | 0 | 0 | 0 | PASS | 96.9 | -56% |
| assign table | 500 | 20 | 168 | 174 | 187 | — | 193 | 0 | 0 | 0 | 0 | PASS | 183 | -8% |
| scroll the schedule | 16.7 | 5 | 16.66 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.66 | 0% |
| scroll the schedule sideways | 16.7 | 5 | 16.66 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| drag a table in the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| zoom the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| dashboard to schedule, first visit | 500 | 20 | 124 | 126 | 133 | — | 144 | 0 | 0 | 0 | 0 | PASS | 126 | -2% |
| back to dashboard | 200 | 20 | 36.1 | 37 | 37.9 | — | 44.1 | 0 | 0 | 0 | 0 | PASS | 38 | -5% |
| dashboard to schedule, second visit | 200 | 20 | 77.5 | 79.6 | 80.5 | — | 81.5 | 0 | 0 | 0 | 0 | PASS | 88.1 | -12% |
| schedule, next day | 500 | 20 | 48.1 | 82.9 | 88.2 | — | 96 | 0 | 0 | 0 | 0 | PASS | 49.3 | -2% |
| switch venue | 500 | 20 | 137 | 160 | 176 | — | 194 | 0 | 0 | 0 | 0 | PASS | 147 | -7% |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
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
| dashboard | 19 | 223 | 18 | 5 | 54.2 | 0 | 0 | 1664 | 14.21 | 92 | 0 | — | — |
| reservations | 39 | 213 | 19 | 5 | 56.3 | 0 | 0 | 614 | 13.53 | 103 | 0 | — | — |
| schedule | 39 | 213 | 19 | 6 | 74.7 | 58 | 8 | 1204 | 15.67 | 107 | 0 | — | — |
| floor map | 19 | 223 | 19 | 5 | 41.2 | 0 | 0 | 171 | 14.32 | 105 | 0 | — | — |
| analytics | 238 | 13 | 19 | 2 | 62 | 60 | 10 | 824 | 14.43 | 73 | 0 | — | — |
| events | 18 | 14 | 17 | 3 | 26.9 | 0 | 0 | 154 | 10.57 | 90 | 0 | — | — |
| tables | 18 | 14 | 17 | 3 | 19.2 | 0 | 0 | 153 | 10.13 | 78 | 0 | — | — |
| staff | 42 | 13 | 19 | 2 | 41.7 | 0 | 0 | 578 | 12.19 | 91 | 0 | — | — |
| settings | 17 | 1 | 19 | 1 | 15.4 | 0 | 0 | 167 | 10.31 | 70 | 0 | — | — |
| floor editor | 16 | 51 | 16 | 3 | 36.6 | 0 | 0 | 358 | 13.93 | 73 | 0 | — | — |
| dashboard, empty browser cache | 19 | 223 | 18 | 5 | 63.5 | 0 | 0 | 1664 | 13.57 | 91 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 15 | 223 | 15 | 5 | 73.6 | 0 | 0 | 1664 | 13.49 | 67 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule sideways | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| drag a table in the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| zoom the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## mobile M

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 623 | 630 | — | — | 643 | 5 | 5 | 0 | 0 | FAILED | 527 | +18% |
| any interaction, next paint | 200 | 345 | 51.6 | 86.6 | 120 | 131 | 191 | 0 | 0 | 0 | 0 | PASS | 75.6 | -32% |
| button feedback | 50 | 325 | 53.3 | 87.2 | 120 | 131 | 191 | 179 | 0 | 0 | 0 | FAILED | 76.8 | -31% |
| dashboard | 500 | 20 | 1126 | 1140 | 1170 | — | 1214 | 20 | 20 | 0 | 0 | FAILED | 1064 | +6% |
| reservations | 500 | 20 | 1058 | 1073 | 1086 | — | 1099 | 20 | 20 | 0 | 0 | FAILED | 1069 | -1% |
| schedule | 500 | 20 | 1059 | 1070 | 1089 | — | 1102 | 20 | 20 | 0 | 0 | FAILED | 1293 | -18% |
| floor map | 500 | 20 | 1291 | 1301 | 1317 | — | 1343 | 20 | 20 | 0 | 0 | FAILED | 1298 | -1% |
| analytics | 500 | 20 | 1182 | 1191 | 1222 | — | 1259 | 20 | 20 | 0 | 0 | FAILED | 1136 | +4% |
| events | 500 | 20 | 777 | 782 | 790 | — | 803 | 20 | 20 | 0 | 0 | FAILED | 749 | +4% |
| tables | 500 | 20 | 735 | 740 | 762 | — | 770 | 20 | 20 | 0 | 0 | FAILED | 709 | +4% |
| staff | 500 | 20 | 834 | 840 | 913 | — | 926 | 20 | 20 | 0 | 0 | FAILED | 833 | +0% |
| settings | 500 | 20 | 667 | 670 | 676 | — | 679 | 19 | 19 | 0 | 0 | FAILED | 624 | +7% |
| dashboard, empty browser cache | 500 | 5 | 1325 | 1367 | — | — | 1470 | 5 | 5 | 0 | 0 | FAILED | 1221 | +9% |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 8580 | 8581 | — | — | 8609 | 5 | 5 | 0 | 0 | FAILED | 8527 | +1% |
| open booking form | 100 | 20 | 158 | 162 | 170 | — | 170 | 20 | 0 | 0 | 0 | FAILED | 332 | -52% |
| create reservation | 500 | 20 | 388 | 403 | 484 | — | 526 | 1 | 1 | 0 | 0 | FAILED | 481 | -19% |
| update reservation | 500 | 20 | 202 | 210 | 231 | — | 291 | 0 | 0 | 0 | 0 | PASS | 295 | -32% |
| delete reservation | 500 | 20 | 187 | 198 | 218 | — | 218 | 0 | 0 | 0 | 0 | PASS | 271 | -31% |
| check in | 500 | 20 | 339 | 352 | 385 | — | 429 | 0 | 0 | 0 | 0 | PASS | 453 | -25% |
| status tab | 150 | 40 | 87.2 | 92 | 113 | — | 120 | 0 | 0 | 0 | 0 | PASS | 82.1 | +6% |
| search a guest | 100 | 20 | 40.4 | 44.1 | 54.4 | — | 65.8 | 0 | 0 | 0 | 0 | PASS | 44.7 | -10% |
| typing feedback | 50 | 20 | 40.5 | 44.6 | 54.4 | — | 65.8 | 3 | 0 | 0 | 0 | FAILED | 44.7 | -9% |
| open details | 100 | 20 | 99.4 | 101 | 158 | — | 164 | 8 | 0 | 0 | 0 | FAILED | 131 | -24% |
| close details | 100 | 20 | 59.5 | 63.6 | 81.3 | — | 83.8 | 0 | 0 | 0 | 0 | PASS | 90.1 | -34% |
| open row menu | 100 | 20 | 49.1 | 50.3 | 65.7 | — | 81.2 | 0 | 0 | 0 | 0 | PASS | 32.5 | +51% |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.97 | 1 | 0 | 0 | 0 | FAILED | 16.67 | +0% |
| switch floor level | 500 | 20 | 131 | 151 | 183 | — | 199 | 0 | 0 | 0 | 0 | PASS | 129 | +1% |
| open a table | 100 | 20 | 153 | 169 | 193 | — | 209 | 20 | 0 | 0 | 0 | FAILED | 544 | -72% |
| assign table | 500 | 20 | 485 | 501 | 511 | — | 517 | 6 | 6 | 0 | 0 | FAILED | 581 | -16% |
| scroll the schedule | 16.7 | 5 | 17.59 | 17.92 | — | — | 17.95 | 5 | 0 | 0 | 0 | FAILED | 16.97 | +4% |
| dashboard to schedule, first visit | 500 | 20 | 310 | 316 | 331 | — | 377 | 0 | 0 | 0 | 0 | PASS | 518 | -40% |
| back to dashboard | 200 | 20 | 131 | 141 | 146 | — | 156 | 0 | 0 | 0 | 0 | PASS | 185 | -29% |
| dashboard to schedule, second visit | 200 | 20 | 113 | 116 | 136 | — | 136 | 0 | 0 | 0 | 0 | PASS | 409 | -72% |
| switch venue | 500 | 20 | 471 | 498 | 512 | — | 528 | 5 | 5 | 0 | 0 | FAILED | 490 | -4% |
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
| dashboard | 19 | 223 | 18 | 5 | 250 | 84 | 75 | 1671 | 14.33 | 91 | 0 | — | — |
| reservations | 39 | 213 | 19 | 5 | 231 | 179 | 159 | 658 | 13.03 | 103 | 0 | — | — |
| schedule | 39 | 213 | 19 | 6 | 202 | 80 | 70 | 420 | 13.26 | 107 | 0 | — | — |
| floor map | 19 | 223 | 19 | 5 | 226 | 189 | 232 | 171 | 14.27 | 99 | 0 | — | — |
| analytics | 238 | 13 | 19 | 2 | 280 | 258 | 313 | 758 | 14.35 | 72 | 0 | — | — |
| events | 18 | 14 | 17 | 3 | 115 | 108 | 72 | 154 | 10.62 | 90 | 0 | — | — |
| tables | 18 | 14 | 17 | 3 | 80 | 74 | 37 | 147 | 10.19 | 78 | 0 | — | — |
| staff | 42 | 13 | 19 | 2 | 143 | 133 | 96 | 460 | 11.31 | 90 | 0 | — | — |
| settings | 17 | 1 | 19 | 1 | 64.1 | 59 | 20 | 185 | 10.69 | 70 | 0 | — | — |
| dashboard, empty browser cache | 19 | 223 | 18 | 5 | 347 | 96 | 145 | 1671 | 13.66 | 84 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 16 | 223 | 16 | 5 | 313 | 93 | 135 | 1671 | 13.74 | 68 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 33.4 | 3 |

## desktop L

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 138 | 140 | — | — | 182 | 0 | 0 | 0 | 0 | PASS | 135 | +2% |
| any interaction, next paint | 200 | 385 | 21.2 | 40.6 | 54.4 | 78.8 | 84.4 | 0 | 0 | 0 | 0 | PASS | 20.6 | +3% |
| button feedback | 50 | 365 | 21.7 | 41.8 | 56 | 78.8 | 84.4 | 45 | 0 | 0 | 0 | FAILED | 21 | +3% |
| dashboard | 500 | 20 | 568 | 609 | 620 | — | 666 | 20 | 20 | 0 | 0 | FAILED | 558 | +2% |
| reservations | 500 | 20 | 555 | 558 | 564 | — | 567 | 20 | 20 | 0 | 0 | FAILED | 543 | +2% |
| schedule | 500 | 20 | 624 | 631 | 635 | — | 647 | 20 | 20 | 0 | 0 | FAILED | 625 | 0% |
| floor map | 500 | 20 | 599 | 613 | 638 | — | 639 | 20 | 20 | 0 | 0 | FAILED | 601 | 0% |
| analytics | 500 | 20 | 567 | 575 | 582 | — | 611 | 20 | 20 | 0 | 0 | FAILED | 555 | +2% |
| events | 500 | 20 | 441 | 445 | 452 | — | 458 | 0 | 0 | 0 | 0 | PASS | 435 | +1% |
| tables | 500 | 20 | 423 | 426 | 431 | — | 435 | 0 | 0 | 0 | 0 | PASS | 418 | +1% |
| staff | 500 | 20 | 465 | 468 | 472 | — | 520 | 1 | 1 | 0 | 0 | FAILED | 458 | +2% |
| settings | 500 | 20 | 385 | 386 | 392 | — | 395 | 0 | 0 | 0 | 0 | PASS | 382 | +1% |
| floor editor | 500 | 20 | 514 | 517 | 522 | — | 522 | 20 | 20 | 0 | 0 | FAILED | 507 | +1% |
| dashboard, empty browser cache | 500 | 5 | 727 | 729 | — | — | 730 | 5 | 5 | 0 | 0 | FAILED | 718 | +1% |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 9591 | 9593 | — | — | 9596 | 5 | 5 | 0 | 0 | FAILED | 9706 | -1% |
| open booking form | 100 | 20 | 57.1 | 58.3 | 62 | — | 68.9 | 0 | 0 | 0 | 0 | PASS | 98.5 | -42% |
| create reservation | 500 | 20 | 178 | 185 | 215 | — | 258 | 0 | 0 | 0 | 0 | PASS | 183 | -3% |
| update reservation | 500 | 20 | 129 | 136 | 144 | — | 160 | 0 | 0 | 0 | 0 | PASS | 156 | -18% |
| delete reservation | 500 | 20 | 130 | 143 | 152 | — | 154 | 0 | 0 | 0 | 0 | PASS | 130 | +0% |
| check in | 500 | 20 | 229 | 239 | 250 | — | 251 | 0 | 0 | 0 | 0 | PASS | 234 | -2% |
| status tab | 150 | 40 | 16 | 16.5 | 18.1 | — | 22.4 | 0 | 0 | 0 | 0 | PASS | 16.2 | -1% |
| search a guest | 100 | 20 | 14.3 | 15.2 | 16.2 | — | 20.3 | 0 | 0 | 0 | 0 | PASS | 14.7 | -3% |
| typing feedback | 50 | 20 | 14.3 | 15.2 | 16.2 | — | 20.3 | 0 | 0 | 0 | 0 | PASS | 14.7 | -3% |
| open details | 100 | 20 | 48.3 | 48.4 | 48.9 | — | 51.2 | 0 | 0 | 0 | 0 | PASS | 48.5 | 0% |
| close details | 100 | 20 | 36.8 | 37 | 38.6 | — | 38.8 | 0 | 0 | 0 | 0 | PASS | 37.1 | -1% |
| open row menu | 100 | 20 | 31.6 | 31.8 | 31.9 | — | 31.9 | 0 | 0 | 0 | 0 | PASS | 31.5 | +0% |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| switch floor level | 500 | 20 | 36.5 | 36.6 | 37 | — | 37.1 | 0 | 0 | 0 | 0 | PASS | 36.2 | +1% |
| open a table | 100 | 20 | 40.7 | 41.1 | 41.4 | — | 41.5 | 0 | 0 | 0 | 0 | PASS | 96.3 | -58% |
| assign table | 500 | 20 | 506 | 633 | 783 | — | 830 | 11 | 11 | 0 | 0 | FAILED | 498 | +2% |
| scroll the schedule | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| scroll the schedule sideways | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| drag a table in the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| zoom the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| dashboard to schedule, first visit | 500 | 20 | 175 | 181 | 186 | — | 201 | 0 | 0 | 0 | 0 | PASS | 182 | -4% |
| back to dashboard | 200 | 20 | 46.5 | 47.8 | 50.3 | — | 51 | 0 | 0 | 0 | 0 | PASS | 54.1 | -14% |
| dashboard to schedule, second visit | 200 | 20 | 108 | 109 | 116 | — | 122 | 0 | 0 | 0 | 0 | PASS | 127 | -15% |
| schedule, next day | 500 | 20 | 65.6 | 68.4 | 78.2 | — | 108 | 0 | 0 | 0 | 0 | PASS | 72.5 | -10% |
| switch venue | 500 | 20 | 180 | 182 | 226 | — | 230 | 0 | 0 | 0 | 0 | PASS | 182 | -1% |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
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
| dashboard | 20 | 462 | 18 | 5 | 62.9 | 0 | 0 | 2670 | 15.9 | 92 | 0 | — | — |
| reservations | 70 | 452 | 19 | 5 | 55.7 | 0 | 0 | 614 | 14.45 | 103 | 0 | — | — |
| schedule | 70 | 452 | 19 | 6 | 96 | 69 | 19 | 2072 | 19.04 | 107 | 0 | — | — |
| floor map | 20 | 462 | 19 | 5 | 43.3 | 0 | 0 | 171 | 15.46 | 105 | 0 | — | — |
| analytics | 469 | 53 | 19 | 2 | 60.4 | 59 | 16 | 838 | 15.23 | 73 | 0 | — | — |
| events | 19 | 54 | 17 | 3 | 33.1 | 0 | 0 | 154 | 10.76 | 90 | 0 | — | — |
| tables | 19 | 54 | 17 | 3 | 20 | 0 | 0 | 153 | 10.29 | 78 | 0 | — | — |
| staff | 73 | 53 | 19 | 2 | 40.8 | 0 | 0 | 584 | 12.47 | 91 | 0 | — | — |
| settings | 16 | 1 | 20 | 1 | 13.5 | 0 | 0 | 167 | 10.4 | 70 | 0 | — | — |
| floor editor | 16 | 100 | 16 | 3 | 37.4 | 0 | 0 | 358 | 14.51 | 73 | 0 | — | — |
| dashboard, empty browser cache | 20 | 462 | 18 | 5 | 72.9 | 83 | 33 | 2670 | 15.25 | 92 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 16 | 462 | 15 | 5 | 88.3 | 85 | 35 | 2670 | 15.19 | 68 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule sideways | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| drag a table in the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| zoom the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## mobile L

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open booking form | 100 | 20 | 148 | 158 | 165 | — | 183 | 20 | 0 | 0 | 0 | FAILED | 349 | -58% |
| any interaction, next paint | 200 | 345 | 58 | 85.3 | 185 | 205 | 238 | 4 | 0 | 0 | 0 | FAILED | 78.1 | -26% |
| button feedback | 50 | 325 | 53.2 | 86.3 | 185 | 205 | 238 | 181 | 0 | 0 | 0 | FAILED | 78 | -32% |
| create reservation | 500 | 20 | 461 | 511 | 577 | — | 614 | 6 | 6 | 0 | 0 | FAILED | 555 | -17% |
| update reservation | 500 | 20 | 268 | 281 | 360 | — | 397 | 0 | 0 | 0 | 0 | PASS | 368 | -27% |
| delete reservation | 500 | 20 | 268 | 276 | 299 | — | 312 | 0 | 0 | 0 | 0 | PASS | 356 | -25% |
| check in | 500 | 20 | 405 | 430 | 458 | — | 587 | 1 | 1 | 0 | 0 | FAILED | 533 | -24% |
| status tab | 150 | 40 | 84 | 90.5 | 109 | — | 116 | 0 | 0 | 0 | 0 | PASS | 81.9 | +3% |
| search a guest | 100 | 20 | 76 | 80 | 104 | — | 105 | 2 | 0 | 0 | 0 | FAILED | 78.2 | -3% |
| typing feedback | 50 | 20 | 76 | 80.1 | 104 | — | 106 | 20 | 0 | 0 | 0 | FAILED | 78.2 | -3% |
| open details | 100 | 20 | 97.9 | 99 | 114 | — | 143 | 2 | 0 | 0 | 0 | FAILED | 130 | -25% |
| close details | 100 | 20 | 57.6 | 62 | 68.2 | — | 69 | 0 | 0 | 0 | 0 | PASS | 91.3 | -37% |
| open row menu | 100 | 20 | 48.6 | 49.6 | 50 | — | 66.5 | 0 | 0 | 0 | 0 | PASS | 32.8 | +48% |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| switch floor level | 500 | 20 | 160 | 177 | 229 | — | 232 | 0 | 0 | 0 | 0 | PASS | 152 | +5% |
| open a table | 100 | 20 | 168 | 191 | 208 | — | 217 | 20 | 0 | 0 | 0 | FAILED | 551 | -69% |
| assign table | 500 | 20 | 1107 | 1394 | 1649 | — | 1689 | 20 | 20 | 0 | 0 | FAILED | 758 | +46% SLOWER |
| scroll the schedule | 16.7 | 5 | 22.09 | 22.48 | — | — | 23.58 | 5 | 0 | 0 | 0 | FAILED | 16.97 | +30% SLOWER |
| dashboard to schedule, first visit | 500 | 20 | 430 | 437 | 500 | — | 519 | 1 | 1 | 0 | 0 | FAILED | 756 | -43% |
| back to dashboard | 200 | 20 | 212 | 217 | 257 | — | 258 | 17 | 0 | 0 | 0 | FAILED | 261 | -19% |
| dashboard to schedule, second visit | 200 | 20 | 158 | 165 | 183 | — | 196 | 0 | 0 | 0 | 0 | PASS | 704 | -78% |
| switch venue | 500 | 20 | 646 | 652 | 707 | — | 720 | 20 | 20 | 0 | 0 | FAILED | 638 | +1% |
| login | 500 | 5 | 594 | 599 | — | — | 742 | 5 | 5 | 0 | 0 | FAILED | 563 | +6% |
| dashboard | 500 | 20 | 1262 | 1276 | 1307 | — | 1361 | 20 | 20 | 0 | 0 | FAILED | 1280 | -1% |
| reservations | 500 | 20 | 1170 | 1197 | 1226 | — | 1296 | 20 | 20 | 0 | 0 | FAILED | 1214 | -4% |
| schedule | 500 | 20 | 1174 | 1197 | 1215 | — | 1236 | 20 | 20 | 0 | 0 | FAILED | 1610 | -27% |
| floor map | 500 | 20 | 1430 | 1446 | 1464 | — | 1493 | 20 | 20 | 0 | 0 | FAILED | 1536 | -7% |
| analytics | 500 | 20 | 1293 | 1319 | 1378 | — | 1427 | 20 | 20 | 0 | 0 | FAILED | 1282 | +1% |
| events | 500 | 20 | 802 | 816 | 844 | — | 846 | 20 | 20 | 0 | 0 | FAILED | 791 | +1% |
| tables | 500 | 20 | 737 | 750 | 776 | — | 841 | 20 | 20 | 0 | 0 | FAILED | 724 | +2% |
| staff | 500 | 20 | 849 | 859 | 864 | — | 871 | 20 | 20 | 0 | 0 | FAILED | 868 | -2% |
| settings | 500 | 20 | 641 | 649 | 694 | — | 705 | 20 | 20 | 0 | 0 | FAILED | 626 | +2% |
| dashboard, empty browser cache | 500 | 5 | 1374 | 1382 | — | — | 1415 | 5 | 5 | 0 | 0 | FAILED | 1384 | -1% |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 10220 | 10222 | — | — | 10255 | 5 | 5 | 0 | 0 | FAILED | 10213 | +0% |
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
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 133 | 5 |
| dashboard | 20 | 462 | 18 | 5 | 266 | 144 | 145 | 2677 | 16.01 | 92 | 0 | — | — |
| reservations | 70 | 452 | 19 | 5 | 226 | 176 | 235 | 658 | 13.95 | 102 | 0 | — | — |
| schedule | 70 | 452 | 19 | 6 | 211 | 153 | 140 | 420 | 14.26 | 106 | 0 | — | — |
| floor map | 20 | 462 | 19 | 5 | 218 | 212 | 317 | 171 | 15.39 | 101 | 0 | — | — |
| analytics | 469 | 53 | 19 | 2 | 271 | 250 | 418 | 813 | 15.15 | 73 | 0 | — | — |
| events | 19 | 54 | 17 | 3 | 134 | 124 | 83 | 154 | 10.81 | 90 | 0 | — | — |
| tables | 19 | 54 | 17 | 3 | 77.9 | 71 | 32 | 147 | 10.35 | 78 | 0 | — | — |
| staff | 73 | 53 | 19 | 2 | 145 | 135 | 95 | 469 | 11.6 | 91 | 0 | — | — |
| settings | 17 | 1 | 20 | 1 | 60.9 | 56 | 10 | 185 | 10.48 | 71 | 0 | — | — |
| dashboard, empty browser cache | 20 | 462 | 18 | 5 | 340 | 131 | 193 | 2677 | 15.35 | 88 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 17 | 462 | 16 | 5 | 341 | 128 | 204 | 2677 | 15.44 | 69 | 828 | — | — |

## desktop XL

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 3 | 161 | — | — | — | 367 | 0 | 0 | 0 | 0 | PASS | 162 | -1% |
| any interaction, next paint | 200 | 98 | 22.5 | 39 | 70.6 | — | 77.4 | 0 | 0 | 0 | 0 | PASS | 23.9 | -6% |
| button feedback | 50 | 93 | 23.6 | 41.9 | 70.6 | — | 77.4 | 15 | 0 | 0 | 0 | FAILED | 24.3 | -3% |
| dashboard | 500 | 5 | 857 | 866 | — | — | 887 | 5 | 5 | 0 | 0 | FAILED | 817 | +5% |
| reservations | 500 | 5 | 834 | 837 | — | — | 842 | 5 | 5 | 0 | 0 | FAILED | 806 | +3% |
| schedule | 500 | 5 | 1037 | 1041 | — | — | 1043 | 5 | 5 | 0 | 0 | FAILED | 1034 | +0% |
| floor map | 500 | 5 | 858 | 863 | — | — | 886 | 5 | 5 | 0 | 0 | FAILED | 862 | 0% |
| analytics | 500 | 5 | 849 | 852 | — | — | 853 | 5 | 5 | 0 | 0 | FAILED | 834 | +2% |
| events | 500 | 5 | 497 | 499 | — | — | 505 | 1 | 1 | 0 | 0 | FAILED | 489 | +2% |
| tables | 500 | 5 | 470 | 471 | — | — | 473 | 0 | 0 | 0 | 0 | PASS | 461 | +2% |
| staff | 500 | 5 | 527 | 529 | — | — | 530 | 5 | 5 | 0 | 0 | FAILED | 512 | +3% |
| settings | 500 | 5 | 384 | 387 | — | — | 391 | 0 | 0 | 0 | 0 | PASS | 383 | +0% |
| floor editor | 500 | 5 | 564 | 566 | — | — | 568 | 5 | 5 | 0 | 0 | FAILED | 555 | +2% |
| dashboard, empty browser cache | 500 | 3 | 1101 | — | — | — | 1137 | 3 | 3 | 0 | 0 | FAILED | 1093 | +1% |
| dashboard, empty browser cache, slow 4G | 500 | 3 | 15944 | — | — | — | 15962 | 3 | 3 | 0 | 0 | FAILED | 15885 | +0% |
| open booking form | 100 | 5 | 61.8 | 62.9 | — | — | 66.8 | 0 | 0 | 0 | 0 | PASS | 98.8 | -37% |
| create reservation | 500 | 5 | 344 | 352 | — | — | 451 | 0 | 0 | 0 | 0 | PASS | 344 | 0% |
| update reservation | 500 | 5 | 287 | 297 | — | — | 368 | 0 | 0 | 0 | 0 | PASS | 305 | -6% |
| delete reservation | 500 | 5 | 271 | 280 | — | — | 289 | 0 | 0 | 0 | 0 | PASS | 284 | -5% |
| check in | 500 | 5 | 412 | 449 | — | — | 450 | 0 | 0 | 0 | 0 | PASS | 471 | -12% |
| status tab | 150 | 10 | 16.2 | 17.4 | — | — | 22.5 | 0 | 0 | 0 | 0 | PASS | 17.2 | -6% |
| search a guest | 100 | 5 | 15.3 | 15.5 | — | — | 19.1 | 0 | 0 | 0 | 0 | PASS | 16.7 | -8% |
| typing feedback | 50 | 5 | 15.3 | 15.5 | — | — | 19.1 | 0 | 0 | 0 | 0 | PASS | 16.7 | -8% |
| open details | 100 | 5 | 48 | 48.2 | — | — | 49.4 | 0 | 0 | 0 | 0 | PASS | 48.6 | -1% |
| close details | 100 | 5 | 36.8 | 36.8 | — | — | 38 | 0 | 0 | 0 | 0 | PASS | 34.6 | +6% |
| open row menu | 100 | 5 | 31.7 | 31.9 | — | — | 31.9 | 0 | 0 | 0 | 0 | PASS | 31.4 | +1% |
| scroll the list | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| switch floor level | 500 | 5 | 42.9 | 43.1 | — | — | 44 | 0 | 0 | 0 | 0 | PASS | 43.6 | -2% |
| open a table | 100 | 5 | 51.2 | 52 | — | — | 55.7 | 0 | 0 | 0 | 0 | PASS | 109 | -53% |
| assign table | 500 | 5 | 1045 | 1258 | — | — | 1876 | 5 | 5 | 0 | 0 | FAILED | 1079 | -3% |
| scroll the schedule | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| scroll the schedule sideways | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| drag a table in the editor | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |
| zoom the editor | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | +0% |
| dashboard to schedule, first visit | 500 | 5 | 458 | 459 | — | — | 470 | 0 | 0 | 0 | 0 | PASS | 457 | +0% |
| back to dashboard | 200 | 5 | 73.1 | 77.3 | — | — | 77.5 | 0 | 0 | 0 | 0 | PASS | 90.7 | -19% |
| dashboard to schedule, second visit | 200 | 5 | 260 | 268 | — | — | 304 | 5 | 0 | 0 | 0 | FAILED | 296 | -12% |
| schedule, next day | 500 | 5 | 222 | 226 | — | — | 232 | 0 | 0 | 0 | 0 | PASS | 224 | -1% |
| switch venue | 500 | 5 | 414 | 425 | — | — | 494 | 0 | 0 | 0 | 0 | PASS | 423 | -2% |
| dashboard layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| schedule layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| floor map layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| analytics layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| events layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| tables layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| staff layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| settings layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| floor editor layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache layout shift | 0.1 | 3 | 0 | — | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 3 | 0 | — | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 22 | 1414 | 18 | 5 | 83.7 | 123 | 73 | 5294 | 21.27 | 91 | 0 | — | — |
| reservations | 102 | 1404 | 19 | 5 | 65.1 | 108 | 64 | 614 | 17.67 | 103 | 0 | — | — |
| schedule | 102 | 1404 | 19 | 6 | 178 | 138 | 177 | 5980 | 33.05 | 107 | 0 | — | — |
| floor map | 22 | 1414 | 19 | 5 | 43.7 | 119 | 69 | 171 | 19.21 | 105 | 0 | — | — |
| analytics | 1435 | 157 | 19 | 2 | 65.7 | 182 | 145 | 827 | 17.61 | 72 | 0 | — | — |
| events | 21 | 158 | 17 | 3 | 43.3 | 0 | 0 | 154 | 11.1 | 90 | 0 | — | — |
| tables | 21 | 158 | 17 | 3 | 19.6 | 0 | 0 | 153 | 10.6 | 78 | 0 | — | — |
| staff | 105 | 157 | 19 | 2 | 40.8 | 0 | 0 | 588 | 12.79 | 91 | 0 | — | — |
| settings | 16 | 1 | 22 | 1 | 14 | 0 | 0 | 167 | 10.13 | 71 | 0 | — | — |
| floor editor | 16 | 248 | 16 | 3 | 37.5 | 53 | 3 | 358 | 15.73 | 73 | 0 | — | — |
| dashboard, empty browser cache | 22 | 1414 | 18 | 5 | 91.1 | 302 | 256 | 5294 | 20.67 | 92 | 828 | — | — |
| dashboard, empty browser cache, slow 4G | 1029 | 1414 | 17 | 5 | 107 | 316 | 283 | 5294 | 20.64 | 68 | 828 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule sideways | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| drag a table in the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| zoom the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## mobile XL

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 3 | 682 | — | — | — | 760 | 3 | 3 | 0 | 0 | FAILED | 660 | +3% |
| any interaction, next paint | 200 | 3 | 85.8 | — | — | — | 97.1 | 0 | 0 | 0 | 0 | PASS | 71.8 | +19% |
| button feedback | 50 | 3 | 85.8 | — | — | — | 97.1 | 3 | 0 | 0 | 0 | FAILED | 71.8 | +19% |
| dashboard | 500 | 5 | 2098 | 2102 | — | — | 2113 | 5 | 5 | 0 | 0 | FAILED | 2058 | +2% |
| reservations | 500 | 5 | 1777 | 1837 | — | — | 1856 | 5 | 5 | 0 | 0 | FAILED | 1794 | -1% |
| schedule | 500 | 5 | 1854 | 1858 | — | — | 1909 | 5 | 5 | 0 | 0 | FAILED | 3114 | -40% |
| floor map | 500 | 5 | 2212 | 2220 | — | — | 2276 | 5 | 5 | 0 | 0 | FAILED | 2270 | -3% |
| analytics | 500 | 5 | 2101 | 2110 | — | — | 2114 | 5 | 5 | 0 | 0 | FAILED | 2073 | +1% |
| events | 500 | 5 | 953 | 955 | — | — | 958 | 5 | 5 | 0 | 0 | FAILED | 910 | +5% |
| tables | 500 | 5 | 816 | 843 | — | — | 859 | 5 | 5 | 0 | 0 | FAILED | 790 | +3% |
| staff | 500 | 5 | 933 | 936 | — | — | 954 | 5 | 5 | 0 | 0 | FAILED | 942 | -1% |
| settings | 500 | 5 | 676 | 677 | — | — | 679 | 5 | 5 | 0 | 0 | FAILED | 635 | +7% |
| dashboard, empty browser cache | 500 | 3 | 2228 | — | — | — | 2243 | 3 | 3 | 0 | 0 | FAILED | 2167 | +3% |
| dashboard, empty browser cache, slow 4G | 500 | 3 | 16916 | — | — | — | 16967 | 3 | 3 | 0 | 0 | FAILED | 16888 | +0% |
| dashboard layout shift | 0.1 | 5 | 0.05 | 0.05 | — | — | 0.05 | 0 | — | 0 | 0 | PASS | 0.05 | 0% |
| reservations layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| schedule layout shift | 0.1 | 5 | 0.02 | 0.02 | — | — | 0.02 | 0 | — | 0 | 0 | PASS | 0.02 | 0% |
| floor map layout shift | 0.1 | 5 | 0.04 | 0.04 | — | — | 0.04 | 0 | — | 0 | 0 | PASS | 0.04 | 0% |
| analytics layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| events layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| tables layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| staff layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| settings layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| dashboard, empty browser cache layout shift | 0.1 | 3 | 0.05 | — | — | — | 0.05 | 0 | — | 0 | 0 | PASS | 0.05 | 0% |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 3 | 0.05 | — | — | — | 0.05 | 0 | — | 0 | 0 | PASS | 0.05 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 22 | 1414 | 18 | 5 | 370 | 485 | 678 | 5301 | 21.45 | 92 | 0 |
| reservations | 102 | 1404 | 19 | 5 | 258 | 440 | 667 | 658 | 17.24 | 101 | 0 |
| schedule | 102 | 1404 | 19 | 6 | 264 | 508 | 571 | 420 | 17.62 | 108 | 0 |
| floor map | 21 | 1414 | 19 | 5 | 240 | 493 | 834 | 171 | 19.26 | 98 | 0 |
| analytics | 1435 | 157 | 19 | 2 | 309 | 776 | 1026 | 929 | 17.57 | 73 | 0 |
| events | 21 | 158 | 17 | 3 | 191 | 185 | 147 | 154 | 11.21 | 90 | 0 |
| tables | 21 | 158 | 17 | 3 | 80.3 | 74 | 33 | 147 | 10.71 | 77 | 0 |
| staff | 105 | 157 | 19 | 2 | 146 | 135 | 106 | 474 | 11.99 | 91 | 0 |
| settings | 17 | 1 | 22 | 1 | 63.3 | 58 | 17 | 185 | 10.7 | 71 | 0 |
| dashboard, empty browser cache | 22 | 1414 | 18 | 5 | 457 | 467 | 711 | 5301 | 20.77 | 83 | 828 |
| dashboard, empty browser cache, slow 4G | 1030 | 1414 | 18 | 5 | 444 | 478 | 717 | 5301 | 20.91 | 70 | 828 |

## two browsers M

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| check in reaches a colleague | 500 | 20 | 178 | 185 | 248 | — | 288 | 0 | 0 | 0 | 0 | PASS | 163 | +9% |

## 15 people

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| log in | 500 | 15 | 103 | 106 | — | — | 107 | 0 | 0 | 0 | 0 | PASS | 100 | +2% |
| book the same table | 500 | 75 | 2116 | 2123 | 2584 | — | 2601 | 67 | 67 | 0 | 0 | FAILED | 2111 | +0% |
| book different tables | 500 | 75 | 112 | 140 | 170 | — | 179 | 0 | 0 | 0 | 0 | PASS | 105 | +7% |
| start listening to 101 tables | 500 | 15 | 209 | 210 | — | — | 211 | 0 | 0 | 0 | 0 | PASS | 210 | 0% |
| see a change | 500 | 150 | 103 | 110 | 125 | 125 | 126 | 0 | 0 | 0 | 0 | PASS | 98.28 | +5% |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| book the same table | 11 | 2 |
| book different tables | 5 | 1 |

## 50 people

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| log in | 500 | 50 | 47.05 | 60.7 | 67.16 | — | 67.73 | 0 | 0 | 0 | 0 | PASS | 46 | +2% |
| book the same table | 500 | 250 | 2176 | 2200 | 2601 | 2604 | 2606 | 236 | 236 | 0 | 0 | FAILED | 2168 | +0% |
| book different tables | 500 | 250 | 215 | 278 | 353 | 381 | 389 | 0 | 0 | 0 | 0 | PASS | 201 | +7% |
| start listening to 101 tables | 500 | 50 | 337 | 459 | 460 | — | 460 | 0 | 0 | 0 | 0 | PASS | 319 | +5% |
| see a change | 500 | 500 | 231 | 266 | 289 | 313 | 313 | 0 | 0 | 0 | 0 | PASS | 224 | +3% |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| book the same table | 11 | 2 |
| book different tables | 5 | 1 |

## 80 people

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| log in | 500 | 80 | 53.14 | 67.56 | 81.66 | — | 83.04 | 0 | 0 | 0 | 0 | PASS | 67.13 | -21% |
| book the same table | 500 | 400 | 2235 | 2262 | 2820 | 2824 | 2825 | 377 | 377 | 0 | 0 | FAILED | 2236 | 0% |
| book different tables | 500 | 400 | 330 | 415 | 494 | 517 | 531 | 16 | 16 | 0 | 0 | FAILED | 302 | +9% |
| start listening to 101 tables | 500 | 80 | 695 | 697 | 698 | — | 698 | 47 | 47 | 0 | 0 | FAILED | 663 | +5% |
| see a change | 500 | 800 | 441 | 448 | 479 | 481 | 482 | 0 | 0 | 0 | 0 | PASS | 431 | +3% |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| book the same table | 11 | 2 |
| book different tables | 5 | 1 |

## 80 people at work

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open the list of 200 reservations | 500 | 80 | 2484 | 3030 | 3150 | — | 3151 | 80 | 80 | 0 | 0 | FAILED | 2319 | +7% |

## 80 people with their list open

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| the emulator alone, a write without the app | 500 | 20 | 994 | 1155 | 1284 | — | 1454 | 20 | 20 | 0 | 0 | FAILED | 984 | +1% |
| create a reservation | 500 | 20 | 696 | 907 | 1044 | — | 1352 | 19 | 19 | 0 | 0 | FAILED | 754 | -8% |
| create a reservation, seen by a colleague | 500 | 20 | 1228 | 1504 | 1616 | — | 1631 | 20 | 20 | 0 | 0 | FAILED | 1216 | +1% |
| change the number of guests | 500 | 20 | 649 | 893 | 1061 | — | 1067 | 20 | 20 | 0 | 0 | FAILED | 743 | -13% |
| change the number of guests, seen by a colleague | 500 | 20 | 1231 | 1282 | 1339 | — | 1620 | 20 | 20 | 0 | 0 | FAILED | 1196 | +3% |
| check in | 500 | 20 | 627 | 869 | 1128 | — | 1190 | 20 | 20 | 0 | 0 | FAILED | 741 | -15% |
| check in, seen by a colleague | 500 | 20 | 1216 | 1242 | 1325 | — | 1456 | 20 | 20 | 0 | 0 | FAILED | 1211 | +0% |
| guests leave | 500 | 20 | 632 | 900 | 1058 | — | 1135 | 20 | 20 | 0 | 0 | FAILED | 754 | -16% |
| guests leave, seen by a colleague | 500 | 20 | 1205 | 1250 | 1495 | — | 1796 | 20 | 20 | 0 | 0 | FAILED | 1181 | +2% |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| create a reservation | 3 | 1 |
| change the number of guests | 5 | 1 |
| check in | 5 | 1 |
| guests leave | 5 | 1 |

## 80 people at the same moment

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| create a reservation | 500 | 240 | 254 | 708 | 870 | 905 | 926 | 70 | 70 | 0 | 0 | FAILED | 280 | -10% |
| change the number of guests | 500 | 240 | 200 | 257 | 342 | 421 | 467 | 0 | 0 | 0 | 0 | PASS | 225 | -11% |
| check in | 500 | 240 | 198 | 250 | 306 | 357 | 380 | 0 | 0 | 0 | 0 | PASS | 217 | -9% |
| guests leave | 500 | 240 | 179 | 217 | 290 | 322 | 351 | 0 | 0 | 0 | 0 | PASS | 147 | +22% |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| create a reservation | 3 | 1 |
| change the number of guests | 5 | 1 |
| check in | 5 | 1 |
| guests leave | 5 | 1 |

## desktop on a busy evening, 300 reservations and 2 changes a second

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| status tab | 150 | 40 | 17.2 | 19.3 | 27.4 | — | 38 | 0 | 0 | 0 | 0 | PASS | 16.7 | +3% |
| any interaction, next paint | 200 | 40 | 17.2 | 19.4 | 27.4 | — | 38 | 0 | 0 | 0 | 0 | PASS | 16.6 | +4% |
| button feedback | 50 | 40 | 17.2 | 19.4 | 27.4 | — | 38 | 0 | 0 | 0 | 0 | PASS | 16.6 | +4% |
| scroll the list | 16.7 | 5 | 16.66 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | 16.67 | 0% |

| Work done, middle value | Slowest frame ms | Dropped frames |
| --- | --- | --- |
| scroll the list | 16.8 | 0 |

## mobile on a busy evening, 300 reservations and 2 changes a second

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| status tab | 150 | 40 | 80.9 | 91.3 | 146 | — | 153 | 1 | 0 | 0 | 0 | FAILED | 92.2 | -12% |
| any interaction, next paint | 200 | 40 | 80.9 | 91.3 | 146 | — | 153 | 0 | 0 | 0 | 0 | PASS | 92.2 | -12% |
| button feedback | 50 | 40 | 80.9 | 91.3 | 146 | — | 153 | 40 | 0 | 0 | 0 | FAILED | 92.2 | -12% |
| scroll the list | 16.7 | 5 | 19.54 | 19.54 | — | — | 21.35 | 5 | 0 | 0 | 0 | FAILED | 21.79 | -10% |

| Work done, middle value | Slowest frame ms | Dropped frames |
| --- | --- | --- |
| scroll the list | 100 | 1 |

## desktop on an extreme evening, 1000 reservations and 8 changes a second

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| status tab | 150 | 40 | 29 | 39.9 | 66.3 | — | 70.6 | 0 | 0 | 0 | 0 | PASS | 26 | +12% |
| any interaction, next paint | 200 | 40 | 28.9 | 40.3 | 66.2 | — | 70.5 | 0 | 0 | 0 | 0 | PASS | 26 | +11% |
| button feedback | 50 | 40 | 28.9 | 40.3 | 66.2 | — | 70.5 | 5 | 0 | 0 | 0 | FAILED | 26 | +11% |
| scroll the list | 16.7 | 5 | 17.78 | 18.28 | — | — | 18.57 | 4 | 0 | 0 | 0 | FAILED | 17.14 | +4% |

| Work done, middle value | Slowest frame ms | Dropped frames |
| --- | --- | --- |
| scroll the list | 33.3 | 2 |

## mobile on an extreme evening, 1000 reservations and 8 changes a second

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| status tab | 150 | 8 | 104 | — | — | — | 525 | 1 | 1 | 5 | 3 | FAILED | 457 | -77% |
| any interaction, next paint | 200 | 3 | 104 | — | — | — | 525 | 1 | 1 | 0 | 0 | FAILED | 458 | -77% |
| button feedback | 50 | 3 | 104 | — | — | — | 525 | 3 | 1 | 0 | 0 | FAILED | 458 | -77% |
| scroll the list | 16.7 | 4 | 181 | — | — | — | 181 | 1 | 0 | 3 | 3 | FAILED | 23.42 | +671% SLOWER |

| Work done, middle value | Slowest frame ms | Dropped frames |
| --- | --- | --- |
| scroll the list | 2183 | 33 |

## one organization alone

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 500 | 5 | 630 | 661 | — | — | 675 | 5 | 5 | 0 | 0 | FAILED | 612 | +3% |
| reservations | 500 | 5 | 571 | 583 | — | — | 602 | 5 | 5 | 0 | 0 | FAILED | 575 | -1% |
| schedule | 500 | 5 | 641 | 647 | — | — | 664 | 5 | 5 | 0 | 0 | FAILED | 656 | -2% |
| events | 500 | 5 | 448 | 457 | — | — | 457 | 0 | 0 | 0 | 0 | PASS | 447 | +0% |
| analytics | 500 | 5 | 577 | 581 | — | — | 591 | 5 | 5 | 0 | 0 | FAILED | 571 | +1% |
| staff | 500 | 5 | 470 | 476 | — | — | 512 | 1 | 1 | 0 | 0 | FAILED | 483 | -3% |
| dashboard layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| schedule layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| events layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| analytics layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| staff layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 20 | 462 | 18 | 5 | 71.4 | 0 | 0 | 2670 | 15.88 | 90 | 0 |
| reservations | 70 | 452 | 19 | 5 | 57.1 | 50 | 0 | 614 | 14.34 | 102 | 0 |
| schedule | 70 | 452 | 19 | 6 | 98.1 | 72 | 22 | 2072 | 18.93 | 107 | 0 |
| events | 19 | 54 | 17 | 3 | 34.2 | 0 | 0 | 154 | 10.61 | 90 | 0 |
| analytics | 469 | 53 | 19 | 2 | 63.7 | 61 | 20 | 838 | 15.05 | 73 | 0 |
| staff | 73 | 53 | 19 | 2 | 43.3 | 0 | 0 | 584 | 12.29 | 90 | 0 |

## administration, 2000 complete organizations

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 1342 | 1371 | — | — | 1382 | 5 | 5 | 0 | 0 | FAILED | 1225 | +10% |
| open customers | 500 | 5 | 820 | 837 | — | — | 961 | 5 | 5 | 0 | 0 | FAILED | 837 | -2% |
| search a customer | 100 | 5 | 18 | 18.9 | — | — | 19 | 0 | 0 | 0 | 0 | PASS | 16.8 | +7% |
| any interaction, next paint | 200 | 10 | 18.7 | 19 | — | — | 19.2 | 0 | 0 | 0 | 0 | PASS | 18.7 | 0% |
| typing feedback | 50 | 5 | 18 | 19 | — | — | 19.1 | 0 | 0 | 0 | 0 | PASS | 16.9 | +7% |
| open a customer | 100 | 5 | 49.4 | 52.6 | — | — | 63.5 | 0 | 0 | 0 | 0 | PASS | 47.1 | +5% |
| button feedback | 50 | 5 | 18.7 | 18.8 | — | — | 19.2 | 0 | 0 | 0 | 0 | PASS | 19 | -2% |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| open customers layout shift | 0.1 | 5 | 0.03 | 0.03 | — | — | 0.03 | 0 | — | 0 | 0 | PASS | 0.03 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 1 | 2002 | 2 | 3 | 48.4 | 142 | 92 | 1143 | 19.53 | 58 | 0 |
| open customers | 11 | 2012 | 12 | 13 | 59.2 | 145 | 95 | 444 | 16.16 | 63 | 0 |

## one of 2000 organizations

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 500 | 5 | 804 | 809 | — | — | 820 | 5 | 5 | 0 | 0 | FAILED | 788 | +2% |
| reservations | 500 | 5 | 1494 | 1499 | — | — | 1587 | 5 | 5 | 0 | 0 | FAILED | 1374 | +9% |
| schedule | 500 | 5 | 1606 | 1631 | — | — | 1654 | 5 | 5 | 0 | 0 | FAILED | 1517 | +6% |
| events | 500 | 5 | 510 | 513 | — | — | 546 | 5 | 5 | 0 | 0 | FAILED | 501 | +2% |
| analytics | 500 | 5 | 1445 | 1466 | — | — | 1470 | 5 | 5 | 0 | 0 | FAILED | 1338 | +8% |
| staff | 500 | 5 | 1226 | 1249 | — | — | 1295 | 5 | 5 | 0 | 0 | FAILED | 1146 | +7% |
| dashboard layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| reservations layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| schedule layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| events layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| analytics layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |
| staff layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | 0 | 0% |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 20 | 462 | 18 | 5 | 66.7 | 0 | 0 | 2670 | 15.86 | 91 | 0 |
| reservations | 70 | 452 | 19 | 5 | 57 | 50 | 0 | 614 | 14.32 | 103 | 0 |
| schedule | 70 | 452 | 19 | 6 | 96.4 | 72 | 22 | 2072 | 18.91 | 107 | 0 |
| events | 19 | 54 | 17 | 3 | 33.2 | 0 | 0 | 154 | 10.59 | 90 | 0 |
| analytics | 469 | 53 | 19 | 2 | 67.6 | 66 | 22 | 838 | 15.03 | 73 | 0 |
| staff | 73 | 53 | 19 | 2 | 43.6 | 0 | 0 | 584 | 12.28 | 91 | 0 |

## Errors and timeouts

- `mobile on an extreme evening, 1000 reservations and 8 changes a second: status tab: locator.click: Timeout 15000ms exceeded.`
- `mobile on an extreme evening, 1000 reservations and 8 changes a second: scroll the list: locator.boundingBox: Timeout 15000ms exceeded.`
- `mobile on an extreme evening, 1000 reservations and 8 changes a second: status tab: Already on the screen before the action`
