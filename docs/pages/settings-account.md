# Page: Settings — Account

> Last verified: 2026-12-24 (both cards use the gradient `SettingsPanel`; canonical nullable `phoneNumber` Save with silent blank/invalid → `null`; no legacy `phone` fallback; self-service profile page — shipped)

## Purpose

The Account sub-page (`/admin/settings/account`) lets an authenticated operator edit the editable slice of their **own**
profile — first name, last name and an optional phone number — and view the non-editable account facts (email, role,
organization, assigned venues) read-only.

It is **self-service and ungated**: every operator who can open the dashboard may manage their own profile, so there is
no permission to check beyond "is signed in" — which the route's `DashboardGuard` already answered. Role, organization,
and assigned venues are **never** editable here; the email address is read-only, and no settings page changes it.

**Route configuration:** `src/modules/routes.tsx` (`admin/settings/account`, sibling of `admin/settings`)

## Route

| Property       | Value                                                                       |
|----------------|-----------------------------------------------------------------------------|
| **URL**        | `/admin/settings/account`                                                   |
| **Guard**      | `AuthorizationGuard` + `DashboardGuard` (delegated to the shared shell definition) |
| **Permission** | **None** — self-service; no `PermissionGuard` and no card-level gate          |
| **Layout**     | `DashboardLayout` (drawer)                                                   |
| **Back**       | `PageHeader onBack` → `navigate('/admin/settings')` (`backAriaLabel='Back to settings'`) |

## User

Any authenticated dashboard user — owner, manager, hostess, or staff — managing their own account. The page reads the
signed-in `uid` and its own `users/{uid}` document; there is **no cross-user editing**.

## Data Flow

### Inputs

| Source | Hook | Purpose |
|--------|------|---------|
| Signed-in uid | `selectUser` (`@redux/authentication/authenticationSelectors`) | The id of the profile document to read/write |
| Profile document | `useUser(authUser?.uid)` (`@/hooks/users.hooks`) | **Gates the page**; sole source of the editable fields |
| Organization name | `useOrganization(profile?.organizationId)` (`@/hooks/organizations.hooks`) | Resolves the read-only "Organization" row (the user doc stores the id only) |
| Venue names | `useVenuesByIds(profile?.venueIds)` (`@/hooks/venues.hooks`) | Resolves the read-only "Assigned venues" row |

`useOrganization` and `useVenuesByIds` are **presentational enrichment**: they self-disable on absent input and their
absence falls back to the shared em-dash placeholder rather than blocking the editable form.

### Outputs

- `useUpdateUser().mutateAsync({userId: user.id, data: {firstName, lastName, phoneNumber: normalizedPhone(values.phone), updatedBy: user.id}})` —
  writes only the editable fields (never a spread of the form values). The form field stays `phone`; the hook trims a
  plausible value (7–15 digits, optional leading `+`) and maps it to canonical `users/{uid}.phoneNumber`. Blank,
  whitespace-only or format-invalid input silently becomes `null` — no inline error and no mutation block. The form
  never reads, writes or deletes a legacy `phone` field. On success TanStack Query invalidates `userKeys.detail(userId)`
  and `userKeys.all` (`['users']`), so every user list re-reads.

### Dependencies

- `AccountProfileForm` — the editable card (first/last/phone form fields + Reset/Save); its `phone` value is normalized and saved as nullable `phoneNumber`.
- `AccountOverviewCard` — the read-only rows (Email, Role, Organization, Assigned venues).
- `SettingsPanel` — gradient section with an icon, title and helper line; wraps both cards. Shared with General, Security and Pricing.
- `useAccountForm` — React Hook Form state, submit and local reset.

## Layout

```
PageShell (default shell background)
├── PageHeader ("Account" / "Manage your personal profile details.", back → /admin/settings)
└── PageScrollArea
    └── Grid container (justifyContent center) → Grid {xs:12, sm:10, md:8, lg:6}
        └── Stack spacing={2}
            ├── AccountProfileForm          (own SettingsPanel — editable: first/last/phone form fields → phoneNumber on Save)
            └── SettingsPanel "Account details"
                └── AccountOverviewCard     (read-only rows: Email, Role, Organization, Assigned venues)
            └── OrganizationDeletionCard    (main owner only)
```

- **Reading column** — a centred `Grid` item capped at `lg: 6` keeps the form a comfortable line length; no
  `withNavReserve` is set on `PageScrollArea` here (unlike the hub).
- `AccountProfileForm` renders its own `SettingsPanel` titled "Profile", so it matches the sibling section.
- On phones [the layout draws the bottom bar](navigation-drawer.md#context).

### Visual contract (inline, dialog-matched geometry)

- Both cards are a `SettingsPanel`, as on General, Security and Pricing: dark surface, a border that runs from blue to purple, and an icon tile
  beside the title and its helper line.
- The page stays **inline**: no `Dialog`, overlay, `Cancel`, auto-focus or unsaved-changes
  prompt. The add-event dialog is a visual reference only; nothing is imported from `@modules/events/*`.
- Profile inputs are the shared `FormField` (icon and label above a 44px input) in a `Stack spacing={1.5}` (12px
  rhythm). First and last name share a row at every width. `panelFormSx` (`styles/GradientPanel.styles.ts`) tints the
  labels, input borders and help text blue; the label icons get `iconColor='primary.main'`. Errors keep their own colour.
- The result alerts are followed by a divided action bar — `borderTop: '1px solid'`, `borderColor: 'divider'`,
  `mt: 1.5`, `pt: 1.5` — holding exactly two buttons in DOM order **Reset, then Save**: Reset is an outlined
  `warning` button with a restart icon, Save is filled with `gradientPrimary`. `SettingsFormActions` renders the alerts and the bar.
- The action bar is a **single inline row from `xs`**: both buttons share it with `gap: 1` (8px) and `minHeight: 44px`
  (equal flex below `sm`); from `sm` they take natural widths and the row is right-aligned. Buttons are never
  stacked or column-reversed.
- Each read-only row has an icon in front of its label and value, which are stacked on mobile and side by side from `sm`.
  The rows follow the same 12px rhythm: rows 2–4 carry a full-width top `divider` border with `pt: 1.5`; there is no
  trailing divider and no `<Divider>` element.
- This geometry lives in generic shared settings form primitives in
  `src/modules/settings/styles/Settings.styles.ts` (`settingsActionBarSx`, `settingsActionButtonSx`,
  `settingsDividedRowSx`). Account, General and Security consume the shared action primitives, so the compact geometry
  matches across all three surfaces; `settingsDividedRowSx` remains Account-only, and the settings hub and its cards
  are untouched.

### Fields

| Field | Source | Editable | Validation |
|-------|--------|:--------:|------------|
| First name | `user.firstName` | ✅ | required, trimmed, non-empty |
| Last name | `user.lastName` | ✅ | required, trimmed, non-empty |
| Phone number | `user.phoneNumber ?? ''` | ✅ (optional) | Blank/invalid is accepted and stored as `null`; a plausible value keeps its trimmed notation (7–15 digits, optional `+`, no letters) — helper text "Optional — used for staff contact only." No legacy `phone` fallback. |
| Email | `user.email` | ❌ read-only | shown in "Account details"; no settings page changes it |
| Role | `USER_ROLE_LABELS[user.role]` | ❌ read-only | exhaustive `Record<UserRole, string>` — a new role fails the type-check until it has copy |
| Organization | resolved org name | ❌ read-only | em-dash placeholder when absent |
| Assigned venues | resolved venue names (comma-joined) | ❌ read-only | em-dash placeholder when empty |

## States

- **Loading** (`useUser` pending): `PageShell` + header + `LoadingSpinner` — nothing else.
- **Error or absent profile** (`isError || !profile`): header + `ErrorState` with retry (`refetch`). The page has
  nothing honest to edit without the profile, so it never renders a partially empty form.
- **Ready:** the editable Profile card + the read-only Account details section.
- **Saving:** both action buttons are disabled and Save shows an inline `CircularProgress` while `isPending`.
- **Saved:** a success `AppBanner` — "Profile updated." — renders above the action bar.
- **Submit failure:** an `ErrorBanner` (`toShownError`), above the action bar.
- **Reset:** clears validation errors and both result alerts and restores the currently rendered profile values; no
  request is sent and the page does not navigate.

## Delete organization

Only the main owner (`useOwnedOrganization()`) sees this red card (`OrganizationDeletionCard`). **Request deletion** takes an
optional reason of at most 500 characters and asks once more. It writes `deletionRequestedAt` and `deletionReason`; the card then
shows between which two times we delete (`getDeletionWindow()`, 24 to 48 hours later) and **Keep my organization**, which clears both.

The app has no server, so **nothing is deleted automatically**: TableTune sees the request under Requests in
[Administration](administration.md) and deletes by hand. Until then everything works as before, and the owner
can also cancel after the trial has ended. During a pause they can't, because deleting begins with one: the card then asks them to
write to us. The whole team can read the organization document, so the reason is not secret, but no page shows it to them.

## Business Rules

1. **Self-service only.** The page reads and writes the signed-in user's own `users/{uid}` document — never another
   user's.
2. **Ungated.** No permission check; every dashboard role may open it.
3. **Editable slice is fixed.** Only `firstName`, `lastName`, and `phoneNumber` are written; the payload is rebuilt
   field-by-field with `updatedBy: user.id` (never a spread of form values), so pivot fields never leak. The RHF field
   remains `phone` (label/helper text unchanged) and is normalized to `phoneNumber` at submit: plausible input keeps its
   trimmed notation, while blank/whitespace/format-invalid input silently becomes `null` with no inline error. The form
   never reads, writes or deletes a legacy `phone` field; that rename is an operator-run migration.
4. **Email is not editable here.** It is displayed read-only; no settings page currently changes it.
5. **Role / organization / venues are never self-service** — displayed read-only from the profile document.
6. **Absent values render the shared em dash** (`—`), never an empty row; venue names are trimmed, blanks dropped, and
   an empty list renders the em dash.
7. **Save is not dirty-gated** — the button is enabled whenever the form is not submitting. (Validation runs on submit;
   the profile update is an idempotent write.)
8. **Email verification is out of scope**: no profile field drives a verification flow.
9. **Reset is local only** — it restores `user.firstName ?? ''`, `user.lastName ?? ''` and `user.phoneNumber ?? ''` via
   RHF `reset`, clears field errors and result alerts, never calls the write, and is a no-op while a submit is in flight.

## Edge Cases

| Case | Handling |
|------|----------|
| Profile still loading | Spinner (header only) |
| Profile read failed | `ErrorState` + retry                                  |
| Profile document absent | Same retryable `ErrorState` (no editable form) |
| No `organizationId` / unreadable org | Organization row shows `—`; the form is unaffected |
| Venue ids empty or unreadable | "Assigned venues" shows `—` |
| Phone left blank or whitespace-only | `phoneNumber` is written as `null`; no inline error and the save is not blocked |
| Invalid phone (letters or outside 7–15 digits) | Silently written as `null`; no inline error and the save is not blocked |
| Valid phone with surrounding whitespace | Trimmed notation is stored in `phoneNumber` |
| Save fails | Inline error alert; the form stays editable for retry |
| Saved then edited again | The success alert is cleared on the next submit before the result lands |
| Reset pressed with unsaved edits | Values restored from the currently rendered profile; errors/alerts cleared; no write |
| Reset pressed while saving | Reset is disabled and the hook guard ignores it — the in-flight edit is untouched |

## Dependencies

| Type | File | Purpose |
|------|------|---------|
| Page | `src/modules/settings/pages/AccountSettingsPage.tsx` | Orchestrates the profile read + enrichment |
| Component | `src/modules/settings/components/AccountProfileForm.tsx` | Editable first / last / phone form fields (phone saved as `phoneNumber`) |
| Component | `src/modules/settings/components/AccountOverviewCard.tsx` | Read-only email / role / org / venues rows |
| Component | `src/modules/settings/components/SettingsPanel.tsx` | Gradient `section` landmark with icon, title and helper |
| Hook | `src/modules/settings/hooks/useAccountForm.ts` | RHF form, silent form→nullable `phoneNumber` mapper, `useUpdateUser` submit + local `resetForm` |
| Styles | `src/modules/settings/styles/Settings.styles.ts` | Shared card tokens + generic settings action-bar/button/row primitives |
| Styles | `src/modules/settings/styles/GradientPanel.styles.ts` | Gradient panel surface, icon tile, tinted text and `panelFormSx` |
| Schema | `src/modules/settings/forms/accountSchema.ts` | `accountFormSchema` (Zod 4, required names only) + `AccountFormValues`; optional phone never blocks submit |
| Utils | `src/utils/roleUtils.ts` | `USER_ROLE_LABELS` display map, shared with the navigation drawer |
| Utils | `src/modules/settings/utils/profileDisplay.ts` | `displayText` / `displayVenueList` em-dash helpers |
| Shared | `src/utils/errors/appError.ts` | Turns a rejected mutation into what the banner shows |
| Types | `src/modules/settings/types.ts` | `AccountProfileFormProps`, `AccountOverviewCardProps` (`divided`), `AccountFormState` (`resetForm`) |
| Hook | `@/hooks/users.hooks` | `useUser`, `useUpdateUser` |
| Hook | `@/hooks/organizations.hooks` | `useOrganization` |
| Hook | `@/hooks/venues.hooks` | `useVenuesByIds` |
| Model | `src/types/firestore.ts` | `AppUser.phoneNumber: string \| null` (canonical), `UserRole` |
| Route | `src/modules/routes.tsx` | `/admin/settings/account` |

## Accessibility

- Inputs are labelled `FormField`s with correct `autoComplete` (`given-name`, `family-name`, `tel`); each error is
  wired through `error` / `helperText`.
- The page reads as a heading→form→section order; `SettingsPanel` renders a real `section` landmark with
  `aria-labelledby` pointing at its heading.
- Both actions are real buttons: Reset is `type='button'`, Save is `type='submit'`; Save's pending spinner is inline and
  does not hide the accessible button name ("Save"). Focus stays on the page because there is no dialog.
- Result alerts are `AppBanner`s announced in the normal flow.

## Related

- [Settings hub](settings.md) · [Settings — Security](settings-security.md) · [Settings — General](settings-general.md)
- Tracker: [Settings MVP Progress](../archive/settingsProgress.md)
