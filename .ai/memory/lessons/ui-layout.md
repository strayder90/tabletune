# Lessons: UI and layout

> MUI, responsive layout, headers, cards, charts, spacing. Search this file by keyword; don't read it whole. Index: `.ai/memory/lessons-learned.md`.

### 2026-08-24 — Loading-state header must structurally match loaded header

| Field          | Value |
|----------------|-------|
| **Category**   | architecture |
| **Issue**      | A loading early-return rendered PageHeader WITH onBack while the loaded state's custom header had none — back arrow appeared then vanished on data resolve (layout jump + phantom affordance). |
| **Fix**        | Loading branches must mirror the loaded header's STRUCTURAL props (onBack/onToggleDrawer), omitting only data-dependent ones (counts/tools/helper derived from data). Enforced app-wide across 8 pages. |
| **Prevention** | When adding a loading early-return: diff its header props against the loaded-path header line-by-line before committing. |
| **Files**      | `src/modules/venues/pages/VenuesPage.tsx`, 7 other page files |

### 2026-08-24 — App-wide loading UX standard: header+divider+spinner only

| Field          | Value |
|----------------|-------|
| **Category**   | architecture |
| **Issue**      | Pages previously kept tabs/toolbars/search visible around an inline spinner during load — inconsistent and visually noisy. |
| **Fix**        | Standard: any page with header+divider renders ONLY shell > header(+divider) > centered <LoadingSpinner/> while isLoading. Skeletons fully removed app-wide; LoadingSpinner wrapper self-centers via flex + responsive minHeight floor ({xs:280, md:360}) so it centers in any parent context. |
| **Prevention** | New pages copy the PermissionsPage/VenuesPage early-return reference; do not reintroduce per-page inline loading chrome or MUI Skeleton. |
| **Files      ** | `.ai/context/component-architecture.md` (pattern rule), all applied page files |

### 2026-07-05 — CircularProgress replaces LinearProgress project-wide

| Field          | Value                                                                                                                                                                                                                                                                                             |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | styling                                                                                                                                                                                                                                                                                           |
| **Issue**      | Various pages used `<LinearProgress />` for loading states (full-page spinner that hides all chrome, or inline bar). This was inconsistent with the project's modern MUI aesthetic and created a jarring visual mismatch.                                                                         |
| **Fix**        | LinearProgress partially replaced. Still used in StaffPage loading state, CreateStaffDialog submission, EventFormDialog submission, VenuesPage loading, CreateVenueDialog submission, VenuesOnboarding. Prefer CircularProgress for new loading states. |
| **Prevention** | Prefer `<CircularProgress size={40} />` for new loading states. Don't assume all LinearProgress uses have been migrated. Check StaffPage, dialogs, and onboarding components before adding new LinearProgress. Use `CircularProgress` for any new data-fetching loading state. |
| **Files**      | `src/modules/tables/pages/TablesPage.tsx`, `src/modules/tables/pages/EventAllTablesPage.tsx`, `src/modules/floors/pages/FloorMapsPage.tsx`                                                                                                                                                        |

### 2026-08-09 — Gate visible headers on the data condition, not the loading flag

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | architecture                                                                                                                                                                                                                                                                                                                                 |
| **Issue**      | The feed heading must hide only when NO active event exists (req 2). Gating on `isLoading` instead of `hasActiveEvent` would hide it during the brief partial-load window (event query resolved, slower sources settling) — or show it over the no-event empty state. Also: the mobile copy lives INSIDE the loading-gated grid, so during partial load only the desktop instance renders.                     |
| **Fix**        | Gate on `hasActiveEvent` only. Documented partial-load behavior (desktop instance may show above the spinner) and added a dedicated test (`isLoading` + resolved event → exactly 1 instance + progressbar) plus an `isError` + active event test (gated on hasActiveEvent, not isError).                                                       |
| **Prevention** | When hiding/showing a header by data availability, gate on the data predicate itself, not loading/error flags; lock the exact partial-load and error-with-data states with tests — otherwise a refactor re-gating on `!isLoading` silently regresses the UX.                                                                                   |
| **Files**      | `src/modules/dashboard/pages/Dashboard.tsx`, `src/modules/dashboard/__tests__/pages/Dashboard.test.tsx`                                                                                                                                                                                                                                       |

### 2026-08-09 — Content-size hacks for grid bottom-alignment are one-directional

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | architecture                                                                                                                                                                                                                                                                                                                                 |
| **Issue**      | Bottom alignment between Recent Activity and Floor Preview relies on `alignItems: 'start'` + `alignSelf: 'stretch'` on the recent wrapper — this ONLY works while recent content stays SHORTER than the floor card (track height = tallest item). Adding the header Divider pushed recent over floor height → floor bottom floated above recent. User fixed via PAGE_SIZE 7→6 (content shrink) — recurrence #3 (10→8→6). |
| **Fix**        | PAGE_SIZE 6 + divider `mb: 2` keep recent below floor height; stretch pulls the bottom flush again. Robust alternative (floor wrapper `alignSelf:'stretch'` + floor Paper `height:'100%'`) was evaluated but NOT applied — user chose content shrink.                                                                                          |
| **Prevention** | Treat content-size knobs (PAGE_SIZE, margins) as fragile alignment fixes: every content-height change (row density, typography, pagination, divider margin) MUST re-verify bottom alignment at lg+. If the taller-of-the-two card ever flips, stretch silently stops working — the robust fix is symmetric stretch on BOTH wrappers + `height:'100%'` Papers, not more shrinking.                                  |
| **Files**      | `src/modules/dashboard/components/RecentActivityCard.tsx`, `src/modules/dashboard/__tests__/components/RecentActivityCard.test.tsx`                                                                                                                                                                                                          |

### 2026-08-11 — Divider/height interplay breaks bottom alignment

| Field          | Value                                                                                                                                                                                                                                |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | ui/layout                                                                                                                                                                                                                            |
| **Issue**      | Adding a header `<Divider>` (`mb: 2`) shortens RecentActivityCard, breaking the bottom-aligned grid — `alignItems: 'start'` + `alignSelf: 'stretch'` is one-directional (only works while recent stays shorter than the floor card). Recurrence #4 across the PAGE_SIZE 7→8→10 history. |
| **Fix**        | Alignment fix + PAGE_SIZE bump keep recent content below the floor-card height so the stretch pulls the bottoms flush again.                                                                                                         |
| **Prevention** | When touching ANY divider or margin inside bottom-aligned flex/grid children, re-verify bottom edges on ALL breakpoints and document the alignment directionality — content-size knobs are fragile alignment fixes.                  |
| **Files**      | `src/modules/dashboard/components/RecentActivityCard.tsx`, `src/modules/dashboard/__tests__/components/RecentActivityCard.test.tsx`                                                                                                  |

### 2026-08-14 — When repo convention is a literal color string, match the literal even if a theme token exists

| Field | Value |
|-------|-------|
| **Category** | styling |
| **Issue** | `rgba(255,255,255,0.08)` is used literally in 12+ files for white dividers although `theme.ts` defines the same value as `glassBorder`; the white-divider fix matched the literal, and the reviewer flagged the token as noise, not a finding. |
| **Fix** | Applied the literal token to the 4 bare dividers; verified convention via grep count (19 matches). |
| **Prevention** | A repo-wide literal IS the convention — stay consistent with existing usage; only introduce the theme token when refactoring ALL usages in one change. |

### 2026-08-14 — sx longhands override shorthand only by declaration order — comment the hazard

| Field | Value |
|-------|-------|
| **Category** | styling |
| **Issue** | Adding a per-tone `borderLeftColor` to a Paper that also has `border: '1px solid'` + `borderColor: 'borderPrimary'` only wins if the longhands come AFTER the shorthand in the sx object — emotion emits declarations in insertion order, so reversed order silently resets the left border to `currentColor`/borderPrimary. |
| **Fix** | Declared `borderLeftStyle/Width/Color` after `border`/`borderColor` with a comment; test asserts computed `border-left-color` = accent (not borderPrimary) per tone so the override is pinned, not just presence-checked. |
| **Prevention** | Any sx object mixing a border shorthand with per-side longhands must keep longhands physically after the shorthand in the same object, document why, and assert the computed per-side value in tests. |

### 2026-08-14 — Bare `ComponentType` silently blocks passing sx to rendered icons

| Field | Value |
|-------|-------|
| **Category** | typescript |
| **Issue** | Tone-config map stored icons as `icon: ComponentType`; the coder then could NOT pass `sx` on `<config.icon>` and moved styling into a parent `'& svg'` descendant rule — a third variant of the chip pattern that also styles any future nested svg. |
| **Fix** | Typed as `ComponentType<SvgIconProps>` so `<config.icon aria-hidden sx={{...}} />` renders with direct sx; removed the `& svg` block; tests switch from nested-rule helper to `getBaseRuleStyle(icon, ...)`. |
| **Prevention** | When a config map holds components that need props (sx, className), type them with the concrete props type (`ComponentType<SvgIconProps>`), never bare `ComponentType` — bare forces parent-scoped CSS workarounds. |

### 2026-08-14 — Mobile 2×2 grid card pattern: minWidth 0 + nowrap/ellipsis on EVERY text node + flexShrink 0 on icons

| Field | Value |
|-------|-------|
| **Category** | testing |
| **Issue** | In ~104px 2×2 mobile cards, adding an icon chip to a header row steals label width; without `min-width: 0` + `flex: 1` on the label and `flex-shrink: 0` on the chip, long labels ("Average Occupancy") blow out the `minmax(0, 1fr)` grid track or wrap. |
| **Fix** | Label: `flex: 1` + `minWidth: 0` + nowrap/ellipsis/overflow hidden; chip: `flexShrink: 0`; value + description keep their own truncation sx. Tests assert flex `1 1 0%`, `min-width 0`, `flex-shrink 0`, `display flex` on the chip. |
| **Prevention** | Every card-level icon/label row in the 2×2 dashboard grid needs this exact trio; assert the layout properties (flex, min-width, flex-shrink), not just truncation strings — truncation alone passes while the layout regresses. |

### 2026-08-15 — Decorative accent swaps need side-by-side border + geometry assertions

| Field | Value |
|-------|-------|
| **Category** | styling |
| **Issue** | Iteration 2 replaced a 3px per-tone border-left longhand with an inset absolute accent strip (left:0 / top:10 / bottom:10 / width:3 / radius 999px) and restored a uniform `1px solid borderPrimary`. Left-side-only assertions would have let a stray `borderRight`/`borderTop`/`borderBottom` regression pass, and the strip's order/geometry was the whole point. |
| **Fix** | One tone-loop test pins: all 4 border sides (width 1px + color #313949), strip geometry (position/left/top/bottom/width/radius/background per tone), strip as Paper `firstElementChild`, no child with `background-image: linear-gradient` (bar removal), and the flex chain (column `flex 1 1 0% / min-width 0 / height 100% / space-between`, row `align-items center / height 100%` + sibling `margin-left 8px` via `getNestedRuleStyle`). |
| **Prevention** | When a style change swaps one accent mechanism for another, assert BOTH the new element's geometry AND the negative (bar/gradient gone), in the same test. MUI 9 Stack `spacing` emits sibling `margin-left`, not CSS `gap` — verify actual emotion output with a helper like `getNestedRuleStyle` instead of assuming `gap`. |

### 2026-08-15 — Mobile one-line labels: static truncation + title tooltip is the layout-lock, not refits

| Field | Value |
|-------|-------|
| **Category** | UI |
| **Issue** | User required "Expected Guests"/"Average Occupancy"/"Active reservations" render FULL text on one line on mobile. Wrapping-content refits and hyphenation were tried; the reliable lock is static single-line truncation (`white-space: nowrap / text-overflow: ellipsis / overflow: hidden` + `min-width: 0`) with a native `title` attribute as the accessibility fallback — and freeing full content width by making the chip absolutely positioned on mobile. |
| **Fix** | Label + description: static truncation trio at ALL breakpoints + `title`; chip absolute right:12 / top:50% / translateY(-50%) on mobile (values are ≤60px, no collision) so text gets the whole card width; docs documented the ≥360px-complete / 320px-ellipsis floor. |
| **Prevention** | When a user demands "full text, one line" on a compact mobile card, ship truncation + title + width-freed layout, and state the exact viewport floor where truncation kicks in (320px-class) in docs — not a silent promise of full text everywhere. |

### 2026-08-18 — Mobile layout regression fixes (subtitle, bottom-bar clearance, header visibility)

- **Re-verify HEAD + working tree between stages:** user commits can land mid-pipeline — always re-verify HEAD + working tree between stages before trusting diffs (a mid-pipeline commit silently removed `position: fixed` from the mobile bottom bar and broke its test).
- **env() needs fallback-first/last-valid-wins pair discipline:** CSS `env()` needs the same fallback-first/last-valid-wins pair discipline as `max()`/`dvh` — a bare `calc(x + env(...))` declaration is dropped entirely by env()-less engines, collapsing padding to 0.
- **mockClear() before mount+effect-triggered actions:** test assertions on mount+effect-triggered behavior must `mockClear()` before the action — otherwise the mount call makes the test unfalsifiable.
- **Enumerate ALL fixed-header surfaces for safe-area changes:** when shipping a site-wide safe-area/viewport-fit change, enumerate ALL fixed-header surfaces first — the entry/landing screen is the one that gets missed.
- **Shell-less doc checks can miss line-wrapped prose:** validator/doc-check sessions may lack shell access — "no grep hits" for prose can miss text split across line wraps in .md docs; check docs for staleness even when tests pass.

### 2026-08-18 — Header standardization (Events/FloorMaps/Staff/Permissions → Tables/Reservations template)

- **Hand-copied header JSX now exists on 6 pages — high drift risk:** extract a shared `PageHeader` component at the next touch of these files.
- **Merging separate Containers into a fixed (`flexShrink:0`) header is safe for slim interactive tools but steals scroll budget when the merged block is tall (stat-card grids):** gate container merges by rendered height.
- **aria-labels on icon buttons survive pixel-parity header sweeps:** a11y additions are position-neutral — canonical cleanup must not strip them.
- **Throwaway QA test files must live under /tmp:** a stale untracked test at repo root (`.tmp-qacheck/`) broke lint + the full suite gates.
- **Validator/doc sessions without shell can't prove header-only diffs:** attach `git diff` output to handoffs for stronger evidence.
- **Entity-encoded apostrophes in helper text (`&apos;s`) are content-preservation tripwires:** compare rendered text, not raw source.

### 2026-08-18 — Header rhythm 5/5/10 + venues/staff canonicalization

- **navigate(-1) is a dead button on landing/redirect pages:** /venues is the post-login landing (replace history) — fresh deep-link makes back a no-op and login-flow back can exit the SPA; only pages with a deterministic parent should use navigate(-1), otherwise hide the arrow or use an explicit target.
- **Validate N-page margin rhythms with a count grep, scoped to the header region:** `mb: '5px'` ×2 + `mb: '10px'` ×1 per file across 8 files beats per-file reading — and scope stray-margin checks to title/helper/divider ONLY; tools rows directly under dividers legitimately keep their own margins.
- **Partial regex assertions miss dropped copy suffixes:** `/3 venues/` passes when the em-dash suffix is deleted — assert the full copy string whenever copy is part of the diff intent.
- **DOM-order assertions pin structural moves text queries can't:** `divider.compareDocumentPosition(button) === Node.DOCUMENT_POSITION_FOLLOWING` locks button-below-divider relocations that `getByRole` alone never catches.
- **LSP diagnostics on tsconfig-excluded test files are false positives:** `tsconfig.app.json` excludes `src/**/*.test.*` — check the tsconfig exclude list before flagging test-file "type errors" against the prod typecheck gate.
- **Live counts in error state mislead:** "Manage users - 0 users" during a load failure implies empty, not failed — mirror the page's own error copy in the helper when the query errors.

### 2026-08-19 — Shared mobile shell centralization + NaNpx spacing-array bug

- **Spacing-prop arrays inside responsive objects serialize to NaNpx and get silently dropped:** `pb: {xs: [FALLBACK, LIFT], md: 0}` hits MUI 9's spacing transform (arrays = shorthand multipliers) → `padding-bottom: NaNpx` → invalid CSS dropped → mobile bottom-nav clearance = 0. Safe forms: sx-ARRAY of per-prop objects (`sx={[{pb: {xs: FALLBACK, md: 0}}, {pb: {xs: LIFT, md: 0}}]}` — each object processed separately, last-valid-wins) or raw emotion in styled() (`paddingBottom: [FALLBACK, LIFT]`). `height`/`minHeight` arrays are NOT spacing props — plain CSS fallback pairs, always safe. Grep gate: no `(pb|mb|mt|pt|mx|px|gap|m)\??: \{[^}]*\[` in src.
- **Fallback-pair ORDER is load-bearing, and contiguous-string assertions fail on media-wrapped emission:** jsdom emotion emits each declaration inside its own media-wrapped rule, so `toContain('padding-bottom:80px;padding-bottom:max(...)')` fails even when correct. Assert order via scoped-class CSS chunk + `indexOf('padding-bottom:80px') < indexOf('padding-bottom:max(80px')` — reversed order would silently kill safe-area clearance on modern browsers (last-valid-wins).
- **Mutation-prove regression guards:** before merging a CSS-contract guard test, temporarily restore the old broken form and confirm the test FAILS (NaNpx case: guard caught the exact old `pb: {xs: [FALLBACK, LIFT]}` array form), then restore byte-identical source.
- **Shell refactors silently leave full-page error/loading branches behind:** converting pages to shared PageShell/PageHeader/PageScrollArea missed error/loading fallbacks (TablesPage/ReservationsPage/FloorMapsPage) that still hand-roll minHeight+gradient wrappers. Sweep ALL `return (` branches + `100dvh`/`radial-gradient` greps, not just the main render.
- **Per-page docs date is the drift canary:** pages converted in the same round must all carry the same "Last verified" bump + new shell section — the one page with a stale date (reservations.md 08-14) was exactly the one missing the section; docs-writer passes must enumerate the full page set, not just the diff-touched files.
- **Inline copies of a shared regression-prone pattern need their own guard:** the sx-array pair lives in BOTH PageScrollArea and EventAllTablesPage L682 — the shared component got a guard, the inline copy needed its own (same NaNpx class).

### 2026-08-19 — Whole-app mobile safe-area sweep (P1-P3) + VenueSettings shell adoption

- **Whole-app audit beats page-scoped fixes:** after the 7-page shell refactor, a route-by-route audit (all 15 routes) found 3 remaining mobile surfaces with top chrome under the status bar: FloorEditorTopBar (fixed 48px bar, no env top), Dashboard sticky header (top:8px, notch pin in sm landscape), VenueSettings stub (bare 100vh, no safe-area). Fixed all three with the same env() fallback-pair pattern — the bug the user saw on Events was never Events-only.
- **Plan-architect decoupling catches cascade leaks:** plan said P2 obj2 = `{top:{sm:'calc(...)'}}`; architect caught that emotion emits obj2's 600px media rule AFTER obj1's 900px rule, so the sm calc would win at md+ — every breakpoint override in the second sx-array entry must re-declare the upper values it must not leak into (PageScrollArea's own obj2 `md:0` is the same pattern).
- **Presence-first then ordering in CSS-pair tests:** `indexOf(a) < indexOf(b)` alone is vacuous — if a is absent, -1 < anything is true. Assert `toContain` for both declarations first, then indexOf ordering; both topbar branch tests now follow this.
- **Deleting a stub hook = delete its KB references in the same pass:** useVenueSettings (returned {}, only consumer = the page) vanished from src/ but lingered in 4 knowledge files (.ai directory-structure, module-architecture, module-map, .serena memory) — docs-writer even documented it "retained" because parallel runs raced the deletion. Grep `.ai/ + .serena/ + docs/` for deleted symbols to 0.
- **Sticky within document-scroll also needs safe-area top:** a sticky header (`position: sticky; top: 8px`) pins under the notch once the page scrolls — sticky is not immune; it needs the same env() top offset (sm-only, since desktop env()=0 makes the calc a no-op).
- **Test counts rot in shared docs:** testing-strategy.md/testing.md claimed "130 test files" while the suite is at 156/2364 — reconcile counts in shared docs after count-affecting runs (file deletions + additions net out; grep the docs, not the git diff).

### 2026-08-19 — Bottom-nav reserve: exactly ONE mechanism per page (height-subtract XOR padding-reserve)

- **Double-reserve creates a dead gap:** EventAllTablesPage combined `height: NAV_CONTENT_HEIGHT_XS` content-area subtraction (content ends at nav top) WITH an inner scroll-container `pb: MOBILE_NAV_LIFT` pair → ~80px+ dead space between last card and the fixed bottom nav. The page's own layout contract is either/or: height-subtraction pages (EventAllTables/AssignTable/ReservationFloorPlan/EventFloor) must NOT add inner pb reserves; reserve-only pages (shared-shell PageScrollArea consumers) must NOT subtract nav height. Documented at constants.ts; review checklist: grep both mechanisms per page.
- **Layout invariants need paired assertions:** an absence-only guard ("scroll box has NO pb") stays green if someone deletes the parent reserve too — then content scrolls UNDER the nav. Assert BOTH halves: negative (no duplicate pb) AND positive (`height:calc(100vh - 80px)` + `height:calc(100dvh - max(80px` present on the content-area Box).
- **NEVER `git checkout -- <file>` to undo a temporary mutation on a dirty tree:** it silently destroys uncommitted work (here: the very fix under test). Snapshot to `/tmp` + `cp` restore instead. If destruction happens: reconstruct from earlier file reads, verify against the task's stated diff, and re-run mutation checks safely.
- **Fixed-boolean matchMedia mocks break silently on a second useMediaQuery:** an override returning `matches: true` for every query passes today only because the component tree has exactly ONE media query consumer — add a second `useMediaQuery` and desktop/mobile render simultaneously in tests. Prefer query-string-aware mocks (`matches: query === '(min-width:900px)'`) for breakpoint tests.
- **Optional shared-component UI gated off truthy callbacks doubles as the cheapest responsive toggle:** `{onBack && ...}` + `onBack={isDesktop ? undefined : ...}` removes a feature per-breakpoint with zero new props or CSS — prefer over adding display/hide props to the shared component.
- **Gate sibling header/feature visibility at the SAME breakpoint as the page's own layout split:** VenuesPage flips table/cards at md, so its back-arrow gating must use `up('md')` too — mixed breakpoints within one module produce states where arrow and layout disagree.
- **Manual part-swap date builders (`split('-')` → `${d}/${m}/${y}`) evade locale/formatter greps:** display-unification sweeps must also read mapper/display-data builders (e.g. buildReservationDisplayData), not just grep toLocaleDateString/format( calls.
- **Formatter invalid-input passthrough makes stale non-ISO test fixtures silently exercise the fallback branch:** when a formatter returns raw input on parse failure, old fake 'DD/MM/YYYY' fixtures keep suites green while masking happy-path regressions at page level — migrate fixtures to real shapes (ISO) whenever a formatter contract lands.
- **Self-computed test expectations can encode cross-column semantic inconsistency:** asserting each cell independently passed while a row paired local-tz dates with raw-UTC times — assert the PAIRING (same reference frame), not just per-cell values.
- **Shared utils orphan local formatters — delete them in the same pass:** floorMapUtils kept a dead formatDate after its consumers moved to @utils/date-utils; sweep unreferenced helpers when consolidating, or drift re-seeds.

### 2026-08-23 — Onboarding redesign: click-guard hit areas, no-op wiring, dead lint directives

- **`e.target === e.currentTarget` guards kill hit areas on cards with full-size children:** a content Box covering the root means real mouse clicks NEVER satisfy strict target equality → whole-card onClick is mouse-dead while keyboard still works (keydown fires on the focused root). Use an interactive-descendant guard instead: `if ((e.target as HTMLElement).closest('button')) return;` then run the action.
- **`fireEvent.click(cardRoot)` aims at the root node and masks dead-zone bugs:** synthetic root-targeted clicks bypass the bubbling-from-descendant path real users take. Activation tests must click a DESCENDANT (title text), not the container.
- **Fixing a dead zone exposes latent no-op wiring:** step-4's card onClick routed to `onStepClick(4)` which the page ignores — invisible while clicks were dead, immediately reachable after the guard fix. When making an element newly interactive, trace EVERY state's handler to its terminal effect before shipping.
- **eslint-disable directives can be dead weight:** an `import/order` suppression sat in a test file that `eslint.config.mjs` `globalIgnores` excludes entirely — the rule never ran there. Check ignore config before hand-tuning suppressions.
- **Git micro-tasks can fail where build/test shells succeed:** 4 consecutive empty agent results on `git status` prompts while npm/docker tasks ran fine. Fallback gate without shell: verify frozen paths at CONTENT level (grep frozen exports/wiring/token values) + validator's reflog evidence; note residual risk in the report.
- **Sparse-completion matrix tests are standard for steps/state-driven UIs:** `[2]` alone, `[4]` alone, `[1,3]` each pin distinct find-first-missing/gap-filling branches that prefix-shaped fixtures never exercise.
- **MUI sx numeric `borderRadius` is a MULTIPLIER of `theme.shape.borderRadius`, never px:** passing pre-multiplied numbers double-scales — `Number(theme.shape.borderRadius) * 2` (=16) rendered as 16×8=**128px** radius on the onboarding cards while architect/coder/docs/reviewer all "knew" it was 16px. The bug survived auditor+validator because zero computed-style assertions existed. Rule: sx borderRadius takes multiplier units (`1`=8px) or string literals (`'8px'`); repo precedent LiveStatusCard.test asserts `borderRadius:2`→16px computed.
- **Radius/sizing claims need one computed-style pin test per silhouette-critical element:** every stage passed a 128px card because all reasoning was source-level math, never rendered-CSS verification — add `getBaseRuleStyle`-style assertions when a design value is part of user-visible intent.
- **Inline-edit deviation protocol exercised:** after 4 consecutive empty Task results across cavecrew-builder/general/coder on a 2-line fix, orchestrator performed the edit inline via serena tools with grep verification, delegated gate-running separately (documented deviation per the empty-results protocol above).
- **Past-active event filter pattern (2026-08-27):** When computing "visible events for dropdown" vs "active event for auto-select," separate concerns — filter list excludes past dates for UX, but `activeEvent` memo must scan ALL events so a past-but-still-active event prefills correctly. Filtering at the data layer ≠ filtering at the display layer.
- **selectorEvents append pattern (2026-08-27):** When a page filters events for dropdown display but needs to render a pre-selected value excluded by the filter, append the active event to the options list via `useMemo` to avoid blank display in the MUI Select `renderValue`.
- **Stale-id reset must check full event list (2026-08-27):** `selectedEventId` reset effect must check against the unfiltered `events` list (not the dropdown-filtered `activeEvents`) so past-active selections don't get falsely cleared by date-based filtering.
- **General-mode rendering ≠ hook flag (2026-08-27):** `isGeneralMode` in the hook only controls data-fetch mode; the PAGE must independently render general-mode content. If a page never renders general-mode data despite computing it, `isGeneralMode` is dead output — document intent to avoid drift.
- **`x === maybeNull?.id` is a null==null trap (2026-08-27):** the comparison is true when both sides are null — safe only if a sibling guard (like `isActiveEventPast`) forces it false. Bundle display decisions into ONE derived hook boolean (e.g. `showPassedEventBanner`) instead of splitting event-state and viewing-state across hook + JSX.
- **Two info banners are mutually exclusive iff their preconditions are disjoint (2026-08-27):** "No Active Event" requires `!hasActiveEvent`; passed-event banner requires `activeEvent` exists (so `hasActiveEvent=true`) — verify via disjoint preconditions, never by eyeballing JSX order.
- **Date-less events must not auto-label as past (2026-08-27):** an `isActive:true` event with blank `startDate` is "unscheduled", not "past" — gate past-event detection on `Boolean(startDate)` before trusting absence from the today/future filter (that filter silently drops date-less docs).
- **Route-driven dialogs stay mounted through the close fade (2026-08-28):** parent navigates on close → props tear down while MUI exit animation (~225ms) still renders the dialog. Any prop-derived UI (mode, title, subtitle) must tolerate mid-fade prop nulling — pin mode state on `open`, and guard interpolations (`isEditMode && staff`), or users see "Create New User" / "undefined undefined" flashes.
- **Pin the DATA, not just the mode flag (2026-08-28):** the CreateStaffDialog subtitle/flash bug survived two "fixes" (`isEditMode` pin + `isEditMode && staff` guard) because the FORM reset + every live `staff` read in render still reacted to mid-fade prop nulling. Root fix: snapshot the whole object into state (`editStaff`) on open and derive ALL edit-mode UI off the snapshot; also delete the `setForm(INITIAL_FORM)` in `handleClose` (open-effect re-inits — resetting on close is what PAINTS the empty form during fade). A pinned boolean is fragile; a pinned object is conclusive.
- **Scan the ENTIRE JSX for the prop before declaring a flash fixed (2026-08-28):** after switching title+subtitle to `editStaff`, the delete-confirmation line still read `staff?.firstName` — same class of bug, different line. Lint an extra check into the fix pass: `rg 'staff' <dialog>` and confirm only the open-effect + submit use the raw prop.
- **A passive-effect snapshot LOSES the synchronous first render (2026-08-28):** moving mode detection to `Boolean(editStaff)` broke the Save→Create button — effects run post-paint, so with an async `staff` prop the first renders (and any frame before the effect fires) showed Create mode. Fix: mode must derive synchronously from the prop (`isEditMode = Boolean(editStaff || staff)`) for correctness, while the snapshot only adds fade-stability. Rule: mode-flags that must be correct on FIRST PAINT come from props in render; snapshots only prevent post-close regression, never gate the initial state.
- **Verify a "flash fix" didn't invert into a persistent wrong-state (2026-08-28):** the CreateStaffDialog title/subtitle got fixed, but the button regressed to "Create" because the whole mode-tree depended on the snapshot completing. After any snapshot refactor, walk the button/action labels too — they're part of the same derived mode UI, not separate from it.
- **When a bug report persists across fixes, RE-CHECK which dialog/page the user is actually on (2026-08-28):** "button shows Create in edit modal" reported on `/venues/:id` — that URL maps to VenuesPage's **CreateVenueDialog**, NOT the staff dialog I'd been fixing. The venue dialog's submit button was hardcoded `'Create'` (title said "Edit Venue" but button ignored edit mode) — a latent pre-existing bug outside the staff scope. Don't assume the first match; verify the route → page → dialog chain before re-fixing the same-looking thing.
- **Hardcoded submit-button label is a silent edit-mode breaker (2026-08-28):** CreateVenueDialog computed `isEditMode` correctly for title/actions but the submit Button was `isSubmitting ? 'Saving...' : 'Create'` — forgot the mode branch entirely. Any create/edit dialog's primary button must be `isSubmitting ? 'Saving...' : (isEditMode ? 'Save' : 'Create')`; grep for `: 'Create'}` in dialog components as a cheap audit.
- **`isMobile ? LIFT : 0` beats literal `{xs: LIFT, md: 0}` when a hook carries the breakpoint (2026-08-28):** events snackbar wanted mobile-up/desktop-down lift. The literal responsive object looks cleaner but leaves the `isMobile`/`useMediaQuery` const unused → eslint `no-unused-vars --max-warnings 0` fails. Either drop the hook and use the literal, or keep the hook and branch on it — don't ship both (dead code) or neither (lint fail). Prefer the hook-branch since `isMobile` is often needed elsewhere on the page.
- **Mobile snackbar above bottom-nav = `mb: MOBILE_NAV_LIFT` on the Snackbar (2026-08-28):** MUI Snackbar anchored bottom-center docks flush to the viewport edge, under the fixed 64px+ bottom nav. The app's standard fix: `sx={{ mb: MOBILE_NAV_LIFT }}` (from `@utils/layout/constants`, `max(80px, calc(64px + safe-area))`) lifts it clear of the nav. Modernize the toast via rounded corners + a `theme.palette.<severity>.main`-hex-tinted glow (`0 8px 24px ${color}55`), avoiding an `alpha()` import.
- **Push a lone action button right when its sibling filter is conditionally hidden (2026-08-28):** Reservations header row = `[EventSelector?] [Add]`; hiding the selector on mobile left the Add icon orphaned at the far left. Fix: parent `justifyContent: {xs:'flex-end', sm:'initial'}` (flex-end is a no-op when the selector's `flex:1` already fills) + gate the button's label/icon/padding on `showEventFilter` (`display: {xs: showEventFilter ? 'none' : 'inline-flex', md:'inline-flex'}`) so the full labeled button appears only when lonely. Pattern: use the SAME boolean that hides the sibling to also expand the button — never leave a stripped button floating left after its companion disappears.
- **Pinning a prop-derived value in state trades one visible flash for a sub-frame one (2026-08-28):** passive effects flush post-paint — the first frame after `open` shows stale pinned state. Acceptable (imperceptible, consistent with the form-reset-effect lag); lazy `useState(fn)` init mitigates the mount case only. Tests cannot catch it (`act()` flushes effects synchronously).
- **Verify pinned-mode re-pin on BOTH transition directions (2026-08-28):** when pinning a mode to survive close, `open` MUST be in the effect deps and the effect must re-pin on every open — otherwise a naive "sticky mode" guard turns into a stuck-edit-mode bug (regression test asserts re-open in add mode resets to create).

### 2026-08-29 — form gating + MUI header polish

- **MUI Typography `color` dotted-palette rejection (2026-08-29):** `color` prop rejects dotted palette paths (`text.disabled`, `theme.palette.text.disabled`) at typecheck; it accepts single tokens or sx. For dotted paths use `sx={{color: 'text.disabled'}}`. Helper gray standard: `<Typography variant='body2' sx={{mt:'5px', color:'text.disabled'}}>`.
- **MUI `sx={{objName, ...}}` object-shorthand silently kills the style object (2026-08-29):** `<TableCell sx={{headerCellSx, textAlign:'center'}}>` renders `headerCellSx` as a non-CSS key → its declarations (weight/color/size/letterSpacing/uppercase) silently vanish. MUST spread `{...headerCellSx, ...}`. A bare-`sx={{name,` is a guaranteed dead-style bug; grep it to audit.
- **Center EVERY cell in a MUI table column — header AND body (2026-08-29):** StaffTable "Venue": body cell already centered but header omitted `textAlign` → header left-aligned among centered siblings. Diff header vs body of THAT column (plus sibling pattern) when one column looks off-center.
- **A hex that EQUALS a token today is still a token violation tomorrow (2026-08-29):** login alert styled with `#F9F9F9`/`#F87171`/`rgba(239,68,68,…)` — every value matched a real theme token but was re-echoed as a literal; theme.ts drift would silently desync the alert. Reference `text.primary`/`error.light`/`t.palette.error.main` in a theme-callback sx; only translucent tints (rgba backgrounds/borders) may stay literal.
- **Red tint on `#12161F` needs ≥0.45 alpha to read as a border (2026-08-29):** 0.30 ≈ 1.4:1 (invisible), 0.08–0.14 is for backgrounds only. EventCard:105 uses 0.45 for error borders on dark.
- **Computed-radius style assertions need the app's ThemeProvider in render (2026-08-29):** `borderRadius: 2` resolves to `16px` only under the real theme (`shape.borderRadius: 8`); default RTL render gives 4px/other. Wrap render in ThemeProvider (matches EventCard/EventsPage test precedent) when pinning radius/sizing.

### 2026-09-02 — dialog slotProps stability, tsconfig variant sweep, merge-site spread order

- **MUI `Button` `startIcon` slot breaks centering for icon-only-on-mobile buttons (2026-09-03):** the `startIcon` slot adds a `.MuiButton-startIcon` left-indent offset, so when the text label is `display:none` (responsive icon-only), the lone icon renders RIGHT of true center. Fix: drop `startIcon`, render the icon as a direct child; MUI's default `justify-content:center` then centers it. Add `gap:{sm:1}` for desktop icon+label spacing. For a11y, add `aria-label` since the hidden label isn't in the accessible-name tree for an icon-only button.
- **Dashboard visibility gates are per-subtree, not global — header-row needs its own !isLoading gate (title/subtitle/desktop feed heading), the grid needs its own for the mobile feed heading; update .serena/memories/tabletune/dashboard/state.md + docs/pages/dashboard.md when a visibility gate changes.**
- **In flexWrap:'nowrap' Grid cell pairs (e.g. DatePicker/TimePicker row), shrink font-size on the field that overflows only** — same-row partner keeps its size; note the intentional asymmetry in a comment or reviewers flag it as a bug.

---

### 2026-09-06 — coverage/parity/height-estimation

- **Fixed-size icon containers absorb font-size shrink (2026-09-06):** an icon 36→28px inside a 64→48px box saves ZERO layout height — estimate height savings from the CONTAINER delta only, never from the icon font-size delta.

---

### 2026-09-12 — MUI grid ratio sizing, CSS cascade scrollbars, jsdom layout limits, responsive-token removal, dialog scroll modal

- **MUI Grid v2 `columns`/`size` are ratio-based, not absolute (2026-09-12):** `size:12` inside a `columns:1` grid = 1200% width. Omit `columns` (default 12) and use `size` parts of 12, or pair matching values (RoleFormDialog grid fix).
- **CSS cascade silently forces `overflow-x:auto` (2026-09-12):** `overflow-y:auto` without explicit `overflow-x` computes `overflow-x` to `auto` — pair `overflowX:'hidden'` on scroll regions to prevent unwanted horizontal scrollbars.
- **jsdom computes no CSS layout (2026-09-12):** grid/flex sizing bugs pass structural test assertions — assert injected Emotion rule text (CSS vars) or fall back to visual regression for layout-critical tokens.
- **Token removal over default restatement (2026-09-12):** deleting an overridden breakpoint token (e.g. `sm:'initial'`) re-inherits the MUI component default — a zero-drift fix vs re-asserting the default value.
- **Fullscreen-style fixed-footer scroll modal works without `fullScreen` (2026-09-12):** paper flex column + form `flex:1 1 auto; minHeight:0` + content `flex:1; minHeight:0; overflowY:auto` + actions `flexShrink:0` pins header/footer and scrolls content inside MUI's `scroll='paper'` height cap.

### 2026-09-13 — role-dialog footer harmonization, system-type guards, sibling layout over event-hacks

- **Copying a sibling footer's markup isn't enough — copy its label lengths too (2026-09-13):** flex equal-thirds at xs makes long labels wrap because MUI Button has no `white-space: nowrap` — the "Reset to Default" mobile-wrap that forced the rename to "Reset" in `RoleFormDialog`.
- **Sibling layout can replace stopPropagation (2026-09-13):** placing the master checkbox OUTSIDE the collapse-trigger button (sibling in the group-card header) satisfies "checkbox ≠ collapse toggle" with zero event-hacks — validate functional intent + its test, not the literal call.
- **"Byte-level match" claims overstate (2026-09-13):** pattern-identical footers still vary padding tokens per-dialog (`px {xs: 2, sm: 3}` in `RoleFormDialog` vs 1.5 in `EventFormDialog`) — verify pattern + sizing guarantees, not byte equality.

### 2026-09-14 — Staff dialog destructive-action layout (flex auto-margin)

- **`mr: 'auto'` on first child of `width: 100%` flex group pins destructive action far-left while siblings stay right (2026-09-14):** positive auto margin consumes free space before justifyContent applies, so `flex-end` coexists with it — canonical MUI way to split Delete from Cancel/Save on mobile (CreateStaffDialog L519/L538).
- **`{xs: v1, md: v2}` responsive sx silently applies v1 across the whole sm range (600–899px) (2026-09-14):** the mobile Delete pinned-left styling also lands at sm widths where the mobile button is visible — verify the intermediate range matches intent, not just xs; here it fixed the same mis-tap risk, but can be an unintended layout regression otherwise.

### 2026-09-14 — Dashboard floor preview full-label fix (ellipsis vs nowrap)

- **`textOverflow: 'ellipsis'` on a constrained-width map label degrades short fixed-format labels ("T32") to "T..." on mobile scale (2026-09-14):** EventFloorPreview table labels rendered via `overflow: hidden` + `text-overflow: ellipsis` truncated when the scaled table shape was narrower than the label; fix = `whiteSpace: 'nowrap'` with no overflow rule — full label always renders, symmetric spill outside tiny shapes is clipped by the map frame's own `overflow: hidden`.
- **Negative style pins (`text-overflow ≠ ellipsis`) only guard the element's own emotion rule (2026-09-14):** reintroducing the clipping trio on a PARENT (shape Box) or global rule escapes the pin test entirely — pair negative asserts with a positive `white-space: nowrap` assert (the real guard) and scoped comment.

### 2026-09-16 — Selecting a MUI icon by class selector breaks when a close-X is inserted earlier in the DOM

| Field | Value |
|-------|-------|
| **Category** | testing |
| **Issue** | A dialog title-bar close-X IconButton was inserted into dialogs; a test helper that picked the first `.MuiSvgIcon-root` inside the dialog (`openColorPicker()`) silently started targeting the new X instead of the color swatch. |
| **Fix** | Target the icon via its auto-generated test id: MUI's createSvgIcon sets `data-testid="<IconName>"` in dev/test builds (e.g. `data-testid="ColorizeIcon"`), so the selector became `[data-testid="ColorizeIcon"]` — unambiguous even when a new icon renders earlier in the DOM. |
| **Prevention** | When writing a test selector for a single MUI icon, prefer its data-testid (`getByTestId('ColorizeIcon')` / querySelector on it) over generic classes like `.MuiSvgIcon-root` — a first-match class selector breaks the moment any icon is inserted earlier in the DOM. |
| **Files** | `src/modules/floors/components/__tests__/CreateFloorMapDialog.test.tsx` |

### 2026-09-29 — Roles/Permissions Phase-2 finish (rules can() write gates, app permission gates)

- **Rules-language limits (no bitwise, no `if`, no path literals in `let`) force non-obvious encodings — write them into the rules file header (2026-09-29):** `can(resource, action)` uses modulo bit-testing (`mask % (action * 2) >= action`) because rules have no bitwise operators; `exists()` MUST precede `get()` or a missing doc is a whole-rule evaluation error; bare action identifiers silently deny (null value) so all call sites use numeric literals; raw inequality `null != null` is false so org-guards need explicit `getUserOrgId() != null`. Next refactor must not "clean these up" into compile-time-accepted, runtime-denying forms.

### 2026-10-01 — ReactQueryDevtools hidden on mobile + prod

- **MUI `useMediaQuery` with a raw string query needs NO ThemeProvider (2026-10-01):** verified in `@mui/system`: only *function* queries call `queryInput(theme)`; string queries are used verbatim. This is the safe pattern for providers mounted ABOVE `ThemeProvider` (QueryProvider), where `theme` is null — a semantic `theme.breakpoints.up('sm')` query would crash there.

### 2026-11-21 — Analytics & Reports pipeline (reviewer/auditor/validator/designer)

- **Make a shared chart's unit label a per-chart prop (2026-11-21):** a presentational component hardcoding "Reservations" while one datum counts distinct guests propagates the wrong unit into axis, aria-label, tests and spec — parameterize the unit and pin it with a regression test.

### 2026-11-21 — Analytics chart title/layout change

- **Numeric-height MUI X charts are safe inside a `height:100%` flex-column card (2026-11-21):** MUI X needs a numeric height (fixed height prop or fixed-pixel wrapper); that fixed box cannot be "fought" by a percentage-height parent, so let the flex column own equal-height/centering geometry rather than trying to stretch the chart — the chart's height stays deterministic.

### 2026-11-22 — trend label fix + Users investigation

- **getComputedStyle width stubs must track the media-query viewport helper (2026-11-22):** a fixed stub width makes every "responsive" chart case render at one width — pin the stub to the same viewport value the matchMedia helper returns so sizing assertions aren't false confidence.
- **MUI X partial margins merge, they don't replace (2026-11-22):** `defaultizeMargin` merges `{right: 48}` with `DEFAULT_MARGINS` so top/bottom/left insets survive; the point-scale edge label gets `2 * rightMargin` width — assert the merged inset, not just the supplied key.
- **A `tickLabelInterval` callback disables MUI X overlap filtering (2026-11-22):** first/last label preservation becomes the caller's job (incl. a single-day divide-by-zero guard) — stride-only checks silently drop edge labels.
- **Chart label/data contract must be checked on rename (2026-11-22):** relabeling "Bookings by X" → "Users" without changing its activity-derived source shows only entities with matching activity, not a roster — verify the title promises only what the data delivers.

### 2026-11-22 — roster-based Users chart

- **Prove a roster-sourced chart with full-object equality (2026-11-22):** when rows flip from activity-derived to roster-derived, assert the entire row set including `count: 0` roster rows and non-roster `Unknown` buckets — line coverage alone cannot catch a silent revert to activity-only sourcing.

### 2026-11-22 — integer Users-chart ticks

- **`tickMinStep` caps tick count, it does not just set step size (2026-11-22):** MUI X computes `maxTicks = floor(range / step)`, so the prop guarantees integer labels ONLY when the value domain is integer-valued and the computed step is ≥1 — verify the data mapper's domain, not just the prop's presence.
- **Real-MUI-X chart tests need only three shims (2026-11-22):** happy-dom/jsdom runs require just `getBBox`/`getComputedStyle`/`ResizeObserver` stubs, and asserting tick-label text from `.MuiChartsAxis-tickLabel` catches fractional-axis regressions that mocked charts hide.
- **A zero-count roster yields a safe degenerate axis domain (2026-11-22):** all-zero counts give MUI X a `[0,0]` domain, which it renders as a single `0` tick — a zero-reservation window does not break the numeric axis.

### 2026-11-22 — Analytics venue filter + style parity

- **Reuse an existing page's filter `sx` verbatim for cross-page style parity (2026-11-22):** copying its heights/radius/tokens unchanged is the cheapest reliable way to satisfy style-parity acceptance criteria — don't re-derive the values.
- **Native MUI `Select` needs real `<option>` children (2026-11-22):** with `native: true` use `<option>` elements; `<MenuItem component='option'>` breaks native option behavior — match the component's existing native selects instead of inventing a variant.

### 2026-11-26 — Account settings inline redesign

- **Account-scoped sx exports let a redesigned surface borrow dialog geometry without editing shared settings styles or importing cross-module UI (2026-11-26):** `src/modules/settings/styles/Settings.styles.ts` adds `accountActionBarSx`/`accountActionButtonSx`/`accountOverviewRowSx` after L102; shared exports byte-identical.
- **CSS min-height/flex-direction assertions prove touch targets and inline layout but NOT absence of horizontal scroll — state the missing real-browser viewport proof explicitly (2026-11-26):** 44px/inline CSS assertions landed with no browser runner; do not imply full viewport verification.

### 2026-11-26 — Settings Security/General styling rollout

- **Removing a custom JS media query shifts responsive proof to emitted `.MuiGrid-grid-*` class counts (2026-11-26):** assert the counts under BOTH matchMedia stub states so the retained nav-only `useMediaQuery` is proven independent (a fixed-boolean stub cannot distinguish grid from nav), and re-derive expected counts for a retained `fullWidth` slot from a sibling `size` change without editing that branch.
- **Verify semantic breakpoints against the actual theme and MUI Grid class generator before trusting docs that quote pixel cutovers (2026-11-26):** semantic `sm`/`md` removes custom-breakpoint drift; a doc's 600/900px claim can disagree with the theme, so pin the emitted classes rather than the pixel prose.

### 2026-11-27 — reviewer/validator lessons

- **Naive source-path checkers flag glob tokens as missing paths (2026-11-27):** filter globs before treating results as drift.

### 2026-11-29 — Status-card → listing spacing

- **Before flagging a removed optional styling prop as a regression, verify the shared component's default-prop/fallback branch actually supplies the intended value when the prop is absent** — `PageScrollArea` merges `...(containerSx ? [containerSx] : [])`, so omitting it cleanly falls back to the default Container sx.
- **When reducing whitespace by deleting a container's `pt`, confirm the upstream element's own `mb`/`pb` still yields a standard spacing token at every breakpoint, including the conditional banner-with-results case** — `StatCards` `mb: {xs: 1.5, md: 2.5}` + `PageHeader` `pb: 1` leave ~20px xs / ~28px md.

### 2026-11-29 — Clear-search reviewer/validator lessons

- **Prove a shared UI adornment helper in two layers — its own strict-predicate/native-semantics/responsive-CSS boundary, then each field boundary via the owning callbacks (2026-11-29):** helper-level tests alone don't prove a consumer wired visibility and clicks correctly.

### 2026-11-29 — Reservations pagination reviewer/tester/validator lessons

- **Duplicate desktop and mobile-sheet filter mounts must each call the page-reset wrapper (2026-11-29):** a single wired mount passes most happy-path tests.
- **Verify responsive `sx` slot-selector contracts at the emitted CSS level, not via Pagination prop presence (2026-11-29):** a prop-existence assertion cannot prove `& .MuiPagination-*` rules landed.

### 2026-11-29 — Tables/headers UI change reviewer/validator lessons

- **Spy on `fitToScreen` at the hook boundary to pin header-control behavior (2026-11-29):** DOM can assert exactly one accessible button without reaching into Konva internals.
