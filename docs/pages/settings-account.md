# Page: Settings — Account

> Last verified: 2026-11-27 (canonical nullable `phoneNumber` Save with silent blank/invalid → `null`; no legacy `phone` fallback; self-service profile page — shipped; inline dialog-matched geometry)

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
| **Layout**     | `DashboardLayout` (drawer + `DashboardViewProvider`)                         |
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
- `SettingsSectionCard` — titled section surface wrapping the overview rows.
- `useAccountForm` — React Hook Form state, submit and local reset.

## Layout

```
PageShell (default shell background)
├── PageHeader ("Account" / "Manage your personal profile details.", back → /admin/settings)
├── PageScrollArea
│   └── Grid container (justifyContent center) → Grid {xs:12, sm:10, md:8, lg:6}
│       └── Stack spacing={2}
│           ├── AccountProfileForm          (own Card — editable: first/last/phone form fields → phoneNumber on Save)
│           └── SettingsSectionCard "Account details"
│               └── AccountOverviewCard     (read-only rows: Email, Role, Organization, Assigned venues)
└── MobileBottomNav (only below the `sm` breakpoint)
```

- **Reading column** — a centred `Grid` item capped at `lg: 6` keeps the form a comfortable line length; no
  `withNavReserve` is set on `PageScrollArea` here (unlike the hub).
- `AccountProfileForm` renders its **own card** (rather than the shared `SettingsSectionCard`) because its "Profile"
  heading sits directly above the submit button of the form it labels; it reuses the shared card surface and section
  padding so it is visually indistinguishable from the sibling section.
- **Mobile bottom nav** uses the same section wiring as the other shell pages: `menu` toggles the drawer, `overview` /
  `events` / `reservations` navigate away.

### Visual contract (inline, dialog-matched geometry)

- Both cards keep the shared settings surface — `background.paper`, 1px `borderPrimary` border and
  `borderRadius: 2.5` (20px). The page stays **inline**: no `Dialog`, overlay, `Cancel`, auto-focus or unsaved-changes
  prompt. The add-event dialog is a visual reference only; nothing is imported from `@modules/events/*`.
- Profile inputs are `size='small'` in a `Stack spacing={1.5}` (12px rhythm) and use the shared field tokens
  (`backgroundInput`, `borderPrimary`, `borderFocus`) — no hardcoded colours.
- The result alerts are followed by a divided action bar — `borderTop: '1px solid'`, `borderColor: 'divider'`,
  `mt: 1.5`, `pt: 1.5` — holding exactly two small **outlined** buttons in DOM order **Reset, then Save**: Reset uses
  `warning.main`, Save uses `primary.main`. There is no `contained` variant in this form.
- The action bar is a **single inline row from `xs`**: both buttons share it with `gap: 1` (8px) and `minHeight: 44px`
  on mobile (equal flex below `sm`); from `sm` they take natural widths and the row is right-aligned. Buttons are never
  stacked or column-reversed.
- The read-only rows follow the same 12px rhythm: rows 2–4 carry a top `divider` border with `pt: 1.5`; there is no
  trailing divider and no `<Divider>` element — each label and value remain adjacent siblings.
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
- **Saved:** a success `Alert` — "Profile updated." — renders above the action bar.
- **Submit failure:** an error `Alert` with the uid-free normalised message (`toProfileWriteErrorMessage`), above the action bar.
- **Reset:** clears validation errors and both result alerts and restores the currently rendered profile values; no
  request is sent and the page does not navigate.

## Business Rules

1. **Self-service only.** The page reads and writes the signed-in user's own `users/{uid}` document — never another
   user's.
2. **Ungated.** No permission check; every dashboard role may open it.
3. **Editable slice is fixed.** Only `firstName`, `lastName`, and `phoneNumber` are written; the payload is rebuilt
   field-by-field with `updatedBy: user.id` (never a spread of form values), so pivot fields never leak. The RHF field
   remains `phone` (label/helper text unchanged) and is normalized to `phoneNumber` at submit: plausible input keeps its
   trimmed notation, while blank/whitespace/format-invalid input silently becomes `null` with no inline error. The form
   never reads, writes or deletes a legacy `phone` field; that rename is an operator-run migration. Saved first/last
   names are never overwritten by venue owner bootstrap — an existing profile is a strict no-op. Names overwritten by
   earlier bootstrap runs are not restored automatically; re-enter them once here (see [Venues](venues.md#business-rules)).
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
| Component | `src/modules/settings/components/SettingsSectionCard.tsx` | Titled `section` landmark wrapper |
| Hook | `src/modules/settings/hooks/useAccountForm.ts` | RHF form, silent form→nullable `phoneNumber` mapper, `useUpdateUser` submit + local `resetForm` |
| Styles | `src/modules/settings/styles/Settings.styles.ts` | Shared card/field tokens + generic settings action-bar/button/row primitives |
| Schema | `src/modules/settings/forms/accountSchema.ts` | `accountFormSchema` (Zod 4, required names only) + `AccountFormValues`; optional phone never blocks submit |
| Constants | `src/modules/settings/constants/accountLabels.ts` | `USER_ROLE_LABELS` display map |
| Utils | `src/modules/settings/utils/profileDisplay.ts` | `displayText` / `displayVenueList` em-dash helpers |
| Utils | `src/modules/settings/utils/submitErrorMessage.ts` | Normalises a rejected mutation into alert copy |
| Types | `src/modules/settings/types.ts` | `AccountProfileFormProps`, `AccountOverviewCardProps` (`divided`), `AccountFormState` (`resetForm`) |
| Hook | `@/hooks/users.hooks` | `useUser`, `useUpdateUser` |
| Hook | `@/hooks/organizations.hooks` | `useOrganization` |
| Hook | `@/hooks/venues.hooks` | `useVenuesByIds` |
| Model | `src/types/firestore.ts` | `AppUser.phoneNumber: string \| null` (canonical), `UserRole` |
| Route | `src/modules/routes.tsx` | `/admin/settings/account` |

## Accessibility

- Inputs are labelled `TextField`s with correct `autoComplete` (`given-name`, `family-name`, `tel`); each error is
  wired through `error` / `helperText`.
- The page reads as a heading→form→section order; `SettingsSectionCard` renders a real `section` landmark with
  `aria-labelledby` pointing at its heading.
- Both actions are real buttons: Reset is `type='button'`, Save is `type='submit'`; Save's pending spinner is inline and
  does not hide the accessible button name ("Save"). Focus stays on the page because there is no dialog.
- Result alerts are standard MUI `Alert`s announced in the normal flow.

## Related

- [Settings hub](settings.md) · [Settings — Security](settings-security.md) · [Settings — General](settings-general.md)
- Tracker: [Settings MVP Progress](../archive/settingsProgress.md)
