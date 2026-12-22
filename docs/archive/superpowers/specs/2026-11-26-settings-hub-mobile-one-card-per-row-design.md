# Design Spec — Settings Hub: One Card Per Row on Mobile

> Date: 2026-11-26
> Status: Approved. The user repeated the exact request after the design was shown; the orchestrator treats that as approval, so no further design questions are open. This document is a planning artifact only — no production code is changed by this task.
> Surface: `/admin/settings` (`SettingsPage`) only. "Mobile" means viewport width **< 600px** (below the MUI `sm` breakpoint), per `.ai/context/responsive-strategy.md`.

## 1. Request intent and root cause

The user asked: "now in mobile version , on this page /admin/settings lets put cards one under another so we can see niclyall text etc. so one card per row."

Root cause, verified in `src/modules/settings/pages/SettingsPage.tsx`: line 64 declares `const twoCol = useMediaQuery('(min-width:360px)')` (with its explanatory comment on lines 62–63), and line 123 renders the non-`fullWidth` grid item as `size={twoCol ? {xs: 6, sm: 6, md: 6} : 12}`. Result: one card per row only below 360px; two cramped half-width cards from 360px through the entire mobile range.

Fix: delete the custom `twoCol` media query and set the item to `size={{xs: 12, sm: 6, md: 6}}`. This is the semantic-breakpoint pattern already used by `PermissionsPage` (`size={{xs: 12, sm: 6, lg: 4}}`) and required by `.ai/context/responsive-strategy.md` (`{xs: 12, md: 6}` = full width on mobile).

## 2. Scope

### In scope

1. `src/modules/settings/pages/SettingsPage.tsx`: remove lines 62–64 (`twoCol` comment + declaration); change line 123's `size` prop to `{xs: 12, sm: 6, md: 6}`. Nothing else in the file changes.
2. `src/modules/settings/__tests__/pages/SettingsPage.test.tsx`: update the stale matchMedia comment at lines 102–104, rewrite the two responsive-grid tests at lines 276–291 so both assert one card per row on mobile, and update the `fullWidth` Tier-2 test at lines 293–314 for the new class counts.
3. `docs/pages/settings.md`: update the "Last verified" date, the purpose paragraph (lines 9–11), the shell layout tree (lines 91–97), the responsive-behavior table and notes (lines 143–157), and the narrow-viewport edge-case row (line 199).
4. This spec at `docs/superpowers/specs/2026-11-26-settings-hub-mobile-one-card-per-row-design.md` (already created by the planning task).

### Out of scope

- No new module, component, page, hook, service, utility, constant, type, route, or dependency.
- No change to `SettingsCard`, catalogue data (`settingsCategories.ts`), `settingsGates.ts`, `Settings.styles.ts`, shared shell components, `MobileBottomNav`, routes, guards, Redux, Firebase, or any other settings sub-page.
- No activation of the eight parked Tier-2 categories; the `fullWidth` slot stays implemented but unused by the shipped catalogue.
- No copy, icon, accent, link destination, permission behavior, loading/error state, or `PageScrollArea` change.
- No commit. The working tree already contains unrelated modifications; commit remains deferred until the orchestrator clears the implementation diff and the mandatory docs-sync gate.

## 3. Assumptions and decisions

1. **Mobile boundary.** "One card per row" applies from 0px through 599px inclusive; two per row starts at 600px (`sm`). At 360px — the old switch point — the new layout is one per row.
2. **Semantic only.** No replacement custom `useMediaQuery('(min-width:…)')` is introduced. The grid's responsive behavior lives entirely in MUI Grid v2 `size` breakpoints.
3. **`useMediaQuery` import stays.** It is still used at line 61 for `isMobile = useMediaQuery(theme.breakpoints.down('sm'))`, which controls only `MobileBottomNav`. Removing the `twoCol` line must NOT remove the import or the `isMobile` call.
4. **`fullWidth` branch is untouched.** `size={12}` at line 111 remains; its test expectation changes only because the sibling non-fullWidth items now emit `xs-12`.
5. **No new test file.** No new component/page/hook is created, so the existing `SettingsPage.test.tsx` is extended; its updated responsive assertions keep `SettingsPage.tsx` at ≥90% coverage as required for modified units. MUI Grid v2 emitted classes (`.MuiGrid-grid-xs-12`, `.MuiGrid-grid-sm-6`, `.MuiGrid-grid-md-6`) remain the assertion mechanism already used by this suite.
6. **matchMedia stub role.** `setMatchMedia(true/false)` still drives `isMobile` (bottom nav) in tests but no longer influences grid classes. Tests explicitly assert this independence.
7. **MVP boundary.** This is a contained layout fix to the existing three-card hub; it does not pull Tier-2 categories or any later-roadmap feature into the current phase.
8. **Approval.** The verbatim restatement of the request after the design was presented is treated as explicit approval; the implementer should not re-open design questions.

## 4. Impact map (verified)

| File | Exact change |
|------|--------------|
| `src/modules/settings/pages/SettingsPage.tsx` | Delete lines 62–64 (comment + `const twoCol = useMediaQuery('(min-width:360px)')`); replace line 123 with `<Grid key={category.id} size={{xs: 12, sm: 6, md: 6}}>`. Line 61 `isMobile` and the `useMediaQuery` import remain. |
| `src/modules/settings/__tests__/pages/SettingsPage.test.tsx` | Lines 102–104 comment updated; lines 276–291 rewritten as two one-per-row tests; lines 309–312 counts changed to `xs-6 = 0`, `xs-12 = TIER_ONE_CARDS + 1`, with `sm-6`/`md-6 = TIER_ONE_CARDS`. All other tests unchanged. |
| `docs/pages/settings.md` | Line 3 date; lines 9–11 purpose; lines 91–97 layout tree; lines 143–157 responsive table/notes; line 199 edge case. |
| `docs/superpowers/specs/2026-11-26-settings-hub-mobile-one-card-per-row-design.md` | Created by this planning task (this file). |

**Not touched:** every other file, including `src/modules/settings/components/*`, `constants/*`, `utils/*`, `styles/*`, `docs/codebase/07-features/settings.md`, `docs/settingsProgress.md`, `.ai/`, and the two pre-existing unrelated working-tree modifications. A repo-wide grep confirmed the 360px/one-column claim appears only in `docs/pages/settings.md` and this spec's root-cause description.

## 5. Acceptance criteria

1. The implementation diff is limited to the three implementation/doc files in §4 (plus this already-created spec); no other file is edited.
2. `SettingsPage.tsx` contains neither the identifier `twoCol` nor the string `min-width:360px`; `useMediaQuery` is imported and called exactly once, for `theme.breakpoints.down('sm')`.
3. The non-`fullWidth` grid item's `size` is exactly `{xs: 12, sm: 6, md: 6}`; the `fullWidth` item's `size={12}` is unchanged byte-for-byte.
4. With `setMatchMedia(false)` and separately with `setMatchMedia(true)`, the shipped catalogue emits 3 `.MuiGrid-grid-xs-12`, 0 `.MuiGrid-grid-xs-6`, 3 `.MuiGrid-grid-sm-6`, and 3 `.MuiGrid-grid-md-6` items; both responsive tests assert this.
5. With the mocked `fullWidth` Tier-2 category re-enabled, the grid emits 0 `.MuiGrid-grid-xs-6`, 4 `.MuiGrid-grid-xs-12`, 3 `.MuiGrid-grid-sm-6`, and 3 `.MuiGrid-grid-md-6`, and the `Subscription & Billing` heading is present.
6. All other `SettingsPage.test.tsx` cases still assert and pass unchanged: exact header copy, three card headings/copy/links, no placeholder or static security strip, loading spinner, retryable error, deny-all role, bottom-nav presence and all four nav actions, drawer toggle, and scroll-area clearance.
7. `npm run lint`, `npm run typecheck:prod`, and `npm test -- src/modules/settings/__tests__/pages/SettingsPage.test.tsx` all pass; `npm run test:coverage -- src/modules/settings/__tests__/pages/SettingsPage.test.tsx` reports ≥90% lines/functions/branches/statements for `SettingsPage.tsx` (the project-wide config threshold of 85 is not lowered).
8. Manual check of `/admin/settings` at 320px, 360px, and 599px shows exactly three stacked full-width cards with the complete title/description/meta text readable; at 600px, 768px, 900px, 1024px, and 1440px the cards are two per row. No horizontal scroll at any of these widths, and `MobileBottomNav` appears only below 600px.
9. `docs/pages/settings.md` no longer describes a 360px switch, `twoCol`, or a `<360px` one-column exception; it documents `xs: 12` one-per-row below 600px and `sm: 6 / md: 6` two-per-row from 600px, and its edge-case table reflects that.
10. The mandatory `syncing-docs-to-diff` gate run against the final implementation diff reports **CLEARED** before reviewer/tester/validator completion; no commit is made by this task.

## 6. Exact target content (no implementation performed here)

`src/modules/settings/pages/SettingsPage.tsx` — after line 61:

```tsx
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
```

(lines 62–64 deleted; the blank line before `const visibleCategories` retained.)

```tsx
                            <Grid key={category.id} size={{xs: 12, sm: 6, md: 6}}>
```

`src/modules/settings/__tests__/pages/SettingsPage.test.tsx` — comment block at lines 102–104:

```tsx
    // MUI useMediaQuery now drives only the mobile bottom-nav; the card grid
    // uses semantic MUI Grid `size` breakpoints. happy-dom's matchMedia is
    // stubbed per test — desktop by default (nav hidden), true for mobile tests.
```

Replacement for the test at lines 276–282:

```tsx
    test('given a narrow mobile viewport, when the page renders, then every Tier-1 card spans the full row', () => {
        const {container} = renderPage();

        expect(container.querySelectorAll('.MuiGrid-grid-xs-6')).toHaveLength(0);
        expect(container.querySelectorAll('.MuiGrid-grid-xs-12')).toHaveLength(TIER_ONE_CARDS);
        expect(container.querySelectorAll('.MuiGrid-grid-sm-6')).toHaveLength(TIER_ONE_CARDS);
        expect(container.querySelectorAll('.MuiGrid-grid-md-6')).toHaveLength(TIER_ONE_CARDS);
    });
```

Replacement for the test at lines 284–291:

```tsx
    test('given a matchMedia mobile viewport, when the page renders, then the grid still shows one card per row', () => {
        setMatchMedia(true);

        const {container} = renderPage();

        expect(container.querySelectorAll('.MuiGrid-grid-xs-6')).toHaveLength(0);
        expect(container.querySelectorAll('.MuiGrid-grid-xs-12')).toHaveLength(TIER_ONE_CARDS);
        expect(container.querySelectorAll('.MuiGrid-grid-sm-6')).toHaveLength(TIER_ONE_CARDS);
        expect(container.querySelectorAll('.MuiGrid-grid-md-6')).toHaveLength(TIER_ONE_CARDS);
    });
```

Replacement for the assertions at lines 309–313 inside the `fullWidth` test (setup unchanged):

```tsx
        // THEN the strip takes the whole row while the Tier-1 cards each take
        // a full row on mobile and two per row from sm — the slot the MVP keeps.
        expect(container.querySelectorAll('.MuiGrid-grid-xs-6')).toHaveLength(0);
        expect(container.querySelectorAll('.MuiGrid-grid-xs-12')).toHaveLength(TIER_ONE_CARDS + 1);
        expect(container.querySelectorAll('.MuiGrid-grid-sm-6')).toHaveLength(TIER_ONE_CARDS);
        expect(container.querySelectorAll('.MuiGrid-grid-md-6')).toHaveLength(TIER_ONE_CARDS);
        expect(screen.getByRole('heading', {name: 'Subscription & Billing'})).toBeInTheDocument();
```

`docs/pages/settings.md` responsive section target:

```markdown
| Breakpoint              | Shipped cards                                       |
|-------------------------|-----------------------------------------------------|
| `< 600px` (xs)          | **1 card per row** (12/12)                          |
| `600px – 899px` (sm)    | **2 per row** (6/12)                                |
| `≥ 900px` (md)          | **2 per row** (6/12)                                |

- The grid uses semantic MUI Grid v2 breakpoints (`size={{xs: 12, sm: 6, md: 6}}`): one full-width card per row on mobile, two per row from tablet up. No custom 360px media query remains.
- A `fullWidth` card always spans the full row at every size — the slot is retained (currently no shipped card uses it).
- **No horizontal scroll** at any width.
- `isMobile = theme.breakpoints.down('sm')` (below 600px) controls only the `MobileBottomNav`; it does not affect the card grid.
```

Edge-case row target:

```markdown
| Mobile viewport (<600px)     | Catalogue shows one full-width card per row, including at 360px                 |
```

## 7. Risk flags

| Level | Item | Why / mitigation |
|-------|------|-------------------|
| Low | Test assertions coupled to MUI Grid v2 classes | Existing suite already uses these classes; criteria 4–5 pin both the new `xs-12` and unchanged `sm-6`/`md-6` counts so a wrong breakpoint mapping fails. |
| Low | Accidental removal of the `useMediaQuery` import | Only one of its two callers is deleted; criterion 2 catches it. |
| Low | `fullWidth` test count shifts | `xs-12` becomes `TIER_ONE_CARDS + 1` and `xs-6` becomes 0; criterion 5 states the exact counts. |
| Low | Docs drift in nearby files | Grep verified `docs/codebase/07-features/settings.md`, `docs/settingsProgress.md`, and `docs/index.md` contain no 360px/two-column settings claims; criterion 10 still requires the mandatory docs-sync gate. |
| Low | Bottom-nav visibility mistaken for grid layout | `setMatchMedia(false)` is the default in tests; criterion 4 asserts identical grid classes for both stub states. |
| None high | Data, auth, routing, or keyboard/a11y behavior | This is a CSS-class-level layout change to an existing Grid; card semantics, focusable targets, links, and gate states are untouched (criterion 6). |

## 8. Execution proposal and handoff notes

**Stage 1 — tests first (TDD).** Edit only the comment and the three tests described in §6, then run `npm test -- src/modules/settings/__tests__/pages/SettingsPage.test.tsx`. Expected: the two responsive tests and the `fullWidth` test fail on the old breakpoint classes; all unrelated tests pass.

**Stage 2 — page edit.** Apply the two `SettingsPage.tsx` edits in §6. Rerun the same targeted command; expected: all tests pass.

**Stage 3 — docs + gate.** Apply the `docs/pages/settings.md` edits in §6, then run `npm run lint && npm run typecheck:prod && npm run test:coverage -- src/modules/settings/__tests__/pages/SettingsPage.test.tsx`, perform the manual breakpoint check in criterion 8, and run `syncing-docs-to-diff` on the final diff until the report is **CLEARED**.

**Stage 4 — handoff.** Report the exact files changed, test/lint/typecheck/coverage output, manual breakpoint observations, and the CLEARED docs-sync report. Do not commit: unrelated working-tree changes exist and the user did not request one.

> For agentic workers: REQUIRED SUB-SKILL for implementation — use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to execute the stages above task-by-task; checkboxes are omitted for compactness because all edits are confined to three files.

## 9. Self-review

- No placeholders, TBDs, or unspecified values: every path, line, code snippet, class count, command, and doc row above is concrete and was checked against the current files.
- Consistency: `xs: 12 / sm: 6 / md: 6` matches `PermissionsPage` and `.ai/context/responsive-strategy.md`; no new breakpoint convention is invented.
- Internal consistency: the `isMobile` hook and its import are explicitly retained (§3.3, §4, criteria 2 and 6); `fullWidth = size={12}` is unchanged while its test counts are explicitly updated (§3.4, criterion 5).
- Completeness: intent, scope, assumptions, impact map, numbered acceptance criteria, risks, execution steps, docs update, tests/coverage, and docs-sync gate are all present; no extra files or future-phase work are introduced.
