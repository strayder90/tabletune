# Page: Settings — Security

> Last verified: 2026-10-18 (self-service credentials page — shipped)

## Purpose

The Security sub-page (`/admin/settings/security`) lets an authenticated operator manage their **own** credentials in
three sections:

1. **Password** — change the current password (re-authenticate, then set the new one).
2. **Email address** — change the sign-in email (re-authenticate, then immediate Firebase `updateEmail`, then mirror the
   new address onto the Firestore `users/{uid}` document).
3. **Password reset** — send a password-reset email to the account's own address.

It is **self-service and ungated**: every operator who can open the dashboard may manage their own credentials. The page
reads the signed-in `uid` and its own `users/{uid}` document; there is no cross-user access.

**Route configuration:** `src/modules/routes.tsx` (`admin/settings/security`, sibling of `admin/settings`)

## Route

| Property       | Value                                                                       |
|----------------|-----------------------------------------------------------------------------|
| **URL**        | `/admin/settings/security`                                                  |
| **Guard**      | `AuthorizationGuard` + `DashboardGuard` (delegated to the shared shell definition) |
| **Permission** | **None** — self-service; no `PermissionGuard` and no card-level gate          |
| **Layout**     | `DashboardLayout` (drawer + `DashboardViewProvider`)                         |
| **Back**       | `PageHeader onBack` → `navigate('/admin/settings')` (`backAriaLabel='Back to settings'`) |

## Data Flow

### Inputs

- **Signed-in uid** — `selectUser` from the Redux auth slice.
- **Profile document** — `useUser(authUser?.uid)`. **This read gates the page**: the email change needs the profile for
  its `updatedBy` stamp and Firestore mirror, and the reset section sends to the account address. Gating once here keeps
  the three sections themselves free of load/error states.

### Outputs

| Section | Bridge hook | Effect |
|---------|-------------|--------|
| Password | `useChangePassword()` (`@/hooks/account.hooks`) | `reauthenticateUser(currentPassword)` → `updateUserPassword(newPassword)` — Auth only |
| Email | `useChangeEmail()` (`@/hooks/account.hooks`) | `reauthenticateUser(currentPassword)` → `updateUserEmail(newEmail)` — Auth only; the Firestore mirror is the caller's job |
| Email mirror | `useUpdateUser().mutate({userId, data: {email, updatedBy}})` (`@/hooks/users.hooks`) | Writes the new address onto `users/{uid}` — **only after** the Auth change succeeds, **at most once per address** |
| Reset | `useSendPasswordResetEmail()` (`@/hooks/account.hooks`) | `sendUserPasswordResetEmail(email)` — no current user required |

The three credential actions reach `authService` **only** through the shared `@/hooks/account.hooks` bridge (the
sanctioned cross-module exception — see `.ai/rules/module-rules.md`). The hooks never reject: each stores a mapped
`AuthorizationServiceError` in `error`, which the form renders inline.

### Dependencies

- **Form hooks** — `useChangePasswordForm`, `useChangeEmailForm`, `useSendPasswordReset` (module hooks that wire the
  auth bridges to React Hook Form / button state).
- **Schemas** — `changePasswordSchema` (Zod 4), `changeEmailSchema` (Zod 4).
- **Error attribution** — `mapAuthErrorToField` / `resolveAuthFieldProps` (`utils/authErrorMapping.ts`) collapse RHF
  schema errors and attributed auth errors into the `error` / `helperText` a `TextField` expects, keeping no second copy
  of the service's error-message table.

## Layout

```
PageShell (default background)
├── PageHeader ("Security", "Update your password and email address.", back → /admin/settings)
├── PageScrollArea
│   └── Grid → centred reading column {xs:12, sm:10, md:8, lg:6}
│       └── Stack spacing={2}
│           ├── SettingsSectionCard "Password"        → ChangePasswordForm
│           ├── SettingsSectionCard "Email address"   → ChangeEmailForm
│           └── SettingsSectionCard "Password reset"  → PasswordResetSection
└── MobileBottomNav (only below the `sm` breakpoint)
```

### Section 1 — Password (`ChangePasswordForm`)

| Field | Notes |
|-------|-------|
| Current password | required; show/hide toggle |
| New password | required; min 8 characters (matches login / staff-create); show/hide toggle |
| Confirm new password | required; must equal the new password (form-level `refine` mapped onto this field) |

- Submit button: **Update password**. Success alert: **"Password updated."**
- Validation is entirely schema-driven — a mismatched confirmation renders on `confirmPassword` before any auth call.

### Section 2 — Email address (`ChangeEmailForm`)

- Shows the current address as read-only context: **"Current address: {user.email}"**.
- Fields: **New email address** (required, `z.email()`) and **Current password** (required; show/hide toggle) — the
  password is required because the immediate `updateEmail` needs a recent login, and the hook re-authenticates with it
  without storing it.
- Submit button: **Update email**. Success alert: **"Email address updated."**
- **Two-write sequence:** the Auth email changes first via the bridge; the Firestore mirror runs from an effect only
  after the Auth mutation settles **without error** (never optimistically), guarded so it fires **at most once per
  address**. If the mirror alone fails, the form renders a recoverable error — the Auth address *did* change, so the
  copy must say so rather than silently disagree.

### Section 3 — Password reset (`PasswordResetSection`)

- A **button, not a form**: the address is already known (the signed-in profile), so there is nothing to type.
- Copy names the destination: "We will email a password reset link to {email}. Use it if you would rather set your new
  password from your inbox."
- Button: **Send reset link**. Success alert: **"Reset link sent to {email}."**
- Requires no re-authentication (no recent-login gate).

## States

- **Loading** (`useUser` pending): header + `LoadingSpinner`.
- **Error or absent profile** (`isError || !profile`): header + `ErrorState` with retry (`refetch`) — no section can
  render honestly without the profile.
- **Ready:** the three titled sections.
- **Per-section pending:** inputs/button disabled and an inline spinner while the action runs.
- **Per-section success:** the section's success alert.
- **Per-section failure:** an inline error on the responsible input where the failure is attributable, otherwise an
  error `Alert` at form level (see Business Rules 6).

## Business Rules

1. **Self-service only.** Reads and writes the signed-in user's own Auth account and `users/{uid}` document.
2. **Ungated.** No permission check; every dashboard role may open it.
3. **Re-authentication precedes password and email changes.** Firebase requires a recent login, so the bridge calls
   `reauthenticateUser(currentPassword)` first. The password is used for the call only — **never stored**.
4. **Email change is the immediate `updateEmail` mechanism + reauthentication** — not `verifyBeforeUpdateEmail`.
5. **Two writes must stay consistent.** Auth is the source of truth; the Firestore `AppUser.email` mirror happens only
   after the Auth change succeeds and at most once per address. A mirror failure is surfaced as a recoverable error, not
   swallowed. The Firebase auth listener re-syncs Redux auth state afterwards.
6. **Auth failures are attributed where possible.** `auth/wrong-password`, `auth/invalid-credential`, and
   `auth/user-mismatch` → current-password field; `auth/weak-password` → new-password field;
   `auth/email-already-in-use` and `auth/invalid-email` → email field. Unattributable failures — notably
   `auth/requires-recent-login` and `auth/too-many-requests` — render at form level so the message never lands on an
   input the user does not have to change.
7. **Reset goes to the account address** — the same address Firebase sends password-reset mail to; the copy states the
   destination so the user is never guessing which inbox to check.
8. **The module keeps no copy of the auth error-message table** — messages are read verbatim from the service error, so
   the copy cannot drift.
9. **No direct Firestore access.** The only write is the email mirror through `useUpdateUser`.

## Edge Cases

| Case | Handling |
|------|----------|
| Not signed in | `AuthorizationGuard` redirects to `/` |
| Profile loading | Header + spinner |
| Profile read fails or is absent | Retryable `ErrorState` |
| Wrong current password | Inline error on the current-password field |
| New password too short | Inline schema error on the new-password field |
| Confirm mismatch | Inline schema error on the confirm field (no auth call) |
| New email already in use / invalid | Inline error on the email field |
| `auth/requires-recent-login` after re-auth | Form-level alert (prompts re-entering the current password) |
| Rate-limited (`auth/too-many-requests`) | Form-level alert |
| Auth change succeeds, Firestore mirror fails | Recoverable form-level error; the Auth address is already changed |
| Slow mutation then unmount | Pending/error state updates are skipped after unmount (no warning into a discarded tree) |

## Dependencies

| Type | File | Purpose |
|------|------|---------|
| Page | `src/modules/settings/pages/SecuritySettingsPage.tsx` | Profile gate + three-section layout |
| Component | `src/modules/settings/components/ChangePasswordForm.tsx` | Password section (3 fields + toggles) |
| Component | `src/modules/settings/components/ChangeEmailForm.tsx` | Email section (new email + current password) |
| Component | `src/modules/settings/components/PasswordResetSection.tsx` | Reset-link button section |
| Component | `src/modules/settings/components/SettingsSectionCard.tsx` | Titled `section` landmark wrapper |
| Hook | `src/modules/settings/hooks/useChangePasswordForm.ts` | RHF + `useChangePassword` bridge |
| Hook | `src/modules/settings/hooks/useChangeEmailForm.ts` | RHF + `useChangeEmail` bridge + Firestore mirror sequencing |
| Hook | `src/modules/settings/hooks/useSendPasswordReset.ts` | Reset-button state over `useSendPasswordResetEmail` |
| Bridge | `src/hooks/account.hooks.ts` | `useChangePassword`, `useChangeEmail`, `useSendPasswordResetEmail` (sanctioned `authService` bridge) |
| Service | `src/modules/authorization/services/authService.ts` | `reauthenticateUser`, `updateUserPassword`, `updateUserEmail`, `sendUserPasswordResetEmail`, `AUTH_ERROR_MESSAGES` |
| Schema | `src/modules/settings/forms/changePasswordSchema.ts` | `changePasswordSchema` |
| Schema | `src/modules/settings/forms/changeEmailSchema.ts` | `changeEmailSchema` |
| Utils | `src/modules/settings/utils/authErrorMapping.ts` | `mapAuthErrorToField`, `resolveAuthFieldProps` |
| Utils | `src/modules/settings/utils/submitErrorMessage.ts` | Normalises a rejected mutation into alert copy |
| Types | `src/modules/settings/types.ts` | `ChangePasswordFormState`, `ChangeEmailFormState`, `PasswordResetState`, `AuthFieldError` |
| Hook | `@/hooks/users.hooks` | `useUser`, `useUpdateUser` (email mirror) |
| Route | `src/modules/routes.tsx` | `/admin/settings/security` |

## Accessibility

- Every input is a labelled `TextField` with the correct `autoComplete` (`current-password`, `new-password`, `email`),
  and errors land on `error` / `helperText` on the field the user must fix.
- Show/hide password toggles are `IconButton`s with dynamic `aria-label`s ("Show current password" / "Hide …"), one per
  field.
- Sections are real `section` landmarks (`aria-labelledby` → heading), so a screen-reader user can jump between
  "Password", "Email address", and "Password reset".
- Pending spinners sit inside the button and do not hide its accessible name ("Update password", "Update email",
  "Send reset link").

## Related

- [Settings hub](settings.md) · [Settings — Account](settings-account.md) · [Settings — General](settings-general.md)
- Auth flow: [Authentication Flow](../stack/auth-flow.md) · Tracker: [Settings MVP Progress](../settingsProgress.md)
