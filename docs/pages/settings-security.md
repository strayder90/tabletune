# Page: Settings — Security

> Last verified: 2026-11-26 (password-only self-service page; shared compact settings geometry)

## Purpose

The Security sub-page (`/admin/settings/security`) lets an authenticated operator change their **own** password in one
section:

- **Password** — re-authenticate with the current password, then set a new one.

The header title is **Security** and its helper reads **"Manage your account security."** The page is **self-service and
ungated**: every operator who can open the dashboard may change their own password. It reads the signed-in `uid` and its
own `users/{uid}` document; there is no cross-user access.

Email-address changes and password-reset links are **no longer page sections**. Their code is retained as reusable
modules (see [Retained credential code](#retained-credential-code)) but is not rendered from this route.

**Route configuration:** `src/modules/routes.tsx` (`admin/settings/security`, sibling of `admin/settings`)

## Route

| Property       | Value                                                                       |
|----------------|-----------------------------------------------------------------------------|
| **URL**        | `/admin/settings/security`                                                  |
| **Guard**      | `AuthorizationGuard` + `DashboardGuard` (delegated to the shared shell definition) |
| **Permission** | **None** — self-service; no `PermissionGuard` and no card-level gate          |
| **Layout**     | `DashboardLayout` (drawer)                                                   |
| **Back**       | `PageHeader onBack` → `navigate('/admin/settings')` (`backAriaLabel='Back to settings'`) |

## Data Flow

### Inputs

- **Signed-in uid** — `selectUser` from the Redux auth slice.
- **Profile document** — `useUser(authUser?.uid)`. **This read still gates the page even though the Password form does
  not consume the profile.** The gate is kept deliberately so the loading and error/retry states render at exactly the
  same point as before; removing it would change render timing, not just remove unused data.

### Outputs

| Section | Bridge hook | Effect |
|---------|-------------|--------|
| Password | `useChangePassword()` (`@/hooks/account.hooks`) | `reauthenticateUser(currentPassword)` → `updateUserPassword(newPassword)` — Auth only |

The password action reaches `authService` **only** through the shared `@/hooks/account.hooks` bridge (the sanctioned
cross-module exception — see `.ai/rules/module-rules.md`). The hook never rejects: it stores a mapped
`AuthorizationServiceError` in `error`, which the form renders inline. This page performs no Firestore write.

### Retained credential code

The following files stay in the repository, with their own tests passing unchanged, as reusable credential code:

- `ChangeEmailForm.tsx`, `PasswordResetSection.tsx` and their styles/types.
- `useChangeEmailForm.ts`, `useSendPasswordReset.ts`, `changeEmailSchema.ts`.
- The `useChangeEmail` / `useSendPasswordResetEmail` bridges in `@/hooks/account.hooks` and the `useUpdateUser`
  Firestore-mirror hook.

This mirrors the existing `SecurityCard` precedent documented in [Settings hub](settings.md): the code is kept for
future reuse while its render is removed. None of these units is imported or rendered by `SecuritySettingsPage`, and none
of their states or alerts are outputs of this page.

### Dependencies

- **Form hook** — `useChangePasswordForm` wires the `useChangePassword` bridge to React Hook Form and button state.
- **Schema** — `changePasswordSchema` (Zod 4).
- **Error attribution** — `mapAuthErrorToField` / `resolveAuthFieldProps` (`utils/authErrorMapping.ts`) collapse RHF
  schema errors and attributed auth errors into the `error` / `helperText` a `TextField` expects, keeping no second copy
  of the service's error-message table.

## Layout

```
PageShell (default background)
├── PageHeader ("Security", "Manage your account security.", back → /admin/settings)
├── PageScrollArea
│   └── Grid → centred reading column {xs:12, sm:10, md:8, lg:6}
│       └── Stack spacing={2}
│           └── SettingsSectionCard "Password" → ChangePasswordForm
└── MobileBottomNav (only below the `sm` breakpoint)
```

The centred `Grid` + `Stack` geometry and the mobile bottom nav are unchanged; only the two removed section cards are
gone. The Password card remains the single labelled `section` landmark in the reading column.

### Visual contract (shared settings geometry)

- Fields are `size='small'` inside a `Stack spacing={1.5}` (12px rhythm) and keep the shared field tokens
  (`backgroundInput`, `borderPrimary`, `borderFocus`) — 44px mobile / 40px desktop tap targets, no hardcoded colours.
- The result alert is followed by one divided action bar (`borderTop: '1px solid'`, `borderColor: 'divider'`,
  `mt: 1.5`, `pt: 1.5`, `gap: 1`): a single inline row from `xs`, right-aligned from `sm`. Its button is
  `minHeight: 44px`, stretches to the row width below `sm` and takes a natural width from `sm`; the bar never stacks or
  column-reverses.
- The button is small and **outlined**; **Update password** is the `primary` submit. No `contained` button, `Cancel`,
  dialog, or extra action is introduced.
- The geometry comes from the generic shared primitives in
  `src/modules/settings/styles/Settings.styles.ts` (`settingsActionBarSx`, `settingsActionButtonSx`), the same objects
  Account uses; no cross-module import or new token is involved.

### Password (`ChangePasswordForm`)

| Field | Notes |
|-------|-------|
| Current password | required; show/hide toggle |
| New password | required; min 8 characters (matches login / staff-create); show/hide toggle |
| Confirm new password | required; must equal the new password (form-level `refine` mapped onto this field) |

- Submit button: **Update password**. Success alert: **"Password updated."**
- Validation is entirely schema-driven — a mismatched confirmation renders on `confirmPassword` before any auth call.

## States

- **Loading** (`useUser` pending): header + `LoadingSpinner`, no sections.
- **Error or absent profile** (`isError || !profile`): header + `ErrorState` with retry (`refetch`), no sections. The
  gate is retained for render timing as described in [Inputs](#inputs).
- **Ready:** the single titled Password section.
- **Pending:** inputs/button disabled and an inline spinner while the password change runs.
- **Success:** the Password section's success alert.
- **Failure:** an inline error on the responsible input where the failure is attributable, otherwise an error `Alert`
  at form level.

## Business Rules

1. **Self-service only.** Reads and writes the signed-in user's own Auth account; no other user's data is touched.
2. **Ungated.** No permission check; every dashboard role may open it.
3. **Re-authentication precedes the password change.** Firebase requires a recent login, so the bridge calls
   `reauthenticateUser(currentPassword)` first. The password is used for the call only — **never stored**.
4. **Auth failures are attributed where possible.** `auth/wrong-password`, `auth/invalid-credential`, and
   `auth/user-mismatch` → current-password field; `auth/weak-password` → new-password field. Unattributable failures —
   notably `auth/requires-recent-login` and `auth/too-many-requests` — render at form level so the message never lands
   on an input the user does not have to change.
5. **The module keeps no copy of the auth error-message table** — messages are read verbatim from the service error, so
   the copy cannot drift.
6. **No direct Firestore access from this page.** The only output is the Auth password change through the bridge.

## Edge Cases

| Case | Handling |
|------|----------|
| Not signed in | `AuthorizationGuard` redirects to `/` |
| Profile loading | Header + spinner, no sections |
| Profile read fails or is absent | Retryable `ErrorState`, no sections |
| Wrong current password | Inline error on the current-password field |
| New password too short | Inline schema error on the new-password field |
| Confirm mismatch | Inline schema error on the confirm field (no auth call) |
| `auth/requires-recent-login` after re-auth | Form-level alert (prompts re-entering the current password) |
| Rate-limited (`auth/too-many-requests`) | Form-level alert |
| Slow mutation then unmount | Pending/error state updates are skipped after unmount (no warning into a discarded tree) |

## Dependencies

| Type | File | Purpose |
|------|------|---------|
| Page | `src/modules/settings/pages/SecuritySettingsPage.tsx` | Profile gate + password-only layout |
| Component | `src/modules/settings/components/ChangePasswordForm.tsx` | Password section (3 fields + toggles) |
| Component | `src/modules/settings/components/SettingsSectionCard.tsx` | Titled `section` landmark wrapper |
| Hook | `src/modules/settings/hooks/useChangePasswordForm.ts` | RHF + `useChangePassword` bridge |
| Bridge | `src/hooks/account.hooks.ts` | `useChangePassword` (sanctioned `authService` bridge) |
| Service | `src/modules/authorization/services/authService.ts` | `reauthenticateUser`, `updateUserPassword`, `AUTH_ERROR_MESSAGES` |
| Schema | `src/modules/settings/forms/changePasswordSchema.ts` | `changePasswordSchema` |
| Utils | `src/modules/settings/utils/authErrorMapping.ts` | `mapAuthErrorToField`, `resolveAuthFieldProps` |
| Utils | `src/modules/settings/utils/submitErrorMessage.ts` | Normalises a rejected mutation into alert copy |
| Types | `src/modules/settings/types.ts` | `ChangePasswordFormState`, `AuthFieldError` |
| Styles | `src/modules/settings/styles/Settings.styles.ts` | Shared field tokens + generic settings action-bar/button primitives |
| Hook | `@/hooks/users.hooks` | `useUser` (page render gate) |
| Route | `src/modules/routes.tsx` | `/admin/settings/security` |

## Accessibility

- Every input is a labelled `TextField` with the correct `autoComplete` (`current-password`, `new-password`), and
  errors land on `error` / `helperText` on the field the user must fix.
- Show/hide password toggles are `IconButton`s with dynamic `aria-label`s ("Show current password" / "Hide …"), one per
  field.
- The single section is a real `section` landmark (`aria-labelledby` → heading), so a screen-reader user can jump
  straight to "Password".
- The pending spinner sits inside the button and does not hide its accessible name ("Update password").

## Documentation discrepancies

No discrepancies remain in the two cross-references tracked here. `docs/pages/settings-account.md` (Purpose) and
`docs/archive/settingsProgress.md` (Tier 1 checklist and route table) were reconciled on 2026-11-26 to the password-only page.
The retained credential code listed above is not rendered by this page.

## Related

- [Settings hub](settings.md) · [Settings — Account](settings-account.md) · [Settings — General](settings-general.md)
- Auth flow: [Authentication Flow](../stack/auth-flow.md) · Tracker: [Settings MVP Progress](../archive/settingsProgress.md)
