# Page: Settings — Account

> Last verified: 2026-10-18 (self-service profile page — shipped)

## Purpose

The Account sub-page (`/admin/settings/account`) lets an authenticated operator edit the editable slice of their **own**
profile — first name, last name and an optional phone number — and view the non-editable account facts (email, role,
organization, assigned venues) read-only.

It is **self-service and ungated**: every operator who can open the dashboard may manage their own profile, so there is
no permission to check beyond "is signed in" — which the route's `DashboardGuard` already answered. Role, organization,
and assigned venues are **never** editable here; email changes only through [Settings — Security](settings-security.md).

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

- `useUpdateUser().mutateAsync({userId: user.id, data: {firstName, lastName, phone, updatedBy: user.id}})` — writes
  only the editable fields (never a spread of the form values). On success TanStack Query invalidates
  `userKeys.detail(userId)` and `userKeys.all` (`['users']`), so every user list re-reads.

### Dependencies

- `AccountProfileForm` — the editable card (first/last/phone + Save).
- `AccountOverviewCard` — the read-only rows (Email, Role, Organization, Assigned venues).
- `SettingsSectionCard` — titled section surface wrapping the overview rows.
- `useAccountForm` — React Hook Form state + submit.

## Layout

```
PageShell (default shell background)
├── PageHeader ("Account" / "Manage your personal profile details.", back → /admin/settings)
├── PageScrollArea
│   └── Grid container (justifyContent center) → Grid {xs:12, sm:10, md:8, lg:6}
│       └── Stack spacing={2}
│           ├── AccountProfileForm          (own Card — editable: first/last/phone + "Save changes")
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

### Fields

| Field | Source | Editable | Validation |
|-------|--------|:--------:|------------|
| First name | `user.firstName` | ✅ | required, trimmed, non-empty |
| Last name | `user.lastName` | ✅ | required, trimmed, non-empty |
| Phone number | `user.phone ?? ''` | ✅ (optional) | omit OK; if present 7–15 digits, optional `+`, no letters — helper text "Optional — used for staff contact only." |
| Email | `user.email` | ❌ read-only | shown in "Account details"; changes via Security |
| Role | `USER_ROLE_LABELS[user.role]` | ❌ read-only | exhaustive `Record<UserRole, string>` — a new role fails the type-check until it has copy |
| Organization | resolved org name | ❌ read-only | em-dash placeholder when absent |
| Assigned venues | resolved venue names (comma-joined) | ❌ read-only | em-dash placeholder when empty |

## States

- **Loading** (`useUser` pending): `PageShell` + header + `LoadingSpinner` — nothing else.
- **Error or absent profile** (`isError || !profile`): header + `ErrorState` with retry (`refetch`). The page has
  nothing honest to edit without the profile, so it never renders a partially empty form.
- **Ready:** the editable Profile card + the read-only Account details section.
- **Saving:** the submit button shows an inline `CircularProgress` and inputs are disabled while `isPending`.
- **Saved:** a success `Alert` — "Profile updated." — replaces nothing; it renders above the submit row.
- **Submit failure:** an error `Alert` with the normalised message (`toSubmitErrorMessage`).

## Business Rules

1. **Self-service only.** The page reads and writes the signed-in user's own `users/{uid}` document — never another
   user's.
2. **Ungated.** No permission check; every dashboard role may open it.
3. **Editable slice is fixed.** Only `firstName`, `lastName`, and `phone` are written; the payload is rebuilt
   field-by-field with `updatedBy: user.id` (never a spread of form values), so pivot fields never leak.
4. **Email is not editable here.** It is displayed read-only and changes only through the Security surface.
5. **Role / organization / venues are never self-service** — displayed read-only from the profile document.
6. **Absent values render the shared em dash** (`—`), never an empty row; venue names are trimmed, blanks dropped, and
   an empty list renders the em dash.
7. **Save is not dirty-gated** — the button is enabled whenever the form is not submitting. (Validation runs on submit;
   the profile update is an idempotent write.)
7. **Email verification is out of scope**: no profile field drives a verification flow.

## Edge Cases

| Case | Handling |
|------|----------|
| Profile still loading | Spinner (header only) |
| Profile read failed | `ErrorState` + retry                                  |
| Profile document absent | Same retryable `ErrorState` (no editable form) |
| No `organizationId` / unreadable org | Organization row shows `—`; the form is unaffected |
| Venue ids empty or unreadable | "Assigned venues" shows `—` |
| Phone left blank | Stored as an empty/omitted optional value |
| Invalid phone | Inline field error "Enter a valid phone number"; submit blocked |
| Save fails | Inline error alert; the form stays editable for retry |
| Saved then edited again | The success alert is cleared on the next submit before the result lands |

## Dependencies

| Type | File | Purpose |
|------|------|---------|
| Page | `src/modules/settings/pages/AccountSettingsPage.tsx` | Orchestrates the profile read + enrichment |
| Component | `src/modules/settings/components/AccountProfileForm.tsx` | Editable first / last / phone form |
| Component | `src/modules/settings/components/AccountOverviewCard.tsx` | Read-only email / role / org / venues rows |
| Component | `src/modules/settings/components/SettingsSectionCard.tsx` | Titled `section` landmark wrapper |
| Hook | `src/modules/settings/hooks/useAccountForm.ts` | RHF form + `useUpdateUser` submit |
| Schema | `src/modules/settings/forms/accountSchema.ts` | `accountFormSchema` (Zod 4) + `AccountFormValues` |
| Constants | `src/modules/settings/constants/accountLabels.ts` | `USER_ROLE_LABELS` display map |
| Utils | `src/modules/settings/utils/profileDisplay.ts` | `displayText` / `displayVenueList` em-dash helpers |
| Utils | `src/modules/settings/utils/submitErrorMessage.ts` | Normalises a rejected mutation into alert copy |
| Types | `src/modules/settings/types.ts` | `AccountProfileFormProps`, `AccountOverviewCardProps`, `AccountFormState` |
| Hook | `@/hooks/users.hooks` | `useUser`, `useUpdateUser` |
| Hook | `@/hooks/organizations.hooks` | `useOrganization` |
| Hook | `@/hooks/venues.hooks` | `useVenuesByIds` |
| Model | `src/types/firestore.ts` | `AppUser.phone?`, `UserRole` |
| Route | `src/modules/routes.tsx` | `/admin/settings/account` |

## Accessibility

- Inputs are labelled `TextField`s with correct `autoComplete` (`given-name`, `family-name`, `tel`); each error is
  wired through `error` / `helperText`.
- The page reads as a heading→form→section order; `SettingsSectionCard` renders a real `section` landmark with
  `aria-labelledby` pointing at its heading.
- The submit button's pending spinner is inline and does not hide the accessible button name ("Save changes").
- Result alerts are standard MUI `Alert`s announced in the normal flow.

## Related

- [Settings hub](settings.md) · [Settings — Security](settings-security.md) · [Settings — General](settings-general.md)
- Tracker: [Settings MVP Progress](../settingsProgress.md)
