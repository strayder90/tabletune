# Page: Pricing

The owner compares three plans, paid by the month or by the year, requests one and reviews current usage.

| Property | Value |
|---|---|
| **URL** | `/pricing`. The old `/admin/settings/pricing` and `/admin/settings/billing` lead here |
| **Access** | Only the main owner, who registered the organization: `PermissionGuard mainOwnerOnly`. Everybody else, also a second owner, gets "No access" |
| **Entry** | **Pricing** in the [navigation drawer](navigation-drawer.md), right above Contact Support, and **See plans** in the trial notice |
| **Page** | `src/modules/settings/pages/BillingPage.tsx` |

## What works today, and what doesn't

- Plan prices, limits and features live in `src/modules/settings/constants/billingPlans.ts`.
- **Limits are shown, not enforced.** Nothing in the app is locked by plan. [Users](staff.md) shows how many
  users the plan still has room for.
- **A plan is requested, not bought.** *Request Pro* opens a form (`RequestPlanDialog`) that asks for the email address for the
  payment details and an optional message, and shows what is sent along. It writes `requestedPlan`, `billingPeriod`,
  `planRequestedAt`, `planContact` and `planMessage`. TableTune sees it live under Requests and activates or declines it
  ([Administration](administration.md)). Activating unlocks the whole team at once and has no end date.
- **PayPal is not connected.** It is shown as "Coming soon"; payment is agreed outside the app. No subscription, payment
  method or invoice is stored. TableTune notes who paid in [Administration](administration.md#payments); the owner doesn't see it.
- Only the main owner can request a plan, as the rules demand, so only they see the page. An organization without a record
  gets **Write to us** instead, which opens the [support form](support.md) with the chosen plan and price already mentioned.
- **One field holds the period.** `billingPeriod` (`monthly` when missing) belongs to the requested plan while a request waits, else
  to the current plan. So the price of the current plan is hidden while a request waits.

## Sections

1. **Monthly / Annual** (`BillingPeriodSwitch`) changes the price on all cards and in the request. An annual price is about 10% below 12 months.
   **Plans** (`PlanCards`, `PlanCard`) shows Basic, Pro and Enterprise with the look of the website
   (`Pricing.astro` in `tabletune-website`): change both together. It opens on the requested plan, else the
   current one, else Basic. Pro is marked as recommended. Enterprise includes Pro features with higher limits.

   | | Basic | Pro | Enterprise |
   |---|---|---|---|
   | Price per month | €49 | €139 | €199 |
   | Price per year | €529 | €1,499 | €2,149 |
   | Venues | 1 | 3 | 5 |
   | Users | 15 | 50 | 80 |
   | Floor plans | 2 | 6 | 10 |

2. **Payment** (`PaymentSection`): a waiting request, the chosen plan with its price, and the request button. "Your plan"
   or "Requested" takes the place of the button. A warning appears when the organization already uses more than the chosen plan includes.
3. **Current billing** (`CurrentBilling`): plan, price and status, end date, next payment, payment method, invoices, customer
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

The same switch and plan cards stand on `OrganizationLockedPage`, which the main owner sees in place of the app
([Lock](administration.md#lock)). There a click on a card opens the request window directly.

## States

Header with a spinner while the profile or the organization loads, an error with retry when one of them fails.
