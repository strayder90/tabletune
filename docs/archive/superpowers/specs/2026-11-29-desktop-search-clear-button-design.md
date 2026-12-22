# Design Spec — Reservation Search Clear Affordance (Desktop, Mobile, Sheet)

> Date: 2026-11-29
> Status: **APPROVED — ready for implementation**
> Surface: all three reservation search fields rendered by [`ReservationSearch`](../../../pages/reservations.md) on
> `/operations/reservations`: desktop `search-desktop` (`sm+`), legacy mobile `search-mobile` (`<sm`), and the mobile
> filter-sheet field `reservations-sheet-search` (`sheetMode`).
> Artifact scope: this spec only. Source, test, and page-doc edits belong to the implementation task; no commit/push (§10).
>
> Change history: the original approved spec covered the desktop field only. After the user's follow-up
> ("actually lets also add it in a mobile version too") and selection of **both** mobile surfaces, this revision expands
> the same clear affordance to `search-mobile` and `reservations-sheet-search`. It supersedes every desktop-only decision,
> contract, test plan, and doc statement in the original; no other file was changed by this revision.

## 1. Request and purpose

The user first asked: "In the search reservations filter on desktop, I want a small 'X' button on the right to clear
whatever is typed in." They then expanded the request: "actually lets also add it in a mobile version too", and chose
both mobile surfaces — the legacy mobile field and the mobile filter-sheet field.

Purpose: give an operator a one-tap way to remove the current reservation search query in whichever search field the
viewport presents. The affordance is a localized end adornment inside each existing field; it does not add a control to
the page tools row, does not add a second field instance, and does not change what search matches or how filters behave.

Approved decisions (all confirmed; no design questions remain open):

- **All three fields:** the desktop `TextField` (`data-testid='search-desktop'`, CSS-visible from `sm` / 600px up), the
  legacy mobile `TextField` (`data-testid='search-mobile'`, visible below `sm`), and the sheet `TextField`
  (`sheetMode`, `data-testid='reservations-sheet-search'`).
- **One shared behavior:** a single module-level helper in `src/modules/reservations/components/ReservationSearch.tsx`
  renders the end adornment for all three. No new file, component, prop, type, state, effect, ref, focus restoration,
  tooltip, or keyboard shortcut.
- **Adornment:** `slotProps.input.endAdornment` = `<InputAdornment position='end'>` containing a small MUI `IconButton`
  with `ClearRounded`, `aria-label='Clear search'`, the muted theme color, and `onClick={() => onChange('')}`. The
  existing `startAdornment` search icon stays in every field.
- **Two size variants:** the desktop keeps the compact shipped button (`size='small'`, `p: 0.5`, 16px icon). The legacy
  mobile and sheet buttons add `minWidth: 44` and `minHeight: 44` for a proper touch target while keeping the same icon,
  label, callback, and minimal padding.
- **Visibility:** render the end adornment only when `value !== ''`, in all three fields. Whitespace-only text is
  clearable; an empty value shows no X anywhere.
- **Native semantics:** `IconButton` supplies the `<button>` element, accessible name, theme focus indicator, and
  Enter/Space activation. No custom key handler and no focus/caret restoration after the controlled value clears.
- **Frozen tools tree:** no structural change to the sm+ tools row — no control added or removed and no new filter
  instance per viewport. The legacy responsive pair remains two mounted fields separated by CSS; the sheet remains the
  sole filter surface below `sm`.
- **No behavioral change:** search predicate, status cards, event filter, data, routing, Redux, Firestore, and state
  shape are unchanged.

## 2. Scope

### In scope

1. `src/modules/reservations/components/ReservationSearch.tsx` — add one module-level helper and call it from the
   `slotProps.input` of all three `TextField`s. Preserve each field's test id, placeholder, visibility, `sx`, and start
   search icon; give only the two mobile fields a 44×44px clear-button target.
2. `src/modules/reservations/__tests__/components/ReservationSearch.test.tsx` — extend the existing suite with
   presence, click, empty-state, whitespace-only, keyboard-activation, and controlled-rerender assertions for all three
   surfaces, plus typing regressions.
3. `docs/pages/reservations.md` — update the sheet-content prose, the "sm+ tools tree is frozen" clarification, and the
   `ReservationSearch` components-table row (owned by the implementation task).
4. This spec at `docs/superpowers/specs/2026-11-29-desktop-search-clear-button-design.md` (revised here).

The implementation adds no new production or test file and no new component.

### Out of scope

- No change to `src/modules/reservations/types.ts`; `ReservationSearchProps` keeps `value`, `onChange`, `sx`, `fullWidth`,
  and `sheetMode`.
- No new props, exported symbols, named types, component state, effects, refs, focus restoration, tooltip, `titleAccess`,
  `tabIndex` override, `data-testid` on the button, or keyboard shortcut beyond native `IconButton` activation.
- No change to the search predicate, status-card filtering, `searchQuery` state in `useReservationsPage`, stat counts,
  event selection, dialogs, cards/table, permissions, routes, or empty-state copy.
- No Firestore, schema, rules, index, migration, service, query-key, Redux, auth, hook, or URL change.
- No new breakpoint, custom media query, CSS `order`, SASS, `styled()` component, or theme token. No change to field
  heights, radii, widths, or responsive display rules.
- No commit and no push.

## 3. Verified current state

Source was read directly on 2026-11-29; this is the pre-expansion state the implementation task starts from.

- `src/modules/reservations/types.ts:46-53` defines `ReservationSearchProps` with `value: string`,
  `onChange: (value: string) => void`, optional `sx`, `fullWidth`, and `sheetMode`. These props are unchanged by the
  approved design.
- `src/modules/reservations/components/ReservationSearch.tsx:1-157` already imports `IconButton`, `InputAdornment`,
  `TextField`, `useTheme`, `ClearRounded`, and `SearchRoundedIcon`. Its desktop field at `:138-149` has the compact
  desktop-only end adornment; the sheet field at `:48-56` and the legacy mobile field at `:92-100` still have only the
  `startAdornment`.
- The sheet field keeps `height/minHeight: 44px`, `borderRadius: '14px'`, `width: '100%'`, and `backgroundInput`. The
  legacy pair uses `height: {xs: '44px', md: '42px'}` with `borderRadius: '14px'`; `search-mobile` is
  `display: {xs: 'flex', sm: 'none'}` and `search-desktop` is `display: {xs: 'none', sm: 'flex'}`. All of this stays.
- `src/modules/reservations/__tests__/components/ReservationSearch.test.tsx` has 11 tests. Its clear-button assertions
  cover the desktop button and explicitly assert absence in `search-mobile` and `sheetMode`; there are no whitespace,
  keyboard-activation, or controlled-rerender assertions yet.
- `docs/pages/reservations.md:187-207` describes sheet content and the frozen sm+ tools tree as desktop-only for the
  clear button; the `ReservationSearch` row at `:215` says mobile and `sheetMode` keep only the start adornment. Those
  statements become stale when the expanded implementation lands and must be revised by the implementation task.
- `docs/index.md:338` maps Reservations to `pages/reservations.md`; no index change is needed.

## 4. Exact component contract

### Public API

`ReservationSearchProps` is unchanged. No new prop, type, default, or exported symbol is introduced. The helper is
module-private and receives the existing `value`, `onChange`, and `theme` from the component.

### Shared helper

Define exactly one module-level helper above `ReservationSearch`. It does not call a hook; `theme` comes from the
component's existing `useTheme()`. `hasTouchTarget` is `false` for desktop and `true` for both mobile surfaces.

```tsx
function renderClearSearchAdornment(
    value: ReservationSearchProps['value'],
    onChange: ReservationSearchProps['onChange'],
    theme: ReturnType<typeof useTheme>,
    hasTouchTarget: boolean,
): React.JSX.Element | undefined {
    return value !== '' ? (
        <InputAdornment position='end'>
            <IconButton
                size='small'
                aria-label='Clear search'
                onClick={() => onChange('')}
                sx={{
                    ...(hasTouchTarget ? {minWidth: 44, minHeight: 44} : {}),
                    p: 0.5,
                    color: theme.palette.textMuted,
                }}
            >
                <ClearRounded sx={{fontSize: '16px'}} />
            </IconButton>
        </InputAdornment>
    ) : undefined;
}
```

No new imports are required: every symbol in the helper is already imported by the file. The helper returns `undefined`
for an empty value, which MUI accepts as no end adornment.

### Field wiring

Each field keeps its existing `startAdornment` byte-for-byte and adds the helper result as `endAdornment` in the same
`slotProps.input` object. The three calls are:

```tsx
// sheetMode field (data-testid='reservations-sheet-search')
endAdornment: renderClearSearchAdornment(value, onChange, theme, true),
```

```tsx
// legacy mobile field (data-testid='search-mobile')
endAdornment: renderClearSearchAdornment(value, onChange, theme, true),
```

```tsx
// desktop field (data-testid='search-desktop')
endAdornment: renderClearSearchAdornment(value, onChange, theme, false),
```

The surrounding `slotProps.input` shape is unchanged in every field:

```tsx
slotProps={{
    input: {
        startAdornment: (
            <InputAdornment position='start'>
                <SearchRoundedIcon sx={iconSx} />
            </InputAdornment>
        ),
        endAdornment: renderClearSearchAdornment(value, onChange, theme, true),
    },
}}
```

The last block shows the mobile/sheet variant; the desktop field uses the same object with `false` as the final argument.
No field gets a new `data-testid`, handler, or wrapper.

### Size variants

| Field | `hasTouchTarget` | `IconButton` `sx` | Field surface preserved |
|-------|------------------|-------------------|-------------------------|
| Desktop `search-desktop` | `false` | `{p: 0.5, color: theme.palette.textMuted}` | 44px at `sm`, 42px at `md+`, 14px radius, hidden below `sm` |
| Legacy mobile `search-mobile` | `true` | `{minWidth: 44, minHeight: 44, p: 0.5, color: theme.palette.textMuted}` | 44px, 14px radius, full width, hidden from `sm` up |
| Sheet `reservations-sheet-search` | `true` | `{minWidth: 44, minHeight: 44, p: 0.5, color: theme.palette.textMuted}` | 44px height/minHeight, 14px radius, width 100% |

The 44×44px mobile/sheet target follows the project's mobile-first touch-target rule
([responsive strategy](../../../../.ai/context/responsive-strategy.md), "Touch Targets (Mobile-First)";
[styling rules](../../../../.ai/rules/styling-rules.md), rule 5). It is the button's hit area, not a new row or a taller
field: the field geometry, radius, background, border tokens, and start icon stay as verified in §3. The compact desktop
variant remains exactly as shipped. No responsive breakpoint is applied to the button itself — field visibility already
decides which surface is interactive.

### Data flow

`value` → `renderClearSearchAdornment(...)` in the mounted field(s) → click/keyboard activation → `onChange('')` → the
page's existing `searchQuery` setter receives `''` → the controlled value updates → every mounted clear adornment
disappears. The legacy pair shares one `onChange`; the sheet writes the same `searchQuery` immediately. No separate
sheet query, Apply/Reset step, predicate change, status-card change, event-filter change, or cache invalidation change is
introduced.

## 5. Interaction, visibility, and accessibility

| `value` in a mounted field | End adornment in that field |
|----------------------------|-----------------------------|
| `''` (empty)               | Not rendered |
| Any non-empty string, including whitespace-only | Rendered exactly once |

- The check is strict `value !== ''` in the shared helper: no trimming, normalization, or debounce. A whitespace-only
  query is still a query and can be cleared in all three fields.
- In default mode both legacy fields mount, so a non-empty value shows two clear buttons (one per legacy field), each
  scoped by its own test id. In `sheetMode` only the sheet field mounts, so a non-empty value shows one clear button.
- Clicking or keyboard-activating a button calls `onChange('')` exactly once per activation. The button unmounts on the
  next controlled render; remaining focus after unmount is not managed in this MVP.
- `IconButton` renders a native `<button>`. `aria-label='Clear search'` is its accessible name; `ClearRounded` is
  decorative and gets no separate label. Enter/Space activation and the theme's visible focus indicator come from MUI
  with no custom `onKeyDown`/`onKeyUp` handler.
- The desktop button keeps its compact 16px icon inside the existing field box. The two mobile buttons expose a 44×44px
  touch target without changing the 44px field surface or 14px radius. No horizontal overflow is introduced at 360px,
  768px, or 1440px.
- No tooltip, `titleAccess`, `tabIndex` override, `stopPropagation`, or extra handler is added.

## 6. Test plan

Extend `src/modules/reservations/__tests__/components/ReservationSearch.test.tsx` only; keep its existing 11 tests
green. Query buttons by accessible role/name inside the owning field (`within(getByTestId(...)).getByRole('button',
{name: 'Clear search'})`), never by a new test id. In sheet mode use
`within(screen.getByTestId('reservations-sheet-search'))`.

1. For each of `search-desktop`, `search-mobile`, and `reservations-sheet-search`, render with `value: 'Maria'` and assert
   exactly one `Clear search` button inside that field.
2. For each surface, `fireEvent.click` its button and assert `onChange` was called once with `''`. Reset mocks between
   cases as the existing suites do.
3. With `value: ''`, assert no `Clear search` button exists in any field or anywhere in the document, in both default
   mode and `sheetMode`.
4. With `value: '   '` in each surface, assert the clear button is present and clicking it calls `onChange('')`; do not
   trim or normalize the query.
5. Keyboard activation: focus each clear button and fire Enter and Space key events (`fireEvent.keyDown`/`keyUp`) with
   the installed MUI `IconButton` semantics; assert one `onChange('')` call per activation and add no custom key handler.
6. Controlled rerender: render with `value: 'Maria'`, click the clear button, then rerender the same `ThemeProvider` tree
   with `value: ''` and assert every clear button is gone. This proves the shared helper follows the controlled value
   rather than hiding itself locally.
7. Keep the existing default-mode mount, test-id, placeholder, typed-value, `onChange`, sheet-mode, tokenized-surface,
   `sx`-not-forwarded, and absence assertions updated where they currently expect no mobile/sheet button, while leaving
   the typing/search assertions and behavior unchanged.
8. Cover both branches of `value !== ''`, the click handler, `hasTouchTarget: true/false`, and the `sheetMode` early
   return so the targeted component stays at or above the project's 90% coverage requirement. Add no new test file,
   snapshot, or mock of the helper.

## 7. Docs impact

Update `docs/pages/reservations.md` in the implementation task:

- **Sheet-content prose:** the search field description must say the sheet's `ReservationSearch` carries the same
  `Clear search` affordance as the legacy fields, with a 44×44px touch target, on a single full-width line above the
  event row. Keep the existing statements about immediate filtering, 44px/14px tokens, no Apply/Reset buttons, and stat
  cards staying outside the drawer.
- **Frozen-tree clarification:** replace the desktop-only sentence with one that says the clear affordance is an
  adornment inside each existing search field — desktop, legacy mobile, and sheet — and is **not** a structural change to
  the sm+ tools tree: no control is added or removed and the number of filter instances per viewport is unchanged.
- **Components table (`ReservationSearch` row):** describe one small end `ClearRounded` `IconButton` in every field,
  shown only when the value is non-empty and calling `onChange('')`; note the compact desktop variant and the 44×44px
  touch variant on `search-mobile` and `reservations-sheet-search`.
- Do not add a new behavior section and do not change the Search Fields, status-card filtering, event filter, data-flow,
  or permissions prose. Search still spans every status and ignores the selected card while a query exists.
- `docs/index.md` needs no edit: routes, modules, and page ownership are unchanged.
- Run the mandatory `syncing-docs-to-diff` gate on the implementation diff; its report must be `CLEARED` before handoff.

## 8. Acceptance criteria

1. The implementation diff is limited to the three files in §2 (plus this already-existing spec revision); no new
   production or test file is added.
2. `ReservationSearchProps`, the exported component signature, and all field test ids/placeholders/visibility rules are
   unchanged. Exactly one module-private helper is added inside `ReservationSearch.tsx`; no new component, named type,
   state, effect, ref, focus restoration, tooltip, or keyboard shortcut is introduced.
3. The shared helper returns an `InputAdornment position='end'` wrapping a small `IconButton` with `ClearRounded`, a 16px
   icon, `aria-label='Clear search'`, `theme.palette.textMuted`, and `onClick={() => onChange('')}`, and is called from
   all three fields.
4. Desktop uses the compact `sx={{p: 0.5, color: theme.palette.textMuted}}`. Legacy mobile and sheet use
   `sx={{minWidth: 44, minHeight: 44, p: 0.5, color: theme.palette.textMuted}}`, satisfying the 44px mobile touch-target
   rule while preserving the 44px field surface, 14px radius, and start search icon.
5. Strict `value !== ''` controls visibility in all three fields: whitespace-only text is clearable and an empty value
   shows no clear button anywhere.
6. Native button semantics are preserved: one clear button per non-empty mounted field, accessible name `Clear search`,
   Enter/Space activation through MUI, no custom key handler, and no focus/caret restoration after unmount.
7. No horizontal overflow appears at 360px, 768px, or 1440px; the sm+ tools tree keeps the same controls and the same
   single mounted filter instance per viewport.
8. Search predicate, status cards, event filter, `searchQuery` ownership, data, routing, Redux, and state shape are
   unchanged; the sheet still writes the same query immediately.
9. The existing test suite is extended (not replaced) to assert presence/click/empty state in all three surfaces,
   whitespace-only clearing, Enter/Space activation, controlled rerender after clear, and unchanged typing behavior, with
   targeted component coverage ≥90%.
10. `docs/pages/reservations.md` describes the clear affordance in every field, records it as a non-structural adornment
    inside the frozen sm+ tools tree, and leaves `docs/index.md` untouched; `npm run lint`, `npm run typecheck:prod`, the
    targeted tests/coverage, `npm run docs:drift`, and the mandatory docs-sync gate all pass; no commit or push is made.

## 9. Risks and assumptions

- **Three surfaces, two mount modes.** Default mode mounts both legacy fields; `sheetMode` mounts only the sheet field.
  Tests must scope every button assertion with `within(getByTestId(...))` so the two legacy buttons are not mistaken for
  duplicate controls and the sheet button is not missed.
- **44px target inside a 44px field.** The mobile/sheet button gets a 44×44px hit area without a new row or taller field.
  The implementation must keep the verified field height, radius, background, and border tokens and visually check 360px
  for clipping or overflow.
- **Controlled value.** Visibility derives only from the `value` prop. In an isolated test with a mocked `onChange`, the
  button stays until the test rerenders with `value: ''`; the real page setter clears `searchQuery`, so all adornments
  disappear together. The rerender test in §6 pins this.
- **Whitespace is intentional.** `value !== ''` means a whitespace-only query shows the clear button in every field. No
  trim is added because it would change the search predicate.
- **Frozen-tree wording matters.** A reader could interpret three clear buttons as new tools controls or duplicated
  fields. The docs must say the adornments live inside the existing fields and the control count and per-viewport
  instances are unchanged.
- **Theme reuse.** `theme.palette.textMuted` is already the search icon's color token; no palette or theme change is
  needed.
- **Focus behavior is accepted.** Removing a button after clearing may drop focus. The approved MVP explicitly excludes
  focus restoration, selection management, and tooltips.

## 10. Verification and handoff

For the implementation task, from repo root:

```bash
npm test -- src/modules/reservations/__tests__/components/ReservationSearch.test.tsx
npm run test:coverage -- src/modules/reservations/__tests__/components/ReservationSearch.test.tsx
npm run lint
npm run typecheck:prod
npm run docs:drift
```

Manual smoke: open `/operations/reservations`.

- At 768px and 1440px, type a query and confirm one compact muted X at the right of the desktop field; click it and
  confirm the field empties and the X disappears.
- At 360px, confirm the legacy mobile field shows the same X with a 44×44px touch target; open the mobile filter sheet and
  confirm its field shows the same X with the same touch target on the same single search line.
- Clear a whitespace-only query in each surface and confirm the field empties without changing results logic. Activate a
  clear button with Enter and with Space in each surface.
- Confirm no horizontal overflow at 360px, 768px, and 1440px, and that status cards, event selection, and search results
  behave as before.

Finish with `git status --short --untracked-files=all`, `git diff --check`, and the mandatory docs-sync gate. This spec
revision edits only this file; the implementation task edits the source, test, and owning page doc. No commit or push is
made by either task.
