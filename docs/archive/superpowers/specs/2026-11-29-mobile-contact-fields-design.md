# Design Spec — Mobile Contact Fields on Reservation Form

> Date: 2026-11-29
> Status: **APPROVED — ready for implementation**
> Surface: the shared [`ReservationFormDialog`](../../../pages/reservations.md) — wait-list create on `/operations/reservations/add` and every other mode that renders this dialog.
> Artifact scope: this spec only. Source, test, and page-doc edits belong to the implementation task; no commit/push (§8).

## 1. Request and approved decision

The user asked: "actually in mobile version, lets put a phone number field and a email field on separate rows."

Approved outcome: **Phone Number** and **Email** stay side-by-side on tablet/desktop (≥600px) and stack as separate full-width rows on mobile (<600px). Apply the change by changing both contact cells from `size={{xs: 6}}` to `size={{xs: 12, sm: 6}}`, mirroring the existing Event + Reserved by row. No design questions remain open.

## 2. Scope

### In scope

1. The contact-row grid cells in `src/modules/floorEditor/components/ReservationFormDialog.tsx`. The change applies to every mode that renders the shared dialog: wait-list create on `/operations/reservations/add`, create, edit, table/floor dialogs, and read-only. There is no mode-specific gate.
2. Responsive layout assertions in `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx`.
3. The contact-row description in `docs/pages/reservations.md:235-245`.
4. This spec at `docs/superpowers/specs/2026-11-29-mobile-contact-fields-design.md` (created by this spec task).

The implementation adds no new files.

### Out of scope

- No behavior, data, validation, or submit-payload change. Guest creation, dedup, email validation, edit prefill/clear rules, and read-only submit behavior stay exactly as they are.
- No Firestore, schema, rules, index, migration, route, Redux, auth, service, hook, or type change.
- No new breakpoint beyond `sm`; no CSS `order`, SASS, styled component, new prop, new type, or new hook.
- No change to labels, field props, field order, disabled behavior, dialog width, or the First Name / Last Name row, which remains `xs: 6` / `xs: 6` at all widths.
- No commit and no push.

## 3. Verified current state

- `src/modules/floorEditor/components/ReservationFormDialog.tsx:812-836` renders the contact row as `<Grid container spacing={1.5}>` with two `size={{xs: 6}}` cells: Phone Number first, Email second.
- Both inputs use `fullWidth`, `size='small'`, and edit-mode `inputLabel.shrink`; both are disabled while submitting or read-only. Phone Number keeps placeholder `+1 (555) 000-0000`. Email keeps `z.email()` validation and inline `Enter a valid email address`.
- `src/modules/floorEditor/components/ReservationFormDialog.tsx:780-809` is the unchanged First Name / Last Name row (`xs: 6` / `xs: 6`).
- `src/modules/floorEditor/components/ReservationFormDialog.tsx:970-979` already uses `size={{xs: 12, sm: 6}}` for both Event and Reserved by: stacked below `sm`, side-by-side at `sm+`.
- `docs/pages/reservations.md:235-245` currently describes Phone Number beside optional Email in an always two-column `xs: 6` row on create, wait-list create, and edit.

## 4. Exact contract

| Cell | DOM order | Current size | Required size |
|------|-----------|--------------|---------------|
| Phone Number | 1 | `{{xs: 6}}` | `{{xs: 12, sm: 6}}` |
| Email | 2 | `{{xs: 6}}` | `{{xs: 12, sm: 6}}` |

- The contact `<Grid container spacing={1.5}>` is unchanged: same container, same spacing, same two children, Phone Number before Email.
- Only the two `size` props change. No other attribute, component, helper text, validation rule, handler, or payload is edited.
- The change is unconditional: all shared-dialog modes get the same responsive contact row.

## 5. Responsive behavior

| Viewport | Width | Contact row |
|----------|-------|-------------|
| Mobile | `<600px` (xs) | Phone Number and Email stack on separate full-width rows, in that order, with a 12px gutter from `spacing={1.5}` |
| Tablet | `600–1024px` (sm/md) | Side-by-side equal halves on one row |
| Desktop | `>1024px` (lg+) | Side-by-side equal halves on one row |

`sm` is the existing MUI breakpoint at 600px. No custom media query or manual ordering is introduced.

## 6. Test and docs contract

### Test contract

`src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx`:

- Update the existing contact-row helper/assertions so both the Phone Number cell and the Email cell carry `MuiGrid-grid-xs-12` and `MuiGrid-grid-sm-6`.
- Assert Phone Number precedes Email in the contact row DOM.
- Keep the row-container assertion (`MuiGrid-container`) and all existing field, validation, payload, edit, and read-only tests intact.
- Add no new test file.

### Docs contract

`docs/pages/reservations.md`:

- Replace the "always two-column `xs: 6`" contact-row statement with: stacked full-width Phone Number then Email below 600px; side-by-side equal halves from `sm` (600px) up, with the `{{xs: 12, sm: 6}}` pattern matching Event + Reserved by.
- Keep every other statement in that section accurate: blank phone is valid and stores `phoneNumber: null`, non-blank phone is trimmed for dedup, blank email is normalized to `''`, `z.email()` reports `Enter a valid email address`, invalid email blocks submit, create/wait-list create write `email: ''` when blank, edit prefills/clears the stored address, both fields live only on `guestProfiles`, and read-only disables both inputs.
- `docs/index.md` needs no edit: routes, pages, modules, and product behavior are unchanged.

## 7. Acceptance criteria

1. The implementation diff is limited to the three files in §2 (plus this already-created spec); no new implementation file is added.
2. Both contact cells are exactly `size={{xs: 12, sm: 6}}`; the contact `Grid container spacing={1.5}` is unchanged, with Phone Number first and Email second.
3. At `<600px` the fields stack full-width with a 12px gutter; at `600–1024px` and `>1024px` they share one row as equal halves.
4. Every shared-dialog mode gets the same contact row; no mode-specific conditional, gate, prop, hook, or type is added.
5. Labels, field props, DOM order, validation, disabled behavior, payloads, and the First Name / Last Name row are unchanged; no CSS `order`, SASS, styled component, or new breakpoint appears.
6. No Firestore/schema/rules/index/route/Redux/auth/service/hook/type change and no data, behavior, or validation change; no commit or push is made.
7. The targeted test file asserts `MuiGrid-grid-xs-12` and `MuiGrid-grid-sm-6` on both contact cells and Phone-before-Email order, while all existing dialog tests stay green.
8. `docs/pages/reservations.md` describes mobile stacking and `sm+` side-by-side contact fields accurately; the mandatory `syncing-docs-to-diff` report for the implementation diff is `CLEARED` before handoff.

## 8. Verification and handoff

For the implementation task, from repo root:

```bash
npm test -- src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx
npm run lint
npm run typecheck:prod
npm run docs:drift
```

Manual smoke: open the shared dialog at 360px, 768px, and 1440px. Confirm stacked full-width contact fields on mobile and equal halves from tablet up, with no horizontal overflow, no order swap, and unchanged validation/disabled behavior. Finish with `git status --short --untracked-files=all`, `git diff --check`, and the mandatory docs-sync gate. This spec task edits only this file and makes no commit/push.
