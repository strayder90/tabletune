# Page: Settings — Billing

> Last verified: 2026-12-24

The owner compares the two plans, chooses how to pay and sees the current billing.

| Property | Value |
|---|---|
| **URL** | `/admin/settings/billing` |
| **Access** | Owner only: `PermissionGuard` with `roles.manage` and the `venue_owner` allow-list. The Settings card has the same gate |
| **Page** | `src/modules/settings/pages/BillingPage.tsx` |

## What works today, and what doesn't

- **Prices are decided; limits and features are still proposals.** They live in one file, `src/modules/settings/constants/billingPlans.ts`.
- **Limits are shown, not enforced.** Nothing in the app is locked by plan.
- **PayPal is not connected.** *Subscribe with PayPal* charges nothing: it says that online payment isn't switched on and
  offers an email to support with the plan in the subject. No subscription, payment method or invoice is stored.

## Sections

1. **Plans** (`PlanCard`): Basic and Pro side by side, one under the other below 600px. Pro is marked as recommended. Basic is chosen first for every
   owner, because the app doesn't store which plan an organization has.

   | | Basic | Pro |
   |---|---|---|
   | Price per month | €49 | €149 |
   | Venues | 1 | 10 |
   | Users | 12 | Unlimited |
   | Floor plans | 2 | Unlimited |

2. **Payment** (`PaymentSection`): PayPal as the only method, the chosen plan with its price, and the subscribe button. A
   warning appears when the organization already uses more than the chosen plan includes.
3. **Current billing** (`CurrentBilling`): plan and status, end date, next payment, payment method, invoices, customer
   since, and the current use compared with the chosen plan.

The status comes from the organization document (`describeSubscription` in `utils/billing.ts`):

| Organization | Shown as |
|---|---|
| `trial` | Free trial, with its end date and the days left; "Ended" once that date has passed |
| `active` | Full access · Active |
| `suspended` | Full access · Paused |
| `cancelled` | No plan · Cancelled |
| No document | No plan yet · Not subscribed |

The use counts the owner's venues, the users of the organization and the floor plans of all its venues
(`useFloorMapCount`). A number that isn't read yet shows as "—".

## States

Header with a spinner while the profile or the organization loads, an error with retry when one of them fails.
