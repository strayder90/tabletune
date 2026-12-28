# Page: Administration

TableTune's own page: approve registration requests, decide how long each customer has access, and read support messages.

| Property | Value |
|---|---|
| **Who** | Role `super_admin` only (`AdministrationGuard`); owners are redirected to `/dashboard` |
| **Routes** | `/administration` (redirects to requests), `/administration/requests`, `/administration/requests/:requestId/approve`, `/administration/customers`, `/administration/customers/:customerId/details`, `/administration/support`, `/administration/support/:messageId/details` |
| **Module** | `src/modules/administration/` |

`super_admin` is sent here after login (`VenueAccessGate`) and its navigation drawer lists only Requests, Customers and Support.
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

An email that already has a login is refused, because whoever made that login knows its password. Delete the unused login
in Firebase under Authentication, then approve again. The page loads at most 100 open requests.

**Decline** marks the request `declined`; no account or message follows.

The slug becomes the ending of the team's logins: with `retro`, the Staff page makes `maria@retro.org`
(see [Staff](staff.md), rule 6).

## Customers

One entry per organization record, with search and status filters. An organization without a record does not appear.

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
**Decline plan**, and **Send password email again** (only before the trial has started).

A saved change is confirmed by a banner that floats above the page (`NoticeSnackbar`), because the customer's details can
still be open. A change that fails keeps its window open and shows the reason there. After 20 seconds without an answer
from the database it counts as failed (`withTimeLimit`).

## Support

Messages from the form under [Contact Support](support.md), live, in one tab per topic: Problem, Question and Idea. In each, new
ones come first, then the newest. The number on a tab counts its new messages, and the one on **Support** counts all of them.

The page stays small however many messages there are: it reads 20 of the open topic, and 20 more with **Load more**. The
database counts the new ones (`countNewSupportMessages()`), again whenever somebody writes. The list needs the
`supportMessages` index in `firestore.indexes.json`, so publish rules and indexes together.

**Answer** opens an email to the address the person left. **Mark as done** and **Open again** change the status, **Delete** asks
once more. Name, venue and address are what the sender claims; **Account**, **Role** and **Organization** are checked by the
rules, so go by those before changing anything for somebody. The tab reads on its own, so the other two still work if the
messages can't be loaded or the rules refuse them.

## Rules

Only an active `super_admin` (`isActive` is not `false`) reads all organizations, requests and support messages, creates organizations, and changes access. What an owner may
write is listed in [Permissions](permissions.md#organizations-and-account-creation).

## Files

- Page, panels and dialogs: `src/modules/administration/`
- Services: `src/services/registrationRequests.ts`, `organizations.ts`, `identityToolkit.ts`, `supportMessages.ts`
- Hooks: `src/hooks/administration.hooks.ts`, `support.hooks.ts`
- Utils: `src/utils/organizationAccess.ts`, `teamLogin.ts`

## Tests

`src/modules/administration/__tests__/`, `src/services/__tests__/registrationRequests.test.ts`,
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
