# Settings

## Purpose

This page describes account, security, and general settings pages. It is written for developers working on self-service account changes and for reviewers checking per-card gates and error mapping.

## Overview

`SettingsPage` is ungated at the route level; individual cards apply gates through `isSettingsGateSatisfied`. Sub-routes cover account, security, and general preferences. Profile changes use manual Zod validation in form hooks rather than a universal resolver.

| Route | Page |
|---|---|
| `admin/settings` | `SettingsPage` |
| `admin/settings/account` | `AccountSettingsPage` |
| `admin/settings/security` | `SecuritySettingsPage` |
| `admin/settings/general` | `GeneralSettingsPage` |

## Architecture

Settings hooks wrap `authService` for email/password changes and `src/services/users.ts` for profile/preference writes. `resolveUserPreferences` supplies rendered defaults; preferences are stored but not applied globally. `USER_ROLE_LABELS` and `resolveRoleLabel` provide display values.

## Implementation Details

1. **Entry point:** `admin/settings` renders `SettingsPage`; sub-routes render `AccountSettingsPage`, `SecuritySettingsPage`, `GeneralSettingsPage`.
2. **Components:** `SettingsCard`, `SettingsSectionCard`, `AccountOverviewCard`, `AccountProfileForm`, `ChangeEmailForm`, `ChangePasswordForm`, `SecurityCard`, `PasswordResetSection`, `GeneralPreferencesForm`.
3. **Hooks / state:** `useAccountForm`, `useChangeEmailForm`, `useChangePasswordForm`, `useGeneralPreferencesForm`, `useSendPasswordReset`; Redux selectors `selectUser`.
4. **Services called:** `src/modules/authorization/services/authService.ts` (`updateUserEmail`, `updateUserPassword`, `reauthenticateUser`, `sendUserPasswordResetEmail`), `src/services/users.ts` (`updateUser`).
5. **Collections accessed:** `users` (profile and stored preferences).
6. **Authorization checks:** The route is ungated; cards use `isSettingsGateSatisfied`; account actions require reauthentication where needed.
7. **Post-success behaviour:** Successful changes show toast notifications and invalidate `userKeys`; auth-level changes update the session through the auth service.
8. **Error handling:** `accountFormSchema`, `changeEmailSchema`, `changePasswordSchema`, and `generalPreferencesSchema` validate input; `authErrorMapping` and `submitErrorMessage` normalize failures.

## Source Code References

- `src/modules/settings/pages/SettingsPage.tsx` (`SettingsPage`)
- `src/modules/settings/pages/AccountSettingsPage.tsx` (`AccountSettingsPage`)
- `src/modules/settings/hooks/useChangePasswordForm.ts` (`useChangePasswordForm`)
- `src/modules/settings/utils/settingsGates.ts` (`isSettingsGateSatisfied`)
- `src/modules/authorization/services/authService.ts` (`updateUserPassword`)

## Dependencies and Relationships

Settings uses auth operations from [Authentication](../06-auth-and-security/authentication.md) and the shared shell from [Shared App Shell](../07-features/shared-app-shell.md). External reference is [Pages: Settings](../../pages/settings.md).

## Important Considerations

- `UserPreferences` (timezone, currency, date format) is stored and rendered via defaults; it is not applied app-wide.
- `react-toastify` is used for success and error feedback in settings flows.
- `admin/venue` is a legacy redirect to `/admin/settings`, not a live page.
- Zod/RHF resolver usage is per-form; these settings forms validate manually.

## Related Documentation

- [Pages: Settings](../../pages/settings.md)
- [Authentication](../06-auth-and-security/authentication.md)
- [Roles and Permissions (Feature)](../07-features/roles-and-permissions.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Settings pages, validation, auth operations, and per-card gates.
> **Verified against:** `src/modules/settings/pages/SettingsPage.tsx` (`SettingsPage`), `src/modules/settings/utils/settingsGates.ts` (`isSettingsGateSatisfied`)
> **Not covered / gaps:** Preferences are stored but not applied globally.
