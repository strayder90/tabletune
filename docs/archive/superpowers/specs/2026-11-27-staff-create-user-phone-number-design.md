# Design Spec — Staff Create/Edit User Phone Number Field

> Date: 2026-11-27
> Status: **Approved by the user.** The decisions below are the source of truth; no design questions remain open ("go ahead" was explicit).
> This document is a **planning artifact only** — no production code, test, config, security rule, or existing documentation is changed by this task. The only file created is this spec.
> Surface: the shared `CreateStaffDialog` on `/admin/staff/add` (create) and `/admin/staff/:staffId/edit` (edit), plus the `StaffPage` payload mappers.

## 1. Purpose, routes, and users

### Purpose

Administrators who create or edit staff accounts currently have no way to record a staff member's contact phone number in the Staff UI. The approved change adds an **optional Phone Number** field to the shared create/edit dialog, groups it with **Role** (Phone Number left, Role right), and persists a normalized `phoneNumber` value on the `users/{uid}` document through the existing create/update paths. The field is deliberately silent: it never blocks or validates a submission.

This is an additive field on an already-shipped surface, fully inside **Phase 4 — Staff** (`docs/roadmap.md`: staff CRUD and role assignment are complete). It is not CRM, contact automation, notifications, or a new phase.

### Routes

| Route | Dialog mode | Guard |
|-------|-------------|-------|
| `/admin/staff/add` | Create New User | `staff` READ on the route (all four staff URLs); page re-asserts `staff` CREATE before rendering the form |
| `/admin/staff/:staffId/edit` | Edit User | `staff` READ on the route; page re-asserts `staff` UPDATE before rendering the form |

All four staff URLs render `StaffPage` (`src/modules/routes.tsx:256-263`). The finer write-bit re-assertion and fail-closed bounce are unchanged.

### Users

| User | What they do |
|------|--------------|
| `super_admin`, `venue_owner`, `manager` with the relevant staff write bit | Open the dialog, optionally type a phone number, and create or edit a user. Blank/invalid input is accepted and stored as `null`. |
| Read-only operator (`staff` READ only) | Cannot reach either form — existing bounce to `/admin/staff` still applies. |
| Existing staff members | Their stored number is pre-filled in Edit; clearing it deliberately writes `null`. No staff table/card column is added. |

## 2. Scope

### In scope

1. New optional Phone Number input in `CreateStaffDialog` beside Role, in **both** create and Edit modes.
2. Silent normalization to `string | null` at the dialog submit boundary via one new pure util.
3. `phoneNumber: string | null` on `StaffMember` and `CreateStaffInput` (staff-local types).
4. `StaffPage` maps `u.phoneNumber ?? null` from `AppUser` and passes `phoneNumber` into `CreateAppUserInput` (create) and `UpdateAppUserInput` (edit).
5. Edit prefill from `staff.phoneNumber ?? ''`, deliberate clear → `null`, participation in `computeEditDirty`, and Reset restoration.
6. Unit/component/page tests with ≥90% coverage for changed implementation files.
7. Documentation updates in `docs/pages/staff.md` and `docs/codebase/07-features/staff-management.md`; mandatory docs-sync report **CLEARED**.

### Out of scope

- No Firestore security-rule, index, migration-script, or collection change.
- No staff table column, mobile card line, or details-modal row — the number is collected/edited in the dialog only.
- No React Hook Form migration, new hook, new service, new route, new dialog, new component (beyond the new pure util), or new permission bit.
- **No edit to `src/types/firestore.ts` or `src/services/users.ts`** — those files (with `AppUser.phoneNumber: string | null`, `CreateAppUserInput.phoneNumber?`, `UpdateAppUserInput.phoneNumber?`) are owned by the separate in-flight phone-rename workstream. This spec only verifies/reads them.
- No edit to the other workstream's docs (`docs/architecture/firestore-data-model.md`, `docs/pages/settings-account.md`, etc.), even if docs-sync flags them; report drift as a follow-up instead.
- No change to email auto-composition, password rules, venue selection, Active toggle, role options, create-button presence gating, edit dirty gating for other fields, or existing mutation/error handling.
- No phone validation, inline error, helper text, `required` prop, or submit blocking.
- No commit and no push.

### Verified starting point

- Dialog surface: `src/modules/staff/components/CreateStaffDialog.tsx` — `FormState` `:26-34`, `FormErrors` `:36-44`, `INITIAL_FORM` `:46-54`, `EDIT_DIRTY_FIELDS` `:58-65`, `computeEditDirty` `:76-94`, `validateForm` `:96-130`, create gating `:150-161`, open prefill effect `:176-222`, `handleFieldChange` `:224-238`, `handleReset` `:302-319`, submit payload `:325-350`, Role-only Grid row `:457-491`, Venues `:493+`.
- Staff types: `src/modules/staff/types.ts` — `StaffRole` `:2`, `StaffMember` `:6-20`, `CreateStaffInput` `:22-30`, `STAFF_ROLE_LABELS` `:32-37`; `src/modules/staff/index.ts` re-exports these types and needs no change.
- Page: `src/modules/staff/pages/StaffPage.tsx` — AppUser→StaffMember mapper `:122-141`, dialog mode `:143-170`, create/update handler `:255-327`, dialog mount `:600-610`.
- Firestore types (verification only, currently modified by the other workstream): `AppUser.phoneNumber: string | null` at `src/types/firestore.ts:188`; `CreateAppUserInput.phoneNumber?` at `:326`; `UpdateAppUserInput.phoneNumber?` at `:343`.
- Service/hook (verification only, no edit): `useCreateUserAccount` at `src/hooks/users.hooks.ts:85-95`; `createUserAccount` at `src/services/users.ts:248-266`; `useUpdateUser` at `src/hooks/users.hooks.ts:102+`.
- Existing normalizer semantics precedent (verification only, not imported or edited): `src/modules/settings/hooks/useAccountForm.ts:12-30` uses optional leading `+`, digits/spaces/parentheses/hyphens, 7–15 digits, trimmed original preserved.
- Test homes: `src/modules/staff/__tests__/CreateStaffDialog.test.tsx` and `src/modules/staff/pages/__tests__/StaffPage.test.tsx`; pure-util tests in this repo conventionally live at `src/modules/<module>/__tests__/utils/<name>.test.ts`.

## 3. Data flow

### Create

```
/admin/staff/add → StaffPage (dialogOpen, staff CREATE bit re-asserted)
  → CreateStaffDialog opens with FormState.phoneNumber = ''
  → operator may type Phone Number (optional; no validation, no error)
  → handleSubmit -> validateForm (unchanged required-field rules; phone not checked)
  → CreateStaffInput = {..., phoneNumber: normalizePhoneNumber(form.phoneNumber)}
  → StaffPage.handleCreateStaff (org resolved; existing fail-closed checks unchanged)
  → CreateAppUserInput = {..., phoneNumber: data.phoneNumber, ...}
  → useCreateUserAccount -> createUserAccount -> Auth account + users/{uid} document
  → query invalidation + navigate('/admin/staff') unchanged
```

### Edit

```
/admin/staff/:staffId/edit → StaffPage maps AppUser -> StaffMember
  → StaffMember.phoneNumber = u.phoneNumber ?? null
  → CreateStaffDialog prefill: phoneNumber = staff.phoneNumber ?? ''
    (same value in the dirty snapshot; stable staff-id guard prevents refetch clobber)
  → operator edits or clears the field
      - changed vs snapshot -> Save enabled via computeEditDirty (phoneNumber included)
      - reverted to snapshot -> Save disabled again
  → handleSubmit -> normalized phoneNumber ('' -> null)
  → UpdateAppUserInput = {..., phoneNumber: data.phoneNumber, updatedBy, ...(roleId)}
  → useUpdateUser -> users/{uid}; invalidation + navigate unchanged
  → Reset restores the same prefill value; no permanent-dirty regression
```

The password is still hidden in Edit and excluded from dirty detection. `phoneNumber` is included in `EDIT_DIRTY_FIELDS`.

## 4. Frozen decisions — business rules and normalization

1. **Layout:** the existing Role-only Grid row becomes a two-field row — Phone Number left, Role right — each `<Grid size={{xs: 6}}>`, matching the existing First/Last Name row. No new breakpoint logic, stacked alternate, visual redesign, or new spacing scheme.
2. **Field contract:** label `Phone Number`, placeholder `+1 (555) 000-0000`, `type='tel'`, `size='small'`, `fullWidth`, `disabled={isSubmitting}`. No `required` prop, no error/helper text, no phone entry in `FormErrors`.
3. **Optionality:** the phone is optional. It does not appear in `isCreateFormComplete`, so adding it never changes when Create is enabled or present.
4. **Normalization rule (silent):** the pure util returns `null` for blank, whitespace-only, or format-invalid input; it returns the **trimmed original string** when the value has 7–15 digits, an optional single leading `+`, and only digits, spaces, parentheses, and hyphens. Digit count is taken after removing non-digits. Formatting is preserved; no digits-only rewrite, no auto-country-code, and no correction is attempted.
5. **No validation:** `validateForm` gains no phone branch; an implausible value such as `call me` is normalized to `null` and the mutation proceeds. No inline error, no submit block, no toast specific to phone.
6. **State shape:** `FormState.phoneNumber: string`; `INITIAL_FORM.phoneNumber: ''`; `CreateStaffInput.phoneNumber: string | null`; `StaffMember.phoneNumber: string | null`.
7. **Edit semantics:** prefill from `staff.phoneNumber ?? ''` in both the form and dirty snapshot; clearing writes `null`; Reset restores the same prefill; `computeEditDirty` includes `phoneNumber` alongside the existing six tracked fields.
8. **Page mapping:** `staffMembers` maps `phoneNumber: u.phoneNumber ?? null`; create and edit payloads always pass `phoneNumber: data.phoneNumber` (a `string | null`), never omit the key and never substitute `''`.
9. **Ownership boundary:** canonical Firestore/user DTO typing belongs to the in-flight phone-rename workstream; this change consumes it and changes only staff-local types, dialog, page, tests, and the two staff docs.
10. **MVP boundary:** one optional contact field on an existing form; no new product capability, navigation, or authorization surface.

## 5. Edge cases and error scenarios

| Case | Expected business outcome |
|------|---------------------------|
| Blank / whitespace-only phone on create | `phoneNumber: null` is submitted; Create gating and all other fields unchanged. |
| Invalid format (`call me`, letters, digits outside 7–15, misplaced `+`) | Silently normalized to `null`; no inline error; submit proceeds. |
| Valid formatted number (`+1 (555) 123-4567`) | Trimmed original string is submitted; formatting preserved. |
| Leading/trailing spaces around a valid number | Trimmed before storage; no other rewriting. |
| Edit of an existing number | Prefilled; changed value makes Save enabled; reverting to original disables Save again. |
| Edit clears the number | `phoneNumber: null` written; Save enabled because the field differs from snapshot. |
| Existing user has `phoneNumber: null` or a missing legacy value | Pre-fills `''`; no `"null"` text is shown; clearing remains a no-change. |
| Refetch produces a new `staff` object with the same id while editing | Existing stable-id guard skips re-population; unsaved phone text and the snapshot survive. |
| Reset in create mode | Phone returns to `''` via `INITIAL_FORM`. |
| Reset in edit mode | Phone returns to `staff.phoneNumber ?? ''` — the same value as the snapshot, so Save is disabled again. |
| Submitting while `isSubmitting` | Phone field disabled with the rest of the form; existing `LinearProgress`/button states unchanged. |
| No resolved organization / failed venue read | Create remains fail-closed as today; phone changes cannot cause a write. |
| Permission denial | Existing bounce/hidden-control behavior applies; no phone-specific gate. |
| Mutation error | Existing `ErrorDialog` behavior; no phone-specific retry or message. |
| Legacy doc with a non-canonical phone shape | Migration belongs to the other workstream; this dialog reads only `phoneNumber` and writes `null` for invalid input. |

## 6. Dependencies

| Dependency | Why it matters |
|------------|----------------|
| In-flight phone-rename workstream (`src/types/firestore.ts`, `src/services/users.ts`, migration scripts and their docs) | Supplies the canonical `phoneNumber` field on `AppUser` and both user DTOs. This implementation must queue behind that coder and must not edit those files. |
| Existing service → hook → query-key path | `useCreateUserAccount` / `useUpdateUser` already spread DTOs into service calls; no new plumbing is needed. |
| `docs/pages/staff.md`, `docs/codebase/07-features/staff-management.md` | Authoritative staff docs must reflect the new field, normalization, and dirty/reset behavior. |
| `syncing-docs-to-diff` gate | Mandatory after implementation; report must be **CLEARED** before reviewer/tester/validator completion. |
| Coverage tooling / test commands | `npm run lint`, `npm run typecheck:prod`, `npm test` (focused suites + coverage ≥90% on changed implementation files). |

## 7. Exact file list

### Implementation (change in the implementation task)

| File | Change |
|------|--------|
| `src/modules/staff/types.ts` | Add `phoneNumber: string \| null` to `StaffMember` and `CreateStaffInput`. No other type/interface change. |
| `src/modules/staff/utils/phoneNumber.ts` | **New** pure normalizer exporting the single `string → string \| null` rule from §4.4. No Firebase, Redux, or React imports. |
| `src/modules/staff/components/CreateStaffDialog.tsx` | Add `phoneNumber` to `FormState`, `INITIAL_FORM`, `EDIT_DIRTY_FIELDS`, open prefill + dirty snapshot, edit Reset source, and submit payload; add the Phone Number + Role Grid row. No `FormErrors`/`validateForm`/create-gating change. |
| `src/modules/staff/pages/StaffPage.tsx` | Map `phoneNumber: u.phoneNumber ?? null` in `staffMembers`; pass `phoneNumber: data.phoneNumber` into `CreateAppUserInput` and `UpdateAppUserInput`. |

### Tests (change in the implementation task)

| File | Change |
|------|--------|
| `src/modules/staff/__tests__/utils/phoneNumber.test.ts` | **New** unit test for the normalizer matrix (blank, whitespace, invalid, boundary digit counts, formatting preservation, optional leading `+`). |
| `src/modules/staff/__tests__/CreateStaffDialog.test.tsx` | Update render/layout/label/placeholder/type assertions; create payload includes normalized `phoneNumber`; blank/invalid never error or gate; edit prefill/clear/dirty/reset; existing suites stay green. |
| `src/modules/staff/pages/__tests__/StaffPage.test.tsx` | Update AppUser→StaffMember mapping fixture; assert create and update payloads carry `phoneNumber: string \| null`; keep org-resolution, roleId, permission, and fail-closed cases green. |

### Documentation (change in the implementation task, after docs-sync)

| File | Change |
|------|--------|
| `docs/pages/staff.md` | Dialog field list, dual-mode behavior, validation statement, business rules, edge cases, dependencies. |
| `docs/codebase/07-features/staff-management.md` | Implementation detail #1/#3/#8 and source references for the new util; payload/DTO note. |

### Spec artifact

| File | Change |
|------|--------|
| `docs/superpowers/specs/2026-11-27-staff-create-user-phone-number-design.md` | Created by this planning task (this file). |

### Verification-only — do not edit

`src/types/firestore.ts`, `src/services/users.ts`, `src/hooks/users.hooks.ts`, `src/modules/routes.tsx`, `src/modules/staff/index.ts`, `src/modules/staff/components/StaffDetailsModal.tsx`, `src/modules/staff/components/StaffTable.tsx`, `src/modules/staff/components/StaffCard.tsx`, `.config/firebase/firestore.rules`, Firestore indexes, migration scripts, `docs/architecture/firestore-data-model.md`, `docs/pages/settings-account.md`.

## 8. Test strategy

| Area | Coverage |
|------|----------|
| Pure normalizer | Table-driven cases: `''`, `'   '`, `null`/`undefined`-like callers where applicable, `'call me'`, 6 digits, 7 digits, 15 digits, 16 digits, `'+1 (555) 123-4567'`, internal `+`, letters, surrounding whitespace. Asserts `null` vs exact trimmed string. |
| Dialog render/layout | Label `Phone Number`, placeholder `+1 (555) 000-0000`, `type='tel'`, `size='small'`, `fullWidth`, disabled while submitting; Phone Number precedes Role in the same Grid row with `size={{xs: 6}}` each; First/Last row unchanged. |
| Dialog create | Blank phone still allows Create once the other required fields are filled; payload emits `phoneNumber: null` for blank/invalid and the trimmed string for valid; no inline phone error appears. |
| Dialog edit | Prefill from `staff.phoneNumber ?? ''`; a phone-only change enables Save; reverting disabled it; clearing emits `null`; Reset restores the prefill; id-guard refetch case preserves unsaved phone text. |
| Page | `staffMembers` mapping emits `null` for a null/missing phone; create `CreateAppUserInput` and edit `UpdateAppUserInput` include `phoneNumber` with the normalized value; existing org/roleId/permission/error suites remain unchanged. |
| Quality gates | `npm run lint`, `npm run typecheck:prod`, `npm test`; coverage ≥90% for changed implementation files; then docs-sync must report **CLEARED**. |

No Firestore rules emulator run is required: no rules change is in scope.

## 9. Acceptance criteria

1. `CreateStaffDialog` renders **Phone Number** left and **Role** right in the existing two-column Grid row, each `size={{xs: 6}}`, with no new breakpoint logic.
2. The phone input uses label `Phone Number`, placeholder `+1 (555) 000-0000`, `type='tel'`, `size='small'`, `fullWidth`, and `disabled={isSubmitting}`.
3. The field appears in both Create New User and Edit User modes; neither mode is otherwise redesigned.
4. `FormState.phoneNumber` is a string initialized to `''`; `CreateStaffInput.phoneNumber` and `StaffMember.phoneNumber` are `string | null`.
5. Blank, whitespace-only, and format-invalid input normalizes to `null` with no inline error and no blocked submit.
6. Valid 7–15-digit input with optional leading `+` and only digits/spaces/parentheses/hyphens normalizes to the trimmed original string.
7. Create-button presence gating is unchanged; phone never contributes to `isCreateFormComplete`.
8. `validateForm` and `FormErrors` gain no phone rule or phone error path; all existing validation behavior stays green.
9. Create submit emits `phoneNumber: string | null` from the new pure util.
10. `StaffPage` maps `u.phoneNumber ?? null` into `StaffMember` and passes `phoneNumber` into `CreateAppUserInput` and `UpdateAppUserInput`.
11. Edit pre-fills from `staff.phoneNumber ?? ''` in both form state and dirty snapshot.
12. Clearing an existing number emits `phoneNumber: null` on Save.
13. `phoneNumber` is included in `EDIT_DIRTY_FIELDS`; a phone-only edit enables Save and reverting disables it.
14. Reset restores the phone prefill in both modes without leaving the edit form permanently dirty.
15. Existing stable-id guard still prevents a refetch from clobbering an in-progress phone edit.
16. New normalizer test and updated dialog/page tests are green; changed implementation files have ≥90% coverage; lint and production typecheck pass.
17. `docs/pages/staff.md` and `docs/codebase/07-features/staff-management.md` reflect the field, normalization, and edit behavior; the mandatory docs-sync report is **CLEARED**.
18. No change to Firestore rules, indexes, migrations, staff table/card/details display, auth/settings docs, `src/types/firestore.ts`, `src/services/users.ts`, or any other file outside §7; no commit or push is made.

## 10. Documentation update plan — exact files

| File | What to capture |
|------|-----------------|
| `docs/pages/staff.md` | Add Phone Number to the create/edit dialog field lists; state that it is optional with silent `null` normalization and no validation; document Edit prefill/clear/dirty/Reset; note unchanged create gating; add a blank/invalid edge-case row; add the new util to the dependency table. |
| `docs/codebase/07-features/staff-management.md` | Mention the new field and pure normalizer in implementation details, DTO mapping on create/update, and source references; leave role/permission and Identity Toolkit description intact. |

No new page is introduced, so `docs/index.md` needs no new entry. If docs-sync flags the other workstream's docs as stale, record the finding but do **not** edit those files here.

## 11. Feasibility, risks, and open follow-ups

### Feasibility

- ✅ Fits the current MVP: additive field on shipped Phase 4 staff CRUD; no new phase or capability.
- ✅ Follows existing patterns (manual form state, snapshot dirty comparison, service/hook pass-through, Grid/Stack conventions) and uses the already-canonical user DTO field.
- ✅ No rules, index, migration, route, collection, or new authorization surface.
- ⚠️ Blocked on coordination, not design: the in-flight phone-rename coder still owns `src/types/firestore.ts` and `src/services/users.ts`. Parallel edits risk conflicts; implementation is queued behind that workstream.
- ⚠️ Docs-sync may flag the other workstream's docs; those flags are follow-ups, not edits in this task.

### Risks / mitigations

| Risk | Mitigation |
|------|------------|
| Staff implementation starts before user DTOs settle | Queue behind the phone-rename coder; re-verify DTO field names before coding; do not touch owned files. |
| Phone normalization drifts from the settings form behavior | Use the exact approved rule in §4.4 and mirror its unit-test matrix; no shared abstraction is introduced (MVP scope). |
| Additive field accidentally changes create gating or validation | Acceptance criteria 5, 7, and 8; targeted gating/validation tests stay green. |
| Edit form becomes permanently dirty after Reset | Snapshot and Reset both use `staff.phoneNumber ?? ''`; explicit dirty/reset tests. |
| Refetch clobbers in-progress phone entry | Existing stable-id guard is retained and covered. |
| Coverage gate missed on the new util | Dedicated unit test at the repo's conventional `__tests__/utils/` path. |

### Open follow-ups (not design decisions)

- Confirm the phone-rename coder has finished/landed its changes before starting implementation; re-read `src/types/firestore.ts` at that point.
- Decide in a later phase whether to surface the number in staff details/table/cards — explicitly excluded here.
- No operator/runbook action is required for this change; no backup, index deploy, or migration is introduced.

## 12. Rollout and sequencing note

1. This planning task created only this spec — no source, test, config, or existing-doc edits, no staging, commit, or push.
2. The user approved the design with "go ahead"; decisions here are frozen and require no further design questions.
3. Implementation is **queued behind the in-flight phone-rename coder**. That workstream owns `src/types/firestore.ts`, `src/services/users.ts`, its migration scripts, and its docs; do not edit or rebase those files as part of this change.
4. When implementation starts, apply only §7, run the §8 gates, complete the §10 doc updates, and obtain a **CLEARED** docs-sync report.
5. Do not commit or push this work unless a separate, explicit instruction is given.

## 13. Consistency statement

Terminology follows the canonical model: the Firestore/user DTO field is `phoneNumber: string | null`; the dialog's local `FormState` field is a string so the input can be cleared; the dialog boundary normalizes to `null` with no validation. "Create New User" / "Edit User", `StaffMember`, `CreateStaffInput`, `Role`, and `Venues` keep their existing names. No new business term or UI pattern is introduced.
