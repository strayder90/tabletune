# Page: Contact Support

> Last verified: 2026-12-24

Shows how to reach us: the support address with a copy button, a button that opens an email, and what to put in it.

| Property | Value |
|---|---|
| **URL** | `/support` |
| **Access** | Everyone who is signed in and can open the dashboard. No permission is needed |
| **Entry** | **Contact Support** under the sections of the [navigation drawer](navigation-drawer.md) |
| **Page** | `src/modules/settings/pages/SupportPage.tsx` |

- The address is `SUPPORT_EMAIL` in `src/modules/settings/constants/support.ts`. Billing uses the same one.
- The page sends nothing itself. It opens the person's own email app and asks them to mention their account email.
