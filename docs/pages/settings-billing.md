# Page: Settings — Pricing

The owner compares three monthly plans, chooses how to pay and reviews current usage.

| Property | Value |
|---|---|
| **URL** | `/admin/settings/pricing` |
| **Access** | Owner only: `PermissionGuard` with `roles.manage` and the `venue_owner` allow-list. The Settings card has the same gate |
| **Page** | `src/modules/settings/pages/BillingPage.tsx` |

## What works today, and what doesn't

- Plan prices, limits and features live in `src/modules/settings/constants/billingPlans.ts`.
- **Limits are shown, not enforced.** Nothing in the app is locked by plan.
- **PayPal is not connected.** *Subscribe with PayPal* charges nothing: it says that online payment isn't switched on and
  offers an email to support with the plan in the subject. No subscription, payment method or invoice is stored.

## Sections

1. **Plans** (`PlanCard`) shows Basic, Pro and Enterprise. Basic is selected when the page opens.
   Pro is marked as recommended. Enterprise includes Pro features with higher limits.

   | | Basic | Pro | Enterprise |
   |---|---|---|---|
   | Price per month | €49 | €139 | €199 |
   | Venues | 1 | 3 | 5 |
   | Users | 15 | 50 | 80 |
   | Floor plans | 2 | 6 | 10 |

2. **Payment** (`PaymentSection`): PayPal as the only method, the chosen plan with its price, and the subscribe button. A
   warning appears when the organization already uses more than the chosen plan includes.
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

## States

Header with a spinner while the profile or the organization loads, an error with retry when one of them fails.
