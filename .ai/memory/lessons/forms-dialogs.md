# Lessons: Forms and dialogs

> React Hook Form, Zod, dialog state, inputs, save buttons. Search this file by keyword; don't read it whole. Index: `.ai/memory/lessons-learned.md`.

### 2026-07-07 — Edit dialog close flashes create form

| Field          | Value                                                                                                                                                                                                                                                                                                                       |
|----------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | architecture                                                                                                                                                                                                                                                                                                                |
| **Issue**      | All edit dialogs used one state for both `open` prop and `editTarget`/`staff` prop. When closing, clearing the state immediately killed `isEditMode`. MUI Dialog keeps content visible during exit animation — user saw title/button flash to "Create" mode. Happened in events, floor maps, and staff forms independently. |
| **Fix**        | Split into two states: `isFormOpen` (controls `open` prop) and `editTarget` (controls values prop). `closeForm` only sets `isFormOpen=false`. `openCreateForm` clears `editTarget` before opening. Cleanup on successful mutation.                                                                                          |
| **Prevention** | Any new edit dialog MUST use two separate states: one for `open`, one for values. Never clear the values state in the close handler. Keep the pattern: `close → setIsOpen(false)` only. See `.ai/rules/react-rules.md#edit-dialogs`.                                                                                        |
| **Files**      | `src/modules/events/hooks/useEventsCrud.ts`, `src/modules/floors/hooks/useFloorMaps.ts`, `src/modules/staff/pages/StaffPage.tsx`                                                                                                                                                                                            |

### 2026-07-07 — type='number' fields lock to 0 on clear

| Field          | Value                                                                                                                                                                                                                                                                                    |
|----------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | forms                                                                                                                                                                                                                                                                                    |
| **Issue**      | Canvas width/height/grid step used `number` state with `parseInt` in onChange. When user cleared the field, `parseInt('')` returned `NaN`, which was converted to `0`. The controlled input re-rendered with `value={0}`, making it impossible to clear the field and type a new number. |
| **Fix**        | Changed `canvasWidth`, `canvasHeight`, `gridStep` from `number` to `string` state. `onChange` does direct string set — no `parseInt` interference. Empty string stays empty. Numbers parsed at submit time: `canvasWidth === '' ? 0 : parseInt(canvasWidth, 10)`.                        |
| **Prevention** | NEVER use `number` state with `type='number'` inputs and `parseInt` convert. Always use `string` state for number inputs. Parse at submit time. See `.ai/rules/react-rules.md#number-fields-string-state-not-number-state`.                                                              |
| **Files**      | `src/modules/floors/components/CreateFloorMapDialog.tsx`                                                                                                                                                                                                                                 |

### 2026-07-07 — Form validation fires on dialog open (onBlur + noValidate missing)

| Field          | Value                                                                                                                                                                                                                                                                                                                                                                                       |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | forms                                                                                                                                                                                                                                                                                                                                                                                       |
| **Issue**      | CreateFloorMapDialog had `onBlur` handlers on all fields. With `autoFocus` on the name field, opening the dialog focused the name field, then blur fired immediately on any interaction, showing "Name is required" before the user touched submit. Also, `<form>` was missing `noValidate`, so browser-native "Please fill out this field" appeared when submitting empty required fields. |
| **Fix**        | Removed all `onBlur` handlers (validate only on submit). Added `noValidate` to `<form>`. Removed unused `handleBlur`, `_touched`, `setTouched`.                                                                                                                                                                                                                                             |
| **Prevention** | New forms: (1) always add `noValidate` to `<form>`, (2) validate only in `handleSubmit` via Zod `safeParse`, (3) no `onBlur` validation — it fires prematurely on dialog open with autoFocus. See `.ai/rules/react-rules.md#validate-only-on-submit-no-onblur-validation`.                                                                                                                  |
| **Files**      | `src/modules/floors/components/CreateFloorMapDialog.tsx`                                                                                                                                                                                                                                                                                                                                    |

### 2026-07-07 — Save button not disabled until change in edit mode

| Field          | Value                                                                                                                                                                                                                                                                           |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | forms                                                                                                                                                                                                                                                                           |
| **Issue**      | Event form dialog and staff form dialog allowed clicking Save without any changes. User expected Save to be disabled until a field was modified.                                                                                                                                |
| **Fix**        | Events (RHF): added `(isEditMode && !isDirty)` to submit button's `disabled`. Staff (manual state): computed `hasChanges` comparing each form field against original staff values.                                                                                              |
| **Prevention** | Every edit dialog must disable Save until a field changes. RHF forms: `formState.isDirty`. Manual state forms: compute `hasChanges`. Create mode: always allow submit (fields start empty). See `.ai/rules/react-rules.md#save-disabled-until-change-dirty-check-in-edit-mode`. |
| **Files**      | `src/modules/events/components/EventFormDialog.tsx`, `src/modules/staff/components/CreateStaffDialog.tsx`                                                                                                                                                                       |

### 2026-08-29 — form gating + MUI header polish

- **Duplicating submit-coercion for a "button-disabled-iff-valid" gate = drift bomb (2026-08-29):** CreateFloorMapDialog `formIsValid = floorMapSchema.safeParse({...})` copied handleSubmit's coercion verbatim. Correct today; any future schema/coercion edit breaks the invariant silently. Extract ONE shared payload builder for both gate and submit.
- **Disabling a submit button kills Enter-key implicit submit (2026-08-29):** validity-gated button makes the on-submit error branch + `helperText` unreachable for invalid input — user sees a disabled button, no explanation. Pair any validity gate with live field errors or an always-visible "complete required fields" hint.
- **A submit-gating button without live inline errors is a silent dead-end (2026-08-29):** gating Create on `schema.safeParse(watch()).success` with NO RHF resolver means field errors (helperText, populated only via `setError` in the submit handler) are unreachable — the disabled button blocks submit, so the user never sees WHY. Any "disable until valid" gate must ship with live validation (wire `@utils/zodResolver` into the form hook; mode 'onBlur' renders errors as users tab through) or an always-visible hint. EventFormDialog/ReservationFormDialog/RoleFormDialog = canonical live-resolver pattern; they do NOT keep a backstop safeParse in submit (RHF short-circuits on resolver failure).
- **A "does not call onSubmit on invalid" test degrades to a tautology once the button is gated (2026-08-29):** it stops exercising the submit-validation failure path (now reachable only via edit-mode). Re-check test INTENT after adding disabled-gating; add a live-error regression test instead (type invalid name → blur → helperText visible while button stays disabled).
- **RHF registration survives JSX repositioning; never `useMemo` a field element (2026-08-30):** moving a `register`/`Controller` field between tree positions (standalone ↔ grid row) across renders is safe because React Hook Form keys by field NAME. The real trap is memoizing field JSX and capturing stale `errors`/`isSubmitting` — always recreate field elements on every render (plain consts → fresh reactive props), never `useMemo`.

### 2026-09-01 — delete-guard patterns + documentation epistemology

- **Dialog error retention through exit animation is only safe if the "open" handler unconditionally resets it (2026-09-01):** verify the single open path before removing the clear from a "close" handler.
- **Exit-animation error retention is inert only when the error display binds to the same target state that gates the dialog `open` prop (2026-09-01):** not safe as a separate snackbar/global surface.

### 2026-09-02 — dialog slotProps stability, tsconfig variant sweep, merge-site spread order

- **Dialog slotProps `paper.sx` must be a stable named-function reference (2026-09-02):** an inline anonymous `(theme) =>` fn passed to `paper.sx` in slotProps creates a new function object every render — when a shared const is forwarded to many components, per-render prop churn defeats shallow-equality checks and causes unnecessary re-renders of MUI Dialog internals. Extract the callback as a module-level named function or `useCallback`.
- **Per-control `disabled` gating must cover nested sub-controls too, not just the top-level field (2026-09-02):** a MUI DatePicker/TimePicker given `slotProps.textField.disabled` leaves its `openPickerButton` IconButton live — the picker still opens and mutates state mid-load despite the textField being inert. Track down every interactive sub-slot (openPickerButton, filter icons, adornments) when the invariant is "form fully disabled."
- **Escape/backdrop dismissal must be gated on pending in the Dialog `onClose`, not just the close buttons (2026-09-02):** gating only the visible close/cancel/confirm buttons leaves Escape-key + backdrop-click still closing the dialog mid-submission. `onClose` receives escape/backdrop events; wrap it `onClose={() => { if (!pending) close(); }}` to make "cannot dismiss during request" actually true.
- **Full-form-inert scoping: verify the OPTIONAL loads are excluded, not just that the REQUIRED one is included (2026-09-02):** full-form disable is correct ONLY when a required dependency gates submission. Confirm optional loads (guest/user fetch, venues, permission catalog) stay out of the disable expressions — otherwise user-visible fields freeze over non-blocking lookups.
- **RHF `mode` + `autoFocus` on the same field = premature validation on dialog open (2026-09-03):** `mode:'onBlur'` with an autofocused first field validates that field the instant the user clicks anything else — reads as "validation shows immediately on open." Form DIALOGS in this project use default `onSubmit` mode (no `mode` prop) + zodResolver; errors appear only on submit attempt. `onBlur` (LoginForm) and `onChange` (ReservationFormDialog) are deliberate exceptions. Never pair `onBlur` with `autoFocus` in a dialog.

### 2026-09-08 — banner copy sync

- **Styling-only diffs carry consistency debt — the same `submitError` state can render through two different Alert styles (create banner modern, delete-confirm plain) in one flow (2026-09-08):** reviewer flag, not merge blocker when scoped; paint both or extract a shared banner style before the drift becomes a visual-bug ticket.
- **Historically, a `boxShadow` glow inside `overflow-y: auto` containers (DialogContent) clips at the scrollport edge — a reference banner reproduced inside a dialog won't render the identical glow (2026-09-08):** reduce shadow or render above the scroll container if the full glow matters.

### 2026-09-09 — free-detach-to-waiting

- **A guard's test must actually exercise the guarded path — "dirty form → close fade → click still-mounted Save" is the only meaningful closed-dialog-guard test; asserting "not called" on a never-submitted form is vacuous (2026-09-09):** both auditor and reviewer caught the no-op assertion; the real `if (!open) return` / `if (isSubmitting) return` guards were only pinned once the test clicked Save after close and after a pending mutation.

### 2026-09-09 — CreateStaffDialog gating, stale-guard refs, service batching, SR error lists

- **Effect deps on a derived object prop re-fire on identity-only changes (2026-09-09):** a `staffMembers.find()` result re-derived every render changes identity each render — gate population effects on the stable target id (ref guard, reset on close), or a mid-edit refetch silently wipes unsaved edits and re-locks Save (CreateStaffDialog).
- **Snapshot-compare dirty-gating keeps create-mode presence gates untouched (2026-09-09):** manual `useState` baseline dirty-gating (CreateStaffDialog) mirrors CreateFloorMapDialog precedent — migrating to RHF `formState.isDirty` couples the dirty gate with create-mode presence gates and risks create regressions.

### 2026-09-16 — DialogTitle: wrap the bare text node, never decompose it into Typography children

| Field | Value |
|-------|-------|
| **Category** | testing |
| **Issue** | Adding a close-X IconButton to a plain-text DialogTitle (e.g. "Delete Venue?") could have broken every `getByText(/title/)` assertion if the title had been restructured as child elements. |
| **Fix** | Wrap the existing bare text node in a flex Box (`<DialogTitle><Box sx={{display:'flex', alignItems:'center', justifyContent:'space-between'}}>{title}<IconButton .../></Box></DialogTitle>`) rather than moving/restyling the text. The title stays a bare text child so DOM-text content is preserved byte-for-byte; existing getByText title queries keep passing. |
| **Prevention** | When adding UI elements to a DialogTitle, wrap the existing title text node, don't decompose it into Typography children — preserves all RTL title assertions for free. |
| **Files** | 13 dialog files (src/modules/events/components/ConfirmActivateDialog.tsx, DeleteEventDialog.tsx, floors/CreateFloorMapDialog.tsx, RenameFloorMapDialog.tsx, permissions/ResetRoleDialog.tsx, etc.) |

### 2026-11-26 — Settings Security/General styling rollout

- **For visual-parity rollouts, pin negative action contracts beside positive geometry — exact button-name set, no `contained`/`Cancel`/`Reset`/dialog, alert-before-bar — because a styling-only diff can silently add an action (2026-11-26).**
- **A "visual parity only" task can legitimately need one undeclared page-level spacing line: record it as assumption A1 and pin the caption gap in a test instead of silently widening scope — the 12px rhythm can live in the page wrapper, not just the inner form stack (2026-11-26).**

### 2026-11-27 — reviewer/validator lessons

- **When a shared dialog gains a field, enumerate every onSubmit consumer (2026-11-27):** record excluded consumers as owned deferrals instead of widening the frozen diff.

### 2026-11-29 — Wait-list Event dropdown

- [architecture] A shared form's opt-in field needs ONE gate for query args, resolver/validation, defaulting, render, and submit payload — hidden modes otherwise fetch or write a field that was never enabled.
- [testing] For an RHF `Controller` select, a deliberate clear must mark the field touched (`field.onBlur()`); a truthy-value guard cannot distinguish an empty default from an intentional clear during refetch-defaulting.
- [testing] Negative submit assertions must flush RHF's async `handleSubmit` via `await act(async () => fireEvent.submit(form))`; an immediate `not.toHaveBeenCalled()` can pass before the resolver/onValid callback runs.
