# Design Spec — Account Settings UI Redesign

> Date: 2026-11-26
> Status: Approved (brainstorming — token-faithful modern); action bar revised 2026-11-26 per user follow-up to two outlined buttons (Reset, Save) in one inline row from `xs` — final geometry reflected in the decisions below and canonicalised in the [page doc](../../../pages/settings-account.md#visual-contract-inline-dialog-matched-geometry)
> Surface: `/admin/settings/account` only

## Intent

Restyle the Account settings page so its editable Profile card and read-only Account details card share the visual geometry of `/operations/events/add`'s `EventFormDialog`, while staying inline (no modal), slightly more modern, and fully inside the existing dark palette. No routing, permission, data, validation, or Firestore-write changes.

Both cards are in scope: the editable Profile form and the read-only Account details section.

## Design decisions

1. **Geometry, not modality.** Adopt the dialog's compact field rhythm: `size='small'` text fields, 12px (`spacing={1.5}`) gaps between fields, a divided action bar, and small buttons. Keep everything inline on the page; do not add a `Dialog`, close icon, or unsaved-changes prompt.
2. **Card surface.** Keep the existing settings card surface: `background.paper`, `borderPrimary` border, and 20px radius (already expressed as `borderRadius: 2.5`). Apply account-scoped styling only; the settings hub, Security, and General pages must look unchanged.
3. **Token fidelity.** Keep the app's dark input fill (`theme.palette.backgroundInput`), label/input text tokens (`text.secondary` / `text.primary`), and border tokens (`borderPrimary` → `borderLight` on hover → `borderFocus` on focus). Do not copy the dialog's hardcoded `rgba(255, 255, 255, 0.22)` action-bar border; use `theme.palette.divider`.
4. **Touch targets.** Preserve `minHeight: 44` on mobile inputs and buttons; desktop inputs stay at the current 40px height. Responsive behavior remains mobile-first across 360/768/1024/1440px with no horizontal scroll.
5. **Action bar.** A top-divided row containing exactly two `size='small'` **outlined** buttons: warning `Reset` then primary `Save` (no `contained` variant in this form). No `Cancel` (nothing is being closed). One inline row from `xs`: equal-width buttons with `gap: 1` and 44px minimum height on mobile; from `sm` they take natural widths and the row is right-aligned. Nothing is stacked or column-reversed. Both buttons are disabled while the mutation is pending; Save retains its inline spinner.
6. **Reset semantics.** The only new interaction: Reset restores first name, last name, and phone to the currently rendered profile document values, clears field errors and result alerts, and never calls `useUpdateUser`. It is disabled while pending. This is local form state only — no Firestore write and no change to the submit payload.
7. **Read-only rows.** Email, Role, Organization, and Assigned venues keep their order, labels, role-label mapping, comma-joined venue names, and em-dash fallbacks. Add a divided treatment: a `divider`-colored separator between adjacent rows only, with no trailing divider. Label and value remain adjacent DOM siblings. Mobile stacks label above value; tablet and desktop keep the fixed label column and aligned values.
8. **Accessibility.** Preserve the heading → form → section order, `h2` headings `Profile` and `Account details`, the named `section` landmark via `aria-labelledby`, labelled inputs with correct `autoComplete`, `error`/`helperText` wiring, and the announced result alerts.
9. **Module boundary.** `src/modules/events/components/EventFormDialog.tsx` is a visual reference only. Do not import from the events module; keep all changes inside `src/modules/settings/`.

## Non-goals

- No modal, close button, Cancel button, or unsaved-changes confirmation.
- No new colors, tokens, dependencies, abstractions, routes, guards, RBAC changes, Firestore collections, indexes, or Cloud Functions.
- No change to the Zod schema, field validation messages, mutation payload (`firstName`, `lastName`, `phone`, `updatedBy` built field-by-field), query invalidation, loading/error page states, or mobile bottom nav.
- No visual change to any settings surface other than `/admin/settings/account`.

## Impacted files

- `src/modules/settings/components/AccountProfileForm.tsx` — field sizing/spacing, divided action bar, Reset + Save.
- `src/modules/settings/components/AccountOverviewCard.tsx` — divided read-only rows.
- `src/modules/settings/components/SettingsSectionCard.tsx` — verify shared surface; account-scoped override only if required.
- `src/modules/settings/styles/Settings.styles.ts` — account-scoped style exports/overrides; shared defaults preserved.
- `src/modules/settings/hooks/useAccountForm.ts` — expose local reset capability.
- `src/modules/settings/types.ts` — extend `AccountFormState` with the reset capability.
- `src/modules/settings/pages/AccountSettingsPage.tsx` — verification only; no data or route changes.
- Tests: `__tests__/components/AccountProfileForm.test.tsx`, `AccountOverviewCard.test.tsx`, `SettingsSectionCard.test.tsx`, `__tests__/hooks/useAccountForm.test.tsx`, `__tests__/pages/AccountSettingsPage.test.tsx`.
- Docs: `docs/pages/settings-account.md` updated; `docs/pages/events.md` remains the authoritative style reference and needs no change.

## Acceptance criteria

1. The route, guards, header, loading state, retryable error state, data hooks, validation schema, submit payload, success/error alerts, pending spinner, and query invalidation are unchanged.
2. Both cards use the existing 20px-radius card surface; no other settings page changes visually.
3. All three Profile fields are `size='small'`, use `backgroundInput`, retain autofill dark override, and use the documented text/border tokens.
4. Field gaps are 12px; no per-field margins are added.
5. Mobile inputs and both action buttons are at least 44px tall; desktop inputs remain 40px; no horizontal scroll at 360/768/1024/1440px.
6. The action bar has a `divider`-colored top border and contains exactly two small **outlined** buttons: warning `Reset` and primary `Save`; no `contained` variant and no `Cancel` exists.
7. Buttons share one inline row from `xs` (gap 8px, 44px min height); from `sm` they are natural-width and right-aligned. Nothing is stacked or column-reversed; both are disabled while pending.
8. Reset restores current `user` values, clears field errors and result alerts, and makes no mutation call.
9. Save still blocks on invalid fields, writes only the four documented fields, and shows the same success/error copy.
10. Account details rows keep their labels, order, values, role mapping, venue joining, and em-dash fallbacks; only the divided presentation changes.
11. Dividers appear between adjacent read-only rows only, use the `divider` token, and leave label/value as adjacent siblings.
12. Headings, labelled inputs, `aria-labelledby`, named `section` landmark, `autoComplete`, and alert announcements remain intact.
13. Modified/new units have tests for the visual contracts and Reset behavior with ≥90% coverage; lint, typecheck, and the settings test suites pass.
14. `docs/pages/settings-account.md` describes the inline geometry, action bar, Reset semantics, and divided read-only rows; the docs-sync gate is CLEARED before completion.

## Risks

- **Medium** — Reset introduces one new local interaction despite the "no behavior changes" goal. It is assumed approved as part of action-bar parity; if strict zero-interaction parity is required, drop Reset and keep only Save.
- **Medium** — Editing shared `SettingsSectionCard` / `Settings.styles.ts` could leak visual changes to the settings hub, Security, and General pages. Account-scoped overrides and cross-page verification are required.
- **Low** — MUI `size='small'` can shrink fields below mobile tap-target minimums; the existing `minHeight: 44` must be preserved and asserted.
- **Low** — Inserting wrappers between read-only labels and values would break the existing `nextElementSibling` test convention; keep them adjacent.
- **Low** — Copying the dialog's hardcoded action-bar border color would violate token rules; use `theme.palette.divider`.

## Verification

Run `npm run lint`, `npm run typecheck:prod`, and the settings test suites with coverage. Manually check `/admin/settings/account` at 360px, 768px, 1024px, and 1440px, plus one sibling settings page to confirm no visual drift. Run the mandatory docs-sync gate against the final diff and record a CLEARED report before completion.
