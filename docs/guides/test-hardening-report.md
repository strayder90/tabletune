# Test hardening report

What the tests of TableTune prove since 1 January 2027, what they found, and what is still open. Commit `db0b2d3a` is the starting
point. How to run everything: [Test commands](test-commands.md). What to test: `.ai/rules/testing-rules.md`.

## A. Executive summary

- **Quality.** The app was already well tested. The weak spots were whole flows that only looked tested because their hooks or
  services were mocked, people who act at the same moment, and refusals by the database.
- **Work.** 870 Vitest tests and 19 browser tests were added (a few of the first belong to the
  floor work that was in progress at the same time). Every file now runs in a test, and no production code was changed
  for it.
  The database, the threshold, the exclusions and the rules are as they were.
- **Findings.** Five confirmed defects, described in [G](#g-application-bugs). None of them leaks data between customers.
- **Remaining risks.** The five defects, the smaller observations under them, and 4 browser scenarios out of 134 without a test.
- **Ready for production?** The tests found nothing that has to stop a release. Repair defects 1 and 4 first: both can mislead
  somebody during a busy evening.

## B. Coverage

Items covered out of all items, unit and emulator tests merged as in CI. These are counts, not averages of file percentages.

| Metric | Before | After | Improvement |
|---|---|---|---|
| Lines | 96.52% (12,562 of 13,015) | 99.53% (13,026 of 13,088) | +3.01 points |
| Statements | 95.22% (14,453 of 15,178) | 98.87% (15,084 of 15,256) | +3.65 points |
| Functions | 94.74% (4,687 of 4,947) | 99.17% (4,916 of 4,957) | +4.43 points |
| Branches | 91.83% (12,748 of 13,882) | 96.64% (13,502 of 13,972) | +4.80 points |

**Later:** with the repairs and the tests that came with them, lines are at 99.74% (13,362 of 13,397), statements at 99.29% (15,551 of 15,662),
functions at 99.63% (5,077 of 5,096) and branches at 98.04% (14,100 of 14,382). Most of what is left are safeguards that no click can reach.

## C. Files

"Brief" are the numbers the work was ordered with, "Measured" those of a fresh run on the same commit before the first change.
They differ because the brief was based on an older report. Its attached coverage list could not be found, so the fresh run was used.

| | Brief | Measured before | After |
|---|---|---|---|
| Files at 0% | 6 | 6 | 0 |
| Files below 90% of their lines | 55 | 54 | 0 |
| Files below 90% of their statements | 67 | 66 | 1 |
| Files below 90% of their functions | 77 | 76 | 3 |
| Files below 90% of their branches | 132 | 132 | 3 |
| Files below 90% in any metric | 171 | 170 | 6 |
| Lines without a test | 466 | 453 | 62 |
| Statements without a test | 738 | 725 | 172 |
| Functions without a test | 268 | 260 | 41 |
| Branches without a test | 1,156 | 1,134 | 470 |

## D. Test suites

| Suite | Before | After | Added |
|---|---|---|---|
| Unit (Vitest, no screen) | 2,133 | 2,399 | +266 |
| Component (Vitest, one screen or hook) | 3,714 | 4,011 | +297 |
| Integration (Vitest, the whole app at an address) | 47 | 339 | +292 |
| Services against the Firestore emulator | 101 | 116 | +15 |
| Firestore rules (suites) | 7 | 7 | none, read and found complete |
| Playwright on a computer | 127 | 143 | +16, 13 of them by this work |
| Playwright on a phone | 30 | 38 | +8, 6 of them by this work |

"Integration" are the suites that open the real app at an address, with only Firebase replaced (`*Workflow.test.tsx`). The rules
suites were read and were left unchanged; what was missing, people who act at the same moment, is in
`src/services/__tests__/colleagues.emulator.test.ts`.

## E. Reliability

| | Before | After |
|---|---|---|
| React `act` warnings | 82 (75 in the brief) | 0 |
| Time of the whole Vitest suite | 79 s | 84 s for 870 tests more |
| Time of the emulator suite | 20 s | 25 s |

- The warnings came from tests that ended while React Hook Form, a query or a closing menu was still at work. They now wait for it.
  Nothing is silenced.
- **Still printed:** MUI about select values that a mocked list does not have, Konva tags (`<layer>`, `<shape>`) in tests that draw
  the canvas as plain HTML, the line that `ErrorState` itself logs in development, and the notices that `useReservationsPage` and
  the venue list print on purpose. `DebugRoleSelect.test.tsx` looks like a leftover of an old investigation; it was not deleted.
- **Repeats:** the three new browser specs ran three times each, 57 of 57 passed. The full browser suite ran once at the end: 180 of 181 passed.
- **Found by an intermittent failure:** "fingers that zoom or move the floor …" in `phone.spec.ts` failed once in the full run and in 22 of
  270 repeats under heavy load. The recorded touches showed defect 5: the clock of this computer (WSL) was set back by more than a
  second about once a minute. On a computer with a steady clock the test does not fail. It was left as it is, without a retry.
- **One more intermittent failure:** in one of about 60 runs of "two hosts cannot give the same table away" a host read "Failed to create
  guest: ALREADY_EXISTS: …". Firestore had sent the same new guest twice after a broken line. 72 more runs did not repeat it. The
  booking rules held; the unsuitable message is a topic for the error handling work.

## F. Browser journeys

An inventory was made first: 134 scenarios in 26 journeys. 130 of them (97%) are shown by a browser test. This is
not line coverage. Every test has its own restaurant, real emulators, and checks what a person sees or what was saved.

| Journey | Scenarios shown by a browser test (spec) | Computer | Phone | Error path | Still there after a reload or in the database | Not covered |
|---|---|---|---|---|---|---|
| Login and logout | right password (`login`); wrong password is refused (`login`); logout, back button and saved links (`access`); login on a phone (`theme`); logout in another tab (`same-moment`); account turned off (`access, staff`) | yes | yes | yes | yes | – |
| Session persistence | reload keeps the login (`login`); a link opened while signed out (`access`); next person on a shared device (`access`); old saved login reads nothing (`login`); home screen start (`start`) | yes | yes | yes | yes | – |
| Separation of organizations | exact address of another customer (`tenants`); lists with the same names (`tenants`); event link of another customer (`availability`) | yes | n/a | yes | n/a | – |
| Changing the venue | guests, events and floors follow (`tenants`); only assigned venues (`tenants`); change while bookings load (`slow-start`) | yes | no | yes | yes | – |
| Making a reservation | on the floor and in the list (`booking`); wait list of an event (`event-bookings`); in the scheduler (`schedule`); until closing time (`reservations`); on a phone (`phone`); without a connection, saved once (`connection`); leaving the form without a connection (`connection`) | yes | yes | yes | yes | – |
| Changing a reservation | details are saved (`reservations`); a colleague changes the same one (`same-moment`); right taken away while the form is open (`same-moment`); given to another colleague (`reservations`); on a phone (`phone-management`) | yes | yes | yes | yes | – |
| Cancelling and deleting | deleted, table free again (`reservations`); cancelled, table free at once (`instant-tables`); colleague deletes an open one (`same-moment`) | yes | no | partly | yes | message when deleting from the list is refused |
| No double booking | two hosts, same table (`booking`); both press Create at once (`same-moment`); restaurant against event (`event-bookings`); refused, then free for the next try (`instant-tables`); message visible on a phone (`phone`) | yes | yes | yes | yes | – |
| Guests | corrected name reaches every booking (`live`); found by phone number (`same-moment`); found on the overview (`phone`) | yes | yes | n/a | yes | same number written in two ways |
| Scheduler | days and totals (`schedule`); moving to another table and time (`schedule`); who needs a table (`schedule`); short event (`schedule`); colleague sees the move at once (`instant-tables`); list on a phone (`phone-management`); reservation to table and back on a phone (`phone-management`) | yes | yes | no | yes | a refused move goes back |
| Floor editor and saved floors | move and add tables (`floor-editor`); leave with unsaved changes (`floor-changes`); discard (`floor-changes`); delete and undo (`floor-changes`); booked table stays (`floor-changes`); save without a connection (`floor-changes`); file to new floor (`floor-editor, floors`); activate and copy (`floors, phone-management`); floor of an event stays (`floors`); font color of an area (`floor-editor`) | yes | partly | yes | yes | – |
| Giving tables | from the list (`instant-tables`); several in a row (`instant-tables`); from a wait list (`event-bookings`); too small a table (`reservations`); table left and used again (`reservations`); late guests (`reservations`); check in and leave (`instant-tables, booking`); on a phone (`phone`) | yes | yes | yes | yes | – |
| Events | make (`events`); rename (`phone-management`); delete with its bookings (`events`); draft stays hidden (`events`); tabs and search (`events`); table added later (`events`); called off (`events, same-moment`); announced while the dashboard is open (`availability`) | yes | yes | n/a | yes | – |
| Live changes of colleagues | booking (`live`); floor (`live`); guest name (`live`); quicker colleague wins (`instant-tables`); event called off (`same-moment`) | yes | yes | yes | n/a | – |
| Roles and permissions | each built-in role (`roles`); read only (`roles`); new role (`roles`); permission taken away (`roles`); manager and events (`events`); manager and venues (`venues`) | yes | no | yes | yes | – |
| Team | add and log in (`staff`); address already taken (`staff`); off and on (`staff, phone-management`); deleted (`staff`); filters (`staff`); owner is protected (`staff`) | yes | yes | yes | yes | – |
| Dashboard and free tables | no floor while tonight is unknown (`availability`); nothing free without bookings (`availability`); access to events taken away (`availability`); old events stay out (`availability`) | yes | yes | yes | n/a | – |
| Reports | event bookings and filters (`analytics`); a whole year (`analytics`); filters on a phone (`phone-management`) | yes | yes | no | n/a | Retry when the report fails |
| Payments and administration | activate, pause, turn on (`administration`); payment and correction (`administration`); delete a customer (`administration`); trial and plans (`trial`); support message and answer (`support`); menu on a phone (`administration`) | yes | yes | yes | yes | – |
| Sign-up requests | approve (`administration`); decline and cancel (`administration`); login without approval (`administration`); first setup (`onboarding`) | yes | yes | yes | yes | – |
| Venues | add, and a name that is not allowed (`venues`); no day-to-day service (`venues`); delete with everything in it (`venues`) | yes | no | yes | yes | – |
| Own settings | name (`settings`); password (`settings`); preferences (`settings`); plans (`settings`) | yes | no | yes | yes | – |
| Light and dark theme | switch, reload and logout (`theme`); logo (`login`); loader before the app (`start`) | yes | yes | n/a | yes | – |
| Slow network | tapping on while loading (`slow-start`); first visit over slow 4G (`slow-start`); code waits for bookings (`slow-start`); logout while loading (`slow-start`) | yes | yes | yes | n/a | – |
| No connection and recovery | a list says so and comes back (`connection`); code of a page missing (`connection`); start without a connection (`slow-start`); floor save (`floor-changes`) | yes | no | yes | yes | – |
| Moving around on a phone | bar at the bottom (`phone`); narrowest phone (`phone`); zoom and pan (`phone`); filters (`phone`); back button closes a form (`phone-management`) | n/a | yes | n/a | n/a | – |

## G. Application bugs

Confirmed on the unchanged app. Each has a test named `KNOWN DEFECT: …` that describes the right behaviour and is marked as
expected to fail, so nobody mistakes the defect for the intention.

**Later:** all five are repaired, and their tests are normal tests now: 1 and 2 with the [error handling](../engineering/error-handling.md), 3 to 5
right after it.

### 1. A refused deletion looks like a success (medium, repaired)

- **Where:** deleting a booking from the list of reservations.
- **Reproduce:** open the delete dialog, lose the right to delete or the connection, and confirm. The dialog closes without a word
  and the booking is still there.
- **Cause:** `handleConfirmDelete` in `ReservationsPage.tsx` closes the dialog at once and has no `onError`.
- **Test:** `src/modules/reservations/__tests__/reservationsWorkflow.test.tsx`
- **Smallest repair:** keep the dialog open until the answer, and show the error in it.
- **Security and speed:** none. The rules did their work.

### 2. An approved sign-up can become declined (low, repaired)

- **Where:** Administration, two administrators with the same request.
- **Reproduce:** one approves while the other declines. The customer exists, but the request says "declined".
- **Cause:** `declineRequest` in `services/registrationRequests.ts` writes without looking at the status, and the rule allows it.
- **Test:** `src/services/__tests__/colleagues.emulator.test.ts`
- **Smallest repair:** a transaction that only changes a request that is still pending.
- **Security and speed:** no access is gained. One more read for each decline.

### 3. Two floors in use at once (low, repaired)

- **Where:** two people who each put another floor in use at the same moment.
- **Reproduce:** press Activate on two floors of one venue on two devices. Both stay marked as in use.
- **Cause:** `setActiveFloorMap` in `services/floorMaps.ts` reads the active floors before its batch, not inside it.
- **Test:** `src/services/__tests__/colleagues.emulator.test.ts`
- **Smallest repair:** a transaction that reads and changes the floors together.
- **Security and speed:** none. The reads are the same.

### 4. Saving a booking undoes a change of a colleague (medium, repaired)

- **Where:** the edit form of a booking, and the editor of the scheduler.
- **Reproduce:** open a booking on two devices. One changes the number of guests from 2 to 4, the other only writes a note and
  saves. The booking is back at 2 guests.
- **Cause:** the form sends every field, also those nobody touched (`updateData` in `ReservationFormDialog.tsx`).
- **Test:** `e2e/same-moment.spec.ts`
- **Smallest repair:** send only the fields that were changed.
- **Repaired like this:** only changed fields are saved, and the form asks when both changed the same one, see
  [Two people change one booking](../pages/reservations.md#two-people-change-one-booking).
- **Security and speed:** none.

### 5. A corrected clock turns a tap into a double tap (low, repaired)

- **Where:** every floor map on a touch screen.
- **Reproduce:** tap an empty place, let the phone set its clock back by a second, and tap the same place again. The floor jumps
  closer, and the next tap misses the table.
- **Cause:** `FloorCanvas.tsx` measures the time between two taps with `Date.now()`, which can go backwards.
- **Test:** `src/modules/floorEditor/__tests__/components/FloorCanvas.test.tsx`
- **Smallest repair:** use `event.timeStamp`, which only goes forwards. One line.
- **Security and speed:** none.

### Smaller observations, not repaired

| Observation | Consequence |
|---|---|
| A guest is recognized only by the identical phone number | "+43 660 …" and "+43660…" make two guests. Documented as "formatting is kept" |
| `deleteTable`, `deleteFloorMap` and `deleteRole` check first and delete afterwards | A booking or person added in between is missed. Documented for roles |
| The edit form of an event is not an address of its own | The back button of a phone leaves the page instead of closing the form |
| The page of an event says "may have been deleted" for every error | It also says so without a connection |
| An open link to a booking that the chosen tab hides | No dialog opens |
| `FloorEditorPage.tsx`, `RenameFloorMapDialog`, the menu of `TableCard.tsx` | Nothing leads there any more |

## H. Files at or below 90% in one metric

No file is below 90% of its lines, and none is without a test. Six files have one metric at or below 90%. Each comes down to a single
item in a small file.

| File | Metric | Not covered | Reason | Next step |
|---|---|---|---|---|
| `src/modules/app/components/AppBanner.tsx` | Branches 83.3% | line 30 | A list of styles for `sx`, which no caller passes | Nothing, or drop the option |
| `src/modules/app/components/FilterSheet.tsx` | Functions 50.0% | line 26 | An empty function that the swipeable drawer asks for and the phone never calls | Nothing |
| `src/modules/app/components/SearchInput.tsx` | Branches 87.5% | line 39 | The same: a list of styles for `sx` | Nothing, or drop the option |
| `src/modules/floorEditor/components/EditorCanvas.tsx` | Functions 85.7% | line 36 | An empty function for a pointer that the editor does not follow | Nothing |
| `src/modules/permissions/styles/PermissionsPage.styles.ts` | Statements 75.0%, Functions 50.0% | line 8 | `StatCardTile` is not used by anything | Delete it, it is on the list of known dead code |
| `src/session.ts` | Branches 50.0% | line 7 | Only runs while the development server replaces a file | Nothing. The line does not exist in a build |

`src/hooks/liveQuery.ts`, `src/hooks/showingSaved.ts`, `src/utils/operations.ts` and `src/services/floorMaps.ts` are above 90%. The branches left there
guard against states that the callers cannot produce.

## I. Commands and results

All of them ran on the final code. CI itself did not run, because nothing was pushed.

| Command | Result |
|---|---|
| `npm run typecheck:prod` | Passed |
| `npm run lint` | Passed, no warnings |
| `npx vitest --run (with coverage)` | 6,747 passed, 2 expected failures (defects 1 and 5), 116 skipped because they need the emulator and run there |
| `npm run test:rules` | 7 rules suites passed. Emulator: 114 passed, 2 expected failures (defects 2 and 3) |
| `npm run test:ci:merge` | Passed, the 90% limit is met |
| `npm run test:ci:scripts` | 40 passed |
| `npm run test:migrations` | Passed |
| `npm run test:e2e` | 181 tests in three groups: 180 passed, 1 failed because of defect 5. That test passed when the phone specs ran again (30 of 30). Defect 4 is an expected failure |
| `npm run build -- --manifest` | Passed, in a container without real configuration |
| `npm run check:download` | Passed: 341 KiB to start, 1,061 KiB in all. The whole app was over its limit of 850 KiB before |
| `npm run quality:dupes:ci` | Passed |
| `npm run quality:dead-code:ci` | Passed |
| `npm run docs:drift` | Passed |
| `npm run check:ai-setup` | Passed |
| `npm run check:changes` | Passed |

Not run: `perf:*`, because no production code was changed by this work, and everything that needs the live project.

## Documentation Status

> **Status:** Implemented
> **Scope covered:** The test hardening of 1 January 2027.
> **Verified against:** the merged coverage, the logs of the commands in section I, `e2e/`
> **Not covered / gaps:** Named in F, G and H.
