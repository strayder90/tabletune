# Error catalog

What each code means for support. What people read comes from `src/utils/errors/catalog.ts`; `npm run docs:drift` fails when a code is
missing here or its words differ. How the parts work together: [Error handling](error-handling.md).

**When somebody reports an error**

1. Ask for the text of "Copy details". If it can't be copied, the code, the reference and the time are enough.
2. Find the code below. The line "Operation" says what was pressed, and "Result" whether something may have been changed.
3. The reference (such as `7KQ2-M9XA`) names this one occurrence. It is not stored anywhere: it only tells two reports apart, and ties a
   screenshot to a copied text.
4. Never ask for passwords, and never tell a caller whether an email address has an account.

"Retry by itself" means that the app asks again without anybody pressing a button. A save is never repeated by itself. The details
of a code never hold names, phone numbers, email addresses, ids, links or the words of Firebase.

| Code | Category | Title |
|---|---|---|
| [TT-APP-001](#tt-app-001) | application | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-APP-002](#tt-app-002) | application | This page could not be opened |
| [TT-APP-003](#tt-app-003) | application | This page stopped working |
| [TT-NET-001](#tt-net-001) | connection | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-NET-002](#tt-net-002) | connection | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-NET-003](#tt-net-003) | connection | We couldn’t confirm that this was saved |
| [TT-DB-001](#tt-db-001) | database | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-DB-002](#tt-db-002) | database | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-DB-003](#tt-db-003) | missing data | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-DB-004](#tt-db-004) | database | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-DB-005](#tt-db-005) | database | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-PERM-001](#tt-perm-001) | permission | You don’t have access |
| [TT-PERM-002](#tt-perm-002) | permission | This role is still in use |
| [TT-AUTH-001](#tt-auth-001) | authentication | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-AUTH-002](#tt-auth-002) | authentication | Please sign in again |
| [TT-AUTH-003](#tt-auth-003) | authentication | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-AUTH-004](#tt-auth-004) | authentication | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-AUTH-005](#tt-auth-005) | authentication | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-AUTH-006](#tt-auth-006) | authentication | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-RES-001](#tt-res-001) | conflict | Table already reserved |
| [TT-RES-002](#tt-res-002) | validation | This table is too small |
| [TT-RES-003](#tt-res-003) | conflict | Reservation no longer available |
| [TT-RES-004](#tt-res-004) | validation | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-RES-005](#tt-res-005) | validation | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-RES-006](#tt-res-006) | conflict | A colleague changed this too |
| [TT-GST-001](#tt-gst-001) | database | Guest details weren’t saved |
| [TT-TBL-001](#tt-tbl-001) | conflict | This table has reservations |
| [TT-TBL-002](#tt-tbl-002) | validation | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-FLR-001](#tt-flr-001) | conflict | This floor map is still in use |
| [TT-FLR-002](#tt-flr-002) | conflict | This floor map has reservations |
| [TT-FLR-003](#tt-flr-003) | limit | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-FLR-004](#tt-flr-004) | validation | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-FLR-005](#tt-flr-005) | conflict | This floor has changed |
| [TT-FLR-006](#tt-flr-006) | application | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-EVT-001](#tt-evt-001) | missing data | Event not available |
| [TT-ORG-001](#tt-org-001) | conflict | This ending is taken |
| [TT-ORG-002](#tt-org-002) | conflict | Already answered |
| [TT-USR-001](#tt-usr-001) | conflict | This email is already in use |
| [TT-USR-002](#tt-usr-002) | validation | What wasn’t done, such as “The reservation wasn’t saved” |
| [TT-DEL-001](#tt-del-001) | deletion | The deletion is incomplete |
| [TT-SUP-001](#tt-sup-001) | limit | What wasn’t done, such as “The reservation wasn’t saved” |

## The app itself

### TT-APP-001

> **What wasn’t done, such as “The reservation wasn’t saved”.** TableTune couldn’t complete this action. If the problem continues, share the error details with support.

- **Category:** application. **Typical operation:** Any.
- **Likely causes:** A defect of the app, or a code of Firebase that is not in `CODES` yet.
- **What people do:** Try once more, then send the details.
- **Retry by itself:** Once, for reads only. **Retry by hand:** Yes, unless the details say "Not confirmed". **May have been saved all the same:** No.
- **What support looks at:** The line "Operation" says what was pressed. Repeat it with the same role. If "Cause" is `unknown`, find the new code and add it to `CODES`.
- **Code:** `src/utils/errors/appError.ts`. **Tests:** `appError.test.ts`.

### TT-APP-002

> **This page could not be opened.** A part of the app could not be downloaded. Check your connection and reload the page. Changes that were not saved yet may be lost.

- **Category:** application. **Typical operation:** Open page.
- **Likely causes:** The line broke while a page was downloaded, or a new version was published meanwhile.
- **What people do:** Reload the page.
- **Retry by itself:** No. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** Whether many people report it at once: then look at the last deploy.
- **Code:** `src/utils/preloadable.tsx`, `src/modules/app/components/AppErrorBoundary.tsx`. **Tests:** `AppErrorBoundary.test.tsx`, `e2e/connection.spec.ts`.

### TT-APP-003

> **This page stopped working.** Reload the page to continue. Changes that were not saved yet may be lost.

- **Category:** application. **Typical operation:** Open page.
- **Likely causes:** A component threw while it was drawn.
- **What people do:** Reload the page.
- **Retry by itself:** No. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** Open the same page with the same role and device. The stack is in the console of the browser, never in the details.
- **Code:** `src/modules/app/components/AppErrorBoundary.tsx`. **Tests:** `AppErrorBoundary.test.tsx`.

## Connection

### TT-NET-001

> **What wasn’t done, such as “The reservation wasn’t saved”.** TableTune can’t reach the server. Check your internet connection and try again.

- **Category:** connection. **Typical operation:** Any read, login.
- **Likely causes:** No internet, a firewall, or Firebase cannot be reached.
- **What people do:** Check the connection, press Retry.
- **Retry by itself:** Once, for reads only. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** The line "Connection". If it says Online for many people at once, look at the status page of Firebase.
- **Code:** `src/services/errors.ts` (`isConnectionError`). **Tests:** `appError.test.ts`, `e2e/connection.spec.ts`, `e2e/errors.spec.ts`.

### TT-NET-002

> **What wasn’t done, such as “The reservation wasn’t saved”.** The server is taking too long to answer. Check your internet connection and try again.

- **Category:** connection. **Typical operation:** Any read.
- **Likely causes:** A connection that is open but silent: weak Wi-Fi, a captive portal.
- **What people do:** Check the connection, press Retry.
- **Retry by itself:** No. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** The network of the venue. The app waits 20 seconds (`READ_TIMEOUT_MS`).
- **Code:** `src/services/timedReads.ts`. **Tests:** `timedReads.test.ts`, `appError.test.ts`.

### TT-NET-003

> **We couldn’t confirm that this was saved.** The connection was interrupted while saving. Your change may already have been saved.

- **Category:** connection. **Typical operation:** Any save or deletion.
- **Likely causes:** The line broke after the change was sent.
- **What people do:** For something new: press "Check reservation" or look for it in the list. Everything else can be saved again.
- **Retry by itself:** No. **Retry by hand:** Something new: only after the check. Changes and deletions: yes. **May have been saved all the same:** Yes.
- **What support looks at:** Whether the entry is there. The reference and the time narrow it down.
- **Code:** `src/services/timedReads.ts` (`confirmWrite`), `src/services/reservation-transactions.ts`, `src/hooks/useUnconfirmedReservation.ts`. **Tests:** `timedReads.test.ts`, `useUnconfirmedReservation.test.ts`, `reservation-transactions.emulator.test.ts`, `e2e/errors.spec.ts`.

## Database

### TT-DB-001

> **What wasn’t done, such as “The reservation wasn’t saved”.** The server could not complete this. Try again in a moment.

- **Category:** database. **Typical operation:** Any.
- **Likely causes:** A short failure of Firestore, or two people saving the same thing.
- **What people do:** Try again in a moment.
- **Retry by itself:** Once, for reads only. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** The status page of Firebase, and whether it always happens for the same entry.
- **Code:** `src/utils/errors/appError.ts`. **Tests:** `appError.test.ts`.

### TT-DB-002

> **What wasn’t done, such as “The reservation wasn’t saved”.** The server is busy at the moment. Wait a little and try again.

- **Category:** database. **Typical operation:** Any.
- **Likely causes:** The daily limit of Firestore, or too many requests.
- **What people do:** Wait, then try again.
- **Retry by itself:** Once, for reads only. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** The usage page of the Firebase project.
- **Code:** `src/utils/errors/appError.ts`. **Tests:** `appError.test.ts`.

### TT-DB-003

> **What wasn’t done, such as “The reservation wasn’t saved”.** This entry no longer exists. Somebody may have deleted it. Refresh to see what is there now.

- **Category:** missing data. **Typical operation:** Save, delete.
- **Likely causes:** A colleague has deleted the entry.
- **What people do:** Refresh and look again.
- **Retry by itself:** Once, for reads only. **Retry by hand:** No use: it is gone. **May have been saved all the same:** No.
- **What support looks at:** Recent activity: who deleted it.
- **Code:** `src/utils/errors/appError.ts` (`MISSING`). **Tests:** `appError.test.ts`.

### TT-DB-004

> **What wasn’t done, such as “The reservation wasn’t saved”.** This list is still being prepared on the server. Try again in a few minutes.

- **Category:** database. **Typical operation:** Load a list.
- **Likely causes:** A composite index is missing or still being built.
- **What people do:** Try again in a few minutes.
- **Retry by itself:** Once, for reads only. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** Run the same filter locally: the link in the console names the index. Add it to `firestore.indexes.json`. People never see the link.
- **Code:** `src/services/errors.ts` (`missing-index`). **Tests:** `errors.test.ts`, `ErrorState.test.tsx`.

### TT-DB-005

> **What wasn’t done, such as “The reservation wasn’t saved”.** The server did not accept this request. Try again. If the problem continues, share the error details with support.

- **Category:** database. **Typical operation:** Any.
- **Likely causes:** Firestore did not accept the data or the question. Usually a defect.
- **What people do:** Try once more, then send the details.
- **Retry by itself:** Once, for reads only. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** Repeat it locally with the same operation.
- **Code:** `src/utils/errors/appError.ts`. **Tests:** `appError.test.ts`, `e2e/errors.spec.ts`.

## Permissions

### TT-PERM-001

> **You don’t have access.** Your current permissions don’t allow this. Contact your manager if you need access.

- **Category:** permission. **Typical operation:** Any.
- **Likely causes:** A role without this right, a venue of somebody else, a locked organization, an account that was turned off.
- **What people do:** Ask the manager.
- **Retry by itself:** Once, for reads only. **Retry by hand:** No use until the rights change. **May have been saved all the same:** No.
- **What support looks at:** The role and the venues of the person, then whether the trial has ended or the organization is paused.
- **Code:** `src/services/errors.ts` (`isPermissionDeniedError`), `.config/firebase/firestore.rules`. **Tests:** `GlobalErrorModal.test.tsx`, `e2e/errors.spec.ts`, `e2e/same-moment.spec.ts`.

### TT-PERM-002

> **This role is still in use.** People still have this role. Give them another one first.

- **Category:** permission. **Typical operation:** Delete role.
- **Likely causes:** People still have the role.
- **What people do:** Give them another role first.
- **Retry by itself:** No. **Retry by hand:** After that. **May have been saved all the same:** No.
- **What support looks at:** Who has the role, also people who are turned off.
- **Code:** `src/services/roles.ts`. **Tests:** `roles.test.ts`.

## Login

### TT-AUTH-001

> **What wasn’t done, such as “The reservation wasn’t saved”.** Invalid email or password. Please try again.

- **Category:** authentication. **Typical operation:** Sign in, confirm password.
- **Likely causes:** A wrong password, or an address without an account. The app never says which.
- **What people do:** Type it again, or ask for a new password.
- **Retry by itself:** No. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** Whether the address is written as in Staff. Do not tell a caller whether an account exists.
- **Code:** `src/modules/authorization/services/authService.ts`. **Tests:** `authService.test.ts`, `appError.test.ts`, `e2e/errors.spec.ts`.

### TT-AUTH-002

> **Please sign in again.** Your session has expired. Sign in again to continue.

- **Category:** authentication. **Typical operation:** Any.
- **Likely causes:** The session ended, for example after a new password on another device.
- **What people do:** Sign in again.
- **Retry by itself:** No. **Retry by hand:** After signing in. **May have been saved all the same:** No.
- **What support looks at:** Whether the password was changed or the account turned off.
- **Code:** `src/modules/authorization/services/authService.ts`. **Tests:** `appError.test.ts`.

### TT-AUTH-003

> **What wasn’t done, such as “The reservation wasn’t saved”.** Too many attempts. Please wait a moment and try again.

- **Category:** authentication. **Typical operation:** Sign in.
- **Likely causes:** Firebase blocks a device after many wrong passwords.
- **What people do:** Wait a few minutes.
- **Retry by itself:** No. **Retry by hand:** Later. **May have been saved all the same:** No.
- **What support looks at:** Whether somebody tries passwords of others.
- **Code:** `src/modules/authorization/services/authService.ts`. **Tests:** `appError.test.ts`.

### TT-AUTH-004

> **What wasn’t done, such as “The reservation wasn’t saved”.** This account has been disabled. Contact your administrator.

- **Category:** authentication. **Typical operation:** Sign in.
- **Likely causes:** The login was disabled.
- **What people do:** Ask the administrator.
- **Retry by itself:** No. **Retry by hand:** No. **May have been saved all the same:** No.
- **What support looks at:** The state of the login in Firebase.
- **Code:** `src/modules/authorization/services/authService.ts`. **Tests:** `appError.test.ts`.

### TT-AUTH-005

> **What wasn’t done, such as “The reservation wasn’t saved”.** The password is too weak. Use at least 8 characters.

- **Category:** authentication. **Typical operation:** Change password, create employee.
- **Likely causes:** Fewer than 8 characters.
- **What people do:** Choose a longer password.
- **Retry by itself:** No. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** Nothing.
- **Code:** `src/services/identityToolkit.ts`. **Tests:** `appError.test.ts`.

### TT-AUTH-006

> **What wasn’t done, such as “The reservation wasn’t saved”.** The server could not check this login. Try again in a moment.

- **Category:** authentication. **Typical operation:** Sign in.
- **Likely causes:** Firebase answered with a code that the app does not know.
- **What people do:** Try again in a moment.
- **Retry by itself:** No. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** The sign-in settings of the Firebase project.
- **Code:** `src/services/identityToolkit.ts`. **Tests:** `appError.test.ts`.

## Reservations

### TT-RES-001

> **Table already reserved.** Another reservation is using this table during the selected time. Choose another table or change the reservation time.

- **Category:** conflict. **Typical operation:** Create, change or move a reservation.
- **Likely causes:** Another booking has the table in these hours. Restaurant and event bookings block the same tables.
- **What people do:** Choose another table or time. What was typed stays in the form.
- **Retry by itself:** No. **Retry by hand:** With another table or time. **May have been saved all the same:** No.
- **What support looks at:** The bookings of the table on that work day, in the time zone of the venue. Guests without a check-in lose their table after 1 hour.
- **Code:** `src/services/reservation-transactions.ts`. **Tests:** `reservation-transactions.test.ts`, `ErrorBanner.test.tsx`, `e2e/errors.spec.ts`, `e2e/same-moment.spec.ts`.

### TT-RES-002

> **This table is too small.** The selected table can’t accommodate this number of guests. Choose a larger table or adjust the guest count.

- **Category:** validation. **Typical operation:** Create, change or move a reservation.
- **Likely causes:** More guests than seats.
- **What people do:** Choose a larger table or fewer guests.
- **Retry by itself:** No. **Retry by hand:** After that. **May have been saved all the same:** No.
- **What support looks at:** The seats of the table in the floor editor.
- **Code:** `src/services/reservation-transactions.ts`. **Tests:** `appError.test.ts`, `e2e/reservations.spec.ts`.

### TT-RES-003

> **Reservation no longer available.** Somebody else has changed, moved or deleted this reservation. Look at the list to see the latest reservations.

- **Category:** conflict. **Typical operation:** Check in, free or move.
- **Likely causes:** A colleague was quicker.
- **What people do:** Look at the list again.
- **Retry by itself:** No. **Retry by hand:** No use. **May have been saved all the same:** No.
- **What support looks at:** Recent activity.
- **Code:** `src/services/reservation-transactions.ts`. **Tests:** `appError.test.ts`.

### TT-RES-004

> **What wasn’t done, such as “The reservation wasn’t saved”.** Check the date, the time and the number of guests.

- **Category:** validation. **Typical operation:** Create or change a reservation.
- **Likely causes:** A date, a time or a number of guests that cannot be.
- **What people do:** Correct the form.
- **Retry by itself:** No. **Retry by hand:** After that. **May have been saved all the same:** No.
- **What support looks at:** The opening hours and the time zone of the venue.
- **Code:** `src/services/reservation-transactions.ts`. **Tests:** `appError.test.ts`.

### TT-RES-005

> **What wasn’t done, such as “The reservation wasn’t saved”.** The reservation doesn’t fit the chosen venue, event or table. Close this form and open it again.

- **Category:** validation. **Typical operation:** Create or change a reservation.
- **Likely causes:** The venue, event or table of the form no longer belong together.
- **What people do:** Close the form and open it again.
- **Retry by itself:** No. **Retry by hand:** With a new form. **May have been saved all the same:** No.
- **What support looks at:** Whether the table or the event was deleted while the form was open.
- **Code:** `src/services/reservation-transactions.ts`. **Tests:** `appError.test.ts`.

### TT-RES-006

> **A colleague changed this too.** A colleague saved something else in the same place. Save again to use your version instead.

- **Category:** conflict. **Typical operation:** Change a reservation.
- **Likely causes:** Two people had the same booking or guest open and changed the same field. The message says what the colleague entered.
- **What people do:** Compare, then save again to use the own version, or close the form.
- **Retry by itself:** No. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** Recent activity: who else changed the booking.
- **Code:** `src/services/ownChanges.ts`. **Tests:** `savedBookings.test.ts`, `colleagueChanges.test.ts`, `e2e/same-moment.spec.ts`.

## Guests

### TT-GST-001

> **Guest details weren’t saved.** The reservation is saved, but the details of the guest were not. Save again to repeat only that.

- **Category:** database. **Typical operation:** Change a reservation.
- **Likely causes:** The booking was saved, the second step for the guest was not.
- **What people do:** Save again: only the guest is written.
- **Retry by itself:** No. **Retry by hand:** Yes. **May have been saved all the same:** No, but only a part is done.
- **What support looks at:** The entry of the guest.
- **Code:** `src/services/reservations.ts`. **Tests:** `appError.test.ts`.

## Tables

### TT-TBL-001

> **This table has reservations.** A table with reservations can’t be deleted.

- **Category:** conflict. **Typical operation:** Save floor.
- **Likely causes:** A deleted table has bookings.
- **What people do:** Undo the deletion, or move the bookings first.
- **Retry by itself:** No. **Retry by hand:** After that. **May have been saved all the same:** No.
- **What support looks at:** All bookings of the table, also old ones.
- **Code:** `src/modules/floorEditor/hooks/useFloorPersistence.ts`. **Tests:** `e2e/floor-changes.spec.ts`.

### TT-TBL-002

> **What wasn’t done, such as “The reservation wasn’t saved”.** Every table of a floor needs a name of its own.

- **Category:** validation. **Typical operation:** Save floor.
- **Likely causes:** Two tables have one name.
- **What people do:** Rename one.
- **Retry by itself:** No. **Retry by hand:** After that. **May have been saved all the same:** No.
- **What support looks at:** Nothing.
- **Code:** `src/modules/floorEditor/utils/floorPlanChanges.ts`. **Tests:** `floorPlanChanges.test.ts`.

## Floor maps

### TT-FLR-001

> **This floor map is still in use.** This floor map is linked to an event. Review the events before deleting it.

- **Category:** conflict. **Typical operation:** Delete floor.
- **Likely causes:** An event uses the floor map.
- **What people do:** Give the event another floor map.
- **Retry by itself:** No. **Retry by hand:** After that. **May have been saved all the same:** No.
- **What support looks at:** The events of the venue, also drafts.
- **Code:** `src/services/floorMaps.ts`. **Tests:** `appError.test.ts`.

### TT-FLR-002

> **This floor map has reservations.** A table of this floor map has a current or past reservation.

- **Category:** conflict. **Typical operation:** Delete floor.
- **Likely causes:** One of its tables has or had a booking.
- **What people do:** Keep the floor map, or stop using it.
- **Retry by itself:** No. **Retry by hand:** No. **May have been saved all the same:** No.
- **What support looks at:** The bookings of its tables.
- **Code:** `src/services/floorMaps.ts`. **Tests:** `floorMaps.test.ts`.

### TT-FLR-003

> **What wasn’t done, such as “The reservation wasn’t saved”.** This floor is too large to save at once.

- **Category:** limit. **Typical operation:** Save or import floor.
- **Likely causes:** More than 200 tables, 500 changes or about 900 kB.
- **What people do:** Save in smaller steps or remove objects.
- **Retry by itself:** No. **Retry by hand:** After that. **May have been saved all the same:** No.
- **What support looks at:** How many objects the floor has.
- **Code:** `src/services/floorPlanPersistence.ts`. **Tests:** `floorPlanPersistence.test.ts`.

### TT-FLR-004

> **What wasn’t done, such as “The reservation wasn’t saved”.** The file is damaged or is not a TableTune floor plan.

- **Category:** validation. **Typical operation:** Import floor.
- **Likely causes:** A damaged, edited or foreign file, or one of a newer version.
- **What people do:** Export the floor again.
- **Retry by itself:** No. **Retry by hand:** With another file. **May have been saved all the same:** No.
- **What support looks at:** The file itself.
- **Code:** `src/modules/floorEditor/utils/floorPlanFile.ts`. **Tests:** `floorPlanFile.test.ts`.

### TT-FLR-005

> **This floor has changed.** Somebody else has changed this floor. Discard your changes to load the latest floor.

- **Category:** conflict. **Typical operation:** Save floor.
- **Likely causes:** A colleague has removed a table of this floor.
- **What people do:** Discard, then repeat the changes.
- **Retry by itself:** No. **Retry by hand:** No. **May have been saved all the same:** No.
- **What support looks at:** Who else works in the editor.
- **Code:** `src/modules/floorEditor/hooks/useFloorPersistence.ts`. **Tests:** `useFloorPersistence.test.tsx`.

### TT-FLR-006

> **What wasn’t done, such as “The reservation wasn’t saved”.** The picture of the floor could not be made. Try again or use another format.

- **Category:** application. **Typical operation:** Export floor.
- **Likely causes:** The browser could not draw so large a picture.
- **What people do:** Choose another format.
- **Retry by itself:** No. **Retry by hand:** Yes. **May have been saved all the same:** No.
- **What support looks at:** The device and the size of the floor.
- **Code:** `src/modules/floorEditor/utils/floorImage.ts`. **Tests:** `floorImage.test.ts`.

## Events

### TT-EVT-001

> **Event not available.** This event no longer exists, or you can’t see it.

- **Category:** missing data. **Typical operation:** Load event.
- **Likely causes:** A deleted event, a draft, an old link or an event of somebody else. The app never says which.
- **What people do:** Go back to the events.
- **Retry by itself:** Once, for reads only. **Retry by hand:** No use. **May have been saved all the same:** No.
- **What support looks at:** Whether the event exists and is a draft.
- **Code:** `src/utils/errors/appError.ts` (`MISSING`). **Tests:** `appError.test.ts`, `e2e/tenants.spec.ts`.

## Customers of TableTune

### TT-ORG-001

> **This ending is taken.** Another customer already uses this ending. Choose another one.

- **Category:** conflict. **Typical operation:** Approve request.
- **Likely causes:** Another customer has the same ending of the logins.
- **What people do:** Choose another ending.
- **Retry by itself:** No. **Retry by hand:** After that. **May have been saved all the same:** No.
- **What support looks at:** Nothing.
- **Code:** `src/services/registrationRequests.ts`. **Tests:** `registrationRequests.test.ts`.

### TT-ORG-002

> **Already answered.** Somebody has already answered this request. Refresh to see what was decided.

- **Category:** conflict. **Typical operation:** Approve or decline request.
- **Likely causes:** Another admin has answered.
- **What people do:** Refresh.
- **Retry by itself:** No. **Retry by hand:** No. **May have been saved all the same:** No.
- **What support looks at:** The request itself.
- **Code:** `src/services/registrationRequests.ts`. **Tests:** `appError.test.ts`.

## People

### TT-USR-001

> **This email is already in use.** An account with this email already exists. Use another email.

- **Category:** conflict. **Typical operation:** Create employee, approve request.
- **Likely causes:** The address already has a login. After an interrupted attempt, the login can exist without a person.
- **What people do:** Use another address.
- **Retry by itself:** No. **Retry by hand:** With another address. **May have been saved all the same:** No.
- **What support looks at:** If nobody of that name is in Staff, the login in Firebase is a leftover and can be deleted there.
- **Code:** `src/services/users.ts`. **Tests:** `users.test.ts`.

### TT-USR-002

> **What wasn’t done, such as “The reservation wasn’t saved”.** The email address is not valid. Please check it and try again.

- **Category:** validation. **Typical operation:** Create employee.
- **Likely causes:** Not an email address.
- **What people do:** Correct the address.
- **Retry by itself:** No. **Retry by hand:** After that. **May have been saved all the same:** No.
- **What support looks at:** Nothing.
- **Code:** `src/services/identityToolkit.ts`. **Tests:** `appError.test.ts`.

## Deletions

### TT-DEL-001

> **The deletion is incomplete.** Only a part was deleted. Delete it again to remove the rest. If that doesn’t work, contact support.

- **Category:** deletion. **Typical operation:** Delete event, customer or venue.
- **Likely causes:** The deletion stopped half way. What is left can be found and deleted.
- **What people do:** Delete it again.
- **Retry by itself:** No. **Retry by hand:** Yes, it goes on where it stopped. **May have been saved all the same:** No, but only a part is done.
- **What support looks at:** Whether the second try worked.
- **Code:** `src/services/cascadeDelete.ts`. **Tests:** `cascadeDelete.test.ts`, `appError.test.ts`.

## Support

### TT-SUP-001

> **What wasn’t done, such as “The reservation wasn’t saved”.** You can send one message every 5 minutes, so please try again a little later. If it still fails, write to us by email.

- **Category:** limit. **Typical operation:** Send support message.
- **Likely causes:** One message every 5 minutes, or a locked organization.
- **What people do:** Wait, or write an email.
- **Retry by itself:** No. **Retry by hand:** After 5 minutes. **May have been saved all the same:** No.
- **What support looks at:** The time of the last message.
- **Code:** `src/services/supportMessages.ts`. **Tests:** `appError.test.ts`.
