# Design Spec — Guest Profile Email Collection on Reservation Create/Edit

> Date: 2026-11-27
> Status: **Approved by the user.** The decisions below are the source of truth; no design questions remain open. This document is a **planning artifact only** — no production code, test, config, or existing documentation is changed by this task.
> Surface: the shared [`ReservationFormDialog`](../../../pages/reservations.md) (`/operations/reservations/add`, floor-table `/add`, `EventAllTablesPage` dialog, and edit routes) and the `guestProfiles` Firestore collection.

## 1. Scope

### In scope

1. `src/modules/floorEditor/components/ReservationFormDialog.tsx`: add an optional `email` field to the form schema, create defaults, edit prefill, both `findOrCreateGuest` payloads, and edit-mode `guestUpdates`; render **Email** beside **Phone** in a two-column row.
2. `src/services/guests.ts::findOrCreateGuest`: on a phone match, keep the existing name update and additionally write a **non-empty** trimmed email; leave an existing email untouched when blank. New-profile creation remains `createGuest(data)` and needs no service change.
3. Tests for the dialog and guests service; hook tests only if a pass-through assertion is needed.
4. Documentation updates in the implementation task for [Guest Profiles](../../../pages/guests.md), [Firestore Data Model](../../../architecture/firestore-data-model.md), [Event Floor](../../../pages/event-floor.md), and [Reservations](../../../pages/reservations.md).
5. This spec at `docs/superpowers/specs/2026-11-27-guest-profile-reservation-email-design.md`.

### Verified starting point

- `GuestProfile.email: string` already exists at `src/types/firestore.ts:436`; `CreateGuestProfileInput.email?` at `:522` and `UpdateGuestProfileInput.email?` at `:531` already exist. **No type addition is needed.**
- A repo-wide caller scan found exactly one production creator: `ReservationFormDialog.tsx` calls `findOrCreateGuest` at `:351-356` (wait-list) and `:387-392` (table create). No separate guest form exists.
- `findOrCreateGuest` is at `src/services/guests.ts:128-153`; `createGuest` spreads the full input at `:101-113`, so it already forwards `email`.
- `.config/firebase/firestore.rules:515-536` already permits `guestProfiles` create/update for the operating roles; no rule or index change is required.

### Out of scope

- No change to `src/types/firestore.ts`, Firestore rules, indexes, migration scripts, Auth/settings, or the `Reservation` document schema. Email is stored only on `guestProfiles`.
- No change to ADR-012: **phone remains the dedup key**; email never dedups or becomes a lookup field.
- No change to read-only reservation list/detail views (`ReservationDetailModal`, cards, table, search, analytics) and no email-based search.
- No new guest form, new component, new schema file, new hook, or new Firestore collection.
- No backfill of existing `guestProfiles`, no deletion of existing emails, and no email notifications.
- No commit and no push.

## 2. Decisions

1. **One shared surface.** All reservation creation paths go through the same dialog, so one field and two payload edits cover `/operations/reservations/add`, floor-table `/add`, the `EventAllTablesPage` dialog, and wait-list creation.
2. **Email is optional guest data.** Blank/whitespace-only input is valid and normalized to `''`. A non-empty value must pass Zod 4's top-level `z.email()` validator; use the existing `.trim().pipe(...)` convention from `loginSchema`/`changeEmailSchema`.
3. **Always send the field on create.** Both create and wait-list `findOrCreateGuest` calls pass `email: values.email.trim()`, including `''`. New `guestProfiles` therefore always receive an `email` field through the existing `createGuest` spread.
4. **Phone dedup is unchanged.** A blank phone still always creates a fresh profile. A phone match still reuses that profile, updates names as today, and now also writes a non-empty email.
5. **Blank email never erases on a phone match.** If the submitted email is blank/undefined, `findOrCreateGuest` omits `email` from the guest update; an existing stored email survives.
6. **Edit-mode updates are explicit.** Prefill from `guestProfile?.email ?? ''`; include `email` in `guestUpdates` only when the trimmed form value differs from the stored value, including a deliberate clear to `''`.
7. **Read-only stays read-only.** The Email input is disabled with every other field; submit remains a no-op and Delete/submit stay hidden under `readOnly`.
8. **No schema expansion.** `CreateGuestProfileInput` / `UpdateGuestProfileInput` already accept `email`; no mapper, migration, or reservation-side field is introduced.
9. **MVP boundary.** This is a single-field collection/update change. It does not begin CRM, contact automation, or guest self-service work.

## 3. Exact file plan

| File | Change |
|------|--------|
| `src/modules/floorEditor/components/ReservationFormDialog.tsx` | `:40-51` add `email` to `formSchema`; `:79-90` add `email: ''` to `CREATE_DEFAULTS`; `:199-211` add `email: guestProfile?.email ?? ''` to `editFormValues`; `:247-285` compute trimmed email and add the changed-value branch to `guestUpdates`; `:351-356` and `:387-392` add `email` to both `findOrCreateGuest` payloads; `:670-709` replace the standalone Phone field with the two-column Phone + Email row. No prop/interface change. |
| `src/services/guests.ts` | `:128-153` inside the phone-match branch add trimmed-email handling to the same `updateGuest` call used for names. Blank email is not included. `:101-113` `createGuest` stays unchanged. |
| `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx` | Update fixture/helper/tests for Email render, validation, create payload, wait-list payload, edit prefill/edit payload/clear, and read-only disabled state. Existing status/delete/move/layout assertions stay intact. |
| `src/services/__tests__/guests.test.ts` | Update/extend `findOrCreateGuest` cases at `:304-451` for new profile with email, phone-match email update, and blank-email preservation. Existing blank-phone-no-dedup cases stay intact. |
| `src/hooks/__tests__/guests.hooks.test.ts` | Optional. `src/hooks/guests.hooks.ts:88` already forwards `CreateGuestProfileInput` unchanged; add an email-bearing input to the pass-through case at `:541-560` only if the payload shape is asserted there. No hook implementation change. |
| `src/types/firestore.ts` | **No change** — `email` is already declared at `:436`, `:522`, and `:531`. |
| `.config/firebase/firestore.rules`, indexes, migration scripts, reservation service/types | **No change.** |
| `docs/pages/guests.md`, `docs/architecture/firestore-data-model.md`, `docs/pages/event-floor.md`, `docs/pages/reservations.md` | Update in the implementation task per §9. No other existing doc is edited by this spec task. |
| `docs/superpowers/specs/2026-11-27-guest-profile-reservation-email-design.md` | Created by this planning task (this file). |

**Verification-only docs (no edit expected):** `docs/codebase/05-data-model/database-schema.md:37` already lists `email` on `guestProfiles`; `docs/codebase/07-features/reservations.md:39` states phone dedup and remains accurate.

## 4. UI / layout contract

- Keep the dialog's `maxWidth='xs'`, `Stack spacing={1.5}`, and existing field order.
- Replace the standalone Phone `TextField` at `ReservationFormDialog.tsx:701-709` with a `<Grid container spacing={1.5}>` mirroring the First/Last Name row at `:670-699`:
  - first `<Grid size={{xs: 6}}>`: `label='Phone'`, existing `register('phone')`, `fullWidth`, `size='small'`, existing input hint string `+1 (555) 000-0000`, existing edit-mode `inputLabel.shrink`, disabled when `isSubmitting || isRO`.
  - second `<Grid size={{xs: 6}}>`: `label='Email'`, `register('email')`, `fullWidth`, `size='small'`, the same edit-mode `inputLabel.shrink` treatment, disabled when `isSubmitting || isRO`, and `helperText={errors.email?.message}`.
- Do **not** add the `required` prop to Email. At the `xs` dialog width the two fields share the row exactly as First/Last Name do; no new breakpoint, alternate mobile layout, or horizontal scroll is introduced.
- The helper text is error-only: `Enter a valid email address` appears inline while the value is non-empty and invalid, and disappears when blank or valid. No permanent "Optional" caption is added.
- Title, table/wait-list labels, reserved-by/tag status rows, buttons, and all other fields keep their current rendering behavior.

## 5. Validation rules

- Add to `formSchema` (`:40-51`), using the repository's Zod 4 convention (verified working with the installed `zod@^4.0.17`):

```ts
email: z
    .string()
    .trim()
    .pipe(z.union([z.email('Enter a valid email address'), z.literal('')]))
    .default(''),
```

- `''` and whitespace-only input parse to `''` and are valid; a non-empty invalid value produces the single inline message above. The `z.email()` branch is listed first so the custom message is the reported issue.
- `FormValues` gains `email: string`; `CREATE_DEFAULTS` gains `email: ''`; edit prefill is `email: guestProfile?.email ?? ''`.
- Validation remains `mode: 'onChange'` through the existing custom `@utils/zodResolver`; no `onBlur` rule or manual submit check is added.
- The resolver returns trimmed values. Every write boundary still calls `.trim()` explicitly (`values.email.trim()` in the dialog, `data.email?.trim()` in the service) so direct service callers and legacy docs behave predictably.

## 6. Data flow

### Create and wait-list

```
User opens New Reservation / Add to Wait List
  → form defaults email: ''
  → user may type an email; blank stays valid
  → submit passes zodResolver
  → findOrCreateGuest.mutateAsync({
        organizationId, firstName: values.firstName.trim(),
        lastName: values.lastName.trim(), phone,
        email: values.email.trim(),        // '' when blank
    })
  → findOrCreateGuest dedups by phone only
       ├─ match: update names as today + non-empty email only
       └─ no match / blank phone: createGuest(data) writes email ('' included)
  → createReservationWithTableAssignment receives guestId
  → onClose() only after the guest + reservation writes succeed
```

The `Reservation` document still receives no `email` key; only `guestId` links it to the profile.

### Edit

```
Dialog opens with existingReservation + useGuest(guestId)
  → editFormValues.email = guestProfile?.email ?? ''
  → operator edits or clears Email
  → submit compares values.email.trim() with guestProfile.email ?? ''
  → if changed, updateGuest({guestId, data: {..., email: <trimmed or ''>}})
  → reservation update / move-to-waiting-list proceeds unchanged
  → onClose() after all mutations succeed
```

If `guestProfile` is unavailable, the guest update is skipped exactly as today; clearing the input cannot emit a write without a profile. In read-only mode the field is disabled and `onSubmit` returns before any comparison or mutation.

## 7. Service dedup contract

`findOrCreateGuest(data: CreateGuestProfileInput)` keeps its ADR-012 behavior and comment intent:

1. If `data.phone.trim()` is empty, skip lookup entirely and call `createGuest(data)` — no shared blank-phone profile.
2. If a profile matches by phone, reuse its ID. Keep the existing conditional `firstName` / `lastName` update.
3. Compute `email = data.email?.trim() ?? ''`. Include `email` in the update payload **only when non-empty**; combine it with any name changes into the existing single `updateGuest` call so an email-only change still writes and blank input never overwrites a stored address.
4. If no phone match, call `createGuest(data)` unchanged; the existing object spread persists `email`, including `''` from the dialog.
5. Error mapping remains `mapToFirestoreServiceError(error, 'Failed to find or create guest')`; no new error code or retry logic.

## 8. Error handling

- Invalid non-empty email: inline `errors.email.message`, Create/Save remains blocked by RHF validity; no mutation is fired.
- Blank email: no error; creates or preserves an empty address as defined above.
- Guest service failure: the existing dialog `Alert` shows the mapped error message, the dialog stays open, and the reservation write is not attempted because guest resolution precedes it.
- Edit guest-update failure: same existing Alert; the reservation update / move is not attempted.
- No new error banner, toast, error code, auth state, or route guard is introduced.

## 9. Test plan

| Suite | Required coverage |
|-------|-------------------|
| `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx` | Email renders once in New Reservation, wait-list create, and Edit Reservation, beside Phone in the same `MuiGrid-container`; blank create submits `email: ''`; typed email submits the trimmed value to **both** wait-list and table `findOrCreateGuest` calls; invalid non-empty email shows `Enter a valid email address` and fires no mutation; edit prefills from `guestProfile.email`; edit change sends `email` in `guestUpdates`; clearing a stored email sends `email: ''`; unchanged email is omitted; read-only Email is disabled and no mutation fires. Keep all existing status, delete, tag, reserved-by, move-to-waiting, and layout assertions. |
| `src/services/__tests__/guests.test.ts` | New guest from `findOrCreateGuest` carries the supplied email; phone match with non-empty email calls `updateDoc` with names-as-today plus email; phone match with blank/undefined email leaves `updateDoc` without an `email` key; existing blank-phone-no-dedup and error cases remain green. |
| `src/hooks/__tests__/guests.hooks.test.ts` | Optional email-bearing pass-through assertion at `:541-560` only; no hook implementation change. |

- New behavior must reach **≥90% lines/functions/branches/statements** for the changed implementation files `ReservationFormDialog.tsx` and `src/services/guests.ts`; the project-wide threshold is not lowered.
- Execution commands: `npm test -- src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx src/services/__tests__/guests.test.ts` (add the hooks path if touched); `npm run test:coverage -- <same paths>`; `npm run lint && npm run typecheck:prod`.
- Manual smoke at 360px / 768px / 1440px: Phone and Email share one row without overflow; invalid and blank states behave as specified; create, wait-list, and edit persist the address on the matching/new `guestProfiles` document.

## 10. Documentation plan

Perform these updates **in the implementation task**, not in this spec task:

| Doc | Line-level target and required content |
|-----|----------------------------------------|
| [Guest Profiles](../../../pages/guests.md) | `:3` verification date; `:19-21` outputs; `:23-40` keep the existing type block (already includes `email`); `:42-48` add rules that reservation dialogs collect optional email, create always stores `email: ''`, and phone-match updates non-empty email only; `:49-59` note the `findOrCreateGuest` email behavior; `:73-77` add blank-email preservation. Do not rename the ADR-012 phone-dedup rule. |
| [Firestore Data Model](../../../architecture/firestore-data-model.md) | Top verification note; `:258-289` §2.5 — keep the schema's existing `email: string`, extend dedup steps at `:263-267` with the non-empty-email update / blank-preservation rule, and state that no index or rule changed. `:347-375` reservation schema stays unchanged. |
| [Event Floor](../../../pages/event-floor.md) | `:3` verification date; `:289-290` Business Rule 7 — state that the shared create/edit dialog now offers Email beside Phone on the floor deep links, while routing and permissions stay unchanged. |
| [Reservations](../../../pages/reservations.md) | `:3-4` verification date; `:91-104` read-only mode — add Email to the disabled-field description; `:221-225` add a short form-fields note that Email is optional, validates with `z.email()`, and is stored on `guestProfiles`, never on `reservations`; `:323-336` data-flow note that guest creation carries email. |

After those edits, run the mandatory `syncing-docs-to-diff` gate on the implementation diff; it must report **CLEARED** before reviewer/tester/validator completion. This spec task creates only this file and does not alter the four targets.

## 11. Acceptance criteria

1. This spec task changes only `docs/superpowers/specs/2026-11-27-guest-profile-reservation-email-design.md`; no source, test, config, or existing doc file is edited and no commit/push is made.
2. The implementation diff touches only the files listed in §3; `src/types/firestore.ts`, rules, indexes, migration scripts, reservation schema/service, Auth/settings, and all other modules remain byte-for-byte unchanged.
3. New Reservation, wait-list create, and Edit Reservation each render exactly one optional Email field beside Phone in the same two-column Grid row; it is disabled under `readOnly` and while submitting.
4. Blank and whitespace-only email are valid and normalized to `''`; a non-empty invalid email shows `Enter a valid email address` inline and prevents submission.
5. Both `findOrCreateGuest` payloads in `ReservationFormDialog.tsx` include `email: values.email.trim()`, including `''` when blank.
6. Every newly created `guestProfiles` document through this form carries the `email` field, whether `''` or the trimmed address.
7. A phone match reuses the existing guest, preserves today's name-update behavior, writes a non-empty trimmed email, and leaves a stored email unchanged when the submission is blank.
8. Edit prefill uses `guestProfile?.email ?? ''`; a changed address is included in `guestUpdates`, and operator removal writes `email: ''`. An unchanged address is omitted.
9. No email key is written to a `Reservation` document and no dedup/index/rule change is introduced; ADR-012 phone dedup is intact.
10. The dialog/service/hook tests in §9 cover the new behavior; changed implementation files meet ≥90% coverage; `npm test`, `npm run lint`, and `npm run typecheck:prod` pass.
11. The four docs in §10 are updated in the implementation task with accurate paths, rules, and verification dates, and the `syncing-docs-to-diff` report is **CLEARED** before handoff.
12. No separate guest form, backfill, notification, email search, read-only detail-view field, or future-phase feature is added.

## 12. Risks

| Level | Item | Why / mitigation |
|-------|------|-------------------|
| Low | Blank email interpreted as clearing on a phone match | §2 decision 5 and §7 step 3 pin omission of `email` from `updateGuest` when blank; the service test asserts no `email` key. |
| Low | Whitespace-only email rejected or stored untrimmed | Schema trims before `z.email()`/`z.literal('')`; both write boundaries trim again; test covers whitespace-only blank input. |
| Low | Edit clearing not persisted | §2 decision 6 and criterion 8 require `email: ''` in `guestUpdates` on removal; dedicated component test asserts the exact payload. |
| Low | Duplicate fields or broken mobile layout | One new `TextField` in a mirrored two-column Grid; test asserts one Email field and unchanged mobile/table row grouping. |
| Low | Stale exact-payload tests | §3 and §9 name the affected test blocks; criteria 5 and 8 pin the exact keys so old assertions fail visibly. |
| Low | Doc drift in adjacent codebase docs | `database-schema.md:37` and `07-features/reservations.md:39` were checked and remain accurate; §10 lists the four owning docs and the mandatory gate. |
| None high | Rules, indexes, types, reservation schema, auth, migration | Verified already capable or explicitly unchanged in §1/§3 and criterion 2; no new write path or collection is introduced. |

## 13. Self-review

- **Unfilled values:** none. Every path, line reference, payload key, validation message, command, and doc target is concrete and was checked against the current source/docs; no open markers remain.
- **Contradictions:** none found. "Blank is valid" is reconciled with "new profiles always receive `email`": blank is stored as `''` on create, but omitted from phone-match updates; edit clears deliberately with `''`.
- **Ambiguity:** resolved in-line — helper text is error-only, whitespace-only input counts as blank, and the read-only contract keeps all existing submit/Delete hiding behavior.
- **Scope creep:** none added. No type change, rules/index work, migration, backfill, notification, email dedup, reservation-side field, or separate guest form appears in the file plan.
- **Status honesty:** this is an approved planning artifact only; implementation and the four doc updates are explicitly deferred to the implementation task, and no other file was changed by this spec task.
