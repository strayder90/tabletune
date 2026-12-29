# TableTune speed report: baseline, 20261228T210951Z-baseline

- 277 of 513 measurements kept their limit in every sample, 236 did not.
- There is no baseline to compare with yet.
- Every part ran to its end.
- These parts were measured again later, because they broke off or were wrong at first: desktop-L-actions, mobile-L-actions, desktop-XL-actions, desktop-S-actions, mobile-S-actions, desktop-M-actions, mobile-M-actions.
- App version f6b5edf with changes in src. Local emulators on 12 × AMD Ryzen 5 7600X 6-Core Processor, Node v24.24.0. Milliseconds unless noted. Not a measurement of production.
- A dash means too few samples for that percentile, or nothing to compare with. 10,000 people at work at the same time: NOT YET VERIFIED.

## Download size

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| JavaScript at startup, compressed | 400 | 1 | 667 | — | — | — | 667 | 1 | — | 0 | 0 | FAILED | — | — |
| all JavaScript, compressed | 850 | 1 | 1047 | — | — | — | 1047 | 1 | — | 0 | 0 | FAILED | — | — |
| file mui, at startup | 500 | 1 | 1004 | — | — | — | 1004 | 1 | — | 0 | 0 | FAILED | — | — |
| file firebase, at startup | 500 | 1 | 581 | — | — | — | 581 | 1 | — | 0 | 0 | FAILED | — | — |
| file zoneGeometry | 500 | 1 | 339 | — | — | — | 339 | 0 | — | 0 | 0 | PASS | — | — |
| file index, at startup | 500 | 1 | 214 | — | — | — | 214 | 0 | — | 0 | 0 | PASS | — | — |
| file vendor, at startup | 500 | 1 | 213 | — | — | — | 213 | 0 | — | 0 | 0 | PASS | — | — |
| file VenueFloorEditorPage | 500 | 1 | 102 | — | — | — | 102 | 0 | — | 0 | 0 | PASS | — | — |
| file RestaurantSchedulePage | 500 | 1 | 44.79 | — | — | — | 44.79 | 0 | — | 0 | 0 | PASS | — | — |
| file AdministrationPage | 500 | 1 | 43.91 | — | — | — | 43.91 | 0 | — | 0 | 0 | PASS | — | — |
| file chunk-RDDDY3DX, at startup | 500 | 1 | 37.43 | — | — | — | 37.43 | 0 | — | 0 | 0 | PASS | — | — |
| file useCanvasZoom | 500 | 1 | 37.04 | — | — | — | 37.04 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Files | Compressed KiB |
| --- | --- | --- |
| JavaScript at startup, compressed | 21 | — |
| all JavaScript, compressed | 141 | — |
| file mui, at startup | — | 308 |
| file firebase, at startup | — | 173 |
| file zoneGeometry | — | 104 |
| file index, at startup | — | 66.04 |
| file vendor, at startup | — | 65.61 |
| file VenueFloorEditorPage | — | 33.41 |
| file RestaurantSchedulePage | — | 14.76 |
| file AdministrationPage | — | 14.57 |
| file chunk-RDDDY3DX, at startup | — | 13.27 |
| file useCanvasZoom | — | 13.01 |

## database S

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| reservations of today | 500 | 20 | 18.69 | 21.66 | 31.49 | — | 37.08 | 0 | 0 | 0 | 0 | PASS | — | — |
| event bookings for a report | 500 | 20 | 10.65 | 10.93 | 11.59 | — | 12.14 | 0 | 0 | 0 | 0 | PASS | — | — |
| tables of a floor | 500 | 20 | 8.11 | 9.02 | 11 | — | 11.7 | 0 | 0 | 0 | 0 | PASS | — | — |
| events of a venue | 500 | 20 | 7.09 | 7.36 | 7.73 | — | 8.49 | 0 | 0 | 0 | 0 | PASS | — | — |
| users | 500 | 20 | 6.95 | 7.11 | 8.26 | — | 8.49 | 0 | 0 | 0 | 0 | PASS | — | — |
| 5 guests by id | 500 | 20 | 11.34 | 12.04 | 12.97 | — | 14.65 | 0 | 0 | 0 | 0 | PASS | — | — |
| 30 guests by id | 500 | 20 | 48.73 | 56.76 | 71.66 | — | 71.99 | 0 | 0 | 0 | 0 | PASS | — | — |
| whole guest book | 500 | 20 | 5.81 | 6.21 | 7.08 | — | 7.33 | 0 | 0 | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read |
| --- | --- |
| reservations of today | 30 |
| event bookings for a report | 10 |
| tables of a floor | 10 |
| events of a venue | 2 |
| users | 5 |
| 5 guests by id | 5 |
| 30 guests by id | 30 |
| whole guest book | 30 |

## database M

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| reservations of today | 500 | 20 | 30.26 | 35.72 | 48.08 | — | 54.9 | 0 | 0 | 0 | 0 | PASS | — | — |
| event bookings for a report | 500 | 20 | 19.31 | 20.98 | 23.83 | — | 24.53 | 0 | 0 | 0 | 0 | PASS | — | — |
| tables of a floor | 500 | 20 | 9.74 | 10.78 | 12.32 | — | 13.91 | 0 | 0 | 0 | 0 | PASS | — | — |
| events of a venue | 500 | 20 | 6.74 | 7.45 | 7.9 | — | 8.11 | 0 | 0 | 0 | 0 | PASS | — | — |
| users | 500 | 20 | 7.01 | 7.33 | 7.95 | — | 8.52 | 0 | 0 | 0 | 0 | PASS | — | — |
| 5 guests by id | 500 | 20 | 46 | 53.14 | 56.14 | — | 56.41 | 0 | 0 | 0 | 0 | PASS | — | — |
| 30 guests by id | 500 | 20 | 42.14 | 46.73 | 54.94 | — | 56.92 | 0 | 0 | 0 | 0 | PASS | — | — |
| whole guest book | 500 | 20 | 234 | 237 | 248 | — | 248 | 0 | 0 | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read |
| --- | --- |
| reservations of today | 150 |
| event bookings for a report | 50 |
| tables of a floor | 49 |
| events of a venue | 12 |
| users | 20 |
| 5 guests by id | 5 |
| 30 guests by id | 30 |
| whole guest book | 2000 |

## database L

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| reservations of today | 500 | 20 | 57.29 | 64.09 | 83.17 | — | 105 | 0 | 0 | 0 | 0 | PASS | — | — |
| event bookings for a report | 500 | 20 | 40.34 | 41.85 | 47.09 | — | 48.49 | 0 | 0 | 0 | 0 | PASS | — | — |
| tables of a floor | 500 | 20 | 15.74 | 16.4 | 19.34 | — | 20.73 | 0 | 0 | 0 | 0 | PASS | — | — |
| events of a venue | 500 | 20 | 9.13 | 9.74 | 10.51 | — | 10.68 | 0 | 0 | 0 | 0 | PASS | — | — |
| users | 500 | 20 | 9.94 | 10.4 | 11.09 | — | 11.13 | 0 | 0 | 0 | 0 | PASS | — | — |
| 5 guests by id | 500 | 20 | 235 | 244 | 254 | — | 305 | 0 | 0 | 0 | 0 | PASS | — | — |
| 30 guests by id | 500 | 20 | 40.86 | 44.97 | 55.74 | — | 60.87 | 0 | 0 | 0 | 0 | PASS | — | — |
| whole guest book | 500 | 3 | 1703 | — | — | — | 1713 | 3 | 3 | 0 | 0 | FAILED | — | — |

| Work done, middle value | Documents read |
| --- | --- |
| reservations of today | 300 |
| event bookings for a report | 100 |
| tables of a floor | 98 |
| events of a venue | 52 |
| users | 50 |
| 5 guests by id | 5 |
| 30 guests by id | 30 |
| whole guest book | 10000 |

## database XL

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| reservations of today | 500 | 20 | 216 | 243 | 283 | — | 302 | 0 | 0 | 0 | 0 | PASS | — | — |
| event bookings for a report | 500 | 20 | 186 | 194 | 204 | — | 207 | 0 | 0 | 0 | 0 | PASS | — | — |
| tables of a floor | 500 | 20 | 39.93 | 40.92 | 41.86 | — | 44.93 | 0 | 0 | 0 | 0 | PASS | — | — |
| events of a venue | 500 | 20 | 24.45 | 25.19 | 25.56 | — | 26.84 | 0 | 0 | 0 | 0 | PASS | — | — |
| users | 500 | 20 | 22.03 | 23.26 | 24.88 | — | 27.91 | 0 | 0 | 0 | 0 | PASS | — | — |
| 5 guests by id | 500 | 20 | 4258 | 4296 | 4348 | — | 4429 | 20 | 20 | 0 | 0 | FAILED | — | — |
| 30 guests by id | 500 | 20 | 39.71 | 44.9 | 56.88 | — | 65.73 | 0 | 0 | 0 | 0 | PASS | — | — |
| whole guest book | 500 | 1 | — | — | — | — | — | 0 | 0 | 1 | 1 | FAILED | — | — |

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
| open requests | 500 | 5 | 481 | 488 | — | — | 535 | 1 | 1 | 0 | 0 | FAILED | — | — |
| open customers | 500 | 5 | 486 | 486 | — | — | 514 | 1 | 1 | 0 | 0 | FAILED | — | — |
| search a customer | 100 | 5 | 13.4 | 16.2 | — | — | 16.3 | 0 | 0 | 0 | 0 | PASS | — | — |
| any interaction, next paint | 200 | 10 | 16.3 | 19.5 | — | — | 20.1 | 0 | 0 | 0 | 0 | PASS | — | — |
| typing feedback | 50 | 5 | 13.4 | 16.2 | — | — | 16.3 | 0 | 0 | 0 | 0 | PASS | — | — |
| open a customer | 100 | 5 | 47.7 | 47.8 | — | — | 48.1 | 0 | 0 | 0 | 0 | PASS | — | — |
| button feedback | 50 | 5 | 19.5 | 19.6 | — | — | 20.1 | 0 | 0 | 0 | 0 | PASS | — | — |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| open customers layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 302 | 201 | 7 | 4 | 25.6 | 0 | 0 | 215 | 10.86 | 58 | 0 |
| open customers | 302 | 201 | 7 | 4 | 36.9 | 0 | 0 | 444 | 12.39 | 58 | 0 |

## administration, 500 customers

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 684 | 715 | — | — | 753 | 5 | 5 | 0 | 0 | FAILED | — | — |
| open customers | 500 | 5 | 676 | 682 | — | — | 709 | 5 | 5 | 0 | 0 | FAILED | — | — |
| search a customer | 100 | 5 | 10 | 12.1 | — | — | 12.6 | 0 | 0 | 0 | 0 | PASS | — | — |
| any interaction, next paint | 200 | 10 | 12.6 | 19.6 | — | — | 19.9 | 0 | 0 | 0 | 0 | PASS | — | — |
| typing feedback | 50 | 5 | 10.2 | 12.1 | — | — | 12.6 | 0 | 0 | 0 | 0 | PASS | — | — |
| open a customer | 100 | 5 | 51.8 | 52.2 | — | — | 64.1 | 0 | 0 | 0 | 0 | PASS | — | — |
| button feedback | 50 | 5 | 19.6 | 19.7 | — | — | 19.9 | 0 | 0 | 0 | 0 | PASS | — | — |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| open customers layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 1502 | 1001 | 7 | 4 | 31.9 | 164 | 114 | 418 | 15.82 | 58 | 0 |
| open customers | 1502 | 1001 | 7 | 4 | 36.4 | 154 | 104 | 444 | 16.87 | 58 | 0 |

## administration, 1000 customers

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 921 | 947 | — | — | 1111 | 5 | 5 | 0 | 0 | FAILED | — | — |
| open customers | 500 | 5 | 794 | 921 | — | — | 1108 | 5 | 5 | 0 | 0 | FAILED | — | — |
| search a customer | 100 | 5 | 11.5 | 13.4 | — | — | 13.6 | 0 | 0 | 0 | 0 | PASS | — | — |
| any interaction, next paint | 200 | 10 | 13.7 | 19.4 | — | — | 20 | 0 | 0 | 0 | 0 | PASS | — | — |
| typing feedback | 50 | 5 | 11.5 | 13.4 | — | — | 13.7 | 0 | 0 | 0 | 0 | PASS | — | — |
| open a customer | 100 | 5 | 47 | 47.2 | — | — | 47.6 | 0 | 0 | 0 | 0 | PASS | — | — |
| button feedback | 50 | 5 | 19.4 | 19.7 | — | — | 20 | 0 | 0 | 0 | 0 | PASS | — | — |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| open customers layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 3002 | 2001 | 7 | 4 | 43.4 | 322 | 272 | 650 | 21.59 | 58 | 0 |
| open customers | 3002 | 2001 | 7 | 4 | 42.2 | 200 | 150 | 444 | 21.09 | 58 | 0 |

## administration, 2000 customers

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 1455 | 1494 | — | — | 2223 | 5 | 5 | 0 | 0 | FAILED | — | — |
| open customers | 500 | 5 | 1456 | 1476 | — | — | 1514 | 5 | 5 | 0 | 0 | FAILED | — | — |
| search a customer | 100 | 5 | 12.8 | 13.4 | — | — | 13.7 | 0 | 0 | 0 | 0 | PASS | — | — |
| any interaction, next paint | 200 | 10 | 13.7 | 19 | — | — | 19.3 | 0 | 0 | 0 | 0 | PASS | — | — |
| typing feedback | 50 | 5 | 12.9 | 13.5 | — | — | 13.7 | 0 | 0 | 0 | 0 | PASS | — | — |
| open a customer | 100 | 5 | 63.9 | 64.1 | — | — | 64.2 | 0 | 0 | 0 | 0 | PASS | — | — |
| button feedback | 50 | 5 | 19 | 19.1 | — | — | 19.3 | 0 | 0 | 0 | 0 | PASS | — | — |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| open customers layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 6002 | 4001 | 7 | 4 | 78.2 | 675 | 625 | 1143 | 33.2 | 61 | 0 |
| open customers | 6002 | 4001 | 7 | 4 | 44.6 | 725 | 675 | 444 | 31.05 | 58 | 0 |

## desktop S

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 192 | 216 | — | — | 265 | 0 | 0 | 0 | 0 | PASS | — | — |
| any interaction, next paint | 200 | 365 | 25.1 | 47.9 | 80.6 | 85 | 88.6 | 0 | 0 | 0 | 0 | PASS | — | — |
| button feedback | 50 | 345 | 25.7 | 48.4 | 80.8 | 85 | 88.6 | 79 | 0 | 0 | 0 | FAILED | — | — |
| dashboard | 500 | 20 | 529 | 540 | 547 | — | 575 | 20 | 20 | 0 | 0 | FAILED | — | — |
| reservations | 500 | 20 | 603 | 656 | 681 | — | 692 | 20 | 20 | 0 | 0 | FAILED | — | — |
| schedule | 500 | 20 | 619 | 624 | 637 | — | 654 | 20 | 20 | 0 | 0 | FAILED | — | — |
| floor map | 500 | 20 | 549 | 566 | 593 | — | 612 | 20 | 20 | 0 | 0 | FAILED | — | — |
| analytics | 500 | 20 | 483 | 486 | 504 | — | 508 | 2 | 2 | 0 | 0 | FAILED | — | — |
| events | 500 | 20 | 427 | 429 | 443 | — | 453 | 0 | 0 | 0 | 0 | PASS | — | — |
| tables | 500 | 20 | 417 | 419 | 423 | — | 426 | 0 | 0 | 0 | 0 | PASS | — | — |
| staff | 500 | 20 | 440 | 444 | 448 | — | 451 | 0 | 0 | 0 | 0 | PASS | — | — |
| settings | 500 | 20 | 386 | 387 | 388 | — | 389 | 0 | 0 | 0 | 0 | PASS | — | — |
| floor editor | 500 | 20 | 475 | 479 | 490 | — | 495 | 0 | 0 | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache | 500 | 5 | 582 | 591 | — | — | 609 | 5 | 5 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 6994 | 7016 | — | — | 7017 | 5 | 5 | 0 | 0 | FAILED | — | — |
| open booking form | 100 | 20 | 116 | 131 | 143 | — | 165 | 20 | 0 | 0 | 0 | FAILED | — | — |
| create reservation | 500 | 20 | 181 | 187 | 202 | — | 356 | 0 | 0 | 0 | 0 | PASS | — | — |
| update reservation | 500 | 20 | 142 | 148 | 164 | — | 183 | 0 | 0 | 0 | 0 | PASS | — | — |
| delete reservation | 500 | 20 | 123 | 127 | 182 | — | 193 | 0 | 0 | 0 | 0 | PASS | — | — |
| check in | 500 | 20 | 232 | 243 | 264 | — | 266 | 0 | 0 | 0 | 0 | PASS | — | — |
| status tab | 150 | 40 | 24.6 | 25.9 | 27.2 | — | 36.2 | 0 | 0 | 0 | 0 | PASS | — | — |
| search a guest | 100 | 20 | 19.5 | 20 | 21.7 | — | 23.3 | 0 | 0 | 0 | 0 | PASS | — | — |
| typing feedback | 50 | 20 | 19.5 | 20 | 21.7 | — | 23.3 | 0 | 0 | 0 | 0 | PASS | — | — |
| open details | 100 | 20 | 70.1 | 81.4 | 81.8 | — | 82.1 | 0 | 0 | 0 | 0 | PASS | — | — |
| close details | 100 | 20 | 38.6 | 40 | 43.6 | — | 82.9 | 0 | 0 | 0 | 0 | PASS | — | — |
| open row menu | 100 | 20 | 31.4 | 31.7 | 31.9 | — | 32 | 0 | 0 | 0 | 0 | PASS | — | — |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| switch floor level | 500 | 20 | 32.6 | 32.7 | 33.1 | — | 35.6 | 0 | 0 | 0 | 0 | PASS | — | — |
| open a table | 100 | 20 | 99 | 100 | 102 | — | 132 | 7 | 0 | 0 | 0 | FAILED | — | — |
| assign table | 500 | 20 | 170 | 179 | 188 | — | 201 | 0 | 0 | 0 | 0 | PASS | — | — |
| scroll the schedule | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| scroll the schedule sideways | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| drag a table in the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| zoom the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| dashboard to schedule, first visit | 500 | 20 | 155 | 163 | 174 | — | 187 | 0 | 0 | 0 | 0 | PASS | — | — |
| back to dashboard | 200 | 20 | 54.8 | 59 | 63.6 | — | 65.4 | 0 | 0 | 0 | 0 | PASS | — | — |
| dashboard to schedule, second visit | 200 | 20 | 112 | 117 | 157 | — | 166 | 0 | 0 | 0 | 0 | PASS | — | — |
| schedule, next day | 500 | 20 | 84.9 | 88.7 | 110 | — | 112 | 0 | 0 | 0 | 0 | PASS | — | — |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| reservations layout shift | 0.1 | 20 | 0.01 | 0.01 | 0.01 | — | 0.01 | 0 | — | 0 | 0 | PASS | — | — |
| schedule layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| floor map layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| analytics layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| tables layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| staff layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| settings layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| floor editor layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 63 | 44 | 53 | 5 | 95.3 | 0 | 0 | 721 | 13.93 | 93 | 0 | — | — |
| reservations | 97 | 44 | 55 | 5 | 117 | 63 | 13 | 604 | 14.03 | 106 | 0 | — | — |
| schedule | 97 | 44 | 56 | 6 | 148 | 64 | 14 | 464 | 13.1 | 110 | 0 | — | — |
| floor map | 63 | 44 | 55 | 5 | 94.1 | 0 | 0 | 171 | 14.22 | 106 | 0 | — | — |
| analytics | 77 | 3 | 22 | 2 | 62.4 | 56 | 6 | 694 | 13.56 | 73 | 0 | — | — |
| events | 21 | 4 | 20 | 3 | 32.8 | 0 | 0 | 154 | 10.53 | 90 | 0 | — | — |
| tables | 21 | 4 | 20 | 3 | 24.3 | 0 | 0 | 153 | 10.11 | 78 | 0 | — | — |
| staff | 29 | 3 | 21 | 2 | 39.1 | 0 | 0 | 343 | 11.19 | 91 | 0 | — | — |
| settings | 18 | 1 | 19 | 1 | 16 | 0 | 0 | 167 | 10.62 | 71 | 0 | — | — |
| floor editor | 28 | 12 | 19 | 3 | 37.4 | 0 | 0 | 358 | 13.5 | 73 | 0 | — | — |
| dashboard, empty browser cache | 63 | 44 | 53 | 5 | 99.4 | 0 | 0 | 721 | 12.9 | 93 | 827 | — | — |
| dashboard, empty browser cache, slow 4G | 59 | 44 | 51 | 5 | 108 | 0 | 0 | 721 | 12.11 | 67 | 827 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule sideways | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| drag a table in the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| zoom the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## mobile S

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 501 | 521 | — | — | 616 | 3 | 3 | 0 | 0 | FAILED | — | — |
| any interaction, next paint | 200 | 325 | 100 | 135 | 244 | 272 | 276 | 22 | 0 | 0 | 0 | FAILED | — | — |
| button feedback | 50 | 305 | 103 | 137 | 245 | 272 | 276 | 227 | 0 | 0 | 0 | FAILED | — | — |
| dashboard | 500 | 20 | 1219 | 1232 | 1264 | — | 1308 | 20 | 20 | 0 | 0 | FAILED | — | — |
| reservations | 500 | 20 | 1441 | 1463 | 1534 | — | 1537 | 20 | 20 | 0 | 0 | FAILED | — | — |
| schedule | 500 | 20 | 1407 | 1425 | 1474 | — | 1475 | 20 | 20 | 0 | 0 | FAILED | — | — |
| floor map | 500 | 20 | 1302 | 1308 | 1324 | — | 1330 | 20 | 20 | 0 | 0 | FAILED | — | — |
| analytics | 500 | 20 | 1049 | 1066 | 1083 | — | 1090 | 20 | 20 | 0 | 0 | FAILED | — | — |
| events | 500 | 20 | 761 | 768 | 779 | — | 788 | 20 | 20 | 0 | 0 | FAILED | — | — |
| tables | 500 | 20 | 728 | 738 | 746 | — | 763 | 20 | 20 | 0 | 0 | FAILED | — | — |
| staff | 500 | 20 | 805 | 816 | 829 | — | 834 | 20 | 20 | 0 | 0 | FAILED | — | — |
| settings | 500 | 20 | 637 | 645 | 655 | — | 671 | 20 | 20 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache | 500 | 5 | 1330 | 1338 | — | — | 1369 | 5 | 5 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 7437 | 7446 | — | — | 7449 | 5 | 5 | 0 | 0 | FAILED | — | — |
| open booking form | 100 | 20 | 482 | 525 | 576 | — | 656 | 20 | 7 | 0 | 0 | FAILED | — | — |
| create reservation | 500 | 20 | 610 | 647 | 761 | — | 777 | 20 | 20 | 0 | 0 | FAILED | — | — |
| update reservation | 500 | 20 | 364 | 383 | 427 | — | 445 | 0 | 0 | 0 | 0 | PASS | — | — |
| delete reservation | 500 | 20 | 345 | 356 | 399 | — | 486 | 0 | 0 | 0 | 0 | PASS | — | — |
| check in | 500 | 20 | 703 | 735 | 767 | — | 870 | 20 | 20 | 0 | 0 | FAILED | — | — |
| status tab | 150 | 40 | 132 | 140 | 164 | — | 172 | 7 | 0 | 0 | 0 | FAILED | — | — |
| search a guest | 100 | 20 | 97.2 | 105 | 121 | — | 135 | 8 | 0 | 0 | 0 | FAILED | — | — |
| typing feedback | 50 | 20 | 97.2 | 105 | 121 | — | 135 | 20 | 0 | 0 | 0 | FAILED | — | — |
| open details | 100 | 20 | 216 | 246 | 284 | — | 314 | 20 | 0 | 0 | 0 | FAILED | — | — |
| close details | 100 | 20 | 153 | 168 | 180 | — | 186 | 20 | 0 | 0 | 0 | FAILED | — | — |
| open row menu | 100 | 20 | 49.4 | 50.8 | 98.1 | — | 102 | 1 | 0 | 0 | 0 | FAILED | — | — |
| scroll the list | 16.7 | 5 | 16.96 | 16.98 | — | — | 17.59 | 3 | 0 | 0 | 0 | FAILED | — | — |
| switch floor level | 500 | 20 | 164 | 185 | 233 | — | 408 | 0 | 0 | 0 | 0 | PASS | — | — |
| open a table | 100 | 20 | 526 | 535 | 599 | — | 622 | 20 | 19 | 0 | 0 | FAILED | — | — |
| assign table | 500 | 20 | 494 | 570 | 617 | — | 642 | 10 | 10 | 0 | 0 | FAILED | — | — |
| scroll the schedule | 16.7 | 5 | 16.97 | 16.97 | — | — | 18.83 | 3 | 0 | 0 | 0 | FAILED | — | — |
| dashboard to schedule, first visit | 500 | 20 | 666 | 700 | 789 | — | 802 | 20 | 20 | 0 | 0 | FAILED | — | — |
| back to dashboard | 200 | 20 | 265 | 267 | 279 | — | 280 | 20 | 0 | 0 | 0 | FAILED | — | — |
| dashboard to schedule, second visit | 200 | 20 | 413 | 443 | 581 | — | 604 | 20 | 2 | 0 | 0 | FAILED | — | — |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| reservations layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| schedule layout shift | 0.1 | 20 | 0.02 | 0.02 | 0.02 | — | 0.02 | 0 | — | 0 | 0 | PASS | — | — |
| floor map layout shift | 0.1 | 20 | 0.04 | 0.04 | 0.04 | — | 0.04 | 0 | — | 0 | 0 | PASS | — | — |
| analytics layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| tables layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| staff layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| settings layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 63 | 44 | 53 | 5 | 415 | 101 | 119 | 728 | 13.79 | 92 | 0 | — | — |
| reservations | 97 | 44 | 55 | 5 | 540 | 292 | 334 | 689 | 14.33 | 107 | 0 | — | — |
| schedule | 96 | 44 | 56 | 6 | 586 | 192 | 308 | 546 | 13.33 | 100 | 0 | — | — |
| floor map | 87 | 44 | 52 | 5 | 411 | 167 | 193 | 171 | 14.02 | 91 | 0 | — | — |
| analytics | 77 | 3 | 22 | 2 | 281 | 235 | 233 | 673 | 13.61 | 73 | 0 | — | — |
| events | 21 | 4 | 20 | 3 | 136 | 112 | 70 | 154 | 10.56 | 89 | 0 | — | — |
| tables | 21 | 4 | 20 | 3 | 108 | 93 | 47 | 147 | 10.13 | 77 | 0 | — | — |
| staff | 29 | 3 | 21 | 2 | 145 | 130 | 87 | 317 | 10.89 | 90 | 0 | — | — |
| settings | 18 | 1 | 19 | 1 | 68.1 | 55 | 8 | 185 | 10.73 | 70 | 0 | — | — |
| dashboard, empty browser cache | 62 | 44 | 53 | 5 | 457 | 145 | 199 | 728 | 12.63 | 84 | 827 | — | — |
| dashboard, empty browser cache, slow 4G | 59 | 44 | 51 | 5 | 447 | 115 | 172 | 728 | 12.29 | 68 | 827 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 33.3 | 1 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 33.2 | 1 |

## desktop M

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 123 | 144 | — | — | 267 | 0 | 0 | 0 | 0 | PASS | — | — |
| any interaction, next paint | 200 | 385 | 25.1 | 45.9 | 100 | 142 | 167 | 0 | 0 | 0 | 0 | PASS | — | — |
| button feedback | 50 | 365 | 25.9 | 46.6 | 100 | 142 | 167 | 75 | 0 | 0 | 0 | FAILED | — | — |
| dashboard | 500 | 20 | 643 | 653 | 689 | — | 709 | 20 | 20 | 0 | 0 | FAILED | — | — |
| reservations | 500 | 20 | 816 | 852 | 907 | — | 927 | 20 | 20 | 0 | 0 | FAILED | — | — |
| schedule | 500 | 20 | 976 | 987 | 1012 | — | 1019 | 20 | 20 | 0 | 0 | FAILED | — | — |
| floor map | 500 | 20 | 732 | 761 | 849 | — | 867 | 20 | 20 | 0 | 0 | FAILED | — | — |
| analytics | 500 | 20 | 821 | 831 | 842 | — | 857 | 20 | 20 | 0 | 0 | FAILED | — | — |
| events | 500 | 20 | 443 | 445 | 455 | — | 460 | 0 | 0 | 0 | 0 | PASS | — | — |
| tables | 500 | 20 | 415 | 416 | 419 | — | 421 | 0 | 0 | 0 | 0 | PASS | — | — |
| staff | 500 | 20 | 450 | 453 | 455 | — | 461 | 0 | 0 | 0 | 0 | PASS | — | — |
| settings | 500 | 20 | 382 | 385 | 387 | — | 387 | 0 | 0 | 0 | 0 | PASS | — | — |
| floor editor | 500 | 20 | 487 | 489 | 495 | — | 506 | 1 | 1 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache | 500 | 5 | 822 | 831 | — | — | 839 | 5 | 5 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 8348 | 8356 | — | — | 8364 | 5 | 5 | 0 | 0 | FAILED | — | — |
| open booking form | 100 | 20 | 132 | 132 | 148 | — | 152 | 20 | 0 | 0 | 0 | FAILED | — | — |
| create reservation | 500 | 20 | 204 | 213 | 225 | — | 280 | 0 | 0 | 0 | 0 | PASS | — | — |
| update reservation | 500 | 20 | 163 | 180 | 185 | — | 228 | 0 | 0 | 0 | 0 | PASS | — | — |
| delete reservation | 500 | 20 | 138 | 153 | 188 | — | 193 | 0 | 0 | 0 | 0 | PASS | — | — |
| check in | 500 | 20 | 240 | 250 | 263 | — | 286 | 0 | 0 | 0 | 0 | PASS | — | — |
| status tab | 150 | 40 | 25.2 | 26.4 | 31.4 | — | 33.7 | 0 | 0 | 0 | 0 | PASS | — | — |
| search a guest | 100 | 20 | 18.1 | 18.6 | 21.4 | — | 26.4 | 0 | 0 | 0 | 0 | PASS | — | — |
| typing feedback | 50 | 20 | 18.1 | 18.6 | 21.4 | — | 26.4 | 0 | 0 | 0 | 0 | PASS | — | — |
| open details | 100 | 20 | 64.9 | 81.1 | 81.6 | — | 81.7 | 0 | 0 | 0 | 0 | PASS | — | — |
| close details | 100 | 20 | 36.8 | 37.9 | 45.6 | — | 55.1 | 0 | 0 | 0 | 0 | PASS | — | — |
| open row menu | 100 | 20 | 31.4 | 31.5 | 32 | — | 34.3 | 0 | 0 | 0 | 0 | PASS | — | — |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| switch floor level | 500 | 20 | 34.1 | 34.8 | 56.7 | — | 111 | 0 | 0 | 0 | 0 | PASS | — | — |
| open a table | 100 | 20 | 105 | 113 | 135 | — | 170 | 16 | 0 | 0 | 0 | FAILED | — | — |
| assign table | 500 | 20 | 306 | 323 | 379 | — | 390 | 0 | 0 | 0 | 0 | PASS | — | — |
| scroll the schedule | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| scroll the schedule sideways | 16.7 | 5 | 16.67 | 16.67 | — | — | 19.45 | 1 | 0 | 0 | 0 | FAILED | — | — |
| drag a table in the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| zoom the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.87 | 1 | 0 | 0 | 0 | FAILED | — | — |
| dashboard to schedule, first visit | 500 | 20 | 357 | 367 | 457 | — | 466 | 0 | 0 | 0 | 0 | PASS | — | — |
| back to dashboard | 200 | 20 | 100 | 105 | 112 | — | 116 | 0 | 0 | 0 | 0 | PASS | — | — |
| dashboard to schedule, second visit | 200 | 20 | 310 | 337 | 380 | — | 382 | 20 | 0 | 0 | 0 | FAILED | — | — |
| schedule, next day | 500 | 20 | 182 | 215 | 236 | — | 249 | 0 | 0 | 0 | 0 | PASS | — | — |
| switch venue | 500 | 20 | 250 | 266 | 288 | — | 292 | 0 | 0 | 0 | 0 | PASS | — | — |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0.13 | 1 | — | 0 | 0 | FAILED | — | — |
| reservations layout shift | 0.1 | 20 | 0.01 | 0.01 | 0.01 | — | 0.01 | 0 | — | 0 | 0 | PASS | — | — |
| schedule layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| floor map layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| analytics layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| tables layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| staff layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| settings layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| floor editor layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 243 | 223 | 171 | 5 | 139 | 55 | 5 | 1664 | 14.91 | 93 | 0 | — | — |
| reservations | 402 | 213 | 179 | 5 | 128 | 79 | 47 | 614 | 15.27 | 109 | 0 | — | — |
| schedule | 402 | 213 | 180 | 6 | 284 | 122 | 164 | 1204 | 16.41 | 111 | 0 | — | — |
| floor map | 253 | 223 | 180 | 5 | 131 | 62 | 12 | 171 | 15.33 | 106 | 0 | — | — |
| analytics | 2155 | 13 | 22 | 2 | 68.2 | 262 | 228 | 795 | 17.45 | 73 | 0 | — | — |
| events | 32 | 14 | 20 | 3 | 44.4 | 0 | 0 | 154 | 10.64 | 90 | 0 | — | — |
| tables | 32 | 14 | 20 | 3 | 24.3 | 0 | 0 | 153 | 10.19 | 78 | 0 | — | — |
| staff | 55 | 13 | 21 | 2 | 48.6 | 0 | 0 | 578 | 12.26 | 91 | 0 | — | — |
| settings | 18 | 1 | 20 | 1 | 15.3 | 0 | 0 | 167 | 10.39 | 71 | 0 | — | — |
| floor editor | 67 | 51 | 19 | 3 | 38 | 0 | 0 | 358 | 14 | 73 | 0 | — | — |
| dashboard, empty browser cache | 243 | 223 | 171 | 5 | 144 | 54 | 4 | 1664 | 14.26 | 93 | 827 | — | — |
| dashboard, empty browser cache, slow 4G | 239 | 223 | 169 | 5 | 154 | 57 | 7 | 1664 | 14.15 | 68 | 827 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule sideways | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| drag a table in the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| zoom the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## mobile M

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 547 | 552 | — | — | 740 | 5 | 5 | 0 | 0 | FAILED | — | — |
| any interaction, next paint | 200 | 345 | 100 | 133 | 458 | 522 | 625 | 22 | 9 | 0 | 0 | FAILED | — | — |
| button feedback | 50 | 325 | 104 | 136 | 465 | 522 | 625 | 249 | 9 | 0 | 0 | FAILED | — | — |
| dashboard | 500 | 20 | 2013 | 2089 | 2143 | — | 2182 | 20 | 20 | 0 | 0 | FAILED | — | — |
| reservations | 500 | 20 | 2065 | 2123 | 2235 | — | 2307 | 20 | 20 | 0 | 0 | FAILED | — | — |
| schedule | 500 | 20 | 2853 | 2891 | 2940 | — | 3061 | 20 | 20 | 0 | 0 | FAILED | — | — |
| floor map | 500 | 20 | 2298 | 2320 | 2380 | — | 2408 | 20 | 20 | 0 | 0 | FAILED | — | — |
| analytics | 500 | 20 | 2184 | 2211 | 2236 | — | 2237 | 20 | 20 | 0 | 0 | FAILED | — | — |
| events | 500 | 20 | 843 | 862 | 880 | — | 885 | 20 | 20 | 0 | 0 | FAILED | — | — |
| tables | 500 | 20 | 733 | 744 | 759 | — | 765 | 20 | 20 | 0 | 0 | FAILED | — | — |
| staff | 500 | 20 | 861 | 868 | 891 | — | 893 | 20 | 20 | 0 | 0 | FAILED | — | — |
| settings | 500 | 20 | 637 | 652 | 662 | — | 679 | 20 | 20 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache | 500 | 5 | 1869 | 2179 | — | — | 2192 | 5 | 5 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 9109 | 9116 | — | — | 9183 | 5 | 5 | 0 | 0 | FAILED | — | — |
| open booking form | 100 | 20 | 573 | 585 | 625 | — | 633 | 20 | 16 | 0 | 0 | FAILED | — | — |
| create reservation | 500 | 20 | 777 | 787 | 848 | — | 855 | 20 | 20 | 0 | 0 | FAILED | — | — |
| update reservation | 500 | 20 | 509 | 565 | 621 | — | 630 | 11 | 11 | 0 | 0 | FAILED | — | — |
| delete reservation | 500 | 20 | 472 | 484 | 523 | — | 523 | 5 | 5 | 0 | 0 | FAILED | — | — |
| check in | 500 | 20 | 780 | 807 | 865 | — | 906 | 20 | 20 | 0 | 0 | FAILED | — | — |
| status tab | 150 | 40 | 128 | 137 | 145 | — | 176 | 2 | 0 | 0 | 0 | FAILED | — | — |
| search a guest | 100 | 20 | 95.1 | 100 | 102 | — | 127 | 6 | 0 | 0 | 0 | FAILED | — | — |
| typing feedback | 50 | 20 | 95.1 | 100 | 102 | — | 127 | 20 | 0 | 0 | 0 | FAILED | — | — |
| open details | 100 | 20 | 198 | 229 | 263 | — | 265 | 20 | 0 | 0 | 0 | FAILED | — | — |
| close details | 100 | 20 | 148 | 157 | 179 | — | 194 | 20 | 0 | 0 | 0 | FAILED | — | — |
| open row menu | 100 | 20 | 47.4 | 49.1 | 52.6 | — | 66.8 | 0 | 0 | 0 | 0 | PASS | — | — |
| scroll the list | 16.7 | 5 | 16.66 | 16.67 | — | — | 16.98 | 1 | 0 | 0 | 0 | FAILED | — | — |
| switch floor level | 500 | 20 | 204 | 231 | 455 | — | 591 | 1 | 1 | 0 | 0 | FAILED | — | — |
| open a table | 100 | 20 | 609 | 622 | 647 | — | 704 | 20 | 20 | 0 | 0 | FAILED | — | — |
| assign table | 500 | 20 | 930 | 962 | 1049 | — | 1111 | 20 | 20 | 0 | 0 | FAILED | — | — |
| scroll the schedule | 16.7 | 5 | 17.59 | 18.21 | — | — | 22.22 | 5 | 0 | 0 | 0 | FAILED | — | — |
| dashboard to schedule, first visit | 500 | 20 | 1363 | 1470 | 1510 | — | 1513 | 20 | 20 | 0 | 0 | FAILED | — | — |
| back to dashboard | 200 | 20 | 507 | 529 | 561 | — | 636 | 20 | 13 | 0 | 0 | FAILED | — | — |
| dashboard to schedule, second visit | 200 | 20 | 1409 | 1453 | 1511 | — | 1532 | 20 | 20 | 0 | 0 | FAILED | — | — |
| switch venue | 500 | 20 | 1011 | 1415 | 1475 | — | 1519 | 20 | 20 | 0 | 0 | FAILED | — | — |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| reservations layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| schedule layout shift | 0.1 | 20 | 0.02 | 0.02 | 0.02 | — | 0.02 | 0 | — | 0 | 0 | PASS | — | — |
| floor map layout shift | 0.1 | 20 | 0.04 | 0.04 | 0.04 | — | 0.04 | 0 | — | 0 | 0 | PASS | — | — |
| analytics layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| tables layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| staff layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| settings layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache layout shift | 0.1 | 5 | 0.05 | 0.05 | — | — | 0.05 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 385 | 223 | 171 | 5 | 648 | 433 | 719 | 1671 | 15.4 | 92 | 0 | — | — |
| reservations | 402 | 213 | 179 | 5 | 591 | 368 | 781 | 699 | 15.57 | 107 | 0 | — | — |
| schedule | 399 | 213 | 178 | 6 | 1329 | 521 | 1556 | 1855 | 17.17 | 95 | 0 | — | — |
| floor map | 397 | 223 | 176 | 5 | 619 | 464 | 891 | 171 | 15.42 | 90 | 0 | — | — |
| analytics | 2155 | 13 | 22 | 2 | 297 | 1083 | 1283 | 729 | 17.44 | 72 | 0 | — | — |
| events | 32 | 14 | 20 | 3 | 200 | 176 | 133 | 154 | 10.67 | 90 | 0 | — | — |
| tables | 32 | 14 | 20 | 3 | 106 | 88 | 47 | 147 | 10.23 | 77 | 0 | — | — |
| staff | 55 | 13 | 21 | 2 | 177 | 162 | 123 | 502 | 11.56 | 90 | 0 | — | — |
| settings | 18 | 1 | 20 | 1 | 68.4 | 55 | 8 | 185 | 10.46 | 71 | 0 | — | — |
| dashboard, empty browser cache | 242 | 223 | 171 | 5 | 722 | 321 | 478 | 1671 | 14.73 | 84 | 827 | — | — |
| dashboard, empty browser cache, slow 4G | 239 | 223 | 169 | 5 | 664 | 255 | 384 | 1671 | 14.34 | 68 | 827 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 33.4 | 3 |

## desktop L

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 151 | 157 | — | — | 992 | 1 | 1 | 0 | 0 | FAILED | — | — |
| any interaction, next paint | 200 | 385 | 26.7 | 46.1 | 155 | 176 | 427 | 2 | 0 | 0 | 0 | FAILED | — | — |
| button feedback | 50 | 365 | 27.1 | 47 | 155 | 176 | 427 | 72 | 0 | 0 | 0 | FAILED | — | — |
| analytics | 500 | 2 | — | — | — | — | — | 0 | 0 | 2 | 2 | FAILED | — | — |
| dashboard | 500 | 20 | 727 | 739 | 813 | — | 1528 | 20 | 20 | 0 | 0 | FAILED | — | — |
| reservations | 500 | 20 | 1772 | 1791 | 1809 | — | 1989 | 20 | 20 | 0 | 0 | FAILED | — | — |
| schedule | 500 | 20 | 1622 | 1632 | 1660 | — | 1729 | 20 | 20 | 0 | 0 | FAILED | — | — |
| floor map | 500 | 20 | 1305 | 1329 | 1339 | — | 1701 | 20 | 20 | 0 | 0 | FAILED | — | — |
| events | 500 | 20 | 744 | 766 | 779 | — | 779 | 20 | 20 | 0 | 0 | FAILED | — | — |
| tables | 500 | 20 | 425 | 427 | 429 | — | 430 | 0 | 0 | 0 | 0 | PASS | — | — |
| staff | 500 | 20 | 464 | 468 | 501 | — | 502 | 2 | 2 | 0 | 0 | FAILED | — | — |
| settings | 500 | 20 | 381 | 386 | 388 | — | 388 | 0 | 0 | 0 | 0 | PASS | — | — |
| floor editor | 500 | 20 | 509 | 514 | 544 | — | 553 | 20 | 20 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache | 500 | 5 | 1383 | 1603 | — | — | 2086 | 5 | 5 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 10986 | 10989 | — | — | 11012 | 5 | 5 | 0 | 0 | FAILED | — | — |
| open booking form | 100 | 20 | 149 | 159 | 165 | — | 166 | 20 | 0 | 0 | 0 | FAILED | — | — |
| create reservation | 500 | 20 | 270 | 275 | 303 | — | 340 | 0 | 0 | 0 | 0 | PASS | — | — |
| update reservation | 500 | 20 | 194 | 218 | 231 | — | 244 | 0 | 0 | 0 | 0 | PASS | — | — |
| delete reservation | 500 | 20 | 163 | 174 | 191 | — | 198 | 0 | 0 | 0 | 0 | PASS | — | — |
| check in | 500 | 20 | 295 | 303 | 352 | — | 360 | 0 | 0 | 0 | 0 | PASS | — | — |
| status tab | 150 | 40 | 27.2 | 28 | 31.3 | — | 39.6 | 0 | 0 | 0 | 0 | PASS | — | — |
| search a guest | 100 | 20 | 26 | 27.1 | 31.3 | — | 31.8 | 0 | 0 | 0 | 0 | PASS | — | — |
| typing feedback | 50 | 20 | 26 | 27.1 | 31.3 | — | 31.9 | 0 | 0 | 0 | 0 | PASS | — | — |
| open details | 100 | 20 | 64.9 | 65.3 | 81.5 | — | 81.6 | 0 | 0 | 0 | 0 | PASS | — | — |
| close details | 100 | 20 | 38.4 | 40.6 | 52.2 | — | 56.9 | 0 | 0 | 0 | 0 | PASS | — | — |
| open row menu | 100 | 20 | 31.4 | 31.6 | 32.1 | — | 32.1 | 0 | 0 | 0 | 0 | PASS | — | — |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| switch floor level | 500 | 20 | 36.7 | 40.4 | 460 | — | 462 | 0 | 0 | 0 | 0 | PASS | — | — |
| open a table | 100 | 20 | 112 | 112 | 121 | — | 150 | 20 | 0 | 0 | 0 | FAILED | — | — |
| assign table | 500 | 20 | 606 | 641 | 744 | — | 746 | 16 | 16 | 0 | 0 | FAILED | — | — |
| scroll the schedule | 16.7 | 5 | 16.67 | 16.67 | — | — | 17.59 | 1 | 0 | 0 | 0 | FAILED | — | — |
| scroll the schedule sideways | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| drag a table in the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| zoom the editor | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| dashboard to schedule, first visit | 500 | 20 | 2227 | 2359 | 2429 | — | 2637 | 20 | 20 | 0 | 0 | FAILED | — | — |
| back to dashboard | 200 | 20 | 160 | 166 | 176 | — | 185 | 0 | 0 | 0 | 0 | PASS | — | — |
| dashboard to schedule, second visit | 200 | 20 | 553 | 566 | 591 | — | 695 | 20 | 20 | 0 | 0 | FAILED | — | — |
| schedule, next day | 500 | 20 | 310 | 316 | 345 | — | 351 | 0 | 0 | 0 | 0 | PASS | — | — |
| switch venue | 500 | 20 | 351 | 367 | 513 | — | 1111 | 2 | 2 | 0 | 0 | FAILED | — | — |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| reservations layout shift | 0.1 | 20 | 0.01 | 0.01 | 0.01 | — | 0.01 | 0 | — | 0 | 0 | PASS | — | — |
| schedule layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| floor map layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| tables layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| staff layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| settings layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| floor editor layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 482 | 462 | 33 | 5 | 212 | 109 | 59 | 2670 | 16.19 | 92 | 0 | — | — |
| reservations | 822 | 452 | 334 | 5 | 146 | 360 | 338 | 614 | 16.68 | 109 | 0 | — | — |
| schedule | 822 | 452 | 335 | 6 | 473 | 419 | 626 | 2072 | 20.26 | 111 | 0 | — | — |
| floor map | 493 | 462 | 335 | 5 | 199 | 117 | 84 | 171 | 17.07 | 107 | 0 | — | — |
| events | 73 | 54 | 20 | 3 | 101 | 96 | 46 | 154 | 10.82 | 90 | 0 | — | — |
| tables | 73 | 54 | 20 | 3 | 26.6 | 0 | 0 | 153 | 10.34 | 78 | 0 | — | — |
| staff | 126 | 53 | 21 | 2 | 48.3 | 0 | 0 | 584 | 12.51 | 91 | 0 | — | — |
| settings | 18 | 1 | 21 | 1 | 15 | 0 | 0 | 167 | 10.46 | 71 | 0 | — | — |
| floor editor | 116 | 100 | 19 | 3 | 36.7 | 0 | 0 | 358 | 14.56 | 73 | 0 | — | — |
| dashboard, empty browser cache | 482 | 462 | 33 | 5 | 222 | 109 | 90 | 2670 | 15.56 | 92 | 827 | — | — |
| dashboard, empty browser cache, slow 4G | 494 | 462 | 301 | 5 | 227 | 119 | 102 | 2670 | 16.39 | 69 | 827 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule sideways | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| drag a table in the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| zoom the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## mobile L

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 5 | 578 | 643 | — | — | 1322 | 5 | 5 | 0 | 0 | FAILED | — | — |
| any interaction, next paint | 200 | 345 | 115 | 135 | 741 | 828 | 3083 | 24 | 23 | 0 | 0 | FAILED | — | — |
| button feedback | 50 | 325 | 109 | 135 | 746 | 828 | 3083 | 248 | 23 | 0 | 0 | FAILED | — | — |
| analytics | 500 | 2 | — | — | — | — | — | 0 | 0 | 2 | 2 | FAILED | — | — |
| dashboard | 500 | 20 | 2915 | 4304 | 4476 | — | 4521 | 20 | 20 | 0 | 0 | FAILED | — | — |
| reservations | 500 | 20 | 3637 | 3711 | 3891 | — | 4315 | 20 | 20 | 0 | 0 | FAILED | — | — |
| schedule | 500 | 20 | 5447 | 5500 | 5542 | — | 5643 | 20 | 20 | 0 | 0 | FAILED | — | — |
| floor map | 500 | 20 | 4614 | 4716 | 4790 | — | 5268 | 20 | 20 | 0 | 0 | FAILED | — | — |
| events | 500 | 20 | 1198 | 1215 | 1249 | — | 1256 | 20 | 20 | 0 | 0 | FAILED | — | — |
| tables | 500 | 20 | 766 | 772 | 777 | — | 780 | 20 | 20 | 0 | 0 | FAILED | — | — |
| staff | 500 | 20 | 905 | 915 | 952 | — | 953 | 20 | 20 | 0 | 0 | FAILED | — | — |
| settings | 500 | 20 | 634 | 643 | 653 | — | 669 | 20 | 20 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache | 500 | 5 | 2975 | 3006 | — | — | 3093 | 5 | 5 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache, slow 4G | 500 | 5 | 12663 | 12699 | — | — | 12751 | 5 | 5 | 0 | 0 | FAILED | — | — |
| open booking form | 100 | 20 | 603 | 656 | 690 | — | 727 | 20 | 20 | 0 | 0 | FAILED | — | — |
| create reservation | 500 | 20 | 934 | 961 | 1019 | — | 1064 | 20 | 20 | 0 | 0 | FAILED | — | — |
| update reservation | 500 | 20 | 570 | 623 | 703 | — | 722 | 20 | 20 | 0 | 0 | FAILED | — | — |
| delete reservation | 500 | 20 | 554 | 563 | 606 | — | 623 | 20 | 20 | 0 | 0 | FAILED | — | — |
| check in | 500 | 20 | 865 | 888 | 905 | — | 1022 | 20 | 20 | 0 | 0 | FAILED | — | — |
| status tab | 150 | 40 | 125 | 132 | 143 | — | 169 | 1 | 0 | 0 | 0 | FAILED | — | — |
| search a guest | 100 | 20 | 125 | 128 | 137 | — | 138 | 20 | 0 | 0 | 0 | FAILED | — | — |
| typing feedback | 50 | 20 | 125 | 128 | 137 | — | 138 | 20 | 0 | 0 | 0 | FAILED | — | — |
| open details | 100 | 20 | 185 | 200 | 244 | — | 253 | 20 | 0 | 0 | 0 | FAILED | — | — |
| close details | 100 | 20 | 138 | 152 | 159 | — | 279 | 20 | 0 | 0 | 0 | FAILED | — | — |
| open row menu | 100 | 20 | 36 | 48.5 | 49.5 | — | 62.1 | 0 | 0 | 0 | 0 | PASS | — | — |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| switch floor level | 500 | 20 | 247 | 2747 | 3403 | — | 3530 | 7 | 7 | 0 | 0 | FAILED | — | — |
| open a table | 100 | 20 | 776 | 3185 | 4370 | — | 5194 | 20 | 20 | 0 | 0 | FAILED | — | — |
| assign table | 500 | 20 | 1588 | 1656 | 1917 | — | 2853 | 20 | 20 | 0 | 0 | FAILED | — | — |
| scroll the schedule | 16.7 | 5 | 18.18 | 18.48 | — | — | 20.14 | 5 | 0 | 0 | 0 | FAILED | — | — |
| dashboard to schedule, first visit | 500 | 20 | 5379 | 6606 | 7415 | — | 8091 | 20 | 20 | 0 | 0 | FAILED | — | — |
| back to dashboard | 200 | 20 | 793 | 829 | 985 | — | 989 | 20 | 20 | 0 | 0 | FAILED | — | — |
| dashboard to schedule, second visit | 200 | 20 | 2654 | 2792 | 3512 | — | 3995 | 20 | 20 | 0 | 0 | FAILED | — | — |
| switch venue | 500 | 20 | 1578 | 1623 | 1778 | — | 2007 | 20 | 20 | 0 | 0 | FAILED | — | — |
| dashboard layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| reservations layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| schedule layout shift | 0.1 | 20 | 0.02 | 0.02 | 0.02 | — | 0.02 | 0 | — | 0 | 0 | PASS | — | — |
| floor map layout shift | 0.1 | 20 | 0.04 | 0.04 | 0.04 | — | 0.04 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| tables layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| staff layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| settings layout shift | 0.1 | 20 | 0 | 0 | 0 | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 5 | 0.05 | 0.05 | — | — | 0.05 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 498 | 462 | 303 | 5 | 991 | 508 | 803 | 2677 | 20.87 | 92 | 0 | — | — |
| reservations | 822 | 452 | 334 | 5 | 685 | 1491 | 2143 | 699 | 17.02 | 107 | 0 | — | — |
| schedule | 815 | 452 | 329 | 6 | 2262 | 1759 | 3899 | 3470 | 21.95 | 88 | 0 | — | — |
| floor map | 786 | 462 | 330 | 5 | 901 | 1765 | 2577 | 171 | 17.02 | 88 | 0 | — | — |
| events | 73 | 54 | 20 | 3 | 455 | 431 | 394 | 154 | 10.89 | 90 | 0 | — | — |
| tables | 73 | 54 | 20 | 3 | 114 | 90 | 49 | 147 | 10.41 | 78 | 0 | — | — |
| staff | 126 | 53 | 21 | 2 | 193 | 167 | 128 | 506 | 11.87 | 91 | 0 | — | — |
| settings | 18 | 1 | 21 | 1 | 69.8 | 56 | 12 | 185 | 10.56 | 71 | 0 | — | — |
| dashboard, empty browser cache | 497 | 462 | 303 | 5 | 1056 | 510 | 858 | 2677 | 17.66 | 85 | 827 | — | — |
| dashboard, empty browser cache, slow 4G | 494 | 462 | 301 | 5 | 993 | 506 | 775 | 2677 | 16.6 | 70 | 827 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 50 | 3 |

## desktop XL

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 3 | 233 | — | — | — | 399 | 0 | 0 | 0 | 0 | PASS | — | — |
| any interaction, next paint | 200 | 98 | 31.4 | 48 | 372 | — | 433 | 6 | 0 | 0 | 0 | FAILED | — | — |
| button feedback | 50 | 93 | 31.8 | 49.8 | 372 | — | 433 | 23 | 0 | 0 | 0 | FAILED | — | — |
| analytics | 500 | 2 | — | — | — | — | — | 0 | 0 | 2 | 2 | FAILED | — | — |
| dashboard | 500 | 5 | 1282 | 1391 | — | — | 1437 | 5 | 5 | 0 | 0 | FAILED | — | — |
| reservations | 500 | 5 | 15768 | 16039 | — | — | 16119 | 5 | 5 | 0 | 0 | FAILED | — | — |
| schedule | 500 | 5 | 17244 | 17273 | — | — | 17610 | 5 | 5 | 0 | 0 | FAILED | — | — |
| floor map | 500 | 5 | 1538 | 1599 | — | — | 1647 | 5 | 5 | 0 | 0 | FAILED | — | — |
| events | 500 | 5 | 773 | 780 | — | — | 1033 | 5 | 5 | 0 | 0 | FAILED | — | — |
| tables | 500 | 5 | 483 | 488 | — | — | 490 | 0 | 0 | 0 | 0 | PASS | — | — |
| staff | 500 | 5 | 538 | 540 | — | — | 564 | 5 | 5 | 0 | 0 | FAILED | — | — |
| settings | 500 | 5 | 390 | 391 | — | — | 413 | 0 | 0 | 0 | 0 | PASS | — | — |
| floor editor | 500 | 5 | 574 | 579 | — | — | 611 | 4 | 4 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache | 500 | 3 | 1579 | — | — | — | 1589 | 3 | 3 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache, slow 4G | 500 | 3 | 17879 | — | — | — | 17907 | 3 | 3 | 0 | 0 | FAILED | — | — |
| open booking form | 100 | 5 | 199 | 232 | — | — | 510 | 5 | 1 | 0 | 0 | FAILED | — | — |
| create reservation | 500 | 5 | 576 | 747 | — | — | 754 | 4 | 4 | 0 | 0 | FAILED | — | — |
| update reservation | 500 | 5 | 422 | 431 | — | — | 539 | 1 | 1 | 0 | 0 | FAILED | — | — |
| delete reservation | 500 | 5 | 353 | 378 | — | — | 410 | 0 | 0 | 0 | 0 | PASS | — | — |
| check in | 500 | 5 | 537 | 555 | — | — | 570 | 4 | 4 | 0 | 0 | FAILED | — | — |
| status tab | 150 | 10 | 28.3 | 28.9 | — | — | 33.5 | 0 | 0 | 0 | 0 | PASS | — | — |
| search a guest | 100 | 5 | 29.4 | 30.4 | — | — | 35.2 | 0 | 0 | 0 | 0 | PASS | — | — |
| typing feedback | 50 | 5 | 29.4 | 30.4 | — | — | 35.2 | 0 | 0 | 0 | 0 | PASS | — | — |
| open details | 100 | 5 | 65 | 65 | — | — | 76.2 | 0 | 0 | 0 | 0 | PASS | — | — |
| close details | 100 | 5 | 38.9 | 39.8 | — | — | 46.4 | 0 | 0 | 0 | 0 | PASS | — | — |
| open row menu | 100 | 5 | 31.6 | 32 | — | — | 32 | 0 | 0 | 0 | 0 | PASS | — | — |
| scroll the list | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| switch floor level | 500 | 5 | 47.4 | 51.6 | — | — | 71.7 | 0 | 0 | 0 | 0 | PASS | — | — |
| open a table | 100 | 5 | 5231 | 5517 | — | — | 6031 | 5 | 5 | 0 | 0 | FAILED | — | — |
| assign table | 500 | 5 | 1226 | 1628 | — | — | 2207 | 5 | 5 | 0 | 0 | FAILED | — | — |
| scroll the schedule | 16.7 | 3 | 16.67 | — | — | — | 96.42 | 1 | 0 | 0 | 0 | FAILED | — | — |
| scroll the schedule sideways | 16.7 | 3 | 16.67 | — | — | — | 17.32 | 1 | 0 | 0 | 0 | FAILED | — | — |
| drag a table in the editor | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| zoom the editor | 16.7 | 3 | 16.67 | — | — | — | 16.67 | 0 | 0 | 0 | 0 | PASS | — | — |
| dashboard to schedule, first visit | 500 | 5 | 8298 | 23751 | — | — | 25031 | 5 | 5 | 0 | 0 | FAILED | — | — |
| back to dashboard | 200 | 5 | 394 | 404 | — | — | 434 | 5 | 0 | 0 | 0 | FAILED | — | — |
| dashboard to schedule, second visit | 200 | 5 | 1377 | 1418 | — | — | 1484 | 5 | 5 | 0 | 0 | FAILED | — | — |
| schedule, next day | 500 | 5 | 1067 | 1142 | — | — | 1180 | 5 | 5 | 0 | 0 | FAILED | — | — |
| switch venue | 500 | 5 | 830 | 842 | — | — | 853 | 5 | 5 | 0 | 0 | FAILED | — | — |
| dashboard layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| reservations layout shift | 0.1 | 5 | 0.01 | 0.01 | — | — | 0.01 | 0 | — | 0 | 0 | PASS | — | — |
| schedule layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| floor map layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| tables layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| staff layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| settings layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| floor editor layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache layout shift | 0.1 | 3 | 0 | — | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 3 | 0 | — | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB | Slowest frame ms | Dropped frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 1436 | 1414 | 55 | 5 | 479 | 335 | 363 | 5294 | 22.05 | 92 | 0 | — | — |
| reservations | 2506 | 1404 | 1048 | 5 | 246 | 4998 | 5171 | 614 | 21.88 | 108 | 0 | — | — |
| schedule | 2506 | 1404 | 1049 | 6 | 1378 | 5056 | 6253 | 5980 | 36.38 | 112 | 0 | — | — |
| floor map | 1437 | 1414 | 1068 | 5 | 415 | 302 | 335 | 171 | 23.67 | 106 | 0 | — | — |
| events | 179 | 158 | 20 | 3 | 278 | 275 | 225 | 154 | 11.08 | 89 | 0 | — | — |
| tables | 179 | 158 | 20 | 3 | 34.5 | 0 | 0 | 153 | 10.58 | 78 | 0 | — | — |
| staff | 262 | 157 | 21 | 2 | 58.7 | 0 | 0 | 588 | 12.77 | 90 | 0 | — | — |
| settings | 18 | 1 | 23 | 1 | 16.5 | 0 | 0 | 167 | 10.12 | 71 | 0 | — | — |
| floor editor | 264 | 248 | 19 | 3 | 43.2 | 54 | 4 | 358 | 15.7 | 73 | 0 | — | — |
| dashboard, empty browser cache | 1436 | 1414 | 55 | 5 | 445 | 334 | 564 | 5294 | 21.49 | 92 | 827 | — | — |
| dashboard, empty browser cache, slow 4G | 1433 | 1414 | 1003 | 5 | 498 | 321 | 562 | 5294 | 25.47 | 69 | 827 | — | — |
| scroll the list | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| scroll the schedule sideways | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| drag a table in the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |
| zoom the editor | — | — | — | — | — | — | — | — | — | — | — | 16.8 | 0 |

## mobile XL

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| login | 500 | 3 | 958 | — | — | — | 1197 | 3 | 3 | 0 | 0 | FAILED | — | — |
| any interaction, next paint | 200 | 3 | 97.3 | — | — | — | 102 | 0 | 0 | 0 | 0 | PASS | — | — |
| button feedback | 50 | 3 | 97.3 | — | — | — | 102 | 3 | 0 | 0 | 0 | FAILED | — | — |
| reservations | 500 | 2 | — | — | — | — | — | 0 | 0 | 2 | 2 | FAILED | — | — |
| schedule | 500 | 2 | — | — | — | — | — | 0 | 0 | 2 | 2 | FAILED | — | — |
| analytics | 500 | 2 | — | — | — | — | — | 0 | 0 | 2 | 2 | FAILED | — | — |
| dashboard | 500 | 5 | 4104 | 4185 | — | — | 4861 | 5 | 5 | 0 | 0 | FAILED | — | — |
| floor map | 500 | 5 | 27055 | 34027 | — | — | 35206 | 5 | 5 | 0 | 0 | FAILED | — | — |
| events | 500 | 5 | 2112 | 2262 | — | — | 2845 | 5 | 5 | 0 | 0 | FAILED | — | — |
| tables | 500 | 5 | 857 | 859 | — | — | 920 | 5 | 5 | 0 | 0 | FAILED | — | — |
| staff | 500 | 5 | 1004 | 1019 | — | — | 1056 | 5 | 5 | 0 | 0 | FAILED | — | — |
| settings | 500 | 5 | 639 | 651 | — | — | 671 | 5 | 5 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache | 500 | 3 | 4394 | — | — | — | 4453 | 3 | 3 | 0 | 0 | FAILED | — | — |
| dashboard, empty browser cache, slow 4G | 500 | 3 | 20135 | — | — | — | 20435 | 3 | 3 | 0 | 0 | FAILED | — | — |
| dashboard layout shift | 0.1 | 5 | 0.05 | 0.05 | — | — | 0.05 | 0 | — | 0 | 0 | PASS | — | — |
| floor map layout shift | 0.1 | 5 | 0.04 | 0.04 | — | — | 0.04 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| tables layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| staff layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| settings layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache layout shift | 0.1 | 3 | 0.05 | — | — | — | 0.05 | 0 | — | 0 | 0 | PASS | — | — |
| dashboard, empty browser cache, slow 4G layout shift | 0.1 | 3 | 0.05 | — | — | — | 0.05 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 1436 | 1414 | 1005 | 5 | 2071 | 1444 | 2296 | 5301 | 25.49 | 92 | 0 |
| floor map | 2429 | 1414 | 1063 | 5 | 1870 | 20290 | 22735 | 171 | 24.77 | 87 | 0 |
| events | 179 | 158 | 20 | 3 | 1255 | 1280 | 1234 | 154 | 11.28 | 90 | 0 |
| tables | 179 | 158 | 20 | 3 | 148 | 125 | 85 | 147 | 10.78 | 76 | 0 |
| staff | 262 | 157 | 21 | 2 | 225 | 166 | 139 | 516 | 12.28 | 91 | 0 |
| settings | 18 | 1 | 23 | 1 | 69.9 | 56 | 8 | 185 | 10.77 | 70 | 0 |
| dashboard, empty browser cache | 1434 | 1414 | 1004 | 5 | 1967 | 1304 | 2252 | 5301 | 24.92 | 79 | 827 |
| dashboard, empty browser cache, slow 4G | 1433 | 1414 | 1003 | 5 | 2076 | 1376 | 2262 | 5301 | 24.83 | 70 | 827 |

## two browsers M

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| check in reaches a colleague | 500 | 20 | 205 | 240 | 348 | — | 361 | 0 | 0 | 0 | 0 | PASS | — | — |

## 15 people

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| log in | 500 | 15 | 101 | 105 | — | — | 106 | 0 | 0 | 0 | 0 | PASS | — | — |
| book the same table | 500 | 75 | 2122 | 2131 | 2558 | — | 2570 | 56 | 56 | 15 | 0 | FAILED | — | — |
| book different tables | 500 | 75 | 104 | 130 | 151 | — | 158 | 0 | 0 | 0 | 0 | PASS | — | — |
| start listening to 101 tables | 500 | 15 | 208 | 208 | — | — | 209 | 0 | 0 | 0 | 0 | PASS | — | — |
| see a change | 500 | 150 | 96.34 | 109 | 120 | 120 | 121 | 0 | 0 | 0 | 0 | PASS | — | — |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| book the same table | 11 | 2 |
| book different tables | 5 | 1 |

## 50 people

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| log in | 500 | 50 | 45.96 | 57.54 | 64.25 | — | 64.93 | 0 | 0 | 0 | 0 | PASS | — | — |
| book the same table | 500 | 250 | 2178 | 2228 | 2619 | 2623 | 2624 | 216 | 216 | 28 | 0 | FAILED | — | — |
| book different tables | 500 | 250 | 215 | 273 | 324 | 344 | 355 | 0 | 0 | 0 | 0 | PASS | — | — |
| start listening to 101 tables | 500 | 50 | 330 | 456 | 457 | — | 457 | 0 | 0 | 0 | 0 | PASS | — | — |
| see a change | 500 | 500 | 239 | 260 | 297 | 311 | 311 | 0 | 0 | 0 | 0 | PASS | — | — |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| book the same table | 11 | 2 |
| book different tables | 5 | 1 |

## 80 people

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| log in | 500 | 80 | 59.51 | 70.45 | 78.83 | — | 80.39 | 0 | 0 | 0 | 0 | PASS | — | — |
| book the same table | 500 | 400 | 2244 | 2312 | 2788 | 2796 | 2800 | 357 | 357 | 39 | 0 | FAILED | — | — |
| book different tables | 500 | 400 | 316 | 398 | 493 | 517 | 530 | 15 | 15 | 0 | 0 | FAILED | — | — |
| start listening to 101 tables | 500 | 80 | 690 | 691 | 692 | — | 693 | 61 | 61 | 0 | 0 | FAILED | — | — |
| see a change | 500 | 800 | 427 | 436 | 473 | 475 | 475 | 0 | 0 | 0 | 0 | PASS | — | — |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| book the same table | 11 | 2 |
| book different tables | 5 | 1 |

## 80 people at work

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open the list of 200 reservations | 500 | 80 | 2660 | 3186 | 3188 | — | 3195 | 80 | 80 | 0 | 0 | FAILED | — | — |

## 80 people with their list open

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| the emulator alone, a write without the app | 500 | 20 | 1114 | 1149 | 1196 | — | 1301 | 20 | 20 | 0 | 0 | FAILED | — | — |
| create a reservation | 500 | 20 | 529 | 760 | 1015 | — | 1041 | 14 | 14 | 0 | 0 | FAILED | — | — |
| create a reservation, seen by a colleague | 500 | 20 | 1120 | 1202 | 1568 | — | 1657 | 20 | 20 | 0 | 0 | FAILED | — | — |
| change the number of guests | 500 | 20 | 585 | 766 | 1006 | — | 1056 | 12 | 12 | 0 | 0 | FAILED | — | — |
| change the number of guests, seen by a colleague | 500 | 20 | 1084 | 1108 | 1155 | — | 1228 | 20 | 20 | 0 | 0 | FAILED | — | — |
| check in | 500 | 20 | 555 | 775 | 1024 | — | 1034 | 15 | 15 | 0 | 0 | FAILED | — | — |
| check in, seen by a colleague | 500 | 20 | 1106 | 1134 | 1343 | — | 1405 | 20 | 20 | 0 | 0 | FAILED | — | — |
| guests leave | 500 | 20 | 529 | 751 | 1009 | — | 1031 | 13 | 13 | 0 | 0 | FAILED | — | — |
| guests leave, seen by a colleague | 500 | 20 | 1088 | 1137 | 1327 | — | 1369 | 20 | 20 | 0 | 0 | FAILED | — | — |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| create a reservation | 3 | 1 |
| change the number of guests | 5 | 1 |
| check in | 5 | 1 |
| guests leave | 5 | 1 |

## 80 people at the same moment

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| create a reservation | 500 | 240 | 231 | 641 | 824 | 858 | 895 | 70 | 70 | 0 | 0 | FAILED | — | — |
| change the number of guests | 500 | 240 | 237 | 272 | 335 | 453 | 466 | 0 | 0 | 0 | 0 | PASS | — | — |
| check in | 500 | 240 | 227 | 250 | 295 | 346 | 365 | 0 | 0 | 0 | 0 | PASS | — | — |
| guests leave | 500 | 240 | 150 | 196 | 251 | 267 | 291 | 0 | 0 | 0 | 0 | PASS | — | — |

| Work done, middle value | Reads | Attempts |
| --- | --- | --- |
| create a reservation | 3 | 1 |
| change the number of guests | 5 | 1 |
| check in | 5 | 1 |
| guests leave | 5 | 1 |

## desktop on a busy evening, 300 reservations and 2 changes a second

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| status tab | 150 | 40 | 26.7 | 27.3 | 37.7 | — | 50.8 | 0 | 0 | 0 | 0 | PASS | — | — |
| any interaction, next paint | 200 | 40 | 26.7 | 27.4 | 37.7 | — | 50.8 | 0 | 0 | 0 | 0 | PASS | — | — |
| button feedback | 50 | 40 | 26.7 | 27.4 | 37.7 | — | 50.8 | 1 | 0 | 0 | 0 | FAILED | — | — |
| scroll the list | 16.7 | 5 | 16.67 | 16.67 | — | — | 17.14 | 1 | 0 | 0 | 0 | FAILED | — | — |

| Work done, middle value | Slowest frame ms | Dropped frames |
| --- | --- | --- |
| scroll the list | 16.8 | 0 |

## mobile on a busy evening, 300 reservations and 2 changes a second

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| status tab | 150 | 40 | 198 | 236 | 293 | — | 434 | 30 | 0 | 0 | 0 | FAILED | — | — |
| any interaction, next paint | 200 | 40 | 199 | 236 | 293 | — | 434 | 20 | 0 | 0 | 0 | FAILED | — | — |
| button feedback | 50 | 40 | 199 | 236 | 293 | — | 434 | 40 | 0 | 0 | 0 | FAILED | — | — |
| scroll the list | 16.7 | 5 | 35.41 | 37.5 | — | — | 37.68 | 5 | 0 | 0 | 0 | FAILED | — | — |

| Work done, middle value | Slowest frame ms | Dropped frames |
| --- | --- | --- |
| scroll the list | 250 | 3 |

## desktop on an extreme evening, 1000 reservations and 8 changes a second

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| status tab | 150 | 40 | 142 | 208 | 315 | — | 359 | 20 | 0 | 0 | 0 | FAILED | — | — |
| any interaction, next paint | 200 | 40 | 142 | 208 | 315 | — | 359 | 11 | 0 | 0 | 0 | FAILED | — | — |
| button feedback | 50 | 40 | 142 | 208 | 315 | — | 359 | 40 | 0 | 0 | 0 | FAILED | — | — |
| scroll the list | 16.7 | 5 | 49.3 | 59.65 | — | — | 70 | 5 | 0 | 0 | 0 | FAILED | — | — |

| Work done, middle value | Slowest frame ms | Dropped frames |
| --- | --- | --- |
| scroll the list | 133 | 14 |

## mobile on an extreme evening, 1000 reservations and 8 changes a second

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| status tab | 150 | 6 | 1424 | — | — | — | 1424 | 1 | 1 | 5 | 3 | FAILED | — | — |
| scroll the list | 16.7 | 4 | 266 | — | — | — | 266 | 1 | 0 | 3 | 3 | FAILED | — | — |
| any interaction, next paint | 200 | 1 | 1424 | — | — | — | 1424 | 1 | 1 | 0 | 0 | FAILED | — | — |
| button feedback | 50 | 1 | 1424 | — | — | — | 1424 | 1 | 1 | 0 | 0 | FAILED | — | — |

| Work done, middle value | Slowest frame ms | Dropped frames |
| --- | --- | --- |
| scroll the list | 1017 | 12 |

## one organization alone

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| analytics | 500 | 2 | — | — | — | — | — | 0 | 0 | 2 | 2 | FAILED | — | — |
| dashboard | 500 | 5 | 793 | 800 | — | — | 832 | 5 | 5 | 0 | 0 | FAILED | — | — |
| reservations | 500 | 5 | 1946 | 2038 | — | — | 2360 | 5 | 5 | 0 | 0 | FAILED | — | — |
| schedule | 500 | 5 | 1690 | 1691 | — | — | 1726 | 5 | 5 | 0 | 0 | FAILED | — | — |
| events | 500 | 5 | 531 | 532 | — | — | 533 | 4 | 4 | 0 | 0 | FAILED | — | — |
| staff | 500 | 5 | 470 | 477 | — | — | 499 | 0 | 0 | 0 | 0 | PASS | — | — |
| dashboard layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| reservations layout shift | 0.1 | 5 | 0.01 | 0.01 | — | — | 0.01 | 0 | — | 0 | 0 | PASS | — | — |
| schedule layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| staff layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 482 | 462 | 33 | 5 | 223 | 113 | 64 | 2670 | 16.15 | 92 | 0 |
| reservations | 822 | 452 | 334 | 5 | 148 | 358 | 335 | 614 | 16.59 | 109 | 0 |
| schedule | 822 | 452 | 335 | 6 | 479 | 423 | 636 | 2072 | 20.18 | 111 | 0 |
| events | 73 | 54 | 20 | 3 | 101 | 96 | 46 | 154 | 10.64 | 90 | 0 |
| staff | 126 | 53 | 21 | 2 | 51.3 | 0 | 0 | 584 | 12.29 | 91 | 0 |

## administration, 2000 complete organizations

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 500 | 5 | 1973 | 2348 | — | — | 2400 | 5 | 5 | 0 | 0 | FAILED | — | — |
| open customers | 500 | 5 | 2199 | 2204 | — | — | 2286 | 5 | 5 | 0 | 0 | FAILED | — | — |
| search a customer | 100 | 5 | 11 | 11.7 | — | — | 12.5 | 0 | 0 | 0 | 0 | PASS | — | — |
| any interaction, next paint | 200 | 10 | 12.6 | 18.7 | — | — | 19.5 | 0 | 0 | 0 | 0 | PASS | — | — |
| typing feedback | 50 | 5 | 11 | 11.7 | — | — | 12.6 | 0 | 0 | 0 | 0 | PASS | — | — |
| open a customer | 100 | 5 | 63.3 | 63.4 | — | — | 63.7 | 0 | 0 | 0 | 0 | PASS | — | — |
| button feedback | 50 | 5 | 18.7 | 19.3 | — | — | 19.5 | 0 | 0 | 0 | 0 | PASS | — | — |
| open requests layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| open customers layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| open requests | 6004 | 4002 | 7 | 4 | 54 | 398 | 348 | 1143 | 31.1 | 58 | 0 |
| open customers | 6004 | 4002 | 7 | 4 | 46.5 | 674 | 624 | 444 | 31.01 | 58 | 0 |

## one of 2000 organizations

| What | Limit | Samples | p50 | p75 | p95 | p99 | Max | Over limit | ≥ 500 ms | Errors | Timeouts | Result | Baseline p50 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| analytics | 500 | 2 | — | — | — | — | — | 0 | 0 | 2 | 2 | FAILED | — | — |
| dashboard | 500 | 5 | 978 | 1008 | — | — | 1024 | 5 | 5 | 0 | 0 | FAILED | — | — |
| reservations | 500 | 5 | 3725 | 3745 | — | — | 3807 | 5 | 5 | 0 | 0 | FAILED | — | — |
| schedule | 500 | 5 | 2618 | 2848 | — | — | 3011 | 5 | 5 | 0 | 0 | FAILED | — | — |
| events | 500 | 5 | 595 | 629 | — | — | 639 | 5 | 5 | 0 | 0 | FAILED | — | — |
| staff | 500 | 5 | 1239 | 1298 | — | — | 1368 | 5 | 5 | 0 | 0 | FAILED | — | — |
| dashboard layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| reservations layout shift | 0.1 | 5 | 0.01 | 0.01 | — | — | 0.01 | 0 | — | 0 | 0 | PASS | — | — |
| schedule layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| events layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |
| staff layout shift | 0.1 | 5 | 0 | 0 | — | — | 0 | 0 | — | 0 | 0 | PASS | — | — |

| Work done, middle value | Documents read | Documents from listeners | Reads | Listeners | React ms | Longest task ms | Blocking ms | Elements | Memory MiB | Requests | Downloaded KiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | 482 | 462 | 33 | 5 | 219 | 111 | 61 | 2670 | 16.07 | 91 | 0 |
| reservations | 822 | 452 | 334 | 5 | 150 | 359 | 336 | 614 | 16.51 | 108 | 0 |
| schedule | 822 | 452 | 335 | 6 | 486 | 416 | 630 | 2072 | 20.1 | 111 | 0 |
| events | 73 | 54 | 20 | 3 | 104 | 99 | 49 | 154 | 10.55 | 89 | 0 |
| staff | 126 | 53 | 21 | 2 | 50.1 | 0 | 0 | 584 | 12.21 | 91 | 0 |

## Errors and timeouts

- `database XL whole guest book: FirestoreServiceError: Failed to get guests for organization owner-3aa9724d-7b31-42c5-88bb-639f316cb1a4: The database did not answer in time.`
- `desktop L analytics: page.evaluate: Error: Timeout: not reached [{"css":"h6","text":"Team Performance"},{"css":".MuiChartsSurface-root"}]`
- `mobile L analytics: page.evaluate: Error: Timeout: not reached [{"css":"h6","text":"Team Performance"},{"css":".MuiChartsSurface-root"}]`
- `desktop XL analytics: page.evaluate: Error: Timeout: not reached [{"css":"h6","text":"Team Performance"},{"css":".MuiChartsSurface-root"}]`
- `mobile XL reservations: page.evaluate: Error: Timeout: not reached [{"css":"[data-testid=reservation-card]","text":"Smith\\d"}]`
- `mobile XL schedule: page.evaluate: Error: Timeout: not reached [{"settled":true},{"css":"[aria-label=\"Reservations of the day\"] button","text":"Smith\\d"}]`
- `mobile XL analytics: page.evaluate: Error: Timeout: not reached [{"css":"h6","text":"Team Performance"},{"css":".MuiChartsSurface-root"}]`
- `15 people: book the same table: FirebaseError: [code=permission-denied]: 7 PERMISSION_DENIED: false for 'create' @ L37, false for 'create' @ L869`
- `15 people: book the same table: FirebaseError: [code=permission-denied]: 7 PERMISSION_DENIED: false for 'update' @ L37, false for 'update' @ L849`
- `50 people: book the same table: FirebaseError: [code=permission-denied]: 7 PERMISSION_DENIED: false for 'create' @ L37, false for 'create' @ L869`
- `80 people: book the same table: FirebaseError: [code=permission-denied]: 7 PERMISSION_DENIED: false for 'create' @ L37, false for 'create' @ L869`
- `80 people: book the same table: FirebaseError: [code=permission-denied]: 7 PERMISSION_DENIED: false for 'update' @ L37, false for 'update' @ L849`
- `mobile on an extreme evening, 1000 reservations and 8 changes a second: status tab: locator.click: Timeout 15000ms exceeded.`
- `mobile on an extreme evening, 1000 reservations and 8 changes a second: status tab: Already on the screen before the action`
- `mobile on an extreme evening, 1000 reservations and 8 changes a second: scroll the list: locator.boundingBox: Timeout 15000ms exceeded.`
- `one organization alone: analytics: page.evaluate: Error: Timeout: not reached [{"css":"h6","text":"Team Performance"},{"css":".MuiChartsSurface-root"}]`
- `one of 2000 organizations: analytics: page.evaluate: Error: Timeout: not reached [{"css":"h6","text":"Team Performance"},{"css":".MuiChartsSurface-root"}]`
