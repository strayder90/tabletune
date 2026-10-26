# Page: Settings — General

> Last verified: 2026-10-18 (self-service preferences page — shipped, stored-only)

## Purpose

The General sub-page (`/admin/settings/general`) lets an authenticated operator set three **display preferences** —
timezone, currency and date format — which are persisted on their own `users/{uid}` document under `preferences`.

> **Stored-only.** The MVP **persists** timezone, currency and date format but applies **none** of them across the app
> yet — there is no formatting or timezone layer, and date formats remain hardcoded in `src/utils/date-utils.ts`.
> The page states this in the UI ("Saved to your profile. They aren't applied across the app yet.") rather than
> implying an effect the app does not deliver. See [Preference reality](#preference-reality).
>
> **Language is not implemented** (no i18n layer) and is deliberately **not shown** — a control that persists nothing
> would be a lie.

It is **self-service and ungated**: every operator sets their own preferences. The page reads the signed-in `uid` and its
own `users/{uid}` document.

**Route configuration:** `src/modules/routes.tsx` (`admin/settings/general`, sibling of `admin/settings`)

## Route

| Property       | Value                                                                       |
|----------------|-----------------------------------------------------------------------------|
| **URL**        | `/admin/settings/general`                                                   |
| **Guard**      | `AuthorizationGuard` + `DashboardGuard` (delegated to the shared shell definition) |
| **Permission** | **None** — self-service; no `PermissionGuard` and no card-level gate          |
| **Layout**     | `DashboardLayout` (drawer + `DashboardViewProvider`)                         |
| **Back**       | `PageHeader onBack` → `navigate('/admin/settings')` (`backAriaLabel='Back to settings'`) |

## Data Flow

### Inputs

- **Signed-in uid** — `selectUser` from the Redux auth slice.
- **Profile document** — `useUser(authUser?.uid)`. **Gates the page**: `GeneralPreferencesForm` seeds its selects from
  the stored preferences and needs the profile for the `updatedBy` stamp.
- **Stored preferences** — `user.preferences`, resolved to a complete allow-listed set by `resolveUserPreferences`
  (missing, `null`, `{}`, partial, **and unrecognised** values each fall back to the matching default).

### Outputs

- `useUpdateUser().mutateAsync({userId: user.id, data: {preferences: {timezone, currency, dateFormat}, updatedBy: user.id}})`.
  Preferences go **only** to the user document (server state) — **never** to the Redux auth slice — and the
  `preferences` object is rebuilt field-by-field, never spread from form values. Success invalidates the user's query
  keys via the shared `useUpdateUser`.

### Preference reality

| Preference | Stored on `users/{uid}.preferences`? | Applies across the app in this MVP? | Why not |
|------------|:-----------------------------------:|:-----------------------------------:|---------|
| `timezone` | ✅ | ❌ stored-only | No timezone layer loaded; applying it affects all date rendering |
| `currency` | ✅ | ❌ stored-only | No currency layer; `depositCurrency` is a per-reservation field |
| `dateFormat` | ✅ | ❌ stored-only | Formats are hardcoded in `src/utils/date-utils.ts` |
| language | — | — | Deferred (no i18n); control omitted entirely |

## Layout

```
PageShell (default background)
├── PageHeader ("General", "Set your preferences for the app.", back → /admin/settings)
├── PageScrollArea
│   └── Grid → centred reading column {xs:12, sm:10, md:8, lg:6}
│       └── SettingsSectionCard "Preferences"
│           └── Stack spacing={2}
│               ├── GeneralPreferencesForm   (timezone / currency / date format selects + Save)
│               └── Typography (stored-only caption)
└── MobileBottomNav (only below the `sm` breakpoint)
```

### Fields

All three are MUI `Select`s (controlled) wired through React Hook Form's `Controller` — the project's pattern for
RHF + `TextField select`. Every persisted value is a member of the option array the schema is derived from, so no
free-text value can ever be stored.

| Field | Allow-list | Default when absent/unrecognised |
|-------|-----------|----------------------------------|
| Timezone | 18 IANA zones (`UTC`, `America/*`, `Europe/*`, `Africa/Cairo`, `Asia/*`, `Australia/Sydney`) | `UTC` |
| Currency | 10 ISO-4217 codes (`USD`, `EUR`, `GBP`, `AED`, `CAD`, `AUD`, `BRL`, `INR`, `JPY`, `SAR`) | `USD` |
| Date format | 5 patterns (`MMM D, YYYY`, `D MMM YYYY`, `DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`) | `MMM D, YYYY` (matches the app's current hardcoded format) |

- Submit button: **Save preferences**. Success alert: **"Preferences saved."**

## States

- **Loading** (`useUser` pending): header + `LoadingSpinner`.
- **Error or absent profile** (`isError || !profile`): header + `ErrorState` with retry (`refetch`) — no preferences to
  seed.
- **Ready:** the Preferences section with the three selects seeded from the resolved defaults/stored values.
- **Saving:** selects and button disabled while pending.
- **Saved:** success alert.
- **Submit failure:** error `Alert` with the normalised message.

## Business Rules

1. **Self-service only.** Reads and writes the signed-in user's own `users/{uid}` document.
2. **Ungated.** No permission check; every dashboard role may open it.
3. **Stored-only.** Preferences are persisted but applied nowhere globally yet — the UI says so explicitly, and no code
   path reads them for formatting.
4. **The allow-lists are the single source of truth.** The Zod schema derives its enums from the option arrays, and
   `resolveUserPreferences` rejects any stored value outside the list — an unknown value (e.g. written by an older
   client) can never reach a select and can never be stored.
5. **Preferences are resolved, never assumed.** Absent, partial, or unrecognised stored preferences resolve to the
   documented defaults so the page renders without a guard and never breaks.
6. **Preferences live in server state, not Redux.** They are written to the user document via `useUpdateUser` and read
   back through TanStack Query — never mirrored into the Redux auth slice.
7. **Language is not present.** No i18n layer exists; the control is omitted rather than faked.

## Edge Cases

| Case | Handling |
|------|----------|
| Profile loading | Header + spinner |
| Profile read fails or is absent | Retryable `ErrorState` |
| No stored preferences (`user.preferences` undefined) | All three selects seed from the defaults |
| Partial preferences | Missing fields fall back to defaults individually |
| Unrecognised stored value | Replaced by the matching default (never rendered) |
| Save fails | Inline error `Alert`; the selects keep the user's selection |

## Dependencies

| Type | File | Purpose |
|------|------|---------|
| Page | `src/modules/settings/pages/GeneralSettingsPage.tsx` | Profile gate + Preferences section + stored-only caption |
| Component | `src/modules/settings/components/GeneralPreferencesForm.tsx` | Three `Select`s + Save |
| Component | `src/modules/settings/components/SettingsSectionCard.tsx` | Titled `section` landmark wrapper |
| Hook | `src/modules/settings/hooks/useGeneralPreferencesForm.ts` | RHF + `Controller` + `useUpdateUser` submit |
| Schema | `src/modules/settings/forms/generalPreferencesSchema.ts` | `generalPreferencesSchema` (allow-list enums) |
| Constants | `src/modules/settings/constants/preferencesOptions.ts` | `TIMEZONE_OPTIONS`, `CURRENCY_OPTIONS`, `DATE_FORMAT_OPTIONS`, `DEFAULT_USER_PREFERENCES` |
| Utils | `src/modules/settings/utils/resolveUserPreferences.ts` | `resolveUserPreferences` — allow-list fallback resolver |
| Types | `src/modules/settings/types.ts` | `GeneralPreferencesFormProps`, `GeneralPreferencesFormState`, `PreferenceOption` |
| Model | `src/types/firestore.ts` | `UserPreferences`, `TimezoneValue`, `CurrencyValue`, `DateFormatValue` |
| Hook | `@/hooks/users.hooks` | `useUser`, `useUpdateUser` |
| Route | `src/modules/routes.tsx` | `/admin/settings/general` |

## Accessibility

- Each select is a labelled `TextField select` (`<Menu with role="listbox">` under MUI) with its error on
  `error` / `helperText`.
- Sections are a real `section` landmark (`aria-labelledby` → heading).
- The stored-only caption is plain body text in the normal reading order, so the caveat is not lost to assistive tech.
- The pending spinner sits inside the button and does not hide its accessible name ("Save preferences").

## Related

- [Settings hub](settings.md) · [Settings — Account](settings-account.md) · [Settings — Security](settings-security.md)
- Tracker: [Settings MVP Progress](../settingsProgress.md) (see §6 "Preference Reality")
