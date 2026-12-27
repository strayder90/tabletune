# Page: Administration

TableTune's own page: approve registration requests and decide how long each customer has access.

| Property | Value |
|---|---|
| **Who** | Role `super_admin` only (`AdministrationGuard`); owners are redirected to `/dashboard` |
| **Routes** | `/administration` (redirects to requests), `/administration/requests`, `/administration/requests/:requestId/approve`, `/administration/customers`, `/administration/customers/:customerId/details` |
| **Module** | `src/modules/administration/` |

`super_admin` is sent here after login (`VenueAccessGate`) and its navigation drawer lists only Requests and Customers.
The account has no organization or venue and is made by hand in Firebase: an Auth user plus `users/{uid}` with role
`super_admin`.

## Requests

Pending `registrationRequests` (from the website form), oldest first, and plan requests of existing customers. The app
has no owner screen that asks for a plan yet.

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
| Ended | The trial end has passed |
| Active | Has a plan, no end date |
| Paused | `pausedAt` is set; wins over the others |

**The start:** `useStartTrial()` in `RemovedAccountGuard` writes `trialStartedAt` once, only for the main owner
(`isMainOwner()`), and not while the organization is paused or on a plan. If it fails, the next visit tries again.
**The owner sees** the days left in the [sidebar](navigation-drawer.md), and in the last 7 days
(`TRIAL_WARNING_DAYS`) also a warning on the [Overview](dashboard.md). The team sees neither.

**Access is not enforced:** ended and paused organizations can still use the app.

Actions: **Activate plan**, **Extend trial** (adds days; an ended trial continues from today), **Pause** / **Turn on**,
**Decline plan**, and **Send password email again** (only before the trial has started).

## Rules

Only an active `super_admin` (`isActive` is not `false`) reads all organizations and requests, creates organizations, and changes access. What an owner may
write is listed in [Permissions](permissions.md#organizations-and-account-creation).

## Files

- Page, panels and dialogs: `src/modules/administration/`
- Services: `src/services/registrationRequests.ts`, `organizations.ts`, `identityToolkit.ts`
- Hooks: `src/hooks/administration.hooks.ts`
- Utils: `src/utils/organizationAccess.ts`, `teamLogin.ts`

## Tests

`src/modules/administration/__tests__/`, `src/services/__tests__/registrationRequests.test.ts`,
`src/utils/__tests__/{organizationAccess,teamLogin}.test.ts`, `scripts/rules-tests/organizations-rules.test.mjs`
(`npm run test:rules`) and `e2e/administration.spec.ts`.
