# Page: Settings — Pricing

The owner compares three monthly plans, requests one and reviews current usage.

| Property | Value |
|---|---|
| **URL** | `/admin/settings/pricing` |
| **Access** | Owner only: `PermissionGuard` with `roles.manage` and the `venue_owner` allow-list. The Settings card has the same gate |
| **Page** | `src/modules/settings/pages/BillingPage.tsx` |

## What works today, and what doesn't

- Plan prices, limits and features live in `src/modules/settings/constants/billingPlans.ts`.
- **Limits are shown, not enforced.** Nothing in the app is locked by plan.
- **A plan is requested, not bought.** *Request Pro* opens a small window (`RequestPlanDialog`) and writes `requestedPlan` and
  `planRequestedAt`. TableTune sees it live under Requests and activates or declines it
  ([Administration](administration.md)). Activating unlocks the whole team at once and has no end date.
- **PayPal is not connected.** It is shown as "Coming soon"; payment is agreed outside the app. No subscription, payment
  method or invoice is stored.
- Only the main owner can request a plan, as the rules demand. A second owner is told so. An organization without a record
  gets an email link instead.

## Sections

1. **Plans** (`PlanCard`) shows Basic, Pro and Enterprise. It opens on the requested plan, else the
   current one, else Basic. Pro is marked as recommended. Enterprise includes Pro features with higher limits.

   | | Basic | Pro | Enterprise |
   |---|---|---|---|
   | Price per month | €49 | €139 | €199 |
   | Venues | 1 | 3 | 5 |
   | Users | 15 | 50 | 80 |
   | Floor plans | 2 | 6 | 10 |

2. **Payment** (`PaymentSection`): a waiting request, the chosen plan with its price, and the request button. "Your plan"
   or "Requested" takes the place of the button. A warning appears when the organization already uses more than the chosen plan includes.
3. **Current billing** (`CurrentBilling`): plan and status, end date, next payment, payment method, invoices, customer
   since, and the current use compared with the chosen plan.

The status comes from the organization document (`describeSubscription` in `utils/billing.ts`, using
`getOrganizationAccess()`). The plan name is the chosen plan, else "Free trial" or "Full access":

| Access | Shown as |
|---|---|
| Trial | Trial, with the end date and days left once the trial has started |
| Ended | Ended |
| Active | Active |
| Paused | Paused |
| No document | No plan yet · Not subscribed |

The use counts the owner's venues, the users of the organization and the floor plans of all its venues
(`useFloorMapCount`). A number that isn't read yet shows as "—".

## After the free trial

The same plan cards stand on `OrganizationLockedPage`, which the main owner sees in place of the app
([Lock](administration.md#lock)). There a click on a card opens the request window directly.

## States

Header with a spinner while the profile or the organization loads, an error with retry when one of them fails.
