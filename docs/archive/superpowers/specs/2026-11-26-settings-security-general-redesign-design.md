# Design Spec — Settings Security & General UI Rollout

> Date: 2026-11-26
> Status: Approved follow-up to the Account inline redesign. Approach 1 (promote the three account-only `sx` exports into generic shared settings form primitives) is the selected approach.
> Surfaces: `/admin/settings/security`, `/admin/settings/general`. `/admin/settings/account` is touched **only** by an export rename — zero visual or functional change.
> Visual references: [Settings — Account, "Visual contract"](../../../pages/settings-account.md#visual-contract-inline-dialog-matched-geometry), [Account redesign design spec](2026-11-26-account-settings-redesign-design.md), and [Events](../../../pages/events.md) (compact dialog geometry). `EventFormDialog` is a visual reference only — no import from `@modules/events/*`.

## 1. Intent

After approving the inline, dialog-matched redesign of `/admin/settings/account`, apply the **same visual language** to the Security and General settings pages: compact small fields on a 12px rhythm and a shared divided action bar with small outlined buttons. Every existing action, label, alert, field, option list and behaviour stays exactly as it is. This is a **UI-only styling rollout**, not a feature change.

The geometry is not duplicated. The three account-scoped `sx` exports in `src/modules/settings/styles/Settings.styles.ts` are renamed into generic settings form primitives, and Account, Security and General all consume the same primitives.

## 2. Scope

### In scope

1. Rename `accountActionBarSx` → `settingsActionBarSx`, `accountActionButtonSx` → `settingsActionButtonSx`, `accountOverviewRowSx` → `settingsDividedRowSx` in `Settings.styles.ts`. **Values/signatures unchanged.**
2. Update the two Account consumers to the renamed identifiers (imports and usages only).
3. `ChangePasswordForm`: three fields → `size='small'`; inner `Stack` → `spacing={1.5}`; action bar → shared primitives; submit button → small outlined primary.
4. `ChangeEmailForm`: two fields → `size='small'`; inner `Stack` → `spacing={1.5}` (this also places the "Current address" line in the 12px rhythm); action bar → shared primitives; submit button → small outlined primary.
5. `PasswordResetSection`: inner `Stack` → `spacing={1.5}`; action bar → shared primitives; button → `size='small'` + shared button style; variant stays outlined.
6. `GeneralPreferencesForm`: three selects → `size='small'`; inner `Stack` → `spacing={1.5}`; action bar → shared primitives; submit button → small outlined primary.
7. One-line wrapper change in `GeneralSettingsPage.tsx`: the `Stack` that wraps `GeneralPreferencesForm` + the stored-only caption goes from `spacing={2}` to `spacing={1.5}` so the caption sits in the same 12px rhythm (see assumption A1).
8. Extend the mirrored component/page tests with deterministic geometry assertions; update the three settings page docs; run the mandatory docs-sync gate.

### Out of scope

- No new Reset button, no new action, no removed action, no label or alert copy change.
- No change to hooks, schemas, validation, auth bridges, Firestore, query keys, routes, guards, loading/error states, password visibility toggles, select options, preference behaviour or the email mirror sequence.
- No `Dialog`, overlay, `Cancel`, auto-focus or unsaved-changes prompt.
- No read-only divider rows outside Account: the "Current address: {email}" line and the stored-only caption stay plain `body2` text.
- No cross-module imports, no new dependency, no new token, no hardcoded colour. `settingsDividedRowSx` is **not** applied outside `AccountOverviewCard`.
- No visual change to the settings hub, `SettingsCard`, `SecurityCard`, `SettingsSectionCard`, `SecuritySettingsPage`, or any non-settings module.
- No code implementation by this planning task; no commit (see §8).

## 3. Approved design decisions

1. **Field rhythm.** Every affected field (`size='small'`) uses the unchanged `settingsFieldSx(theme)` and sits in a `Stack spacing={1.5}` (12px). Mobile inputs remain ≥44px and desktop inputs 40px because the field style is untouched.
2. **Generic primitives.** The three renamed exports are the only style-file edits. Their object shapes, responsive values and token usage are preserved verbatim, so Account renders byte-identically.
3. **Divided action bar.** Every bar uses `settingsActionBarSx`: `display:flex`, `flexDirection:'row'`, `justifyContent:'flex-end'`, `alignItems:{xs:'stretch', sm:'center'}`, `gap:1`, `borderTop:'1px solid'`, `borderColor:'divider'`, `mt:1.5`, `pt:1.5`. Alerts render **before** the bar. No `column`/`column-reverse`.
4. **Shared button geometry.** Every bar button uses `settingsActionButtonSx`: `minHeight:44`, `flex:{xs:1, sm:'0 0 auto'}` — one inline row from `xs`, natural width and right alignment from `sm`. A single-button bar therefore stretches that button to the row width on `xs` (the primitive's existing behaviour; do not special-case it).
5. **Variants.** "Update password", "Update email" and "Save preferences" move from `contained` to `outlined` with `color='primary'`. "Send reset link" stays `outlined`. All four get `size='small'` and the shared button style. No `contained` button remains in these components and no new Reset appears.
6. **Semantics preserved.** The three form buttons keep `type='submit'`; the reset-link button keeps its plain non-submit button + `onClick`. All keep `disabled={isPending}` and the existing inline `<CircularProgress size={18} sx={{color: 'inherit'}} />`, with unchanged accessible names ("Update password", "Update email", "Send reset link", "Save preferences").
7. **Plain text stays plain.** "Current address: {email}" and the stored-only caption remain `Typography variant='body2'` in the normal reading order — no field, no divider row, no new wrapper between label and value.
8. **Accessibility preserved.** Labelled fields, `autoComplete`, `error`/`helperText`, show/hide `IconButton` `aria-label`s, `SettingsSectionCard` `section` landmarks with `aria-labelledby`, and spinners inside buttons with their accessible names intact.
9. **Module boundary.** All edits stay inside `src/modules/settings/`. No import from `events` or any other module's internals; theme tokens only.

## 4. Assumptions (resolved ambiguities)

- **A1 — General caption rhythm.** "The stored-only caption on General remains plain body2 text inside the 12px rhythm" requires the *page-level* wrapper `Stack` in `GeneralSettingsPage.tsx` (`<GeneralPreferencesForm>` + caption) to change `spacing={2}` → `spacing={1.5}`. This is one UI-only line; no other page code changes. Without it the caption would sit 16px from the form and fail the stated criterion. The page's header, loading/error states and bottom nav are untouched.
- **A2 — Button minHeight.** "minHeight 44 on mobile" is met by preserving `settingsActionButtonSx`'s existing unconditional `minHeight: 44` (≥44 at every breakpoint). Do not narrow it on desktop; doing so would change Account.
- **A3 — Row primitive consumer.** `settingsDividedRowSx(divided: boolean)` keeps its signature and has exactly one consumer (`AccountOverviewCard`). It is renamed for naming consistency only and is not reused on Security or General.
- **A4 — "All keep type"** means do not change existing button types. Do **not** add `type='button'` to the reset-link button or alter its `onClick`; the three form submits stay `type='submit'`.
- **A5 — Test mandate.** No new component, page, hook, service or utility is created, so the "≥90% coverage for new units" rule is met by extending the existing test files with geometry assertions and proving Account regression-free. No brand-new test file is required.
- **A6 — Commit.** This planning task writes only the spec file. Committing is deferred: the user did not ask for a commit, and the orchestrator's handoff flags unrelated uncommitted work in the repo that must not be swept into a commit.

## 5. Impact map

| File | Change |
|------|--------|
| `src/modules/settings/styles/Settings.styles.ts` | Rename the three account-only exports to `settingsActionBarSx`, `settingsActionButtonSx`, `settingsDividedRowSx`; values/signatures unchanged; all other exports byte-for-byte unchanged. |
| `src/modules/settings/components/AccountProfileForm.tsx` | Rename import identifiers + two usages only. No JSX/prop/behaviour change. |
| `src/modules/settings/components/AccountOverviewCard.tsx` | Rename import identifier + one usage only. No JSX/prop/behaviour change. |
| `src/modules/settings/components/ChangePasswordForm.tsx` | `Stack 2 → 1.5`; three fields `size='small'`; shared action bar + button sx; button outlined primary small. |
| `src/modules/settings/components/ChangeEmailForm.tsx` | `Stack 2 → 1.5`; two fields `size='small'`; body2 address line unchanged; shared bar + button sx; button outlined primary small. |
| `src/modules/settings/components/PasswordResetSection.tsx` | `Stack 2 → 1.5`; copy unchanged; shared bar + button sx; button `size='small'`, outlined retained. |
| `src/modules/settings/components/GeneralPreferencesForm.tsx` | `Stack 2 → 1.5`; three selects `size='small'`; shared bar + button sx; button outlined primary small. |
| `src/modules/settings/pages/GeneralSettingsPage.tsx` | Wrapper `Stack spacing={2} → {1.5}` only (A1). |
| Tests: `__tests__/components/{ChangePasswordForm,ChangeEmailForm,PasswordResetSection,GeneralPreferencesForm}.test.tsx` | Add geometry assertions (small size, 12px stack, divided bar, variant/size, no contained, no new Reset, spinner/name). |
| Tests: `__tests__/components/{AccountProfileForm,AccountOverviewCard}.test.tsx`, `__tests__/pages/{GeneralSettingsPage,SecuritySettingsPage}.test.tsx` | Regression proof; existing assertions should pass unchanged; add caption-rhythm assertion for General if needed. |
| Docs: `docs/pages/settings-security.md`, `docs/pages/settings-general.md`, `docs/pages/settings-account.md` | Describe the shared small-field/12px/divided-outlined geometry; replace the now-stale "account-scoped sx exports" wording. |
| This spec | `docs/superpowers/specs/2026-11-26-settings-security-general-redesign-design.md`. |

**Not touched:** `hooks/`, `forms/`, `constants/`, `utils/`, `types.ts`, `routes.tsx`, `SettingsSectionCard.tsx`, `SettingsCard.tsx`, `SecurityCard.tsx`, `SecuritySettingsPage.tsx`, any Firebase/auth layer, and every other module.

## 6. Acceptance criteria

1. A diff review confirms no changes to routes, guards, `PageHeader`, loading/error states, form hooks, Zod schemas, validation messages, auth bridges, Firestore/query keys, field registration/`Controller` wiring, option arrays, visibility toggles or alert copy — only the files in §5 differ.
2. In `Settings.styles.ts`, `resolveAccent`, `settingsCardSx`, `settingsCardHoverSx`, `settingsSectionContentSx`, `settingsFieldSx` and `comingSoonChipSx` are byte-for-byte unchanged.
3. The three account-only exports are renamed, not re-authored: `settingsActionBarSx` equals the old bar object, `settingsActionButtonSx` equals the old button object, and `settingsDividedRowSx(divided)` returns the same object as `accountOverviewRowSx(divided)`. No other export is added; `grep -R 'accountActionBarSx|accountActionButtonSx|accountOverviewRowSx' src/` returns zero matches.
4. `AccountProfileForm.tsx` / `AccountOverviewCard.tsx` differ from baseline only in renamed identifiers. Their rendered labels, row order, role/venue mapping, em-dash fallbacks, and the existing Reset/Save buttons and behaviour are unchanged; their current tests pass unedited.
5. `ChangePasswordForm`: all three fields have `size='small'` and the unchanged `settingsFieldSx(theme)`; the field/alert/bar stack has 12px gaps; labels, `required`, `autoComplete` (`current-password`, `new-password`), `register`/`resolveAuthFieldProps` wiring and per-field show/hide `IconButton`s with dynamic `aria-label`s are unchanged.
6. `ChangeEmailForm`: both fields have `size='small'` and unchanged `settingsFieldSx(theme)`; the stack has 12px gaps; "Current address: {email}" remains a plain `body2` `Typography` (no field, no divider row) inside that stack; `autoComplete` and auth-error attribution are unchanged.
7. `GeneralPreferencesForm`: all three `TextField select` controls have `size='small'` and unchanged `settingsFieldSx(theme)`; the stack has 12px gaps; `Controller`, `MenuItem` option arrays, `error`/`helperText` and value seeding are unchanged.
8. `PasswordResetSection`: stack has 12px gaps; destination copy and success/error alerts are byte-for-byte unchanged; no `<form>` is introduced; the button keeps its click handler and non-submit semantics.
9. Each of the four components renders exactly one action bar using `settingsActionBarSx`, placed **after** every alert (error then success); no alert renders below the bar.
10. Every bar's computed CSS contains `flex-direction:row`, `gap:8px`, `border-top:1px solid`, `border-color:#313949`, `margin-top:12px` and `padding-top:12px`; no bar contains `column-reverse` or `flex-direction:column`; all bar buttons are direct children of the bar.
11. Every bar button uses `settingsActionButtonSx`: computed CSS contains `min-height:44px` and `flex:1` at `xs`, `justify-content:flex-end` on the bar, and `flex:0 0 auto` under `@media (min-width:600px)`.
12. "Update password", "Update email" and "Save preferences" render as `outlined` + `colorPrimary` + `sizeSmall`; "Send reset link" stays `outlined` + `sizeSmall`. No `MuiButton-contained` class appears in any of the four components' rendered output.
13. No new action exists: the rendered button-name set per component is exactly {Update password}, {Update email}, {Send reset link}, {Save preferences}. Account's pre-existing Reset is the only Reset in the settings module.
14. Button semantics are unchanged: the three form buttons are `type='submit'`, and all four buttons are disabled while `isPending` with the same inline `CircularProgress` (`size=18`, `color: inherit`) inside them; accessible names match the exact strings in criterion 13.
15. Fields keep `minHeight:44` at `xs` and `40` at `md+` from the untouched `settingsFieldSx`; at 320/360/768/1024/1440px there is no horizontal scroll and the bar never stacks.
16. Accessibility checks pass: labels and `autoComplete` on Security fields, `error`/`helperText` wiring, show/hide `IconButton` `aria-label`s, `SettingsSectionCard` `section` landmark with `aria-labelledby`, plain-text caveat in reading order, and spinners that do not hide button names.
17. No cross-module import is added, no colour literal or theme token is introduced **in production code**, and all styling continues to come from `Settings.styles.ts` theme tokens. (Test-side CSS assertions may pin the resolved token value, e.g. `#313949`, per criterion 10.)
18. The four component test files gain assertions for criteria 5–14 using the existing Emotion `classCss` helper convention from `AccountProfileForm.test.tsx`; `GeneralSettingsPage.test.tsx` asserts the caption remains `body2` with a 12px gap; Account tests pass unchanged; modified units reach ≥90% coverage; `npm run lint`, `npm run typecheck:prod` and the settings suites pass.
19. `docs/pages/settings-security.md` and `docs/pages/settings-general.md` describe the small-field 12px rhythm and divided outlined action bars without changing any business rule; `docs/pages/settings-account.md` replaces the stale "account-scoped sx exports" sentence with the generic-primitive wording; this spec exists at the path in §5; the mandatory docs-sync gate reports **CLEARED** before completion.

## 7. Risks

| Level | Item | Mitigation |
|-------|------|------------|
| Medium | The export rename touches Account, which was just approved; a missed import or a changed object literal could regress it silently. | Rename identifiers only; assert byte-equality of the three objects; run Account tests unchanged; `grep` for old names. |
| Medium | "Same way" invites scope creep (new Reset, changed labels, contained buttons, extra rows). | Explicit non-goals (§2) plus criteria 12–13 asserting exact button sets and no `contained`. |
| Medium | A1 extends the edit list to `GeneralSettingsPage.tsx`, which was not in the original impacted-file list. | Keep it to one spacing token; document as A1; escalate to the orchestrator if strict page-file exclusion is required — leaving it at 16px would contradict the approved "12px rhythm" constraint. |
| Low | `size='small'` could drop fields below the 44px mobile tap target. | `settingsFieldSx` is unchanged and already sets `minHeight:{xs:44, md:40}`; criterion 15 pins it. |
| Low | Emotion CSS assertions are brittle across MUI versions. | Reuse the existing `classCss` helper and assert tokens/geometry already pinned in `AccountProfileForm.test.tsx`. |
| Low | Single-button bars stretch on `xs` (`flex:1`), which may look unexpected. | This is the shared primitive's approved behaviour (decision 4); do not special-case it; assert it in tests. |
| Low | Docs drift: the Account page doc still says "account-scoped sx exports". | Criterion 19 requires the corrected wording and a CLEARED docs-sync gate. |

## 8. Verification & handoff

- Run `npm run lint`, `npm run typecheck:prod`, `npm test` (full settings suites with coverage ≥90% on modified units).
- Manually inspect `/admin/settings/security`, `/admin/settings/general` and `/admin/settings/account` at 320/360/768/1024/1440px; confirm identical geometry across the three, no horizontal scroll, no stacked bars, and confirm the settings hub looks unchanged.
- Verify no `account*` style export name remains in `src/`.
- Run the mandatory `syncing-docs-to-diff` gate on the final diff and record a **CLEARED** report before reviewer/tester/validator completion.
- **Commit note:** no commit is made by this planning task. Committing the spec is deferred because the user did not ask for a commit and the orchestrator's handoff notes unrelated uncommitted work in the repo that must remain untouched.
