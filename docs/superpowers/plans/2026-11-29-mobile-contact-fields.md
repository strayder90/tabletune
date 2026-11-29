# Mobile Contact Fields on Reservation Form Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stack Phone Number and Email on separate full-width rows below 600px in the shared `ReservationFormDialog`, while keeping them side-by-side as equal halves from `sm` up.

**Architecture:** MUI Grid v2 responsive `size` props already drive layout in this dialog; change only the two contact cells from `{{xs: 6}}` to `{{xs: 12, sm: 6}}`, mirroring the existing Event + Reserved by row at `src/modules/floorEditor/components/ReservationFormDialog.tsx:970-979`. No new component, hook, prop, condition, styling layer, or data-layer change is introduced; the same unconditional row renders in every shared-dialog mode.

**Tech Stack:** React 19 + TypeScript strict, MUI 9 `Grid`, Vitest 4 + React Testing Library + jest-dom (`toHaveClass`), npm scripts `lint` / `typecheck:prod` / `docs:drift`.

## Global Constraints

- Approved spec (read-only source of truth): `docs/superpowers/specs/2026-11-29-mobile-contact-fields-design.md`, status `APPROVED — ready for implementation`. Do not edit it.
- MVP phase: Phase 3 — Reservations (`docs/roadmap.md`). This is a responsive refinement of the existing reservation form, not Phase 4/5 work.
- Exact edit: both contact cells become `size={{xs: 12, sm: 6}}`; contact container stays `<Grid container spacing={1.5}>`; DOM order stays Phone Number then Email.
- Responsive contract: `<600px` (xs) = full-width separate rows with 12px gutter; `600–1024px` (sm/md) and `>1024px` (lg+) = equal halves on one row. `sm` is MUI's existing 600px breakpoint; no custom breakpoint/media query.
- Test contract: existing helper and test in `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx` assert `MuiGrid-grid-xs-12` and `MuiGrid-grid-sm-6` on both contact cells plus Phone-before-Email DOM order. No new test file.
- No behavior, data, validation, or submit-payload change; no Firestore/schema/rules/index/migration/route/Redux/auth/service/hook/type change; no label, field-prop, disabled, dialog-width, or First Name / Last Name row change; no CSS `order`, SASS, `styled()`, new component/page/hook/service.
- Preserve the completed wait-list Event dropdown work in `docs/pages/reservations.md:247-257` and the dialog: required Event on `/operations/reservations/add`, all venue/org events (no status filter), default upcoming event, form-selected `eventId` as the sole submit source when gated on, gated-off modes unchanged, exact menu label `Name — DD-MM-YYYY` with tolerant date handling. Do not touch those lines, props, helpers, or tests.
- No commit and no push. Do not revert or overwrite any pre-existing uncommitted work.
- Mandatory `syncing-docs-to-diff` gate runs after code/docs edits; the verdict must be `CLEARED` before final completion. Do not self-declare it.
- Per-file coverage target: `≥90%` lines/functions/branches/statements for the changed component. The repo-wide Vitest threshold stays at 85 (`vitest.config.ts`); do not lower it.

---

## Scope

**In scope**

1. Two `size` props on the contact cells in `src/modules/floorEditor/components/ReservationFormDialog.tsx:811-836`.
2. Responsive assertions in `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx` (existing helper + existing contact-row test).
3. The contact-row description in `docs/pages/reservations.md:235-245`.
4. Verification commands, coverage report, and the mandatory docs-sync gate.

**Out of scope**

- Any change to validation, handlers, payloads, edit prefill/clear, read-only behavior, guest dedup, or Event-selection logic.
- Any other file, including `docs/index.md`, the approved spec, the earlier wait-list spec/plan, `.ai/`, config, and source outside the two contact cells.
- Any new file (implementation, test, or doc), commit, push, branch operation, or worktree.

## Assumptions

- The approved spec resolves all design questions; no further product decision is needed.
- Current source was verified: contact cells at `:813` and `:824` are `size={{xs: 6}}`; Event + Reserved by at `:973-974` already uses `size={{xs: 12, sm: 6}}`; the existing test helper at `test.tsx:209-223` locates contact cells via `.MuiGrid-grid-xs-6` and is called only at `:1010` and `:1133`.
- MUI Grid v2 emits `MuiGrid-grid-xs-12` and `MuiGrid-grid-sm-6` for `size={{xs: 12, sm: 6}}`; jest-dom's `toHaveClass` is already configured in this test suite (existing `toHaveClass('MuiGrid-container')` at `:219`).
- `npx vitest run <path>` is the deterministic one-shot form of `npm test -- <path>` (the bare `npm test` script is `vitest`). If the host runner fails with `EACCES`, use the documented Docker fallback `docker exec -w /usr/src/app react_app npx vitest run <path>`.
- Verification-only docs (`docs/index.md`, `docs/roadmap.md`, `.ai/context/*`, `.ai/rules/*`) need no edits because routes, modules, product behavior, and stack are unchanged; the docs-sync gate will confirm.

## Acceptance Criteria

1. Only `ReservationFormDialog.tsx`, its existing test file, and `docs/pages/reservations.md` are modified by implementation; no new file is created and the approved spec is untouched.
2. Both contact cells are exactly `size={{xs: 12, sm: 6}}`; the contact `<Grid container spacing={1.5}>` keeps the same container, spacing, two children, and Phone-first/Email-second DOM order.
3. Below 600px the fields stack full-width in that order with a 12px gutter; from `sm` (600px) upward they share one row as equal halves on tablet and desktop.
4. The targeted test asserts `MuiGrid-grid-xs-12` and `MuiGrid-grid-sm-6` on both cells and Phone-before-Email order, keeps the container/input-count assertions and every existing dialog test green, and adds no new test file.
5. No behavior/data/validation/payload change; no Firestore/schema/rules/index/route/Redux/auth/service/hook/type change; no new breakpoint, CSS `order`, SASS, prop, or component.
6. Wait-list Event dropdown behavior and its documentation remain exactly as verified: gated Event requirement on `/add`, all venue/org events, upcoming-first default, form-selected `eventId` sole submit source when enabled, gated-off modes unchanged, exact `Name — DD-MM-YYYY` menu label with tolerant dates.
7. `docs/pages/reservations.md` describes mobile stacking and `sm+` side-by-side contact fields while retaining the existing phone/email business rules verbatim.
8. Targeted tests, full suite, `npm run lint`, `npm run typecheck:prod`, `npm run docs:drift`, and `git diff --check` pass; the changed component reports `≥90%` coverage in all four metrics.
9. The mandatory `syncing-docs-to-diff` report for the implementation diff is `CLEARED` before handoff; no commit or push is made.

## Impact Map

| Path | Change |
|------|--------|
| `src/modules/floorEditor/components/ReservationFormDialog.tsx` | **Modify** — two `size` props only, at the contact row (`:813`, `:824`). |
| `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx` | **Modify** — `getContactRow()` at `:209-223` and the contact-row test at `:1002-1011`; no new test file. |
| `docs/pages/reservations.md` | **Modify** — first paragraph of `#### Reservation form fields` (`:235-236`); leave `:247-257` Event section untouched. |
| `docs/superpowers/specs/2026-11-29-mobile-contact-fields-design.md` | **Read only** — approved spec. |
| `docs/index.md`, `docs/roadmap.md`, `.ai/**`, earlier wait-list spec/plan | **Verified no change** — routes, modules, MVP phase, stack, and prior feature behavior are unchanged. |

**Risk flags**

| Risk | Level | Why / mitigation |
|------|-------|------------------|
| Assertions coupled to MUI generated class names | Low/Medium | `MuiGrid-grid-xs-12` / `MuiGrid-grid-sm-6` are the project's existing Grid v2 convention (already used for Event + Reserved by); the helper pins both classes and full suite catches a mismatch. |
| Shared dialog spans create, wait-list create, edit, table/floor, and read-only modes | Low | Change is unconditional and identical in every mode; no gate/prop is added, and existing mode/payload/disabled tests remain green. |
| Docs drift beyond the owning section | Medium | Update only the contact-row paragraph; leave the Event section and `docs/index.md` unchanged; run `npm run docs:drift` and the mandatory diff-driven sync gate. |
| Preserving completed wait-list Event work | Low | No edit to the gate, helpers, Event row, Event tests, or `:247-257`; final `git diff --check` plus status review confirms scope. |
| Coverage / final green state | Low | Existing component suite is extended, not replaced; run targeted coverage and full suite before completion. |

## File structure and task order

1. **Task 1** — RED: extend the existing helper and contact-row test; run targeted test and confirm failure.
2. **Task 2** — GREEN: two Grid `size` edits; run targeted tests and coverage.
3. **Task 3** — Owning doc update in `docs/pages/reservations.md`.
4. **Task 4** — Full verification, manual smoke, and mandatory `CLEARED` docs-sync gate; no commit.

**Command contract (from repo root):**

```bash
npx vitest run src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx
npx vitest run --coverage src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx
npx vitest run
npm run lint
npm run typecheck:prod
npm run docs:drift
git diff --check
git status --short --untracked-files=all
```

---

### Task 1: RED — responsive contact-row assertions

**Files:**
- Test: `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx` (modify only)

**Interfaces:**
- Consumes: existing `renderDialog({existingReservation: undefined})` helper, `screen`, `expect`, and `getContactRow()` from the same test file.
- Produces: assertions on `MuiGrid-grid-xs-12` / `MuiGrid-grid-sm-6` and Phone-before-Email order used by Task 2. No new exports, types, or test file.

- [ ] **Step 1: Replace `getContactRow()` at lines 209-223 with exactly this block**

```ts
/** Phone and Email must be the only two fields in the same responsive MUI Grid row. */
function getContactRow(): HTMLElement {
    const phone = screen.getByLabelText(/^Phone Number$/);
    const email = screen.getByLabelText(/^Email$/);
    const phoneWrapper = phone.closest('.MuiGrid-grid-xs-12');
    const emailWrapper = email.closest('.MuiGrid-grid-xs-12');

    expect(phoneWrapper).not.toBeNull();
    expect(emailWrapper).not.toBeNull();
    expect(phoneWrapper).not.toBe(emailWrapper);
    expect(phoneWrapper).toHaveClass('MuiGrid-grid-xs-12', 'MuiGrid-grid-sm-6');
    expect(emailWrapper).toHaveClass('MuiGrid-grid-xs-12', 'MuiGrid-grid-sm-6');
    expect(phoneWrapper?.parentElement).toBe(emailWrapper?.parentElement);
    expect(phoneWrapper?.parentElement).toHaveClass('MuiGrid-container');
    expect(phoneWrapper?.parentElement?.querySelectorAll('input')).toHaveLength(2);

    return phoneWrapper?.parentElement as HTMLElement;
}
```

- [ ] **Step 2: Replace the contact-row test at lines 1002-1011 with exactly this block**

```ts
    test('renders Phone Number and Email as responsive contact cells, Phone first', () => {
        renderDialog({existingReservation: undefined});

        expect(screen.getAllByLabelText(/^Email$/)).toHaveLength(1);
        expect(screen.getByLabelText(/^Phone Number$/)).toHaveAttribute('placeholder', '+1 (555) 000-0000');
        expect(screen.getByLabelText(/^Email$/)).not.toBeRequired();
        expect(screen.getByLabelText(/^Email$/)).not.toHaveAttribute('placeholder');
        expect(screen.queryByText('Optional')).not.toBeInTheDocument();

        const contactRow = getContactRow();
        const [phoneCell, emailCell] = Array.from(contactRow.children) as HTMLElement[];
        expect(phoneCell).toHaveClass('MuiGrid-grid-xs-12', 'MuiGrid-grid-sm-6');
        expect(emailCell).toHaveClass('MuiGrid-grid-xs-12', 'MuiGrid-grid-sm-6');
        expect(phoneCell.compareDocumentPosition(emailCell) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
```

- [ ] **Step 3: Run the targeted test and confirm RED**

```bash
npx vitest run src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx
```

Expected: FAIL in `getContactRow()` — no ancestor with class `MuiGrid-grid-xs-12` for Phone Number (and the `grid-sm-6` class assertions would also fail). Other tests in the file remain green. If the host runner reports `EACCES`, rerun as `docker exec -w /usr/src/app react_app npx vitest run src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx`.

- [ ] **Step 4: Record the RED result, then proceed without changing source yet**

Do not edit `ReservationFormDialog.tsx` in this task and do not commit.

---

### Task 2: GREEN — two Grid `size` edits

**Files:**
- Modify: `src/modules/floorEditor/components/ReservationFormDialog.tsx:811-836` (only lines 813 and 824)

**Interfaces:**
- Consumes: the responsive class assertions from Task 1.
- Produces: unchanged two-child contact `<Grid container spacing={1.5}>` where both children carry `size={{xs: 12, sm: 6}}`; no new API.

- [ ] **Step 1: Apply exactly these two replacements inside the contact row**

First replacement (Phone Number cell, current line 813):

```tsx
-                            <Grid size={{xs: 6}}>
+                            <Grid size={{xs: 12, sm: 6}}>
                                 <TextField
                                     label='Phone Number'
```

Second replacement (Email cell, current line 824):

```tsx
-                            <Grid size={{xs: 6}}>
+                            <Grid size={{xs: 12, sm: 6}}>
                                 <TextField
                                     label='Email'
```

Do **not** change the Name row at `:782`/`:796`, the Status/Guests row at `:961`/`:964`, the Event + Reserved by row at `:973-974`, or any other line.

- [ ] **Step 2: Run the targeted test and confirm GREEN**

```bash
npx vitest run src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx
```

Expected: all tests in the file PASS, including `renders Phone Number and Email as responsive contact cells, Phone first` and both existing `getContactRow()` callers.

- [ ] **Step 3: Verify per-file coverage**

```bash
npx vitest run --coverage src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx
```

Expected: the report row for `src/modules/floorEditor/components/ReservationFormDialog.tsx` shows `≥90%` for lines, functions, branches, and statements. Record the four numbers in the handoff. Do not lower the global 85% threshold in `vitest.config.ts`.

- [ ] **Step 4: Confirm the implementation diff is exactly two lines**

```bash
git diff -- src/modules/floorEditor/components/ReservationFormDialog.tsx
```

Expected: only the two `size` prop replacements above. No commit.

---

### Task 3: Owning docs update

**Files:**
- Modify: `docs/pages/reservations.md:235-245` (first paragraph of `#### Reservation form fields`)

**Interfaces:**
- Consumes: verified source at `ReservationFormDialog.tsx:811-836` and the approved spec §5/§6.
- Produces: accurate contact-row description; no new doc file.

- [ ] **Step 1: Replace the first two lines of the contact paragraph (current `:235-236`) with this text**

```md
The shared `ReservationFormDialog` collects **Phone Number** and an optional **Email** in one
`<Grid container spacing={1.5}>` row with cells `size={{xs: 12, sm: 6}}` — the same pattern as Event + Reserved by.
Below `sm` (<600px) they stack as separate full-width rows, Phone Number first then Email, with the 12px gutter from
`spacing={1.5}`; from `sm` (600px) up they sit side-by-side as equal halves on tablet and desktop. The phone input is
```

Keep the remainder of the paragraph (from `fullWidth`, `size='small'`, … through the read-only sentence at `:245`) exactly as it is, including the blank-phone, dedup, blank-email, `z.email()`, `Enter a valid email address`, create/wait-list `email: ''`, edit prefill/clear, `guestProfiles`-only, and disabled-in-read-only rules.

- [ ] **Step 2: Verify no other doc section changed**

```bash
git diff -- docs/pages/reservations.md
```

Expected: only the contact-row lines above change. The Event section at `:247-257` is byte-for-byte unchanged.

- [ ] **Step 3: Run the docs drift checker**

```bash
npm run docs:drift
```

Expected: clean exit with no reported drift. No commit.

---

### Task 4: Verification and mandatory Docs-Sync gate

**Files:**
- Read/verify only: all three modified files plus `git status`.

**Interfaces:**
- Consumes: the GREEN component, updated tests, and updated owning doc from Tasks 1-3.
- Produces: verification evidence and a `CLEARED` docs-sync report before handoff.

- [ ] **Step 1: Re-run targeted tests**

```bash
npx vitest run src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx
```

Expected: PASS with the responsive assertions active.

- [ ] **Step 2: Run the full suite**

```bash
npx vitest run
```

Expected: all suites PASS; no previously green test regresses, including wait-list Event dropdown tests.

- [ ] **Step 3: Static checks**

```bash
npm run lint
npm run typecheck:prod
```

Expected: zero ESLint warnings/errors and a clean TypeScript production typecheck.

- [ ] **Step 4: Docs check and diff hygiene**

```bash
npm run docs:drift
git diff --check
git status --short --untracked-files=all
```

Expected: no docs drift; `git diff --check` prints nothing; status shows exactly `M` for `ReservationFormDialog.tsx`, its test, and `docs/pages/reservations.md`, plus the pre-existing untracked approved spec and this plan file — no other modifications.

- [ ] **Step 5: Manual smoke (responsive contract)**

Open the shared dialog at 360px, 768px, and 1440px (wait-list create on `/operations/reservations/add` plus one edit mode). Confirm: at 360px Phone Number is a full-width row above a full-width Email with a 12px gutter; at 768px and 1440px they are equal halves on one row; no horizontal overflow, no order swap, and unchanged validation/disabled behavior. Confirm the Event field still renders and validates exactly as before on `/add`.

- [ ] **Step 6: Mandatory Docs-Sync gate (blocking)**

Run the `syncing-docs-to-diff` skill against the full diff (unstaged + staged + untracked), following `.ai/skills/syncing-docs-to-diff/SKILL.md`. Verify `docs/pages/reservations.md` owns the contact-row behavior, `docs/index.md` needs no edit because routes/modules/product behavior are unchanged, `.ai/` and the earlier wait-list artifacts need no edit, and the sync step changed no source files. Re-run `npm run docs:drift` if the gate edits any doc.

Expected: written sync report verdict `CLEARED`. If `BLOCKED`, fix only the reported doc drift and re-run the gate; do not report completion until it clears.

- [ ] **Step 7: Handoff**

Report: targeted + full test results, coverage numbers for `ReservationFormDialog.tsx`, lint/typecheck/docs-drift results, `git diff --check` output, manual smoke result, and the `CLEARED` docs-sync verdict. Confirm no commit or push was made.

## Self-review against spec

- §2 scope and §4 contract: Tasks 2-3 cover the two cells and the contact doc only.
- §5 responsive behavior: Task 1 assertions plus Task 5 smoke cover `<600px`, `600–1024px`, `>1024px`.
- §6 test/docs contract: Task 1 extends the existing helper/test without a new file; Task 3 preserves all listed business rules.
- §7 AC 1-8: covered by Tasks 1-4; AC 8's docs-sync verdict is Task 4 Step 6.
- §8 verification/handoff: Task 4 lists every command plus the no-commit constraint.
