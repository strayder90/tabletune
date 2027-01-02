# TableTune password email

Use [the subject](universal-password.subject.txt) and [the HTML body](universal-password.html) for the shared Firebase password reset template. Both new accounts and existing users receive the same message. Keep `%EMAIL%` and all occurrences of `%LINK%` intact. The button and copyable fallback use the same individual link. Installation guidance belongs in the app.

Deploy the [action handler](https://tabletuneio.web.app/auth/action), [email logo](../public/tabletune-logo-email.png) and [email background](../public/tabletune-email-background.jpg) together before changing the Firebase action URL. Verify that the [logo](https://tabletuneio.web.app/tabletune-logo-email.png) and [background](https://tabletuneio.web.app/tabletune-email-background.jpg) URLs serve the images without a login. Test the handler with a fresh link for each flow. Opening the bare handler without a code cannot set a password. Never send live links, account details or codes to support.

Keep the sending app and the action handler on the same origin for onboarding. The handler recognizes its own `/welcome?flow=onboarding` and legacy `/welcome` continuation URLs. A missing or cross-origin hint, such as a staging URL opened by the production handler, falls back to reset wording and skips the installation offer. The hint only controls presentation. Firebase validates the code against the configured project, and the app never redirects to the supplied continuation URL.

## Configuration and limits

The intended production action URL is `https://tabletuneio.web.app/auth/action`. The app and template files do
not configure Firebase. Before rollout, check that the host serves the app on direct visits to this path and that
Firebase Auth allows the sending origin for continuation links. Confirm the sender, reply address, estimated
volume and placeholder support with Firebase support. The draft's volume is provisional.

The [action page](../docs/pages/AuthorizationPage.md#email-actions) requires an individual Firebase code.
Keep the action URL separate from the following continuation hints.

- Administrator approval and **Send password email again** request `/welcome?flow=onboarding` on the sending
  origin. If Firebase rejects the continuation URL, the administrator flow retries once without it. The resulting
  message still allows password setup but uses recovery wording.
- [Forgot password?](../docs/pages/AuthorizationPage.md#password-recovery) and **Resend reset link** use
  `/?flow=recovery` on the current origin. A failed request requires a manual retry. Use `/?forgot=1` to open
  the request form even in a signed-in browser.
- **Request a new password link** under an expired onboarding link opens `/?forgot=1&flow=onboarding`, so the new
  email continues with the onboarding flow.

Both use the password-reset template. The continuation hint never grants access. The handler also accepts
confirmed email and second-factor actions listed in the page guide. Check all action types the project uses before
switching the shared handler. This flow does not implement email-link sign-in.

Do not share one-time URLs or screenshots containing codes. The app clears the query on startup, but the
initial request still reaches the host. Check that access logs and diagnostics exclude sensitive query values.
Verify password policy and email enumeration protection separately in the intended Firebase project.
Client-side password checks and neutral request messages alone cannot enforce those settings.

## Responsive layout

The inline styles fill the available width by default. Short screens can scroll. Keep the template’s `<style>` block when copying the HTML. At 601 px and wider it centers the message in a rounded card up to 560 px wide. Clients that strip media queries keep the full-width layout.

The centered header pairs a PNG rendering of the [original logo](../public/tabletune-logo.svg) with the text **TableTune**. The name remains visible when clients block remote images.

The background is a picture of the app's `CurvedBackdrop` in the dark theme, because mail apps do not draw inline SVG. It stretches to the message like the original does. Clients that block images or ignore CSS backgrounds show the solid `#0b0e16` instead. Changing `CurvedBackdrop` does not change this picture. Export it again from `/?forgot=1` at 1200 × 1000 px with the logo and form hidden.

## Local preview

Run the app on `http://localhost:5174` with the demo Auth emulator on `127.0.0.1:9099`. Generate a password request for a local test account first. From the TableTune project root on the host, run one of these commands with that address.

```sh
node scripts/preview-password-email.mjs owner@example.test onboarding
node scripts/preview-password-email.mjs owner@example.test recovery
```

Open the private loopback address printed in the terminal. Refresh to reload the HTML and local images while keeping the original reset link. The preview embeds the images without contacting the public host. Restart the helper to pick up a new code. The preview server stops after five minutes or on Ctrl+C. Keep the address and page private. Closing the preview does not revoke the reset code.

The helper reads the latest matching password reset code from `demo-tabletune` and constructs a local action link for the selected flow. It simulates the continuation and does not verify the original request's destination or Firebase's email rendering. It sends no email and writes no preview file. Completing the form changes the local test password. Request a fresh code before testing again.

Run the helper tests with `node --test scripts/ci/__tests__/preview-password-email.test.mjs`.
