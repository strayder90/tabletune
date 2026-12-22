# Design Spec — Account Profile: Persist Phone as `phoneNumber` in `users/{uid}`

> Date: 2026-11-26
> Status: **Approved by the user.** The approved field-naming decision is recorded verbatim in §3; no design questions remain open. This document is a **planning artifact only** — no production code, test, or existing documentation is changed by this task.
> Surface: `/admin/settings/account` (`AccountSettingsPage` → `AccountProfileForm`) and the shared Firestore profile document `users/{uid}`.

## 1. Request intent and root cause

The user asked: when Profile values are prefilled on `/admin/settings/account` and the operator clicks **Save**, the values must be updated in the Firestore `users/{uid}` document. The phone value currently lands in the existing `phone` field; the user wants a new canonical field named `phoneNumber`.

**Root cause, verified against source:** the Save path already works. `AccountProfileForm` (`src/modules/settings/components/AccountProfileForm.tsx:40` form submit, `:76` registered `phone` field, `:105` Save button) → `useAccountForm.onSubmit` (`src/modules/settings/hooks/useAccountForm.ts:45` seed from `user.phone`, `:64` write `phone`, `:86` reset from `user.phone`) → `useUpdateUser` (`src/hooks/users.hooks.ts:81-88`, invalidates `userKeys.detail(userId)` + `userKeys.all` on success) → `userService.updateUser` (`src/services/users.ts:234-239`, spreads `data` and sets `updatedAt: serverTimestamp()`) → `users/{uid}`.

`AppUser` (`src/types/firestore.ts:181-200`) has `phone?: string` but no `phoneNumber`; `UpdateAppUserInput` (`:338-342`) likewise has `phone?` only. **The gap is field naming, not mutation, rules, or runtime.** The active self-update branch in `.config/firebase/firestore.rules:271-295` pins only `role`, `organizationId`, `venueIds` and `roleId`; profile fields are self-editable, so `phoneNumber` needs no rules change.

Production code has no other `AppUser.phone` consumer besides `useAccountForm`. Guest/reservation `phone` fields (`GuestProfile.phone`, reservation display helpers) are unrelated and must not change.

## 2. Scope

### In scope

1. `src/types/firestore.ts`: add `phoneNumber?: string` to `AppUser` (`:181-200`) and `UpdateAppUserInput` (`:338-342`); mark the existing `phone?: string` as deprecated/read-only compatibility in both interfaces.
2. `src/modules/settings/hooks/useAccountForm.ts`: seed and reset from `user.phoneNumber ?? user.phone ?? ''` (currently `:45` and `:86`); submit `data: {firstName, lastName, phoneNumber: values.phone, updatedBy: user.id}` (currently `:61-66`); stop writing `phone`; update the hook comment at `:12-28` so it no longer claims `phone` reaches the document.
3. `src/modules/settings/__tests__/hooks/useAccountForm.test.tsx`: assert `phoneNumber` in the mutation payload, assert the legacy `phone` fallback seeds the form, and keep the existing validation/error/reset/in-flight cases green. Extend type/service tests only if necessary to prove `UpdateAppUserInput` accepts `phoneNumber`.
4. Documentation impact is **listed only** in §4 and staged in §8: `docs/pages/settings-account.md`, `docs/architecture/firestore-data-model.md`, and a line-level check of `docs/settingsProgress.md`. Do **not** perform those doc updates in this spec task.
5. This spec at `docs/superpowers/specs/2026-11-26-account-profile-firestore-persistence-design.md` (created by this planning task).

### Out of scope

- No rename of the form's internal field, label, or validation: `accountFormSchema.ts` (`src/modules/settings/forms/accountSchema.ts:41-49`) keeps `phone`, `AccountProfileForm.tsx` keeps `label='Phone number'` and `register('phone')`.
- No change to `AccountProfileForm.tsx`, `AccountSettingsPage.tsx`, routes, guards, shell, styles, or copy.
- No change to `useUpdateUser` (`src/hooks/users.hooks.ts`) or `updateUser` (`src/services/users.ts`); the existing partial-update service already spreads the provided DTO.
- No `CreateAppUserInput` change (`src/types/firestore.ts:321-336`) and no staff-module write-path change; new documents created elsewhere may still carry legacy `phone` until the Account form writes `phoneNumber` on Save.
- No migration script, no backfill, no `deleteField()`, no removal of stored legacy values, no Firestore rules/index change.
- No change to guest-profile or reservation phone fields, queries, indexes, or display helpers.
- No commit and no push.

## 3. Assumptions and decisions

The following decisions are the approved design; implementers should treat them as frozen.

1. **Canonical write:** `phoneNumber` replaces `phone` as the canonical field written by the Account form. The mutation payload is `data: {firstName, lastName, phoneNumber: values.phone, updatedBy: user.id}`; `phone` is never included.
2. **Legacy read fallback:** both seeding and local reset use `user.phoneNumber ?? user.phone ?? ''`. A document containing only the legacy `phone` still prefills the input; a document with both uses `phoneNumber`.
3. **Form contract stays `phone`:** the RHF field name, visible label, helper text, and Zod validation are unchanged. `values.phone` is merely mapped to `phoneNumber` at the service boundary.
4. **Type surface:** `AppUser` and `UpdateAppUserInput` gain `phoneNumber?: string`; their existing `phone?: string` remains only for backward-compatible reads and is documented as deprecated. The field is optional in the DTO; an omitted/blank phone is still written as `''` to `phoneNumber`, matching current behavior.
5. **Legacy values are untouched:** no migration, no deletion, no `deleteField()`. An existing `users/{uid}.phone` value stays exactly as stored after Save; it is simply no longer refreshed by this surface.
6. **Rules need no change:** `.config/firebase/firestore.rules:271-295` self-update pins only pivot fields; `phoneNumber` is a non-pivot profile field.
7. **Cache behavior is unchanged:** `useUpdateUser` invalidates `userKeys.detail(userId)` and `userKeys.all`, so the refetched profile exposes the newly written `phoneNumber`; the stale legacy `phone` value may still exist in the document by design.
8. **Tests:** update the existing hook suite rather than adding a new test file; keep the module's ≥90% coverage requirement. Type/service tests are touched only if TypeScript or the service contract needs an explicit `phoneNumber` proof.
9. **Approval:** the user approved this design; do not re-open naming or migration questions during implementation.
10. **MVP boundary:** this is a contained field-rename at the write boundary; no future-phase contact automation, recovery flow, or guest/reservation integration is implied.

## 4. Impact map (verified)

| File | Exact change / verification |
|------|-----------------------------|
| `src/types/firestore.ts` | `:181-200` add `phoneNumber?: string` to `AppUser`; mark `phone?: string` deprecated/read-only compatibility. `:338-342` add `phoneNumber?: string` to `UpdateAppUserInput`; mark `phone?: string` deprecated. `:321-336` `CreateAppUserInput` unchanged. |
| `src/modules/settings/hooks/useAccountForm.ts` | `:12-28` comment updated to name `phoneNumber` as the canonical write and `phone` as fallback-only read; `:45` and `:86` seed/reset from `user.phoneNumber ?? user.phone ?? ''`; `:61-66` payload becomes `{firstName, lastName, phoneNumber: values.phone, updatedBy: user.id}`. |
| `src/modules/settings/__tests__/hooks/useAccountForm.test.tsx` | Update the exact-payload tests at `:103-127` and `:129-148` to expect `phoneNumber`; update the blank-phone assertions at `:150-174`; add legacy-fallback seed/reset cases and a canonical-precedence case. Validation/error/reset/in-flight cases stay intact. |
| `src/modules/settings/components/AccountProfileForm.tsx` | **No change.** `:40`, `:76`, `:105` verified as the existing submit/registered-field/Save path; the component keeps `phone` naming and the unchanged UI. |
| `src/modules/settings/forms/accountSchema.ts` | **No change.** `:41-49` keeps the `phone` key and validation. |
| `src/hooks/users.hooks.ts` | **No change.** `:81-88` already passes `UpdateAppUserInput` through and invalidates `userKeys.detail(userId)` + `userKeys.all`. |
| `src/services/users.ts` | **No change.** `:234-239` already spreads `data` and stamps `updatedAt: serverTimestamp()`. |
| `.config/firebase/firestore.rules` | **No change.** `:271-295` already permits self-service edits to non-pivot fields; only `role`, `organizationId`, `venueIds`, `roleId` are pinned. |
| `docs/pages/settings-account.md` | **Docs update deferred to execution.** Line-level targets: `:3` verification date; `:48` mutation payload; `:54`/`:67`/`:164` component descriptions; `:108` field source `user.phoneNumber ?? user.phone ?? ''`; `:131` editable-slice rule; `:140` reset rule; `:152` blank-phone edge case; `:177` model reference. |
| `docs/architecture/firestore-data-model.md` | **Docs update deferred to execution.** Line-level targets: `:47-56` "Users as Firestore Collection" summary and `:466-479` Part 4.1 `AppUser` block (already stale — it omits `phone` today); document `phoneNumber?: string` canonical + deprecated `phone?: string` read fallback. `:739-747` users rules outline stays unchanged (no rules change). |
| `docs/settingsProgress.md` | **Docs update deferred to execution; line-level check required.** `:7` Last updated; `:28`, `:48`, `:50` (frozen D1/D3 wording), `:75`, `:102`, `:134`, `:156`, `:185`, `:192`, `:239`, `:256`, plus a dated Change Log entry after `:284-288`. The tracker must record that the field written by Account is now `phoneNumber`, that legacy `phone` is fallback-read only, and that D1/D3 were not silently re-opened. |
| `docs/superpowers/specs/2026-11-26-account-profile-firestore-persistence-design.md` | Created by this planning task (this file). |

**Not touched:** every other source, test, config, rules, and docs file — including `src/modules/settings/constants/settingsCategories.ts` (its `phone` meta copy is descriptive), guest/reservation phone code, `docs/architecture/firestore-data-model-diagram.md`, `docs/codebase/05-data-model/data-model-overview.md`, `docs/codebase/05-data-model/database-schema.md`, `.ai/`, and any unrelated working-tree changes. A repo-wide source grep found no other `AppUser.phone` consumer.

## 5. Acceptance criteria

1. The implementation diff is limited to the implementation/test files in §4 plus the required doc updates in §8; no rules, indexes, service, hook, component, schema, route, or guest/reservation file is edited. This spec task itself edits nothing but the new spec.
2. `AppUser` and `UpdateAppUserInput` both declare `phoneNumber?: string`; their `phone?: string` declarations remain but are documented as deprecated/read-only compatibility. `CreateAppUserInput` is unchanged.
3. `useAccountForm.ts` seeds and resets from `user.phoneNumber ?? user.phone ?? ''`; its mutation payload has exactly the keys `firstName`, `lastName`, `phoneNumber`, `updatedBy`, with `phoneNumber: values.phone`, and contains no `phone` key.
4. `AccountProfileForm.tsx`, `accountSchema.ts`, `users.hooks.ts`, `users.ts`, and `.config/firebase/firestore.rules` remain byte-for-byte unchanged.
5. `useAccountForm.test.tsx` asserts the `phoneNumber` payload for untouched, edited, and blank-phone submissions; asserts a legacy-only `phone` document seeds the `phone` input and writes `phoneNumber`; asserts `phoneNumber` wins when both fields exist; retains all validation/error/reset/in-flight assertions.
6. `npm run lint`, `npm run typecheck:prod`, and `npm test -- src/modules/settings/__tests__/hooks/useAccountForm.test.tsx` pass; `npm run test:coverage -- src/modules/settings/__tests__/hooks/useAccountForm.test.tsx` reports ≥90% lines/functions/branches/statements for `useAccountForm.ts` (the project-wide config threshold of 85 is not lowered).
7. Saving prefilled Profile values on `/admin/settings/account` writes `users/{uid}.phoneNumber` with the entered value; any pre-existing `users/{uid}.phone` value is still present and unchanged afterwards.
8. No migration script, backfill, `deleteField()` call, Firestore rules edit, index edit, or commit/push is introduced.
9. During the implementation task, `docs/pages/settings-account.md`, `docs/architecture/firestore-data-model.md`, and the listed `docs/settingsProgress.md` lines are updated, and the mandatory `syncing-docs-to-diff` gate reports **CLEARED** before reviewer/tester/validator completion.
10. Guest/reservation `phone` behavior is untouched; the settings hub, other settings sub-pages, auth flow, and routing are unchanged.

## 6. Exact target content (no implementation performed here)

`src/types/firestore.ts` — in `AppUser` (`:181-200`) and `UpdateAppUserInput` (`:338-342`):

```ts
    /** Canonical optional account/staff contact number (stored + editable only — no automation). */
    phoneNumber?: string;
    /** @deprecated Legacy read-only fallback for `phoneNumber`; never written by the Account form. */
    phone?: string;
```

`src/modules/settings/hooks/useAccountForm.ts` — comment at `:12-28` (replacement wording for the `phone` claim):

```ts
 * only `firstName`, `lastName`, `phoneNumber` and the `updatedBy` stamp ever reach
 * the user document, so a form-shape change can never widen a write. The form
 * field is still named `phone`; its value is mapped to `phoneNumber` at submit.
 * Legacy `phone` is read as a seed fallback (never written) and left untouched.
```

`src/modules/settings/hooks/useAccountForm.ts` — both seed sites (`:45`, `:86`):

```ts
            phone: user.phoneNumber ?? user.phone ?? '',
```

`src/modules/settings/hooks/useAccountForm.ts` — submit payload (`:61-66`):

```ts
                data: {
                    firstName: values.firstName,
                    lastName: values.lastName,
                    phoneNumber: values.phone,
                    updatedBy: user.id,
                },
```

`src/modules/settings/__tests__/hooks/useAccountForm.test.tsx` — replacement for the exact-payload assertion at `:114-126`:

```ts
        expect(mockMutateAsync).toHaveBeenCalledWith({
            userId: 'user-1',
            data: {
                firstName: 'Ada',
                lastName: 'Lovelace',
                phoneNumber: '+1 555 0100',
                updatedBy: 'user-1',
            },
        });

        const [firstCall] = mockMutateAsync.mock.calls;

        expect(Object.keys(firstCall[0].data).sort()).toEqual(['firstName', 'lastName', 'phoneNumber', 'updatedBy']);
```

Additional hook test to add (legacy fallback + no write to `phone`):

```ts
    test('given only the legacy phone field, when the form renders and submits, then it seeds and writes phoneNumber', async () => {
        const legacy = {...baseUser, phoneNumber: undefined, phone: '+1 555 0100'};
        const result = renderForm(legacy);

        expect((document.querySelector('#phone') as HTMLInputElement).value).toBe('+1 555 0100');

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(mockMutateAsync.mock.calls[0][0].data).toEqual({
            firstName: 'Ada',
            lastName: 'Lovelace',
            phoneNumber: '+1 555 0100',
            updatedBy: 'user-1',
        });
        expect(mockMutateAsync.mock.calls[0][0].data).not.toHaveProperty('phone');
    });
```

Canonical-precedence assertion to add (when both fields exist):

```ts
        const both = {...baseUser, phoneNumber: '+1 555 0200', phone: '+1 555 0199'};
        const result = renderForm(both);

        expect((document.querySelector('#phone') as HTMLInputElement).value).toBe('+1 555 0200');
```

## 7. Risk flags

| Level | Item | Why / mitigation |
|-------|------|-------------------|
| Low | Stale tests still expecting `phone` in the DTO | The exact-payload tests at `:103-148` and blank-phone assertions at `:150-174` are listed in §4; criteria 3 and 5 pin the new keys and the absence of `phone`. |
| Low | Accidental form/schema rename | The UI field must remain `phone`; `AccountProfileForm.tsx` and `accountSchema.ts` are marked unchanged in §4 and criterion 4. Only the submit mapping changes. |
| Low | Legacy `phone` lingers in Firestore | Accepted by design: no migration/deletion. Docs must state that it is fallback-read only and no longer refreshed by Account Save (criterion 7). |
| Low | `CreateAppUserInput` still writes `phone` for staff-created users | Out of scope by approval; such users still prefill via fallback and canonicalize on their next Account Save. Criterion 2 pins the DTO scope. |
| Low | No rules change assumed | Verified at `.config/firebase/firestore.rules:271-295`; only pivot fields are pinned. Criterion 1 forbids a rules edit; re-verify if rules change independently. |
| Low | Tracker conflict with frozen D1/D3 wording | `docs/settingsProgress.md:48,50` name `phone`; the future edit must add a dated change-log entry rather than silently rewriting history. Listed in §4 and criterion 9. |
| Low | Data model doc already stale | `docs/architecture/firestore-data-model.md:466-479` omits `phone` today; the future edit must add `phoneNumber` and the deprecated fallback in the same block. Listed in §4. |
| None high | Auth, routing, migration, or guest/reservation behavior | No new write path: `useUpdateUser` → `updateUser` → `users/{uid}` is unchanged; guest/reservation phone code is unrelated and untouched. |

## 8. Execution proposal and handoff notes

**Stage 1 — tests first (TDD).** Edit only `src/modules/settings/__tests__/hooks/useAccountForm.test.tsx` per §6, then run `npm test -- src/modules/settings/__tests__/hooks/useAccountForm.test.tsx`. Expected: payload/fallback tests fail on the old `phone` DTO; validation, error, reset, and in-flight tests stay green.

**Stage 2 — type + hook edit.** Apply the `src/types/firestore.ts` and `src/modules/settings/hooks/useAccountForm.ts` changes in §6. Rerun the targeted test command; expected: all hook tests pass.

**Stage 3 — docs + gate (implementation task, not this spec task).** Apply the §4 line-level updates to `docs/pages/settings-account.md`, `docs/architecture/firestore-data-model.md`, and `docs/settingsProgress.md`; bump the page verification date and add a dated tracker change-log entry. Then run `npm run lint && npm run typecheck:prod && npm run test:coverage -- src/modules/settings/__tests__/hooks/useAccountForm.test.tsx`, check a real/emulated `/admin/settings/account` Save that a prefilled legacy doc keeps `phone` while gaining `phoneNumber`, and run `syncing-docs-to-diff` on the final diff until the report is **CLEARED**.

**Stage 4 — handoff.** Report the exact files changed, test/lint/typecheck/coverage output, the observed Firestore document shape, and the CLEARED docs-sync report. Do not commit or push; the user did not request either.

> For agentic workers: REQUIRED SUB-SKILL for implementation — use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to execute the stages above task-by-task; checkboxes are omitted for compactness because the edit set is small.

## 9. Self-review

- No placeholders, TBDs, or unspecified values: every path, line number, payload key, command, and doc target above was checked against the current source/docs.
- Consistency: `phoneNumber` is the canonical write everywhere in this spec; `phone` is only the form field name and the legacy read fallback — never a write.
- Internal consistency: §3 decisions, §4 impact map, §5 criteria, §6 snippets, and §7 risks agree on no migration, no deletion, no rules change, and unchanged UI/schema.
- Completeness: intent, root cause, scope, assumptions, verified impact map, numbered acceptance criteria, exact target snippets, risks, execution stages, deferred docs updates, coverage, and the mandatory docs-sync gate are all present.
- Status honesty: this is an approved planning artifact only; no implementation is claimed and no production, test, or existing-doc edit is performed here.
