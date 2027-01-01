# Page: Contact Support

> Last verified: 2026-12-28

A form that sends a message to TableTune. The page also shows the support address, and what helps to find a problem.

| Property | Value |
|---|---|
| **URL** | `/support`, and `/support/message` with the form open |
| **Access** | Everyone who is signed in and can open the dashboard. No permission is needed |
| **Entry** | **Contact Support** under the sections of the [navigation drawer](navigation-drawer.md), or **Write to us** on [Pricing](settings-billing.md). A locked organization has the form on its own page, see below |
| **Page** | `src/modules/settings/pages/SupportPage.tsx`, form in `components/SupportMessageDialog.tsx` |

## Form

- Topic (Problem, Question or Idea), the message (at most 2000 characters) and an email address for the
  answer. The labels and colours are in `SUPPORT_TOPICS` (`constants/support.ts`), which the admin's page uses too.
- Nothing is filled in for the answer: people choose the address themselves. A team login is no real mailbox anyway.
- From Pricing it opens as a Question that names the chosen plan and its price. Everything can still be changed.
- The form shows what is sent along: account, venue, role, the page before, device and app version.
- An example in the empty text field shows how much detail helps; it changes with the topic.
- One message every 5 minutes per person. The document id is `{uid}_{period}`, where a period is 5 minutes, and the rules take
  only the current period and never the same id twice.
- A message that was not sent stays in the form while the page is open, also after Cancel or an error.
- After the free trial or during a pause, the main owner can still write; the team can't open the page.
- **Write to us** on the page of a [locked organization](administration.md) opens the same form right there: during a pause, and after
  the trial of an owner who never set up a venue (with a venue, **Support** leads to this page). It begins as a Question with an
  example that fits (`questionExample`), sends no "page before", and has the support address in an orange banner below it for those who prefer email.

`sendSupportMessage()` stores it in `supportMessages`. TableTune reads it in the **Support** tab of
[Administration](administration.md#support). Nothing is sent by email yet.

The address is `SUPPORT_EMAIL` in `constants/support.ts`.

## Tests

`src/modules/settings/__tests__/{pages/SupportPage.test.tsx,forms/supportMessageSchema.test.ts}`,
`src/services/__tests__/supportMessages.{test,emulator.test}.ts`, `src/utils/__tests__/device.test.ts`,
`scripts/rules-tests/support-messages-rules.test.mjs` and `e2e/support.spec.ts`.
