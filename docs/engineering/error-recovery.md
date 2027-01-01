# Error recovery

What people can do after a failure, and when doing it again is safe. The codes are in the [catalog](error-catalog.md).

## Three results

| Result | What it means | What people read |
|---|---|---|
| `failed` | Nothing was changed. The database refused it, or it was never sent | "The reservation wasn’t saved" |
| `unknown` | The change was sent, and no answer came back | "We couldn’t confirm that this was saved" |
| `partial` | One step worked and the next did not | "The deletion is incomplete", "Guest details weren’t saved" |

A read that takes too long is `failed`: reading changes nothing. A save that takes too long is `unknown`. Firestore keeps a plain write and
sends it when the connection returns, so "it failed" would be wrong.

## Is it safe to do it again?

| Work | Again by itself | Again by hand | Why |
|---|---|---|---|
| Load | Once | Yes | Changes nothing |
| Sign in | No | Yes | |
| Create a reservation | No | Only after "Check reservation" says that it is not there | It would book twice |
| Create an event, a venue, a role, a floor map | No | After a look at the list. Save stays locked after an unknown result | It would be there twice |
| Decline a request | No | Yes | Declined twice is the same. One that has become a customer is refused |
| Create an employee, approve a request | No | After a look at the list | Firebase refuses a second login with the same address, but the first try may have left one behind |
| Record a payment | No | Yes | Each payment carries an id of its own. Sent again, it takes the place of the first one, also when it was corrected |
| Change a password | No | Yes | The new password can be the right one already, and the message says to try it first |
| Change something | No | Yes | It ends in the same state |
| Save a floor | No | Yes | A new table keeps its id until its save is confirmed |
| Delete | No | Yes | What is gone stays gone. A deletion that stopped half way goes on |
| Send a support message | No | After 5 minutes | The rules allow one every 5 minutes |

## A new booking without an answer

```
Create → sent → the line breaks
  ├─ the app asks once whether the booking is there
  │    ├─ it is there      → "Reservation created."
  │    ├─ it is not there  → "The reservation wasn’t saved", and Create works again
  │    └─ no answer        → "We couldn’t confirm that this was saved"; Create is locked
  └─ "Check reservation" asks for this very booking by its id
       ├─ it is there      → the form closes as after any save
       ├─ it is not there  → "The reservation was not saved. You can save it now."
       └─ no answer        → "No answer. Check again"
```

The guest's details stay in the form all the time. Somebody who closes the form and opens it for the next guest starts with an empty one. The code is in `src/services/reservation-transactions.ts` and
`src/hooks/useUnconfirmedReservation.ts`.

## What is on screen meanwhile

- **After an unknown save** the app asks for everything again, because what it shows may be wrong either way.
- **Offline for 3 seconds**, or a refresh that got no answer: a notice says that the page may be out of date. What was loaded stays readable.
- **First load failed:** a page with Retry. Never an empty list, never zero, never a free table.
- **A page whose code did not arrive:** Reload leads to the address that was asked for.

## What is kept

| | Stays after a failure |
|---|---|
| A form | Everything that was typed. The dialog stays open |
| The floor editor | The draft, with undo |
| A deletion | The question stays open with the reason |
| After a reload | Only what was saved. The app says so before it offers Reload |
