# Design Spec — Security Settings Page: Password Only

> Date: 2026-11-26
> Status: Approved by the user ("go" after stated assumptions were accepted). This document is a planning artifact only — no production code is changed by this task.
> Surface: `/admin/settings/security` (`SecuritySettingsPage`). No other route, page or module behavior changes.

## 1. Intent

Reduce the Security sub-page to a single **Password** section. Remove the **Email address** and **Password reset** sections from the page and replace the header helper "Update your password and email address." with "Manage your account security." The password flow, all page chrome, the profile-read gate and all loading/error/navigation behavior stay exactly as they are. The removed section code is retained in the repository as reusable code; nothing is deleted.

## 2. Scope

### In scope

1. `src/modules/settings/pages/SecuritySettingsPage.tsx`: drop the two `SettingsSectionCard` blocks (`ChangeEmailForm`, `PasswordResetSection`) and their two imports (lines 13 and 15 of the current file); keep the Password card untouched.
2. Same file, line 43: helper copy becomes exactly `Manage your account security.` (title stays `Security`; back target and aria-label stay unchanged).
3. `src/modules/settings/__tests__/pages/SecuritySettingsPage.test.tsx`: update the loaded-profile test to assert the password-only render plus the new helper text; trim only mocks that become genuinely dead (`useChangeEmail`, `useSendPasswordResetEmail` in the `account.hooks` mock and `useUpdateUser` in the `users.hooks` mock). Keep `useUser`, `useChangePassword`, router, Redux, dashboard-hook, drawer and `MobileBottomNav` mocks.
4. `docs/pages/settings-security.md`: describe a password-only page, the new header copy, and the retained-but-not-rendered credential components. Password business rules remain unchanged.
5. This spec at `docs/superpowers/specs/2026-11-26-security-page-password-only-design.md`.

### Out of scope

- No deletion or edit of `ChangeEmailForm.tsx`, `PasswordResetSection.tsx`, `useChangeEmailForm.ts`, `useSendPasswordReset.ts`, `changeEmailSchema.ts`, their types, their bridge hooks in `src/hooks/account.hooks.ts`, or any of their existing test files. These remain available for future reuse, exactly as `SecurityCard` is kept but not rendered on the Settings hub.
- No change to `ChangePasswordForm`, the password schema/hook, auth service, Firebase config, Firestore data, query keys, routes, guards, Redux state, shared shell components, or any other settings page.
- No change to when the page renders: the existing `useUser(authUser?.uid)` gate, its `isLoading` spinner branch and its `isError || !profile` retryable `ErrorState` branch are preserved verbatim.
- No commit. The handoff reports unrelated uncommitted work and the user did not request a commit; the mandatory post-implementation docs-sync gate still applies to the eventual implementation diff.

## 3. Approved decisions and assumptions

1. **Page-only removal.** Only `SecuritySettingsPage.tsx` loses sections; reusable code and its tests stay in place and keep passing.
2. **Exact copy.** The helper string is `Manage your account security.` — no trailing wording about email, no localized variant, no new constant.
3. **Gate retained deliberately.** The profile read still gates the page even though the remaining Password form does not consume `profile`. This is intentional: removing the gate would change the timing of the loading/error states. Documentation must not claim the remaining section needs the profile; it must state that the gate is retained to preserve existing render timing.
4. **Test scope.** No new component, page, hook or utility is created, so the ≥90% coverage mandate is met by extending the existing page test and leaving all retained units' suites intact. Only mocks that are unreachable after the section removal are trimmed; `useUser` and `useChangePassword` mocks remain required.
5. **Doc scope.** `docs/pages/settings.md` only links to the sub-page and `docs/codebase/07-features/settings.md` lists module components that still exist; neither enumerates the removed sections as page content, so neither needs an edit. `docs/settingsProgress.md` line 288 describes a separate logged-out reset flow and is untouched.
6. **Copy of the password flow unchanged.** Field labels, validation, re-authentication, alerts, button label and error attribution stay byte-for-byte identical.

## 4. Impact map

| File | Change |
|------|--------|
| `src/modules/settings/pages/SecuritySettingsPage.tsx` | Remove lines 13 and 15 imports; remove lines 85–91 (Email address + Password reset cards); replace line 43 helper string. All other lines unchanged. |
| `src/modules/settings/__tests__/pages/SecuritySettingsPage.test.tsx` | Replace the loaded-profile assertions at lines 165–177; remove only the three dead mock factories at lines 43–54 and `useUpdateUser` at line 33. |
| `docs/pages/settings-security.md` | Rewrite purpose, layout tree, outputs, retained-code note, states and accessibility wording to a password-only page with the new helper copy; keep password section rules and self-service/ungated rules. |
| This spec | Created at the path in the header. |

**Not touched:** `src/modules/settings/components/*`, `src/modules/settings/hooks/*`, `src/modules/settings/forms/*`, `src/modules/settings/utils/*`, `src/modules/settings/types.ts`, `src/hooks/account.hooks.ts`, `src/modules/routes.tsx`, `docs/pages/settings.md`, `docs/codebase/07-features/settings.md`, and every other module.

## 5. Required behavior (acceptance criteria)

1. A diff review shows implementation changes only in the three implementation files in §4 (`SecuritySettingsPage.tsx`, its page test, `docs/pages/settings-security.md`); this spec was written by the planning task, and every retained credential component, hook, schema and test file is byte-for-byte unchanged.
2. With a loaded profile, the page renders exactly one `h2` section heading, `Password`, and no `Email address` or `Password reset` heading and no reset-link copy (`We will email a password reset link to …`).
3. The header renders title `Security` and helper `Manage your account security.`; the old string appears nowhere in `SecuritySettingsPage.tsx`, its page test, or `docs/pages/settings-security.md`. The identical string in `src/modules/settings/constants/settingsCategories.ts` is the Settings hub card description, is a different surface, and is deliberately unchanged.
4. `ChangePasswordForm` renders inside a single `SettingsSectionCard` with the same props and JSX position as before; the card remains a labelled `section` landmark.
5. `useUser` is still called with `authUser?.uid`, `isLoading` still renders header + `LoadingSpinner` with no sections, and `isError || !profile` still renders header + `ErrorState` whose Retry calls `refetch` — rendered under the same conditions as before.
6. Back button still calls `navigate('/admin/settings')` with aria-label `Back to settings`; the drawer button still calls `toggleDrawer`; `MobileBottomNav` is still rendered only below `sm` and keeps all four `onChange` branches unchanged.
7. The page test's loaded-profile case asserts criteria 2 and 3 explicitly; all other tests in the file continue to assert the unchanged loading, error, back, drawer and mobile-nav behavior.
8. Dead mocks are removed without touching live ones; `npm run lint`, `npm run typecheck:prod` and `npm test -- src/modules/settings/__tests__/pages/SecuritySettingsPage.test.tsx` pass, with ≥90% coverage on modified units.
9. `docs/pages/settings-security.md` describes a password-only page with the new helper string, explains that the profile gate is retained for unchanged render timing (not because the password section needs profile data), documents the retained-but-unrendered components, and keeps all password-flow business rules intact.
10. The mandatory `syncing-docs-to-diff` gate on the final implementation diff reports **CLEARED** before reviewer/tester/validator completion.

## 6. Verification and handoff

- Implementer: update the test first, confirm it fails against the three-section page, then make the page edit and confirm it passes; run `npm run lint && npm run typecheck:prod` plus the settings test suites with coverage.
- Manually check `/admin/settings/security` at 360px, 768px and 1440px: one Password card, updated helper, unchanged back/drawer/mobile-nav affordances, no horizontal scroll.
- Verify `grep 'Update your password and email address' src/modules/settings/pages/SecuritySettingsPage.tsx src/modules/settings/__tests__/pages/SecuritySettingsPage.test.tsx docs/pages/settings-security.md` returns no matches (the `settingsCategories.ts` hub-card description is intentionally unaffected) and that the retained component suites still pass unedited.
- Handoff note: no commit is made by this planning task; commit remains deferred until the orchestrator has cleared the diff and the docs-sync gate.

## 7. Internal consistency check

- No placeholders or TBDs; every edit, path, string and command above is concrete.
- The retained profile gate is reconciled with the removed consumers in assumption 3 and criterion 9 — the doc will not claim a data dependency that no longer exists.
- "All other behavior unchanged" excludes only the two removed sections and the one helper string; no hidden fourth file is implied.
- Keeping email/reset code with its own tests is consistent with the existing `SecurityCard` precedent documented in `docs/pages/settings.md`.
- The old helper string also appears as the Security hub card description and in `SettingsPage.test.tsx`/`settingsCategories.test.ts`; those pins are a separate surface and stay untouched, so the copy-match check is scoped to the page, its test and its page doc.
