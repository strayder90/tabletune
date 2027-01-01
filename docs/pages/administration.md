# Page: Administration

TableTune's own page: approve registration requests, decide how long each customer has access, write down who paid,
delete customers, and read support messages.

| Property | Value |
|---|---|
| **Who** | Role `super_admin` only (`AdministrationGuard`); owners are redirected to `/dashboard` |
| **Routes** | `/administration` (redirects to requests), `/administration/requests`, `/administration/requests/:requestId/approve`, `/administration/requests/:organizationId/plan`, `/administration/customers`, `/administration/customers/:customerId/details`, `/administration/support`, `/administration/support/:messageId/details` |
| **Module** | `src/modules/administration/` |

`super_admin` is sent here after login (`VenueAccessGate`) and its navigation drawer lists only Requests, Customers and Support.
On a phone these three stand with **Menu** in the bar at the bottom (`BottomBar`, with a home icon for Requests) in place of
the tabs, and the title names the open page.

The account has no organization or venue and is made by hand in Firebase: an Auth user plus `users/{uid}` with role
`super_admin`.

## Requests

Pending `registrationRequests` (from the website form), oldest first, and plan requests of existing customers,
which owners send from [Pricing](settings-billing.md) or from the locked page.

**Approve** asks for the organization name, the slug (unique, checked in the app) and the owner's email. Then
`approveRequest()`:

1. Creates the Auth login through Identity Toolkit with a random password nobody sees.
2. In one transaction writes `organizations/{ownerUid}`, `users/{ownerUid}` (`venue_owner`) and marks the request
   `approved`. If it fails, the login is deleted, but only after a read confirms that nothing was saved.
3. Has Firebase send the set-password email. If only this fails, the customer exists and the email can be sent again.

Approval opens an editable welcome-message draft with the approved email, subject and message. The banner reports
whether Firebase accepted the password email. **Copy text** copies the draft, and **Open in email** opens the admin's
email app with an encoded draft. The address and the subject have a copy button of their own, and the banner can be closed.
TableTune does not send this message, so only the admin knows that it went out: **Mark as sent** writes `welcomeSentAt`.
Opening or copying the draft does not count as sent.

Until then a reminder (`WelcomeReminder`) stays on top of **Requests** and **Customers**, with the three who have waited
longest and a **Write the email** button for each. The Customers tab shows how many there are. The list has a
**Welcome email** column: **Sent**, **Pending**, or a dash for whoever never needed it (`getWelcomeStatus()`). Cards show the
same as a pill. `needsWelcome()` decides: a trial that nobody has logged in to yet, not paused, without
`welcomeSentAt`. The first login ends the reminder too.
The X hides the reminder until the next reload; a customer who is approved after that still gets one.

The draft links to the public [welcome wizard](welcome.md) on staging and explains that the trial starts at first login.
**Send welcome message** is also offered in the customer menu before the trial has started and while the owner exists, until
the message is marked as sent. **Send password email again** stays.

An email that already has a login is refused, because whoever made that login knows its password. Delete the unused login
in Firebase under Authentication, then approve again. The page loads at most 100 open requests.

**Decline** marks the request `declined`; no account or message follows. A request that another admin has approved meanwhile stays approved.

**Chosen plans** shows what the owner wrote with their request. A click opens the details (`PlanRequestDetails`): the plan and
price, what they use now, the message, and the address for the payment details. **Answer** opens an email to that address,
**Activate** and **Decline** ask once more. The **Activate** window also has the billing
period, monthly or annual, beginning with the one they asked for. Activating or declining clears `requestedPlan` and
`planRequestedAt`. Declining sets `billingPeriod` back to the period of the last payment, or monthly without one. The address
and the message stay in the customer's details. A request sent without an address is answered at the owner's email.

**Deletion requests** lists owners who asked for the deletion of their organization on their [Account page](settings-account.md#delete-organization),
whoever asked first on top, with their reason. Nothing is deleted by itself: **Delete** opens the same window as
[Delete a customer](#delete-a-customer). **Delete from** is 24 hours after the request, because the owner was promised that long
to change their mind; the button itself works earlier. If they cancel while the window is open, it says so and can't delete any
more; `deleteOrganization()` checks that again in the step that pauses the organization, before anything is deleted. The customer's details show the request too.

The slug becomes the ending of the team's logins: with `retro`, the Staff page makes `maria@retro.org`
(see [Staff](staff.md), rule 6).

## Customers

One entry per organization record, with search and status filters. An organization without a record does not appear.

The page reads all organizations and requests, but owners and payments only for the 10 customers on screen and for the one in an open
window (`useCustomerAccounts()`). A search finds organizations at once; for the names and emails of owners it reads all owners the
first time (`useOwners()`). If that fails, a warning says that only organizations are found.

| State | Meaning (`getOrganizationAccess()`) |
|---|---|
| Trial | 30 free days; they begin when the owner opens the app for the first time |
| Ended | The trial end has passed; the app locks at the next 06:00, see [Lock](#lock) |
| Active | Has a plan, no end date |
| Paused | `pausedAt` is set; wins over the others |

**The start:** `useStartTrial()` in `OrganizationLockGuard` writes `trialStartedAt` once, only for the main owner
(`isMainOwner()`), and not while the organization is paused or on a plan. If it fails, the next visit tries again.
**The owner sees** the days left in the [sidebar](navigation-drawer.md), and in the last 7 days
(`TRIAL_WARNING_DAYS`) also a warning on the [Overview](dashboard.md). The team sees neither.

## Lock

An organization is locked after its trial and during a pause. Nothing is deleted, and it opens by itself: the record is
read live, so activating, extending or turning on reaches every device without a reload.

| | App (`getOrganizationLock()`) | Rules (`isOrgOpen()`) |
|---|---|---|
| Trial over | From the first 06:00 after the end, in the time zone of the selected venue | 26 hours after the last free day, because rules know no time zones |
| Paused | At once | At once |
| Owner never logged in | Closed until the first login starts the full trial, however late it is | The same, so nobody gets more days by holding back the start |
| No record, or one without `status: 'trial'` | Never locked, except by a pause | The same |

- **The main owner** sees the plans in place of the app (`OrganizationLockedPage`), or during a pause how to write to us. They
  can still open Pricing, Account and Support.
- **Everybody else**, a second owner included, sees "Ask the owner" and Log Out (`AccountOffScreen`).
- **The database** refuses every write of the team. Reading, the own profile and the request for a plan stay possible.
- If the organization can't be read, the app stays open: one failed read must not close a restaurant during service, and
  the rules still refuse writes.

A new write rule for a team needs `can()` or `isOrgOpen()`, and a line in
`scripts/rules-tests/organization-lock-rules.test.mjs`.

## Customer actions

Actions: **Activate plan**, **Extend trial** (adds days; an ended trial continues from today), **Pause** / **Turn on**,
**Decline plan**, **Send password email again** (only before the trial has started), **Mark as paid** (only with a plan, while Pending or Overdue)
and **Delete**.

The details window has the next steps and **Close** in its footer. With three steps a phone has no room for **Close**, so only the cross closes
it there. In the table the payment date stands below its status.

A saved change is confirmed by a banner that floats above the page (`NoticeSnackbar`), because the customer's details can
still be open. A change that fails keeps its window open and shows the reason there. After 20 seconds without an answer
from the database it counts as failed (`withTimeLimit`).

## Payments

A notebook for the admin, not a payment system: nothing is charged, and customers never see it. **Mark as paid** stores the
amount (the monthly or annual price of the plan, until somebody types another one), the exact time, 1 or 12 months, and a note.
The form begins with the period the customer is on.

| Status (`getPaymentStatus()`) | Meaning |
|---|---|
| Paid | The paid time goes on |
| Pending | On a plan, no payment yet |
| Overdue | The paid time is over. **Nothing is locked by it**; pause the customer to stop their access |
| — | No plan and no payment, or the payments could not be read |

- While the paid time goes on, **Mark as paid** is not offered.
- A payment dated before the end of the paid time continues from that end, so no day is lost. After a gap it begins with the payment
  (`getNextPaidUntil()`).
- The details list every payment. A wrong one can be removed, after a question.
- `payments/{organizationId}` holds all payments of one customer, so a customer costs one read. The same payment sent
  twice is stored once.
- If the payments can't be read, a warning says so and the rest of the page works.

## Delete a customer

**Delete** asks for the name of the organization. `deleteOrganization()` pauses the customer first, so that the team can't add
anything meanwhile, then deletes in this order (`deleteOrganizationWithContents` in `src/services/cascadeDelete.ts`):

1. Venues with their floors, tables, events and reservations
2. Guests, activity log and roles
3. The profiles of the team, except a `super_admin`
4. Support messages, which a paused owner can write until their profile is gone
5. The organization together with its registration request

The organization goes last: after a lost connection the customer is still listed, paused, and **Delete** can be repeated.

**What stays:** the payments, readable only in Firebase, and the **logins**. An app can't delete the login of somebody else.
Without a profile such a login leads to "Your account was removed". To use the email again, delete the login in Firebase under
Authentication.

## Support

Messages from the form under [Contact Support](support.md), live: new ones first, then the newest. The cards Problem, Question and
Idea count the new messages of each topic, and a click shows only that topic. The number on **Support** counts all of them.

The page stays small however many messages there are: it reads 20, and 20 more with **Load more**. The database counts the new
ones (`countNewSupportMessages()`), again whenever somebody writes. The list needs the `supportMessages` index in
`firestore.indexes.json`, so publish rules and indexes together.

**Search** finds the text, the sender, their login and address, the venue and the organization. The database can't search in a
text, so the page reads up to 500 messages (`SEARCHED`) while somebody searches, and says so when there are more.

**Answer** opens an email to the address the person left. **Mark as done** and **Open again** change the status, **Delete** asks
once more. Name, venue and address are what the sender claims; **Account**, **Role** and **Organization** are checked by the
rules, so go by those before changing anything for somebody. The tab reads on its own, so the other two still work if the
messages can't be loaded or the rules refuse them.

## Rules

Only an active `super_admin` (`isActive` is not `false`) reads all organizations, requests, support messages and payments, creates and deletes organizations, and
changes access. What an owner may
write is listed in [Permissions](permissions.md#organizations-and-account-creation).

## Files

- Page, panels and dialogs: `src/modules/administration/`
- Services: `src/services/registrationRequests.ts`, `organizations.ts`, `identityToolkit.ts`, `supportMessages.ts`, `payments.ts`,
  `cascadeDelete.ts`
- Hooks: `src/hooks/administration.hooks.ts`, `support.hooks.ts`
- Utils: `src/utils/organizationAccess.ts`, `teamLogin.ts`

## Tests

`src/modules/administration/__tests__/`, `src/services/__tests__/registrationRequests.test.ts`,
`src/services/__tests__/{cascadeDelete,payments}.emulator.test.ts`,
`src/utils/__tests__/{organizationAccess,teamLogin}.test.ts`, `OrganizationLockGuard.test.tsx`,
`OrganizationLockedPage.test.tsx`, `scripts/rules-tests/{organizations,organization-lock,support-messages}-rules.test.mjs`
(`npm run test:rules`), `e2e/administration.spec.ts`, `e2e/trial.spec.ts` and `e2e/support.spec.ts`.

## Before the first release

Rules and app belong together. A production deployment publishes both. **A staging deployment publishes no rules**, so the
page can't read anything there until the rules are published by hand, and those then count for production too: both share
one Firebase project. First, in the Firebase console:

1. **Your admin login.** Authentication → Add user. Then in Firestore add the document `users/{UID of that user}` with
   `uid` (the same UID), `role: "super_admin"`, `isActive: true`, `email`, `firstName` and `lastName`. Log in only after
   that. Never delete this account.
2. **Every owner has a `users` document** with `role: "venue_owner"` and `organizationId`. The app no longer makes a
   missing one, so an owner without it can't get in. Compare `ownerId` of all `venues` with the documents in `users`.
3. **Team logins:** try "Add user" with an address that ends in `.org.invalid`, and delete it again. New team members get
   such a login, and only the emulator has been checked.
4. **Existing customers** without an `organizations` document keep working and never lock. They don't appear under
   Customers.
