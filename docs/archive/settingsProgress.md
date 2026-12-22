# Settings — MVP Progress Tracker

> **Living document.** This is the canonical, continuously-updated tracker for the
> **MVP Settings** work (Tier 1 + General/Preferences). Update the status
> checkboxes, add a dated entry to the Change log, and bump "Last updated"
> whenever a slice lands — do **not** create a competing tracker.
> Last updated: **2026-11-27** (Account Save writes canonical nullable `phoneNumber`; legacy `phone` is removed by operator migration; owner bootstrap is atomic and preserves Account Profile names)

- **Feature owner surface:** `/admin/settings` (existing hub) + new sub-routes
- **Origin**: Tier 1 "Account / Security" decisions + the General/Preferences
  extension agreed with the user (see Confirmed Decisions).
- **Related docs:** `docs/pages/settings.md` (hub), `docs/pages/staff.md`
  (users), `docs/progress.md` (project-wide phases).

---

## 1. Purpose & Scope

Deliver the **first real settings pages** for TableTune so an authenticated
operator can self-serve their own account on top of the existing Settings hub:

1. **Account / Profile** — edit the editable parts of your profile.
2. **Security** — change password (password-only since 2026-11-26; email change and reset mail are retained code, not page actions).
3. **General / Preferences** — persist timezone / currency / date format on the
   user's profile.

**In scope (this work):** the three pages above, the navigation cards for them,
the auth-service methods they need, the canonical nullable `phoneNumber` and
`preferences` model fields, and their tests/docs.

**Explicitly out of scope (do not build now):**
- Language / i18n — no i18n layer exists; the language control is hidden.
- Applying timezone/currency/date-format **globally** (no formatting/timezone
  layer exists yet) — see §6 for what takes effect vs stored-only.
- Any other settings category (Venue, Notifications, Appearance, …).
- "Forgot password" link on the login page (a logged-out flow — noted as a
  follow-up, not part of this scope).

---

## 2. Confirmed Decisions

These four decisions were confirmed with the user and are **frozen** for this
work. Re-open only with an explicit new instruction.

| # | Decision | Detail |
|---|----------|--------|
| D1 | **Tier 1 must fully finish** | (a) Account/Profile: edit `firstName`, `lastName`, `phone`; **view read-only** email / role / organization / venues. (b) Security: change password, change email, send password reset. |
| D2 | **General/Preferences in scope** | Persist **timezone**, **currency**, **date format** on the user's profile. **Language is deferred** (no i18n layer) — omit/hide it. |
| D3 | **`phone` added to the user profile** | Optional. Purpose: account/staff contact number (staff directory now; future recovery/notifications/reservation contact). **MVP = stored + editable only — no automation.** |
| D4 | **Card visibility** | Keep only the cards needed now — **Account, Security, General**. Comment out the rest in `src/modules/settings/constants/settingsCategories.ts` (Venue, Reservations, Operations, Team & Access, Notifications, Appearance, Integrations, Subscription & Billing) so they can be re-enabled later. |
| D5 | **Email change mechanism** | Use immediate `updateEmail` **+ reauthentication** — **not** `verifyBeforeUpdateEmail`. |

> **2026-11-27 field-naming note (D1/D3 are NOT re-opened):** the frozen wording above stays verbatim. The Account form
> still exposes one optional phone input, but Save now writes canonical `users/{uid}.phoneNumber: string | null`; blank,
> whitespace-only and format-invalid input is silently normalized to `null` with no inline error. The former legacy
> `phone` read fallback is removed; stored `phone` data is deleted only by the operator-run migration scripts.

> **SecurityCard fate (D4 addendum):** the static informational `SecurityCard`
> ("Your data is secure and encrypted" / "Coming soon" / disabled "Learn more")
> **stops rendering on the hub** for this MVP — its "Coming soon" chip is now
> false and it duplicates the new navigable Security card. Keep the component
> file + its test in the repo for future reuse (a branded security strip), just
> don't render it. If instead kept, its copy must drop "Coming soon" and the
> disabled button. **Chosen: stop rendering (comment out in `SettingsPage`).**

> **2026-11-26 scope note:** `/admin/settings/security` now renders only the Password section. D1(b)'s email-change and
> password-reset capabilities remain in the repository as retained code but are not page surfaces; see
> [page doc](../pages/settings-security.md).

---

## 3. Status Checklist

Status legend: `[ ]` pending · `[~]` in progress · `[x]` done.

### Tier 1 — must fully finish

- [x] **Account / Profile page** (`/admin/settings/account`)
  - [x] Editable: `firstName`, `lastName`, `phone` form field → saved as nullable `phoneNumber` (blank/invalid → `null`)
  - [x] Read-only: email, role, organization, assigned venues
  - [x] Zod schema + RHF form hook (mirror `loginSchema` / `useLoginForm`)
  - [x] Save via `useUpdateUser`; invalidate `['users']`
  - [x] Tests (≥90%)
- [x] **Security page** (`/admin/settings/security`) — password-only since 2026-11-26
  - [x] Change password (current + new + confirm; reauth)
  - [x] Change email (reauth; immediate `updateEmail`) — retained code; not rendered on this page since 2026-11-26
  - [x] Send password-reset email (to account email) — retained code; not rendered on this page since 2026-11-26
  - [x] Tests (≥90%)
- [x] **Reauthentication handling**
  - [x] Handle `auth/requires-recent-login` (re-auth up-front with the current password; message mapped at form level)
  - [x] Wrong-current-password error surfaced
- [x] **Auth service additions** (`src/modules/authorization/services/authService.ts`)
  - [x] `updateUserPassword(newPassword)`
  - [x] `updateUserEmail(newEmail)`
  - [x] `sendUserPasswordResetEmail(email)`
  - [x] reauthentication helper (`reauthenticateUser` / `EmailAuthProvider`)
  - [x] Map new error codes into `AUTH_ERROR_MESSAGES`
  - [x] Service tests
- [x] **Cards visibility** (`settingsCategories.ts`)
  - [x] Add **Account** card → `/admin/settings/account`
  - [x] Add **Security** card → `/admin/settings/security`
  - [x] Enable **General** card → `/admin/settings/general`
  - [x] Comment out (preserve) the other 8 entries
  - [x] Update `settingsCategories` + `SettingsPage` tests for the new catalogue
- [x] **Schema / model**
  - [x] `AppUser.phoneNumber: string | null` (canonical; legacy `phone` removed)
  - [x] DTOs (`CreateAppUserInput.phoneNumber?` and `UpdateAppUserInput.phoneNumber?`)
  - [x] Rules note captured (no rules change — see §5)
- [x] **Routes**
  - [x] `admin/settings/account`, `admin/settings/security`, `admin/settings/general`
  - [x] Sibling of `admin/settings` (ungated) under `DashboardGuard → DashboardLayout`

### General / Preferences

- [x] `AppUser.preferences?: UserPreferences` (`{timezone?, currency?, dateFormat?}`)
- [x] DTO updates (`UpdateAppUserInput.preferences?`)
- [x] General/Preferences page (`/admin/settings/general`)
  - [x] Timezone select (stored)
  - [x] Currency select (stored)
  - [x] Date format select (stored)
  - [x] **Language control omitted/hidden** (deferred)
  - [x] Preferences persisted on the user doc (never Redux auth slice)
  - [x] Defaults resolved when absent
  - [x] Tests (≥90%)

### Cross-cutting

- [x] Firestore rules — **no change required** (confirmed; owner self-update permits non-pivot fields, `role` / `organizationId` / `venueIds` / `roleId` stay frozen)
- [x] `docs/pages/settings.md` updated (sub-routes, new cards, SecurityCard)
- [x] Sub-page docs created: `docs/pages/settings-account.md`, `docs/pages/settings-security.md`, `docs/pages/settings-general.md`
- [x] `docs/index.md` reference to this tracker *(done 2026-10-17)*
- [x] `npm run lint && npm run typecheck:prod && npm test` green (verified 2026-10-18: typecheck + lint clean; 293 tests green across settings + account/organizations hooks + authService suites)
- [x] ≥90% coverage on every new file (verified 2026-10-18: `src/modules/settings` at 99.36% stmts / 97.59% branch / 98.87% funcs)

### Phase structure

```
Tier 1  →  [x] Account  +  Security  +  cards visibility  +  auth service  +  schema (nullable phoneNumber only)
General →  [x] Preferences schema (timezone/currency/dateFormat)  +  General page  (language omitted)
Tier 2 →  future: re-enable Venue / Notifications / Reservations / Operations /
          Team & Access / Appearance / Integrations / Subscription & Billing;
          i18n (language); wire preferences into real formatting; forgot-password on login
```

---

## 4. Routes & Cards

| Card | Destination | Status |
|------|-------------|--------|
| Account | `/admin/settings/account` | ✅ shipped — [page doc](../pages/settings-account.md) |
| Security | `/admin/settings/security` | ✅ shipped — [page doc](../pages/settings-security.md) |
| General | `/admin/settings/general` | ✅ shipped — [page doc](../pages/settings-general.md) |
| Venue, Reservations, Operations, Team & Access, Notifications, Appearance, Integrations, Subscription & Billing | — | commented out (preserve) — Tier 2 |
| SecurityCard (static) | — | not rendered (component + test kept) |

| Route | Page | Guard | Notes |
|-------|------|-------|-------|
| `/admin/settings` | hub (existing) | ungated | renders only Account / Security / General cards now |
| `/admin/settings/account` | Account | ungated (self-service) | edit name/phone (saved as nullable `phoneNumber`); email/role/org/venues read-only |
| `/admin/settings/security` | Security | ungated (self-service) | password + reauth (password-only since 2026-11-26; email/reset code retained, not rendered) |
| `/admin/settings/general` | General | ungated (self-service) | timezone / currency / dateFormat |

- Sub-routes render as **siblings of `admin/settings`** inside
  `DashboardGuard → DashboardLayout` — the same place the hub sits in
  `src/modules/routes.tsx`, i.e. **outside** the `dashboard.view` guard group, so
  any authenticated dashboard user can reach their own account.
- All three are **self-service**: no permission gate, because every operator may
  manage their own profile. Do not gate them.
- **`account`/`security`/`general` cards are ungated** (visible to everyone);
  the hub continues to filter via `isSettingsGateSatisfied`.

> **Nav-loss check:** commenting out Venue / Team & Access removes their links
> from the *hub* only. `/venues` and `/admin/staff` remain reachable from the
> drawer (Administration), so no destination becomes unreachable. Restore the
> two cards when the user is ready.

---

## 5. Business Rules (reference)

### Permissions
- **Self-service only.** Each page reads the signed-in `uid` and its own
  `users/{uid}` doc; no cross-user editing.
- **All dashboard users** may open Account / Security / General (ungated).
- Role, organization and venues are **never** editable here.
- No Firestore **rules change** is needed: the owner self-update branch permits
  writing any non-pivot field, and only `role`, `organizationId`, `venueIds`,
  `roleId` are locked. `phoneNumber` and `preferences` are non-pivot.
  ⚠️ `updateUser` spreads data verbatim and the rules do **not** validate free
  fields — the **TypeScript DTO is the guard**; never send pivot fields.

### Validation
- `firstName`, `lastName`: required, trimmed, non-empty (match staff-create).
- `email`: required format `z.email()` in the retained `changeEmailSchema`; no settings page changes it now.
- `phone`: the unchanged optional form field; no schema error — blank/invalid values are saved as `phoneNumber: null` by the submit mapper.
- new password: min 8 (match login / staff-create), confirmed must match.
- `preferences`: enums from an allow-list; unknown values rejected.

### Defaults (when absent) — decided 2026-10-18
- `timezone` → `'UTC'` (no local-zone detection in MVP).
- `currency` → `'USD'` (matches existing test data).
- `dateFormat` → the current hardcoded format (`'MMM D, YYYY'`).
- Missing **or unrecognised** values each resolve to the matching default, so
  missing preferences must **never** break rendering (`resolveUserPreferences`).

### Reauth
- `updatePassword` / `updateEmail` require a recent login. On
  `auth/requires-recent-login`, ask the current password and retry; never store
  it beyond the call.
- Wrong current password → clear inline error.

### Email change consistency (retained code; not rendered by any current settings page)
- `updateEmail` changes Auth; the Firestore `AppUser.email` must be updated too
  (two writes). Keep them consistent; surface a recoverable error if the second
  fails. Auth listener re-syncs Redux auth state.

---

## 6. Preference Reality (what takes effect)

Honest MVP position — **persist all three, apply none globally yet**:

| Preference | Store | Takes effect in MVP? | Why |
|------------|:-----:|----------------------|-----|
| timezone | ✅ | ❌ stored-only | dayjs has no `utc`/`timezone` plugin loaded; applying affects all date rendering. |
| currency | ✅ | ❌ stored-only | No currency layer; `depositCurrency` is a per-reservation field. |
| date format | ✅ | ❌ stored-only | Formats are hardcoded in `src/utils/date-utils.ts` (pure functions used broadly). |
| language | — | — | Deferred (no i18n). Hidden. |

Wiring them into real rendering later = a formatting/timezone layer (Tier 2).
**Do not fake** the effect by showing a preference the app ignores.

---

## 7. Change Log / Decisions

### 2026-10-17 — BA stage: feasibility + tracker created
- Created this tracker (`docs/settingsProgress.md`) and referenced it from
  `docs/index.md`.
- Confirmed decisions D1–D5 recorded above.
- **SecurityCard:** stop rendering on the hub (component + test preserved).
- **No Firestore rules change** required for `phone`/`preferences`.
- **Preference reality:** all three persist; none applied globally in MVP
  (documented in §6).
- Open items handed to planner/architect:
  - Exact `UserPreferences` enum values (timezone/currency/date formats).
  - Applying timezone/currency/dateFormat — deferred, not faked.
  - Organization display name needs a `useOrganization` hook (only the service
    `src/services/organizations.ts` exists today).
  - Whether to add a "Forgot password" link on the login page (follow-up).
  - Update `docs/pages/settings.md` + settings tests when the catalogue changes.

### 2026-10-18 — MVP shipped: hub + Account / Security / General
- **Hub:** `/admin/settings` now renders only the three navigable cards —
  Account / Security / General. The static `SecurityCard` is no longer rendered
  (component + test kept). The other eight categories stay commented out in
  `settingsCategories.ts`.
- **Account** (`/admin/settings/account`): edits `firstName` / `lastName` /
  `phone`; email / role / organization / venues are read-only. Organization name
  resolves through the new `useOrganization`; venues through `useVenuesByIds`;
  absent values render the shared em-dash placeholder.
- **Security** (`/admin/settings/security`): change password, change email
  (re-auth + immediate `updateEmail` + Firestore mirror), send reset email.
- **General** (`/admin/settings/general`): timezone / currency / dateFormat
  persisted to the user doc; language omitted. All three stay **stored-only**
  (§6 unchanged).
- **Auth service:** added `reauthenticateUser`, `updateUserPassword`,
  `updateUserEmail`, `sendUserPasswordResetEmail` (+ error-code mapping) in
  `@modules/authorization/services/authService.ts`.
- **Bridge:** settings reaches those mutations only through the shared
  `@/hooks/account.hooks.ts` (`useChangePassword` / `useChangeEmail` /
  `useSendPasswordResetEmail`) — recorded as the **eighth sanctioned exception**
  in `.ai/rules/module-rules.md`.
- **New shared hooks:** `@/hooks/organizations.hooks` (`useOrganization`) and the
  `organizationKeys` entry in `src/hooks/queryKeys.ts`.
- **Preference enum values decided** (see §5): `TIMEZONE_OPTIONS`,
  `CURRENCY_OPTIONS`, `DATE_FORMAT_OPTIONS` in
  `src/modules/settings/constants/preferencesOptions.ts`.
- **Docs:** `docs/pages/settings.md` rewritten; new `settings-account.md` /
  `settings-security.md` / `settings-general.md`; `docs/index.md`,
  `docs/stack/routing.md`, `docs/stack/auth-flow.md`, and the `.ai/` route +
  module rules updated.
- **Verification (2026-10-18):** `typecheck:prod` + `eslint` clean; 293 tests
  green; `src/modules/settings` coverage 99.36% stmts / 97.59% branch /
  98.87% funcs.

### 2026-11-26 — Security page reduced to password only
- `/admin/settings/security` now renders one Password section; the header helper is "Manage your account security."
- Email-change and password-reset code stays in the repository as reusable units but is no longer rendered on this page.
- Cross-references reconciled: `docs/pages/settings-account.md`, `docs/pages/settings-security.md`, and this tracker.

### 2026-11-26 — Account Save persists canonical `phoneNumber` (superseded by the 2026-11-27 nullable-rename entry below)
- `/admin/settings/account` Save now writes `users/{uid}.phoneNumber` with the value of the unchanged `phone` form
  field; the exact DTO is `{firstName, lastName, phoneNumber, updatedBy}`, with no `phone` key and no form/schema/UI
  rename.
- Seeding and local reset use `user.phoneNumber ?? user.phone ?? ''`: legacy-only profiles still prefill, and a
  canonical value always wins when both exist. Stored legacy `phone` values are left untouched.
- `AppUser` / `UpdateAppUserInput` gained optional `phoneNumber`; `AppUser.phone` / `UpdateAppUserInput.phone` are
  deprecated read-only compatibility fields. `CreateAppUserInput` is unchanged.
- `NO_MIGRATION_REQUIRED`: no rules, index, service, shared users-hook, query-key or guest/reservation change; the
  earlier "no rules change" entries (§7, 2026-10-17) still hold for this field.
- Frozen D1/D3 wording in §2 was **not re-opened**; this is a field-naming change at the form→Firestore boundary only.
- Docs updated: `docs/pages/settings-account.md`, `docs/architecture/firestore-data-model.md`, and this tracker.

### 2026-11-27 — Owner bootstrap preserves Account Profile names (code landed in `9ed84cb`, 2026-11-26)
- `/venues`, `/onboarding`, and venue-create success share `useEnsureOwnerUserDoc`: a resolved `users/{uid}` is a strict
  no-op (no create, no update, no role seed, no `updatedAt` stamp); only a resolved-absent doc is created once with
  `uid` / `organizationId: uid`, default `Venue` / `Owner` names, `user.email ?? ''`, and `venue_owner` role, then
  default org roles are seeded after that successful create.
- An unresolved/failed profile read is a retryable no-write with no decision lock. Names overwritten by earlier
  bootstrap runs are **not** restored automatically; re-enter them once on `docs/pages/settings-account.md`.
- `NO_RULES_INDEX_MIGRATION_CHANGE`: no Firestore rules, index, or migration change.
- Docs updated: `docs/pages/venues.md`, `docs/pages/settings-account.md`, `docs/architecture/firestore-data-model.md`,
  `docs/codebase/07-features/venues-and-onboarding.md`, `docs/index.md`, and this tracker.

### 2026-11-27 — Owner bootstrap hardened to atomic create-if-absent (uncommitted remediation at docs-sync time)
- `useEnsureOwnerUserDoc` now returns `EnsureOwnerUserDocStatus` (`'present' | 'create-attempted' | 'unresolved'`)
  instead of a boolean. `useEnsureOwnerDoc` locks only on resolved statuses, so unresolved reads retry and a uid
  switch re-arms the guard.
- `useCreateUserIfAbsent()` wraps `users.createUserIfAbsent`: `runTransaction` re-reads `users/{uid}`, returns `false`
  and writes nothing when the doc exists, otherwise sets once with `uid` enforced after caller data plus
  `venueIds` / `isActive` / `createdBy` / `createdAt` / `updatedAt` defaults. User caches are invalidated only when
  `created === true`.
- Role seeding and `roleKeys.all` invalidation run only after `created === true`; an existing profile remains a strict
  no-op. `NO_RULES_INDEX_MIGRATION_CHANGE` still holds.
- Test inventory: `useEnsureOwnerUserDoc` 16, `useEnsureOwnerDoc` 7, `useVenueCrudDialogs` 16 (previously 13/6/15).
- Docs updated: `docs/pages/venues.md`, `docs/pages/onboarding.md`, `docs/codebase/07-features/venues-and-onboarding.md`,
  `docs/codebase/04-backend/service-layer.md`, `docs/codebase/08-api-and-integrations/api-contracts.md`,
  `docs/security/security-audit.md`, and this tracker. Exact owner-bootstrap wording for
  `docs/architecture/firestore-data-model.md` was returned for merge after the concurrent guest-email coder finishes.

### 2026-11-27 — Canonical nullable `phoneNumber` is the only user phone field
- `AppUser.phoneNumber` is now required as a value or `null`; `AppUser.phone` and both input DTO `phone` fields are
  removed. `createUser` / `createUserIfAbsent` default `phoneNumber` to `null`.
- Account Save keeps the RHF field `phone` but writes exactly
  `{firstName, lastName, phoneNumber: normalizedPhone(values.phone), updatedBy}`. Blank, whitespace-only and
  format-invalid input becomes `null` with no inline error and no blocked submit; valid input keeps its trimmed notation.
- Seeding and local reset read only `user.phoneNumber ?? ''`; the legacy fallback is gone. Legacy stored `phone` values
  are deleted only by the operator-run `scripts/migrate-users-phone-number.mjs` script, never by app code.
- No Firestore rules change. The new guest dedup index and guest migration are documented in
  [Firestore Data Model](../architecture/firestore-data-model.md) and [guests](../pages/guests.md).
- Docs updated: `docs/pages/settings-account.md`, `docs/architecture/firestore-data-model.md`, this tracker, and the
  docs-sync candidates flagged by the diff gate.

---

## 8. Open Questions (resolved 2026-10-18)

1. **Timezone/date-format application** — ✅ **stored-only for MVP** (no
   formatting/timezone layer exists; see §6).
2. **Organization display** — ✅ resolved via the new `useOrganization` hook; the
   resolved name renders, else the em-dash placeholder (no id fallback).
3. **Password reset from login page** — ✅ **follow-up** (a logged-out flow;
   outside this scope).
4. **Avatar** — ✅ confirmed **excluded** (no field exists).

---

> **Maintainer note.** When any checklist item lands, mark it `[x]`, add the date
> in the checklist or the Change Log above, and update the "Last updated" line at
> the top. Never re-open a frozen decision without a new explicit instruction.
