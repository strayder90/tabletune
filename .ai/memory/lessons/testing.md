# Lessons: Testing

> Mocks, fixtures, assertions, test environment limits. Search this file by keyword; don't read it whole. Index: `.ai/memory/lessons-learned.md`.

### 2026-09-21 — `vi.clearAllMocks()` does NOT reset implementations; a rejected mock leaks into later tests and poisons seeding tests

| Field          | Value |
|----------------|-------|
| **Category**   | testing |
| **Issue**      | In `src/services/__tests__/roles.test.ts`, a "throws FirestoreServiceError" test set `updateDocMock.mockRejectedValue({code:'firestore/not-found'})`. `beforeEach(() => vi.clearAllMocks())` clears call records but keeps implementations, so the rejection leaked into the `ensureOrgDefaultRoles` seeding tests — their legacy-upgrade path also calls `updateDoc` (manager doc exists with `capabilities === undefined`), which then rejected with "Document not found" and failed seeding. |
| **Fix**        | Switched the service test `beforeEach` to `vi.resetAllMocks()` so every test starts with fresh no-op implementations and sets exactly what it needs. |
| **Prevention** | When a test file sets `mockRejectedValue`/`mockResolvedValue` per test, use `resetAllMocks()` (resets implementations) or explicitly re-implement every mock each test — never rely on `clearAllMocks()` + test-ordering to isolate. Failures that look like the implementation is broken but only occur later in the file are the classic leak signature. |
| **Files**      | `src/services/__tests__/roles.test.ts` |

### 2026-09-20 — Rules emulator "evaluation error" on cross-doc get/exists is deny-safe; and don't let earlier tests delete shared fixtures

| Field          | Value |
|----------------|-------|
| **Category**   | testing |
| **Issue**      | While adding `scripts/rules-tests/roles-rules.test.mjs`, three expected-ALLOWED assertions failed with `evaluation error at L163:24 for 'update'`. Root causes were TWO separate things: (1) the test suite had **deleted the very role docs it later assigned** — section "delete" tests removed `roles/org-a:manager` + `roles/org-a:bouncer` before the roleId-assignment section referenced them, so the lookup hit a missing doc and denied; (2) in the rules emulator, `exists()`/`get()` on a missing doc — or on a doc whose own read rule denies the caller — surfaces as an **"evaluation error"** (deny-safe) instead of a clean `false`/`null`. The production engine evaluates cross-doc `get()/exists()` without consulting the target's read rules and returns `null` for missing docs, so it DENIES identically — the "error" is noise, not a security or correctness bug. |
| **Fix**        | Re-seeded the default + custom role docs (security-disabled context) immediately before the assignment section; removed a temporary probe (`scripts/rules-tests/probe-roleid.mjs`) that isolated the behavior across rule variants (colon vs no-colon ids, scalar vs map-param `$()` substitution, `.data.get()` null-safety). Verified colon ids (`org-a:manager`) work: own-org → ALLOWED, cross-org → DENIED, dangling → DENIED. Full `npm run test:rules` (users + roles suites) green. |
| **Prevention** | For any rules test that expects an operation to be ALLOWED and gets denied: FIRST check whether an earlier test in the same emulator run mutated/deleted the referenced document (order-dependent fixtures). "Evaluation error" in emulator output does not mean the rule is broken — build a small allow/deny matrix probe around the exact lookups (existing own-org / existing cross-org / missing) and assert the VERDICTS, not the error text. Remember `get()/exists()` cross-doc reads are exempt from rules authz in production; never gate a check on the presence of a "clean" false. |
| **Files**      | `scripts/rules-tests/roles-rules.test.mjs`, `.config/firebase/firestore.rules` (unchanged — rules were correct), `package.json` |

### 2026-06-11 — Extract duplicate test helpers to shared file

| Field          | Value                                                                                                                                                                                                                                 |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | testing                                                                                                                                                                                                                               |
| **Issue**      | `tables.hooks.test.ts` and `floorMaps.hooks.test.ts` both contained identical copies of `createTestQueryClient()`, `createWrapper()`, and `createTestContext()`. This violates DRY — when one needs to change, both must be updated.  |
| **Fix**        | Extracted the three functions to `src/hooks/__tests__/testUtils.ts`. Both test files now import from there.                                                                                                                           |
| **Prevention** | Before adding any helper function to a test file, check if a similar function already exists elsewhere. If the same pattern appears in 2+ files, extract to a shared `__tests__/testUtils.ts` in the nearest common parent directory. |
| **Files**      | `src/hooks/__tests__/testUtils.ts` (created), `src/hooks/__tests__/tables.hooks.test.ts`, `src/hooks/__tests__/floorMaps.hooks.test.ts`                                                                                               |

### 2026-06-13 — Use `React.createElement` for custom test elements

| Field          | Value                                                                                                                                                                                                                                                                                                                                                    |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | typescript                                                                                                                                                                                                                                                                                                                                               |
| **Issue**      | Konva test mocks use lowercase JSX elements (`<group>`, `<circle>`, `<rect>`, `<text>`, `<stage>`, `<layer>`, `<shape>`) to create DOM elements that can be queried via `document.querySelector('group')`. TypeScript rejects these with `TS2339: Property 'X' does not exist on type 'JSX.IntrinsicElements'` because these aren't valid HTML elements. |
| **Fix**        | Replace JSX with `React.createElement('tag', props, children)` inside the mock functions. `React.createElement` accepts any string as the tag name without TypeScript validation, producing the same DOM elements at runtime.                                                                                                                            |
| **Prevention** | When writing a react-konva test mock that renders a DOM element for querySelector, use `React.createElement('tag', props)` instead of JSX `<tag .../>`. Never declare custom JSX intrinsic elements — it's fragile across React versions.                                                                                                                |
| **Files**      | `TableShape.test.tsx`, `FloorCanvas.test.tsx`, `TableLayer.test.tsx`                                                                                                                                                                                                                                                                                     |

### 2026-06-13 — Use `Parameters<typeof hook>[N]` for test parameter types

| Field          | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | typescript                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Issue**      | Tests for `useAutoCreateFloorMap` defined a local `QueryResultShape` interface to type the hook's parameter, with `data: {id?: string; name?: string; gridStep?: number} \| null \| undefined`. This didn't match the hook's actual parameter type `Pick<UseQueryResult<FloorMap \| null, FirestoreServiceError>, 'data' \| 'isLoading' \| 'isError'>` because `FloorMap` has many required fields. Result: `TS2345: Argument type is not assignable to parameter type`. |
| **Fix**        | Removed the local interface and used `Parameters<typeof useAutoCreateFloorMap>[1]` as the return type of the test helper function, with an `as` cast: `return {...} as Parameters<typeof useAutoCreateFloorMap>[1]`. This derives the type directly from the hook function signature, always staying in sync.                                                                                                                                                            |
| **Prevention** | Never re-define a function's parameter type in tests. Use TypeScript's `Parameters<typeof fn>[index]` utility type to derive the exact type from the implementation. This eliminates manual type alignment.                                                                                                                                                                                                                                                              |
| **Files**      | `useAutoCreateFloorMap.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                         |

### 2026-07-02 — `as const` on union-typed test mock fields

| Field          | Value                                                                                                                                                                                                                                                                                                                          |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | testing                                                                                                                                                                                                                                                                                                                        |
| **Issue**      | Test mocks for `Event` had `status: 'confirmed'` inferred as `string`, but `Event.status` expects `EventStatus` union (`'draft' \| 'confirmed' \| 'completed' \| 'cancelled'`). TypeScript rejected: `Type 'string' is not assignable to type 'EventStatus'`. Same issue in `eventMapper.test.ts` for `mockFormValues.status`. |
| **Fix**        | Added `as const` to all literal union values in mock data: `status: 'confirmed' as const`. Also added missing fields (`status`, `category`) to `baseFormValues` in `useEventsCrud.test.tsx` to match the Zod schema.                                                                                                           |
| **Prevention** | When mocking data with union-typed enum fields, always suffix with `as const`. After changing any union type in Firestore types or Zod schemas, grep all test files for the old union values to find mocks that need updating. Check that mock form values include ALL required form schema fields.                            |
| **Files**      | `src/modules/events/__tests__/hooks/useEventsCrud.test.tsx`, `src/modules/events/__tests__/eventMapper.test.ts`                                                                                                                                                                                                                |

### 2026-07-05 — `data-testid` on MUI TextField targets container, not input

| Field          | Value                                                                                                                                                                                                                                                                                                                                                     |
|----------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | testing                                                                                                                                                                                                                                                                                                                                                   |
| **Issue**      | Added `data-testid='search-mobile'` directly on `<TextField>` prop. MUI spreads `data-testid` to the root container `<div>`, not the `<input>` element. `fireEvent.change(container, ...)` threw "The given element does not have a value setter". `getByRole('textbox')` also failed because MUI's parent `aria-hidden` blocks implicit role resolution. |
| **Fix**        | Used `screen.getByTestId('search-mobile').querySelector('input')!` to drill to the actual `<input>` element for `fireEvent.change`. Existence checks (`toBeInTheDocument`) still work on the container div.                                                                                                                                               |
| **Prevention** | When using `fireEvent.change` with MUI TextField, always use `.querySelector('input')!` on the test-id container. For pure existence checks, `getByTestId` on the TextField is fine. Never use `within().getByRole('textbox')` — MUI's `aria-hidden` on parent containers blocks it.                                                                      |
| **Files**      | `src/modules/tables/pages/__tests__/TablesPage.test.tsx`                                                                                                                                                                                                                                                                                                  |

### 2026-07-05 — Desktop + mobile search need distinct test IDs

| Field          | Value                                                                                                                                                                                                         |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | testing                                                                                                                                                                                                       |
| **Issue**      | Adding both a mobile and desktop search TextField on TablesPage created two elements with the same placeholder text. `screen.getByPlaceholderText('Search events...')` threw "Found multiple elements" error. |
| **Fix**        | Assigned `data-testid='search-mobile'` to mobile search and `data-testid='search-desktop'` to desktop search. Tests now use `getByTestId` to target the correct one.                                          |
| **Prevention** | Whenever rendering two variants of the same component (mobile/desktop), give each a unique `data-testid`. Never reuse `getByPlaceholderText` when multiple elements share the same placeholder.               |
| **Files**      | `src/modules/tables/pages/TablesPage.tsx`, `src/modules/tables/pages/__tests__/TablesPage.test.tsx`                                                                                                           |

### 2026-08-09 — Dual responsive instances: display:none copies stay in DOM

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | testing                                                                                                                                                                                                                                                                                                                                      |
| **Issue**      | The dashboard feed heading has TWO DOM instances (desktop in header row, mobile grid copy) toggled by `display`. Unscoped `getByText('Live Operations Feed')` throws "Found multiple elements" when both render; CSS Grid auto-placement SKIPS the display:none item (no box → no cell), which is the safety property making the pattern work. |
| **Fix**        | Tests use `getAllByText(...).toHaveLength(2)` when active, `queryByText(...).not.toBeInTheDocument()` when hidden, `within(headerRow)`/`within(mobileFeedWrapper)` scoping, `compareDocumentPosition` for order. Grid assertions: `grid.children` length 5 (display:none child still counts), grid-column null on the hidden copy.             |
| **Prevention** | When introducing dual responsive instances: (1) document that the hidden copy stays in DOM and is skipped by grid auto-placement, (2) enumerate every text query on the duplicated text → getAllByText/scoped/queryByText, (3) assert the display flip per breakpoint via getMediaRuleStyle.                                                   |
| **Files**      | `src/modules/dashboard/pages/Dashboard.tsx`, `src/modules/dashboard/__tests__/pages/Dashboard.test.tsx`                                                                                                                                                                                                                                       |

### 2026-08-09 — Page-level getByRole('separator') collides with multiple Dividers

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | testing                                                                                                                                                                                                                                                                                                                                      |
| **Issue**      | Adding a MUI `<Divider>` to RecentActivityCard broke page-level `getByRole('separator')` queries — Floor Preview also renders a Divider. MUI v9 horizontal Divider renders `<hr>` with implicit ARIA separator role, so multiple separators exist in the page DOM.                                                                             |
| **Fix**        | Scope page-level separator assertions with `within(cardTestId).getByRole('separator')`; standalone card tests can use screen-level (exactly one Divider). Pinned token via `getBaseRuleStyle(separator, 'border-bottom-color')` = '#313949' and `margin-bottom` = '16px' (`mb: 2`, changed from 12px in the PAGE_SIZE-6 alignment fix) — do NOT assert border-bottom-width (MUI root rule uses `thin` keyword). |
| **Prevention** | Any component that renders a MUI Divider must scope separator queries in page tests. When asserting Divider styling, pin color + margin only — the border-width keyword is a MUI internal.                                                                                                                                                    |
| **Files**      | `src/modules/dashboard/components/RecentActivityCard.tsx`, `src/modules/dashboard/__tests__/components/RecentActivityCard.test.tsx`, `src/modules/dashboard/__tests__/pages/Dashboard.test.tsx`                                                                                                                                               |

### 2026-08-09 — Re-derive pagination test numbers from ceil/slice, never port old counts

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | testing                                                                                                                                                                                                                                                                                                                                      |
| **Issue**      | When `PAGE_SIZE` changed 7→6, porting old boundary counts would have produced wrong expectations (8 items → "2 pages, page 2 holds item 7" is stale; the 6-item-hide test would fail because 6 items now = exactly 1 page boundary vs 7 previously = 2 pages).                                                                                |
| **Fix**        | Re-derived every number from `ceil(n/PAGE_SIZE)` and `slice((p-1)*PAGE_SIZE, p*PAGE_SIZE)`: 6→1 page/hide, 7→2 pages (page 2 = item 6), 12→2 full pages (6/6), 20→4 pages (6/6/6/2). Added a boundary test at exactly 2×PAGE_SIZE (full page 2, pins off-by-one leak/drop).                                                                   |
| **Prevention** | Whenever a pagination constant changes: recompute boundary fixtures from the formulas (never adjust old numbers by hand), and keep a test at exactly N and 2N items. Boundary-value tests on slice math belong in the component's own suite.                                                                                                     |
| **Files**      | `src/modules/dashboard/__tests__/components/RecentActivityCard.test.tsx`                                                                                                                                                                                                                                                                     |

### 2026-08-14 — Value-format-identical flips need discriminating fixtures

| Field | Value |
|-------|-------|
| **Category** | testing |
| **Issue** | Remaining→booked flip left many strings identical ('1 / 2' with 1 reserved), so stale expectations passed green. Only fixtures where the formulas disagree prove the inversion. |
| **Fix** | Added discriminating cases: 1 reserved + 1 occupied → '2 / 2' (old formula: '0 / 2'); occupied-only → '1 / 1' (old: '0 / 1'). Also leveraged `Record<LiveStatusRowId, RowConfig>` — keying the config off the union makes id-rename parity a compile-time guarantee. |
| **Prevention** | After any numerator-semantics flip, add at least one fixture where old and new formulas yield DIFFERENT strings; same-format value tests cannot catch the inversion. |
| **Files** | `src/modules/dashboard/__tests__/utils/dashboardOverview.test.ts` |

### 2026-08-14 — Flag pre-existing untested defensive guards in tester reports

| Field | Value |
|-------|-------|
| **Category** | testing |
| **Issue** | `ReservationDetailModal.tsx:96` (`if (!tableId) return;`) is unreachable in tests → 94.73% lines, not 100%. Validator initially chased it as a coverage regression until tester report explained it pre-dates the feature. |
| **Fix** | Tester/validator reports now explicitly call out pre-existing untested lines with "pre-existing, benign" so the coverage gate reads correctly. |
| **Prevention** | Coverage reports must separate pre-existing untested lines from feature-introduced gaps; a sub-100% line count on changed files is only a violation if the NEW diff introduced the uncovered lines. |

### 2026-08-14 — Close-on-success mutation: assert via selective onSuccess mock + last-render open state

| Field | Value |
|-------|-------|
| **Category** | testing |
| **Issue** | "Modal closes only on mutation success" is easy to over- or under-test. Call-count alone misses failure paths; asserting `open` after every mock call catches state-lag regressions. |
| **Fix** | Mock `mutate` that selectively invokes `onSuccess`; assert exact payload + last-render `open` prop (`open:false` on success, `open:true` when onSuccess omitted). |
| **Prevention** | For any close-on-success dialog action, test BOTH branches (with/without onSuccess) and assert the final rendered `open` state, not just mutate call counts. |

### 2026-08-15 — Absolute decorative chip must have sm release-values test-locked or xs rule wins at every width

| Field | Value |
|-------|-------|
| **Category** | styling |
| **Issue** | For the responsive dashboard-card chip, `position: {xs:'absolute', sm:'static'}` was implemented but the sm release values (`top:'auto'`, `right:'auto'`, `transform:'none'`) were not asserted until a reviewer flagged it: emotion's xs `(min-width:0px)` media rule applies at ALL widths, so dropping a sm override key silently leaves the chip floating at desktop — 20px displaced — with a fully green suite. |
| **Fix** | Tone-loop test now asserts BOTH breakpoints (0 AND 600) for chip width/height/position/top/right/transform and icon font-size, mirroring the existing value font-size both-end convention. |
| **Prevention** | Any responsive style that switches an element's positioning/layout mode at a breakpoint must pin the release values (`auto`/`none`/`static`) at the upper breakpoint in the same test — the xs base rule alone passes positive-only assertions. |

### 2026-08-16 — Wall-clock fixture dates rot test suites — derive from `Date.now()`

| Field          | Value                                                                                                                                                                                                                                                                                                                                                                                                         |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | testing                                                                                                                                                                                                                                                                                                                                                                                                       |
| **Issue**      | `TablesPage.test.tsx` `createMockEvent` hardcoded `startDate: '2026-08-15T20:00:00Z'`; TablesPage filters All Events to `datePart >= todayISO`. When the wall clock crossed 2026-08-16 the fixture became "past" → 11 content tests failed with empty state, and the suite had been green the day before. The failure was blamed on a style sweep before root-cause proved date drift (git blame + DOM dump). |
| **Fix**        | Factory derives `futureDate`/`nextDay` from `Date.now() + 86400000` (+2d for endDate), preserving the 20:00→next-day-03:00 shape. Explicit `'2026-09-15'` overrides noted as future-drift candidates.                                                                                                                                                                                                         |
| **Prevention** | Any fixture with a date that must be "now or future" derives from `Date.now()` at factory time — never a hardcoded ISO. When an "unrelated" sweep is blamed for failures, check wall-clock date boundaries before touching the sweep.                                                                                                                                                                         |

### 2026-08-29 — form gating + MUI header polish

- **`parseInt` on `type='number'` silently truncates decimals/exponents (2026-08-29):** `'24.5'`→24, `'1e3'`→1, both PASS schema post-coercion. Validate the RAW string (`/^\d+$/`) or `Number()` before the schema; don't trust parseInt to match user intent.
- **Porting the canned glow recipe keeps the canonical 0x55 alpha (2026-08-29):** `0 8px 24px ${color}55` is the repo toast language; using 0.20 renders visibly dimmer than the toast it's meant to match. Always port the 55 alpha (~0.33), never a re-derived lower value.
- **jsdom keeps 8-digit hex, not rgba — style-pin assertions must match (2026-08-29):** token-derived glow `${theme.palette.error.main}55` renders as `#EF444455` in jsdom (not parsed to rgba), so a `boxShadow contains 'rgba(239,68,68'` assertion fails. Pin the token-faithful hex form, or keep the rgba pin on the border (which is a literal translucent tint).
- **Hardcoded boolean UI gates rot into undefined-handler crashes (2026-08-30):** `const canDelete = true;` rendered the Delete button in every mode — clicking it called `onClick={onDelete}` with an undefined handler → TypeError. Gate render conditions on the ACTUAL props they consume (`Boolean(isEditMode && role?.type === 'custom' && onDelete)`), matching the component docstring's per-mode matrix. Catchable: the test contract (create = no Delete, system = no Delete, custom = Delete) was violated across two tests simultaneously — a hardcoded gate fails multiple mode assertions at once; grep `= true;` near conditional-render buttons.
- **Mode-matrix exhaustiveness is the verification tool for conditional layout routing (2026-08-30):** JSX routed through nested ternaries (e.g. `{isEditMode ? tagField : guestsCountField}`) must be validated by enumerating EVERY mode combination and confirming each field name mounts exactly once per path. A zero or dual mount on ANY path is a defect. The pre-swap ReservationFormDialog had 4 paths (create/edit × normal/wait-list) — three covered by existing `getByLabelText` throw-on-duplication, but edit+wait-list was unasserted. When the swap later became uniform (create == edit), collapse the ternaries and lock the invariant with an exactly-one-field regression test instead of brittle position asserts.
- **`getByLabelText` throwing on duplicates = a free layout invariant (2026-08-30):** a single-match `getByLabelText(/Guests Count/)` already guards "exactly one field" on a given render path — it throws on both absence and duplication. When refactoring/duplicating field JSX, extend the same query to every mode permutation before adding brittle position assertions, and add an explicit `getAllByLabelText(...).toHaveLength(1)` regression test.

### 2026-09-02 — dialog slotProps stability, tsconfig variant sweep, merge-site spread order

- **Regex for confirmation strings must match the rendered template literal verbatim** — spaces inside the sentence and `\?` escape; never append stray `\.` or collapse spaces.

### 2026-09-06 — coverage/parity/height-estimation

- **100% line coverage does not pin behavior (2026-09-06):** a smoke test that merely EXECUTES a ternary branch proves nothing about its VALUES — when a diff's entire purpose is pixel values, assert computed styles (`getComputedStyle`) rather than trusting branch-execution coverage.
- **Byte-parity refactors (responsive-value ternaries) need one pinning assertion on the legacy branch too (2026-09-06):** without an assertion on the unchanged desktop branch, the "desktop is untouched" guarantee is CI-invisible — a regression there passes green.

### 2026-09-08 — banner copy sync

- **Error-message copy must match test assertions byte-for-byte incl. trailing period — `findByText` silently fails on period mismatch; sync via project-wide grep of BOTH old and new strings until old = 0 and new = exactly 2 (component + test) (2026-09-08):** a third new-string hit signals a missed stale reference; docs only change when a doc LITERALLY quotes the string, behavioral mentions (e.g. "reserved/occupied rule") are not grounds for edits.

### 2026-09-09 — free-detach-to-waiting

- **Derivation maps are the silent correctness driver — `deriveTableStatusMap` maps `waiting`→`reserved` only when `tableId` is set, so a detach-to-waiting MUST write `tableId:null` or the table never frees; dual-field hardcoded writes exist because of the derivation, not by accident (2026-09-09):** judge "redundant" field writes against the status derivation before removing them.
- **Terminal reservations must never auto-resurrect — gating the move on origin status (`completed/cancelled/no_show` stay on the old `LIFECYCLE_STATUS` path; only live + legacy-waiting origins detach to waiting) matches user intent "table already Reserved or Occupied" (2026-09-09):** the first idempotency test encoded completed→waiting resurrection; remediation corrected it to completed stays terminal.

### 2026-09-09 — CreateStaffDialog gating, stale-guard refs, service batching, SR error lists

- **A test reversed to assert new gating behavior is provable only if the old assertion fails pre-change (2026-09-09):** flip the assertion, run against pre-change source, confirm it fails — a green both-ways test proves nothing.

### 2026-09-12 — MUI grid ratio sizing, CSS cascade scrollbars, jsdom layout limits, responsive-token removal, dialog scroll modal

- **`useMediaQuery` mock is only proven by an assertion on the flipped branch (2026-09-12):** e.g. the `MuiDialog-paperFullScreen` class — computed-style assertions alone can pass on the sm-cascade in jsdom.
- **In jsdom every `@media` rule matches (2026-09-12):** never `toHaveStyle` a value that has an opposing breakpoint token — assert injected Emotion rule text via the repo `injectedStyleText()` helper.

### 2026-09-13 — EventAllTablesPage guest search (fallback-chain reuse, discriminating fixtures)

- **Fixtures where all result rows share one guest value can't prove the filter KEY (2026-09-13):** when every fixture reservation resolves to the same guest, a search test passes whether the filter keys on guest NAME or merely on "has a guest" — EventAllTablesPage.test.tsx keeps a same-shape NON-matching row (res-3 → `guest-2`/Jane vs the John defaults) so "filters by name" is discriminated from "filters by presence".

### 2026-09-14 — Reservations search across all statuses (memo deps, dead-branch tests, empty-state copy)

- **When a search filter swaps which dataset it scans, tests stacking search + invalid/other-tab state must clear search first (2026-09-14):** the old "invalid tab → 0 results" assertion silently became a dead branch once search bypassed the tab — `setSearchQuery('')` before the tab assertion, and pin the transition (clear restores tab filtering) or regressions ship green.

### 2026-09-14 — Staff dialog restyle to reservations convention (regression pins)

- **When a change kills duplicate-DOM ambiguity, pin it with an exact-count assertion (2026-09-14):** removing the desktop/mobile double Delete button also removed the jsdom quirk that made `/delete/i` queries resolve — `getAllByRole('button', {name:/^delete$/i})` `toHaveLength(1)` in edit mode prevents silent reintroduction of a second Delete.
- **Mode-gated controls need absence assertions, not just presence tests (2026-09-14):** `{isEditMode && onDelete && ...Delete}` / `{!isEditMode && ...Reset}` gates unprotected by `queryByText('Reset')`/`queryByRole(delete)` not-in-document asserts — refactors rendering both gates unconditionally pass the suite otherwise.

### 2026-09-15 — URL path-shape refactor (floor → floors, table= → /tables/:id/edit)

- **Route-param rename: test-file mock keys (`useParams` returns) are the real contract pins (2026-09-15):** router-mocked suites only guard the parser — keep ≥1 real-router (BrowserRouter) assertion on the emitted URL string (ReservationDetailModal.test L167); a missed mock key silently degrades to the no-highlight path and can still pass.
- **Coverage `functions 89.19% < 90%` is pre-existing and CANNOT move on a string-only diff (2026-09-15):** functions coverage counts defined functions; 24+/24− expression-level edits have zero function-count delta — verify via symbol inventory, don't misattribute the standing gate failure to innocent refactors.

### 2026-09-15 — Edit-dialog route canonicalization (/edit suffix on 4 routes)

- **Log pre-existing test gaps found in review as debt, don't expand the diff to fix them (2026-09-15):** EventsPage.test lacks base-route (`/operations/events`) + add-mode dialog-state assertions — fixing requires rewriting its mocked-router setup, out of scope for a string-only change; follow-up ticket instead.

### 2026-09-15 — Reservations edit route canonicalization (4th `/edit` instance)

- **`matchRoutes` node one-liner = cheap runtime ranking proof for mocked-router suites (2026-09-15):** green mocked-router tests can't prove routes.tsx; cloning the 6 reservations rows into `matchRoutes` and asserting every URL lands its route (incl. `/reservations/edit` → catch-all, `/assign/edit` tie → earlier row) closes the gap statically without a router-integration test.

### 2026-09-17 — Page-level tab/date filters hide fixtures that component tests never see

| Field          | Value |
|----------------|-------|
| **Category**   | testing |
| **Issue**      | A TablesPage mobile test "shows dash for time when no T separator" failed with "Unable to find an element with the text: All Day Event" even though the desktop EventsTable twin passed. Two page-level filters hid the fixture: (1) the default Today tab only keeps active events, and (2) the All Events tab drops past events (`datePart >= todayISO`). A fixed date like '2026-07-15' is in the past once today passes it, so the card never rendered. |
| **Fix**        | Use a relative future date (tomorrow as `YYYY-MM-DD`, still no T separator) + click the All Events tab before asserting. The `'—'` dash path stays exercised because the page's time formatting only checks for the literal 'T' in startDate. |
| **Prevention** | When a page-level test renders data through a page with tab/date filters, mirrors of component tests must (a) click the All Events/All tab and (b) use dates relative to `new Date()` — never fixed dates that can drift into the past. Follow the repo's existing comment in TablesPage.test.tsx createMockEvent: "Derive event dates relative to 'now' so fixtures never drift into the past". |
| **Files**      | `src/modules/tables/pages/__tests__/TablesPage.test.tsx` |

### 2026-09-24 — Roles/Permissions Phase-1 finish (cancel purge, rules suite, coverage gate)

- **A standing `functions < 90%` coverage gate IS closable via domain-relevant unit tests, not threshold edits (2026-09-24):** functions 89.57% → 90.19% by covering the auth layer (`authenticationActions.ts` 0/5 → 100%, `authenticationSelectors.ts` → 100%) — the module the roles refactor governs (`users.role`, `authInitialized`); dispatch a coder with the coverage-final.json function inventory, compute the exact gap (7 functions), and target the cheapest in-domain file instead of widening scope into floors/floorEditor debt.
- **The v8 `coverage-final.json` branch format is per-location arrays (2026-09-24):** `b[key]` is an array of hit counts, one per `branchMap[key].locations[]` entry — to compute branch coverage correctly, iterate each branchMap entry, sum `locations.length` as total, and count each `locations[i]` hit when `b[key][i] > 0` (a lenient `some()` gets inflated ~96% vs the true ~90.4%). Statements/functions are simple hit-count arrays (`s`/`f`) against `statementMap`/`fnMap`.

### 2026-10-01 — ReactQueryDevtools hidden on mobile + prod

- **A passing `vi.stubEnv('DEV', false)` prod-gate test is empirical proof `import.meta.env.DEV` is stubbable in Vitest 4 (2026-10-01):** piggyback on it instead of re-assuming; the prod-case test failing loudly is the feature (devtools would reappear).
- **Pinning a mount gate with a module-mocked testid marker converts "renders" smoke tests into real branch assertions (2026-10-01):** one case per gate branch (mobile/dev hidden, desktop/dev shown, desktop/prod hidden) — removing or inverting the gate fails at least one case.

### 2026-10-25 — MCP servers re-enabled by explicit user request (supersedes 2026-10-05)

- **Two consumers of one artifact must be proven to read the same path — test with data that exists ONLY in the newer copy (2026-10-25):** the graphify MCP read `src/graphify-out/graph.json` while the documented `graphify query` CLI defaulted to root `graphify-out/graph.json`, so the two disagreed. A `connected` status proves transport only. Probe with a symbol added after the newer build (`changeEmailSchema` -> "No matching nodes found." on the stale copy) and one deleted since (`venuesettings` -> 51 nodes of deleted code) to prove which data source a tool actually reads.

### 2026-11-21 — Analytics chart title/layout change

- **When a requested label is not literally in source, confirm the mapped candidate via its data binding before assuming the request was missed (2026-11-21):** a designer-supplied "title" may resolve to a data-driven value (e.g. `model.byStaff`); verify the binding plus negative assertions (`queryByText` for the literal/legacy string) before treating the request as unimplemented.

### 2026-11-21 — Guest Tag Mix feature removal (reviewer/validator lessons)

- **A test helper whose only reason to exist was a now-deleted code path becomes misleading scaffolding (2026-11-21):** rename/remove it (e.g. `makeGuestWithoutTags`) and strip the stale premise from test TITLES too, not just the assertions — a helper named for a branch that no longer exists makes green tests lie about what they cover.
- **Pair positional chart assertions with a content/aria check so a wrong order fails loudly (2026-11-21):** re-indexing `charts[0]`/`charts[1]` after removing a series is error-prone — assert each index's label + series data (aria/label), not just position, so swapped charts don't silently pass.
- **Re-run test/coverage commands yourself at validation time (2026-11-21):** prior-stage logs are stale artifacts; an earlier green run doesn't prove the current tree — execute the commands fresh before signing off.

### 2026-11-22 — reservedBy attribution change

- **The divergent-case fixture is the highest-value test for an attribution migration (2026-11-22):** creator ≠ owner is the only case where createdBy/reservedBy disagree — assert it across every consumer surface (rows, team rows, top-creator summary).
- **A one-line attribution source swap can satisfy a large behavioral requirement (2026-11-22):** pairing it with a dedicated divergent-case test plus an edge-case trio is what makes the minimal change provable — resist expanding the diff.

### 2026-11-22 — roster-based Users chart

- **Empty-state gates on reports must include roster size (2026-11-22):** key on `hasData || rosterSize > 0`, not data presence alone, or a valid zero-activity window hides the whole report.

### 2026-11-26 — Account settings inline redesign

- **When a user supersedes a stacked mobile action row with an inline row, document and assert the exact DOM button order — geometry changes but order still defines tab flow (2026-11-26):** AccountProfileForm tests pin `['Reset', 'Save']` in the action bar plus the full form tab sequence after the mobile-inline revision.

### 2026-11-26 — Settings Security/General styling rollout

- **In read-only validator sessions, Vitest's bundled config loader fails on read-only `.vite-temp`; a plain-object scratch config with `--configLoader runner` yields fresh test/coverage evidence without touching the repo (2026-11-26).**

### 2026-11-27 — reviewer/validator lessons

- **For apply-as-you-type fixes, remove the commit callback from shared component props AND types too (2026-11-27):** a leftover Enter handler keeps the old split-state contract alive.
- **Pair component callback-spy tests with page-level rendered-list assertions in both viewports (2026-11-27):** that combination catches stale-applied-state regressions reliably.
- **Coverage passing exactly at the threshold is one uncovered function from a red gate (2026-11-27):** cover operator credential-loading branches to keep headroom.
- **A coverage gate glob built around CLI entrypoint filenames silently excludes the shared helper holding destructive logic (2026-11-27):** assert the implementation module appears in the coverage table.
- **Frozen layout decisions can intentionally conflict with generic responsive guidance (2026-11-27):** cite the frozen decision explicitly when validating narrow-width behavior.
- **When a coverage include-glob is broadened to count a shared helper, disclose it explicitly (2026-11-27):** reviewers must not read the higher union as threshold manipulation.

### 2026-11-29 — Wait-list Event dropdown

- [testing] For selects with formatted option labels, assert both the closed `renderValue` (name only) and the open menu text (name + formatted date), including invalid/missing-date fallback to name-only.

### 2026-11-29 — Reservations status-card filters + mobile contact fields

- [testing] When a requirement says “exact icons,” assert icon-to-control association (e.g. `within(card).getByTestId(...)`), not just that all icon IDs exist somewhere in the tree.

### 2026-11-29 — Staff/Event pagination reviewer/tester lessons

- **A render-time page clamp can mask a missing filter-reset (2026-11-29):** prove `setPage(1)` with a fixture whose filtered result set still spans multiple pages.
- **A full-suite test-count delta in a concurrent dirty tree can belong to another workstream (2026-11-29):** attribute it by diff before treating it as a regression.
- **Pagination absence in zero-result states is source-deterministic, but assert it directly (2026-11-29):** don't infer it only from empty-state tests.

### 2026-11-29 — Reservations pagination reviewer/tester/validator lessons

- **A display-only pagination slice needs paired assertions on the unpaged consumers (2026-11-29):** URL-derived detail lookup, empty-state copy and stat counts still read the full array — they break silently before the visible list does.

### 2026-11-29 — Reservations stat-card reorder reviewer/validator lessons

- **Pin a default-filter flip at the hook boundary (2026-11-29):** assert both the hook's `activeTab` default and the first rendered list — page tests with a mocked hook pass green while the source default is still unchanged.
- **For a pure DOM-order change, assert visible label order AND click→state mapping (2026-11-29):** positional-only assertions survive a partial revert where cards move but their handlers stay wired to the old filters.

### 2026-11-29 — Tables/headers UI change reviewer/validator lessons

- **Mock only the callback you need from a hook, not the whole hook (2026-11-29):** keeping the real implementation behind the stub preserves gesture/props regression coverage.
