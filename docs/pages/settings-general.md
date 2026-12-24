# Page: Settings — General

> Last verified: 2026-12-24 (self-service preferences page — shipped, stored-only; gradient `SettingsPanel`)

## Purpose

The General sub-page (`/admin/settings/general`) lets an authenticated operator set three **display preferences** —
timezone, currency and date format — which are persisted on their own `users/{uid}` document under `preferences`.

> **Stored-only.** The MVP **persists** timezone, currency and date format but applies **none** of them across the app
> yet — there is no formatting or timezone layer, and date formats remain hardcoded in `src/utils/date-utils.ts`.
> The page states this in the UI ("Saved to your profile. They aren't applied across the app yet.") rather than
> implying an effect the app does not deliver. See [Preference reality](#preference-reality).
>
> Language selection is available in the [navigation drawer](navigation-drawer.md). It is saved on the device;
> translations are pending and the selection does not yet change the interface.

It is **self-service and ungated**: every operator sets their own preferences. The page reads the signed-in `uid` and its
own `users/{uid}` document.

**Route configuration:** `src/modules/routes.tsx` (`admin/settings/general`, sibling of `admin/settings`)

## Route

| Property       | Value                                                                       |
|----------------|-----------------------------------------------------------------------------|
| **URL**        | `/admin/settings/general`                                                   |
| **Guard**      | `AuthorizationGuard` + `DashboardGuard` (delegated to the shared shell definition) |
| **Permission** | **None** — self-service; no `PermissionGuard` and no card-level gate          |
| **Layout**     | `DashboardLayout` (drawer)                                                   |
| **Back**       | `PageHeader onBack` → `navigate('/admin/settings')` (`backAriaLabel='Back to settings'`) |

## Data Flow

### Inputs

- **Signed-in uid** — `selectUser` from the Redux auth slice.
- **Profile document** — `useUser(authUser?.uid)`. **Gates the page**: `GeneralPreferencesForm` seeds its fields from
  the stored preferences and needs the profile for the `updatedBy` stamp.
- **Stored preferences** — `user.preferences`, resolved to a complete, valid set by `resolveUserPreferences`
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
| language | No, device-local in the drawer | ❌ stored-only | Translations are pending |

## Layout

```
PageShell (default background)
├── PageHeader ("General", "Set your preferences for the app.", back → /admin/settings)
├── PageScrollArea
│   └── Grid → centred reading column {xs:12, sm:10, md:8, lg:6}
│       └── SettingsPanel "Preferences"
│           └── Stack spacing={1.5}
│               ├── GeneralPreferencesForm   (timezone list, currency and date format selects, Reset and Save)
│               └── Typography (stored-only caption with an info icon)
└── MobileBottomNav (only below the `sm` breakpoint)
```

### Fields

All three are controlled and wired through React Hook Form's `Controller`. Timezone is a searchable list; currency and
date format are selects whose schema is derived from their option arrays. Text typed into the timezone search is never
stored, only a picked zone.

| Field | Choices | Default when absent/unrecognised |
|-------|-----------|----------------------------------|
| Timezone | The list and search of the [**Venue timezone** field](venues.md) (`src/utils/venue-timezones.ts`): `UTC` plus the runtime's IANA zones, without Asia, India, Pacific, Atlantic, Australia, Africa, Antarctica and Arctic | `UTC` |
| Currency | 10 ISO-4217 codes (`USD`, `EUR`, `GBP`, `AED`, `CAD`, `AUD`, `BRL`, `INR`, `JPY`, `SAR`) | `EUR` |
| Date format | 5 patterns (`MMM D, YYYY`, `D MMM YYYY`, `DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`) | `DD/MM/YYYY` |

- A saved timezone from an excluded region (e.g. `Asia/Tokyo`, offered here before) stays selected and saved until another
  one is picked, as on a venue.
- Submit button: **Save preferences**. Success alert: **"Preferences saved."**
- **Reset** (outlined) selects the three defaults above and clears errors and alerts. It writes nothing: the defaults are
  stored on the next save.

### Visual contract (shared settings geometry)

- The card is a `SettingsPanel`, as on Account and Billing: dark surface, a border that runs from blue to purple, and an
  icon tile beside the title and its helper line. `panelFormSx` tints the labels and input borders blue; the label icons
  get `iconColor='primary.main'`.
- Timezone is a `TimezonePreference` (an `Autocomplete`), the other two a `PreferenceSelect` (a `Select`). All are built on
  `FormField` (icon and label above the input) in a `Stack spacing={1.5}` (12px rhythm), 44px tall at every width.
- The arrow points right, and down while the list is open. `useListBelow` opens the list **below** the field and sizes it
  to end above the mobile bottom bar (drawn over menus) or the on-screen keyboard; the list scrolls inside. A field with
  little room below it moves up first. The list opens when the press **ends**: moving the field during a press would let
  the release pick an option. Other forms keep the `FormField` default, which opens upwards.
- The stored-only caption is `body2` text behind an info icon, in the normal reading order, 12px below the form inside the
  same wrapper; it is not a field or a divider row.
- The success/error alert is followed by one action bar (`mt: 1.5`, `pt: 1.5`, `gap: 1`) without the divider that Account
  and Security draw (`divided={false}` on `SettingsFormActions`): right-aligned and inline from `xs`. It holds **Reset, then Save
  preferences** (filled with `gradientPrimary`), both `minHeight: 44px`. They share the row below `sm` and take natural
  widths from `sm`; they never stack or column-reverse. There is no `Cancel` or dialog.
- The geometry comes from the generic shared primitives in
  `src/modules/settings/styles/Settings.styles.ts` (`settingsActionBarSx`, `settingsActionButtonSx`), the same objects
  Account and Security use; no cross-module import or new token is involved.

## States

- **Loading** (`useUser` pending): header + `LoadingSpinner`.
- **Error or absent profile** (`isError || !profile`): header + `ErrorState` with retry (`refetch`) — no preferences to
  seed.
- **Ready:** the Preferences section with the three fields seeded from the resolved defaults/stored values.
- **Saving:** fields and buttons disabled while pending.
- **Saved:** success alert.
- **Submit failure:** error `Alert` with the normalised message.

## Business Rules

1. **Self-service only.** Reads and writes the signed-in user's own `users/{uid}` document.
2. **Ungated.** No permission check; every dashboard role may open it.
3. **Stored-only.** Preferences are persisted but applied nowhere globally yet — the UI says so explicitly, and no code
   path reads them for formatting.
4. **Unknown values are never shown or stored.** For currency and date format the option arrays are the single source of
   truth: the Zod schema and `resolveUserPreferences` reject anything outside them. A timezone only has to be a real zone,
   so that a saved one the list does not offer stays valid.
5. **Preferences are resolved, never assumed.** Absent, partial, or unrecognised stored preferences resolve to the
   documented defaults so the page renders without a guard and never breaks.
6. **Preferences live in server state, not Redux.** They are written to the user document via `useUpdateUser` and read
   back through TanStack Query — never mirrored into the Redux auth slice.
7. **Language is separate.** The navigation drawer stores the selection on the device for the signed-in user.

## Edge Cases

| Case | Handling |
|------|----------|
| Profile loading | Header + spinner |
| Profile read fails or is absent | Retryable `ErrorState` |
| No stored preferences (`user.preferences` undefined) | All three fields seed from the defaults |
| Partial preferences | Missing fields fall back to defaults individually |
| Unrecognised stored value | Replaced by the matching default (never rendered) |
| Saved timezone the list does not offer | Shown and kept until another is picked |
| Save fails | Inline error `Alert`; the fields keep the user's selection |

## Dependencies

| Type | File | Purpose |
|------|------|---------|
| Page | `src/modules/settings/pages/GeneralSettingsPage.tsx` | Profile gate + Preferences section + stored-only caption |
| Component | `src/modules/settings/components/GeneralPreferencesForm.tsx` | Three fields + Reset and Save |
| Component | `src/modules/settings/components/TimezonePreference.tsx` | Searchable timezone list with the venue form's zones |
| Component | `src/modules/settings/components/PreferenceSelect.tsx` | Select whose list opens below the field |
| Component | `src/modules/settings/components/SettingsPanel.tsx` | Gradient `section` landmark with icon, title and helper |
| Hook | `src/modules/settings/hooks/useListBelow.ts` | Keeps an open list between its field and the bottom bar or keyboard |
| Hook | `src/modules/settings/hooks/useGeneralPreferencesForm.ts` | RHF + `Controller` + `useUpdateUser` submit |
| Schema | `src/modules/settings/forms/generalPreferencesSchema.ts` | `generalPreferencesSchema` (allow-list enums, valid timezone) |
| Constants | `src/modules/settings/constants/preferencesOptions.ts` | `CURRENCY_OPTIONS`, `DATE_FORMAT_OPTIONS`, `DEFAULT_USER_PREFERENCES` |
| Utils | `src/modules/settings/utils/resolveUserPreferences.ts` | `resolveUserPreferences` — fallback to defaults |
| Utils | `src/utils/venue-timezones.ts` | Timezone list, search and validity check, shared with venues |
| Types | `src/modules/settings/types.ts` | `GeneralPreferencesFormProps`, `GeneralPreferencesFormState`, `PreferenceOption` |
| Styles | `src/modules/settings/styles/Settings.styles.ts` | Generic settings action-bar/button primitives |
| Styles | `src/modules/settings/styles/GradientPanel.styles.ts` | Gradient panel surface, tinted text and `panelFormSx` |
| Model | `src/types/firestore.ts` | `UserPreferences`, `CurrencyValue`, `DateFormatValue` |
| Hook | `@/hooks/users.hooks` | `useUser`, `useUpdateUser` |
| Route | `src/modules/routes.tsx` | `/admin/settings/general` |

## Accessibility

- Each field is a labelled `combobox` that opens a `listbox`, with its error on `error` / `helperText`. All work with the
  keyboard.
- Sections are a real `section` landmark (`aria-labelledby` → heading).
- The stored-only caption is body text in the normal reading order (its icon is decorative), so the caveat is not lost to assistive tech.
- The pending spinner sits inside the button and does not hide its accessible name ("Save preferences").

## Related

- [Settings hub](settings.md) · [Settings — Account](settings-account.md) · [Settings — Security](settings-security.md)
- Tracker: [Settings MVP Progress](../archive/settingsProgress.md) (see §6 "Preference Reality")
