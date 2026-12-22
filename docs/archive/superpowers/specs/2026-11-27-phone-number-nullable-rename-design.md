# Design Spec — Phone Number Nullable Rename (`guestProfiles.phone` → `phoneNumber`, canonical `users.phoneNumber`)

> Date: 2026-11-27
> Status: **Approved by the user.** The decisions below are the source of truth; no design questions remain open. This
> document is a **planning artifact only** — no production code, test, config, security rule, or existing documentation
> is changed by this task. The only file created is this spec.
> Surface: the shared `ReservationFormDialog` (guest contact field), `guestProfiles` reads/writes, and the self-service
> Account page (`/admin/settings/account`) for `users/{uid}`.

## 1. Request intent and feature purpose

The platform currently stores guest phone numbers as `guestProfiles.phone` (a required-looking `string`, even though the
reservation form allows blank input) and user contact numbers as canonical `users.phoneNumber` with a deprecated
`users.phone` fallback. The approved change makes phone data honest and consistent:

- `guestProfiles.phone` is renamed to `guestProfiles.phoneNumber`, typed `string | null`, and blank input is stored as
  `null` instead of `''`.
- `users.phoneNumber` becomes the only canonical field, typed `string | null`; blank, whitespace-only, and
  format-invalid input are stored as `null`; legacy `users.phone` is removed from the model, inputs, and mapper.
- Existing Firestore data is migrated by **two operator-run Admin SDK scripts**, never at app startup.

This remains squarely inside the shipped MVP (Phases 3 and 4: reservations/guests and staff/self-service settings). It is
a schema-and-behavior correction, not a new phase or a new product capability.

## 2. Scope

### In scope

1. **Guest model/types:** `GuestProfile.phoneNumber: string | null`; `CreateGuestProfileInput.phoneNumber?:
   string | null`; `UpdateGuestProfileInput.phoneNumber?: string | null`. Legacy `phone` is removed from all three.
2. **Guest services/hooks/query keys:** `getGuestByPhone`, `findOrCreateGuest`, `createGuest`, `updateGuest`,
   `useGuestByPhone`, and `guestKeys.byOrganizationWithPhone` operate on `phoneNumber`; the cache-key segment `'phone'`
   becomes `'phoneNumber'`.
3. **Guest UI:** `ReservationFormDialog` form field name becomes `phoneNumber` and the visible label becomes
   **Phone Number**. The existing placeholder, edit-mode `inputLabel.shrink`, `disabled={isSubmitting || isRO}` behavior,
   absence of guest phone-format validation, and the two-column Grid beside Email are unchanged.
4. **Guest display/search:** the reservation display mapper reads `guest.phoneNumber`; reservation search continues to
   filter the derived `guestPhone` string.
5. **User model/types:** `AppUser.phoneNumber: string | null`; `CreateAppUserInput` and `UpdateAppUserInput` expose
   `phoneNumber?: string | null`; legacy `phone` is removed from `AppUser`, both inputs, and the Account form
   seed/reset mapper fallback (`user.phoneNumber ?? user.phone ?? ''` → `user.phoneNumber ?? ''`).
6. **User behavior:** the Account form keeps React Hook Form field name `phone`, but the submit mapper writes
   `phoneNumber: normalizedPhone(values.phone)`. Blank, whitespace-only, and format-invalid values become `null` with
   **no inline error and no submit block**; valid 7–15-digit values are stored as the trimmed input string.
7. **Account schema:** first/last-name validation and the field name `phone` stay; the phone format refinement and its
   `Enter a valid phone number` error are removed.
8. **Migrations:** two new repo Admin SDK scripts — one for `guestProfiles`, one for `users` — dry-run by default,
   `--apply` to execute, batched, idempotent, with counts and verification output.
9. **Index/config:** replace `guestProfiles(organizationId ASC, phone ASC)` with
   `guestProfiles(organizationId ASC, phoneNumber ASC)`.
10. **Tests and docs:** update service, hook, form, display-mapping, query-key, migration, and settings tests; update the
    exact docs listed in §9; the mandatory docs-sync report must be **CLEARED** before the implementation is complete.

### Out of scope

- **No Firestore security-rule change.** `.config/firebase/firestore.rules:514-536` (guestProfiles) and `:271-295`
  (users self-update pivot) impose no phone-field constraint. Java is absent locally, so `npm run test:rules` cannot be
  run for this change; no rules change is planned.
- **No `Reservation` document or schema change.** No phone field is written to or read from a reservation document;
  `guestPhone` remains a derived display value from the linked guest profile.
- **No change to ADR-012 semantics.** Phone remains the only guest dedup key; email never dedups; staff-only creation and
  the documented race window are unchanged. Only the ADR's field wording moves from `guest_profiles/phone` to
  `guestProfiles.phoneNumber`.
- **No change to read-only detail display behavior.** `ReservationDetailModal`, reservation cards/table, and the
  read-only dialog mode keep their structure and behavior; only the underlying mapper field read follows the rename so
  a number still renders instead of an em dash.
- **No auth or settings navigation change**, no new route, no new guest form/component/schema file, no new collection,
  and no UI change beyond the dialog label/field rename described above. The Account page's own label, helper text,
  card geometry, Reset/Save actions, and ungated self-service status are untouched.
- **No email behavior change.** Blank email on create still stores `''`; a phone match still writes only a non-empty
  trimmed email and preserves a stored address on blank input; Edit can still deliberately clear it.
- **No app-startup migration** and no automatic client-side backfill. The only data repair path is the two operator-run
  scripts.
- **No source, config, test, or existing-doc edit by this spec task.** This artifact is the sole file created.

### Verified starting point

- `GuestProfile.phone: string` at `src/types/firestore.ts:435`; create input `:521`; update input `:530`.
- `src/services/guests.ts:74-93` queries `where('phone','==',phone)`; `findOrCreateGuest` `:130-166` skips lookup when
  `data.phone.trim()` is empty; `createGuest` `:101-113` spreads the input; `updateGuest` `:174-183` spreads partial
  updates.
- `src/hooks/guests.hooks.ts:49-57` gates the query on `!!orgId && !!phone`; `src/hooks/queryKeys.ts:40` uses the
  `'phone'` key segment.
- `ReservationFormDialog.tsx`: schema `:43` `phone: z.string().default('')`; defaults `:87`; edit prefill `:208`;
  trim `:267`; edit payload `:284-285`; wait-list/create payloads `:363-369` and `:400-406`; field UI `:718-726`
  (`label='Phone'`, `register('phone')`).
- `src/modules/reservations/types.ts:100` maps `guest?.phone || '—'`; `useReservationsPage.ts:233-239` searches
  `r.guestPhone.includes(q)`.
- `AppUser.phoneNumber?: string` + deprecated `phone?: string` at `src/types/firestore.ts:188-190`;
  `CreateAppUserInput.phone?` `:328`; `UpdateAppUserInput.phoneNumber?`/`phone?` `:345-347`. No production caller passes
  `phone` to the create path; the legacy read fallback exists only in `useAccountForm.ts:47,88`.
- `accountSchema.ts:11-49` rejects implausible phone values; `useAccountForm.ts:61-69` already writes `phoneNumber`, but
  with the raw form value (`''` when blank).
- `.config/firebase/firestore.indexes.json:177-184` holds the old composite index.
- Script conventions are `scripts/backfill-org-default-roles.mjs`, `scripts/migrate-org-roles.mjs`, and
  `scripts/migrate-role-bitmasks.mjs`: Admin SDK via `GOOGLE_APPLICATION_CREDENTIALS`, optional `--project`, dry-run
  default, `--apply`, chunks of 400 (≤500) with a short pause, idempotent skips, per-item logs, counts, and an
  independent verification pass.

## 3. Users, routes, and data flow

### Users

| User | Surface | What they do |
|------|---------|--------------|
| Hostess / manager / venue_owner / super_admin with the relevant `reservations` bit | Shared `ReservationFormDialog` on `/operations/reservations/add`, `/operations/reservations/:reservationId/edit`, floor-table `/add` and `/edit` deep links, and `EventAllTablesPage` Floor Plan dialog | Enter or clear a guest **Phone Number**; dedup, create, and edit follow the rules below. Read-only viewers see the field disabled. |
| Any authenticated dashboard user | `/admin/settings/account` (self-service, ungated beyond `DashboardGuard`) | Edit own first/last name and optional phone; invalid or blank phone is silently normalized to `null`. |
| Operator running repo scripts (CLI, not app) | `scripts/migrate-guest-profiles-phone-number.mjs`, `scripts/migrate-users-phone-number.mjs` | Dry-run, review counts, apply, re-verify. Admin SDK bypasses Firestore rules. |

### Data flow — guest phone

```
ReservationFormDialog (field `phoneNumber`)
  → trim for blank detection/storage; blank/whitespace/null → `null`
  → findOrCreateGuest({organizationId, ..., phoneNumber})
      ├─ non-null phoneNumber → getGuestByPhone(orgId, phoneNumber)
      │     → query `guestProfiles` where organizationId == org AND phoneNumber == value (new composite index)
      │     → match: reuse id; update changed names/email; preserve an existing number when submission is blank
      └─ null/blank phoneNumber → skip lookup entirely → createGuest() stores `phoneNumber: null`
  → reservation references `guestId`; reservation document unchanged
  → display mapper reads `guest.phoneNumber` (em dash when null); search filters the derived string

Edit mode:
  prefill `guest.phoneNumber ?? ''`
  → trim; cleared/blank/null → `updateGuest({phoneNumber: null})`
  → non-blank changed value → `updateGuest({phoneNumber: trimmedValue})`
  → mutations invalidate `guestKeys.all` / detail keys as today
```

### Data flow — user phone

```
AccountProfileForm (RHF field still `phone`)
  → seed/reset from `user.phoneNumber ?? ''` (no legacy fallback)
  → onSubmit → `normalizedPhone(values.phone)`
      ├─ blank / whitespace-only / format-invalid → null
      └─ valid 7–15 digits with optional '+', digits, spaces, parentheses, hyphens → trimmed string
  → `useUpdateUser().mutateAsync({userId, data: {firstName, lastName, phoneNumber, updatedBy}})`
      → `users/{uid}`; no `phone` key is ever written
      → invalidates `userKeys.detail(userId)` + `userKeys.all`
```

### Dependencies

| Dependency | Why it matters |
|------------|----------------|
| `guestProfiles` composite index | The dedup equality query on `phoneNumber` must be served by the new index before code ships. |
| TanStack Query cache keys | `guestKeys.byOrganizationWithPhone` rename changes the cache segment from `'phone'` to `'phoneNumber'`; no manual cache migration is needed across deploy. |
| Reservation display/search | Derived `guestPhone` must follow the renamed guest field or the detail view degrades to an em dash. |
| Account schema → mapper | Removing submit-blocking validation is only safe because `normalizedPhone` owns the silent-null rule. |
| Migration scripts | Code reads `phoneNumber` only; legacy data must be migrated before code deploy or legacy numbers disappear from dedup/display. |
| docs-sync gate | Required after implementation; must be CLEARED before reviewer/tester/validator completion. |

## 4. Frozen decisions — business rules

1. **Guest field rename and nullability.** `GuestProfile.phoneNumber: string | null` replaces `phone`. Create/update
   inputs accept `phoneNumber?: string | null`; blank or whitespace-only input is stored as `null`. Legacy `phone` is
   removed from types, code, query key, index, docs, and ADR wording.
2. **Guest dedup is unchanged in shape.** `phoneNumber` is the only dedup key. A non-null, non-blank value triggers the
   org-scoped lookup; `null`/blank **skips lookup and always creates a fresh profile** (no shared "no phone" guest).
3. **Guest create/match behavior.** Create stores `phoneNumber: null` when blank. On a phone match, existing name-update
   and email behavior are preserved; a submitted non-blank number may update the stored number, while a blank submission
   leaves the existing number unchanged. No guest phone-format validation is introduced.
4. **Guest edit behavior.** Edit prefills from `guest.phoneNumber ?? ''`, writes the trimmed value when changed, and can
   deliberately clear the number to `null`.
5. **Dialog UI invariants.** The reservation dialog field key becomes `phoneNumber` and the label becomes
   **Phone Number**. The placeholder `+1 (555) 000-0000`, edit-mode shrink, read-only/submitting disabled behavior, and
   its position beside Email in the existing two-column Grid remain exactly as today.
6. **User model and inputs.** `AppUser.phoneNumber: string | null` is canonical and always present as a value or
   `null`. `CreateAppUserInput`/`UpdateAppUserInput` expose `phoneNumber?: string | null`; legacy `phone` is removed from
   both. `CreateAppUserInput.phone` is replaced by the optional `phoneNumber`; docs created without a supplied value
   must end up with `phoneNumber: null` so the model invariant holds.
7. **Account form contract.** The RHF field stays named `phone`. Seeding and local reset use
   `user.phoneNumber ?? ''`; the mapper writes `phoneNumber: normalizedPhone(values.phone)`. No legacy fallback remains.
8. **User normalization.** Blank, whitespace-only, and format-invalid values save `null` with no inline error and no
   blocked submit. Valid values are 7–15 digits, optional leading `+`, no letters; the trimmed original string is saved
   (not a digits-only rewrite). First/last-name validation is untouched.
9. **User migration semantics.** For each `users` doc: if canonical `phoneNumber` is non-blank, preserve it; if it is
   missing/`null`/blank, backfill from legacy `phone` only when that legacy value is valid, otherwise set `null`. Then
   delete legacy `phone` from every doc that has it.
10. **Guest migration semantics.** For each `guestProfiles` doc: if `phoneNumber` is missing/`null`/blank and legacy
    `phone` is non-blank, copy the trimmed legacy value into `phoneNumber`; otherwise normalize missing/blank to `null`
    while preserving an existing non-blank canonical value. Then delete legacy `phone` from every doc that has it.
11. **Operator-run migrations only.** Both scripts are dry-run by default, require `--apply` to write, use Admin SDK
    with `GOOGLE_APPLICATION_CREDENTIALS` (optional `--project`), batch writes (≤500, chunked with a pause), are
    idempotent on re-run, log per-document decisions, and print counts plus an independent verification pass. No
    startup/automatic migration exists.
12. **Index rollout order.** Deploy the new `guestProfiles(organizationId ASC, phoneNumber ASC)` index first → run both
    migrations dry-run → apply both migrations → deploy app code → verify dedup/display/account behavior → remove the old
    `phone` index. No rules change and no code change is required for the index deployment step itself.
13. **MVP boundary.** This is a schema, behavior, migration, and documentation correction. It does not add CRM features,
    guest self-service, format enforcement in the reservation dialog, notifications, or new navigation.

## 5. Edge cases and error scenarios

| Case | Expected business outcome |
|------|---------------------------|
| Guest phone field omitted / `null` on create | Stored as `phoneNumber: null`; no lookup; a fresh profile is created every time. |
| Guest phone is `'   '` | Treated as blank → `null`; no lookup. |
| Two no-phone reservations for the same person | Two separate profiles by design; no collapse into one shared record. |
| Phone match with changed names/email | Existing ID reused; names/email update as today; a non-blank submitted number is written if it differs. |
| Phone match but blank submitted number | Stored number is preserved; only names/email updates proceed. |
| Edit clears the phone | `phoneNumber: null` is written; the profile remains linked to its reservations. |
| Guest phone contains formatting (`+`, spaces, dashes) | No format validation; surrounding whitespace is trimmed, formatting is preserved. |
| Guest profile has `null` phoneNumber | Detail view shows `—`; phone-based search cannot find it. A literal `—` query would match the placeholder — accepted, unchanged derived-search behavior. |
| Concurrent dedup for the same number | Race window remains documented (ADR-012); no unique constraint is added. |
| Doc has both legacy `phone` and canonical `phoneNumber` | Canonical non-blank value wins; legacy field is still deleted by migration. |
| Migration interrupted mid-batch | Re-run is safe: already-migrated docs are skipped/counted; remaining docs are completed. |
| User phone blank / whitespace-only / `'call me'` / wrong digit count | Saved as `null`; no inline field error; submit succeeds. |
| User phone `'+1 (555) 123-4567'` | Saved as the trimmed original string. |
| User doc without `phoneNumber` (created before migration or by a caller that omits it) | Migration sets `null` (or a valid legacy value); new create paths must supply `null` by default. |
| Firestore rule denial during app writes | Existing typed error/alert behavior is unchanged; no rules are edited. |
| Index not yet live | Dedup lookup fails until the new index deploys; rollout order prevents shipping code before it. |

## 6. Migration scripts contract

### New scripts

| Script | Collection | Purpose |
|--------|------------|---------|
| `scripts/migrate-guest-profiles-phone-number.mjs` | `guestProfiles` | Backfill `phoneNumber` from non-blank legacy `phone`, normalize blanks to `null`, delete legacy `phone`. |
| `scripts/migrate-users-phone-number.mjs` | `users` | Backfill missing/null/blank `phoneNumber` from a valid legacy `phone`, set `null` otherwise, delete legacy `phone`. |

### Shared contract

- Invocation mirrors existing scripts:
  `GOOGLE_APPLICATION_CREDENTIALS=service-account.json node scripts/<script>.mjs [--project <id>] [--apply]`.
- Service account requires Firestore/Cloud Datastore admin rights. Admin SDK bypasses security rules; scripts are
  privileged operator tools, never app code.
- **Dry run is the default.** Without `--apply`, print every planned change and write nothing; close with
  `DRY RUN COMPLETE — no data was modified.`
- `--apply` commits updates in batches of ≤500 (existing convention: chunks of 400 with a short pause between commits).
- **Idempotent:** a re-run reports no planned writes for already-migrated docs. A doc that already satisfies the target
  shape is skipped, not rewritten.
- **Counts:** scanned docs; legacy field present; canonical preserved; backfilled; normalized to `null`; legacy fields
  deleted; skipped/no-change; writes committed; plus a final verification count of docs still carrying `phone` and of
  `phoneNumber` value distribution (`string` vs `null`).
- Per-document log lines identify the doc id and the decision (e.g. `backfill from legacy`, `keep canonical`,
  `normalize to null`, `delete legacy`).
- No dependency on app startup, no `_` field renames, no reservation writes, and no index deletion inside the script.

### Guest migration detail

- For each doc with non-blank legacy `phone` and missing/null/blank canonical value → write
  `phoneNumber = legacy.trim()`.
- For each doc with no usable legacy value and missing/null/blank canonical → write `phoneNumber = null`.
- For each doc with an existing non-blank canonical value → keep it; still delete legacy `phone` if present.
- Legacy `phone` deletion and canonical write are part of the same per-document update plan.

### User migration detail

- Valid legacy value means the same contact shape as the Account normalizer: optional leading `+`, digits/spaces/
  parentheses/hyphens only, 7–15 digits after removing non-digits.
- If canonical `phoneNumber` is missing, `null`, or blank → write the trimmed valid legacy value, else `null`.
- If canonical is already non-blank → preserve it untouched (backfill-only contract); still delete legacy `phone`.
- Blank/whitespace/invalid legacy values never become a stored string; they become `null`.

### Rollout, verification, and rollback

1. Take a Firestore export/backup of `guestProfiles` and `users` (or an equivalent Admin SDK snapshot) before applying.
2. Deploy the new `guestProfiles(organizationId ASC, phoneNumber ASC)` composite index and wait for it to become active.
3. Run both scripts in dry-run mode; review per-document decisions and counts, especially unexpected canonical/legacy
   conflicts.
4. Run both scripts with `--apply` (order between the two scripts is not coupled).
5. Re-run both scripts in dry-run mode: expect **zero pending writes** and zero remaining legacy `phone` fields.
6. Deploy the app code, then verify: guest dedup by phone still reuses a profile; a blank phone creates a fresh profile
   and displays `—`; edit can clear to `null`; Account Save of blank/invalid writes `null` with no inline error.
7. Remove the old `guestProfiles(organizationId ASC, phone ASC)` index only after verification passes.
8. **Rollback:** there is no automatic rollback. Restore the pre-migration export (or run an operator-authored inverse
   from that export) if the change must be undone; deleting legacy fields is intentional and final in the forward path.

## 7. Test strategy

| Area / file | Coverage to add or update |
|-------------|---------------------------|
| `src/services/__tests__/guests.test.ts` | Lookup uses `phoneNumber`; blank/null skips lookup and creates fresh; create stores `null`; phone match preserves an existing number on blank and writes a changed non-blank number; email behavior stays green. |
| `src/hooks/__tests__/guests.hooks.test.ts` | Hook accepts `phoneNumber` including `null`, stays disabled for blank/null, uses the renamed key, invalidates as before. |
| `src/hooks/__tests__/queryKeys.test.ts` | `guestKeys.byOrganizationWithPhone` emits the `'phoneNumber'` segment; no legacy `'phone'` segment remains. |
| `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx` | Field/label `phoneNumber` / `Phone Number`; placeholder, Grid pairing with Email, edit shrink, disabled/read-only behavior unchanged; blank create payload has `phoneNumber: null`; edit clear writes `null`; no guest format error. |
| `src/modules/reservations/__tests__/types.test.ts` | Display mapper reads `guest.phoneNumber`; null renders `—`. |
| `src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx` | Phone search still works on derived `guestPhone` built from `phoneNumber`; null-phone rows remain searchable by other fields. |
| `src/modules/settings/__tests__/forms/accountSchema.test.ts` | Previously invalid and whitespace-only phones now parse; names still validate; no phone error path remains. |
| `src/modules/settings/__tests__/hooks/useAccountForm.test.tsx` | Exact payload has `phoneNumber: null` for blank/invalid, trimmed string for valid; seed/reset use only `phoneNumber`; no legacy fallback; no `phone` key written. |
| `src/modules/settings/__tests__/components/AccountProfileForm.test.tsx` | RHF field name `phone` and helper text unchanged; no inline error appears for invalid input. |
| Migration script tests (repo convention: script-level/operator tests, e.g. under `scripts/__tests__/` if that is the existing harness) | Dry-run performs no writes; `--apply` honors the target rules; batched commits; idempotent second run; counts and legacy-field-deletion assertions. |
| Type/service smoke tests (`src/services/__tests__/users.test.ts`, `src/hooks/__tests__/users.hooks.test.ts`) | `phoneNumber: string | null` accepted; no legacy `phone` in DTOs. |

Verification commands for the implementation task: `npm run lint`, `npm run typecheck:prod`, `npm test` (plus focused
suites above), then `syncing-docs-to-diff` against the final diff until **CLEARED**. `npm run test:rules` is not runnable
locally (Java absent); no rules change is planned.

## 8. Acceptance criteria

1. `GuestProfile.phoneNumber: string | null` replaces `phone`; create/update inputs accept `phoneNumber?: string | null`
   and no longer expose `phone`.
2. Every guest service, hook, and query-key path uses `phoneNumber`; the key segment is `'phoneNumber'`, and no
   guest-side legacy `phone` reference remains in code.
3. Guest create with blank/whitespace/null phone stores `phoneNumber: null` and performs **no** dedup lookup.
4. A non-blank guest phone triggers an org-scoped lookup on `phoneNumber`; a match reuses the profile and preserves its
   number when the submission is blank.
5. Guest edit can clear the stored number to `null` and can write a changed non-blank number; non-phone fields follow
   today's update rules.
6. The reservation dialog exposes field `phoneNumber` with label **Phone Number**, keeps the existing placeholder,
   edit-mode shrink, disabled/read-only behavior, no phone validation, and its two-column Grid beside Email.
7. Reservation detail mapping and search use the guest's `phoneNumber`; no reservation document gains a phone field.
8. `AppUser.phoneNumber: string | null` is canonical and always present; legacy `phone` is gone from `AppUser`, both
   user input DTOs, and the Account seed/reset mapper.
9. The Account form keeps RHF field `phone` and writes exactly `{firstName, lastName, phoneNumber: normalizedPhone(values.phone), updatedBy}`.
10. Blank, whitespace-only, and format-invalid user phone values persist `null` with no inline error and no blocked
    submit; valid 7–15-digit values are saved as the trimmed string.
11. The phone format refinement/error is removed from `accountSchema.ts`; first/last-name validation and all other
    Account states (loading, saving, saved, failure, reset, in-flight guard) are unchanged.
12. Both migration scripts exist as Admin SDK repo scripts, dry-run by default, `--apply` to execute, batched ≤500,
    idempotent, with per-document logs, counts, and independent verification output.
13. The guest migration backfills non-blank legacy values into `phoneNumber`, normalizes blanks to `null`, preserves
    existing canonical values, and deletes every legacy `phone` field.
14. The user migration backfills only missing/null/blank `phoneNumber` from a valid legacy `phone`, writes `null` for
    blank/invalid legacy values, and deletes every legacy `phone` field.
15. A second dry-run after `--apply` reports zero pending writes and zero remaining legacy `phone` fields in both
    collections.
16. Rollout deploys the new index before migrations and code; the old index is removed only after verification; no
    Firestore rules change is made and no app-startup migration is added.
17. All test files listed in §7 are updated and green; `npm run lint` and `npm run typecheck:prod` pass.
18. The exact docs in §9 reflect the new field names, null semantics, migration runbook, and index rollout; the
    mandatory docs-sync report is CLEARED.
19. No change to ADR-012 dedup semantics, reservation schema, read-only dialog behavior, auth/settings navigation, or
    any UI beyond the guest dialog label/field rename.

## 9. Documentation update plan — exact files

| File | What to capture |
|------|-----------------|
| `docs/pages/guests.md` | `phoneNumber: string | null`; blank/null no-dedup rule; create `null`, match preserves number on blank, edit clears to `null`; service/hook/key names; migration reference; unchanged email and race-window rules. |
| `docs/pages/settings-account.md` | Canonical `phoneNumber: string | null`; RHF field still `phone`; silent `null` for blank/invalid; no legacy fallback and no legacy deletion by the form; helper text unchanged; edge-case table updated. |
| `docs/pages/reservations.md` | Dialog field/label rename and unchanged placement/placeholder/disabled behavior; blank create stores `null`; display/search derive from `guest.phoneNumber`; no reservation document change. |
| `docs/architecture/firestore-data-model.md` | Guest schema/index wording; user schema block (`phoneNumber: string | null`, no `phone`); migration scripts and rollout note; keep rules outline unchanged. |
| `docs/architecture/firestore-indexes-visual.md` | GuestProfiles index listed as `(organizationId, phoneNumber)` instead of `(organizationId, phone)`. |
| `docs/codebase/05-data-model/indexes-and-queries.md` | Index name and dedup query field updated. |
| `docs/codebase/05-data-model/database-schema.md` | `guestProfiles/{id}` field list uses `phoneNumber`; users row notes canonical nullable `phoneNumber` only. |
| `docs/codebase/06-auth-and-security/firestore-security-rules.md` | Verification-only: confirm it still states org-scoped guestProfiles and self/owner user rules with **no rules change**; edit only if docs-sync flags drift. |
| `.ai/context/decisions.md` | ADR-012 wording only: `guest_profiles/phone` → `guestProfiles.phoneNumber`; dedup semantics, staff-only note, and status untouched. |

**Also check during docs-sync (edit only if flagged stale):** `docs/settingsProgress.md`,
`docs/database-implementation-roadmap.md`, `docs/architecture/firestore-data-model-diagram.md`,
`docs/codebase/06-auth-and-security/multi-tenant-isolation.md`, and
`docs/codebase/00-overview/terminology-and-glossary.md`. No new `docs/index.md` page entry is needed because no new page
is introduced.

## 10. Feasibility, risks, and open operational follow-ups

### Feasibility

- ✅ Fits the current MVP: it corrects already-shipped Phase 3 (guest/reservation) and Phase 4 (settings) behavior.
- ✅ All changes follow established service → hook → query-key → UI patterns; no new architecture.
- ✅ Rules need no change; index change is a config deploy ahead of code.
- ⚠️ Requires coordinated operator action (backup, index deploy, two migrations, code deploy, verification). Shipping
  code before the index/migrations would silently break dedup and hide legacy numbers.
- ⚠️ Java is unavailable locally; Firestore rules tests cannot be run. Since no rule changes, this is an accepted
  limitation, not a blocker.

### Risks / mitigations

| Risk | Mitigation |
|------|------------|
| Dedup lookup fails after code deploy if the index is not active | Deploy the new index first and verify its state (criterion 16). |
| Legacy numbers vanish from dedup/display if code ships before migration | Apply migrations before code deploy; no startup migration masks the ordering. |
| Both `phone` and `phoneNumber` present with different values | Canonical non-blank wins; scripts log the decision and counts. |
| Silent `null` on invalid user input surprises staff | Helper text remains; behavior is explicitly approved and covered by tests/docs. |
| Partial migration failure | Batched, idempotent scripts; dry-run re-run reports remaining work. |
| Legacy fields deleted, so forward rollback is not automatic | Pre-migration export and documented restore path (§6). |
| Literal `—` search matches null-placeholder rows | Accepted, unchanged derived-search behavior; documented as an edge case. |

### Open operational follow-ups (not design decisions)

- Confirm the pre-migration export location and retention policy with the operator before `--apply`.
- Confirm the live Firebase target/project id for the Admin SDK scripts.
- Verify no external consumer outside this repo reads `guestProfiles.phone` or `users.phone`; no such consumer exists in
  the repo.
- Schedule removal of the old index only after the post-deploy verification checklist passes.

## 11. Consistency statement

Throughout this spec: guest phone is `phoneNumber` (nullable, dedup key); user phone on the Firestore document is
`phoneNumber` (nullable, canonical); the Account RHF field remains `phone` solely as a form key; `phone` on either
document is legacy and is deleted by migration. ADR-012's phone-dedup decision is preserved, not rewritten.
