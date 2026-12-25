# Lessons: Docs and process

> Documentation accuracy, sweeps, agent work, reviews. Search this file by keyword; don't read it whole. Index: `.ai/memory/lessons-learned.md`.

### 2026-09-20 — Agent catalog snapshots at session launch: agent-mode config changes need a NEW session

| Field          | Value |
|----------------|-------|
| **Category**   | architecture |
| **Issue**      | `AGENTS.md` (and `opencode.json`) route ALL project work through the `orchestrator` subagent. During a security-fix session the orchestrator spawn failed with *"OpenCode's free tier can only be used from within OpenCode"* — the harness **catalog of agents/models is snapshotted at session launch**. Changing `default_agent`/agent-mode config, provider routing, or `.opencode/agents/*.md` permissions mid-session has NO effect on the currently running session's agent catalog; the new behavior only appears in a freshly launched session. |
| **Fix**        | Proceeded inline (Build mode) with full transparency, executed the rules P0/P1/P2 fixes + emulator verification directly, and reported the routing deviation to the user. To get orchestrator routing: launch a NEW session after config changes. |
| **Prevention** | Verify agent/model spawn availability at session START (a probe `task` to the orchestrator) before planning around it. If a subagent spawn fails with a provider/catalog error, do not retry the same spawn repeatedly — either fall back to inline execution (documented) or restart the session. Check `opencode.json` + `.opencode/agents/` only in a fresh context. |
| **Files**      | `.config/firebase/firestore.rules`, `scripts/rules-tests/users-rules.test.mjs`, `docs/security/fix-plan.md`, `docs/security/security-audit.md`, `.ai/rules/firebase-rules.md`, `.ai/skills/firebase/SKILL.md`, `.ai/architecture/permissions-matrix.md`, `.ai/context/known-issues.md` |

### 2026-08-24 — Parallel agents race disk state; verify landed truth before documenting

| Field          | Value |
|----------------|-------|
| **Category**   | documentation |
| **Issue**      | Docs-writer ran concurrently with coder and documented a pre-write snapshot — docs claimed a guard "does not exist" while it was on disk; required a second correction pass. |
| **Fix**        | Re-verified disk via grep/glob from orchestrator; dispatched targeted docs fix-up with verified source truth. |
| **Prevention** | When dispatching parallel agents where one documents another's output, sequence them OR give the writer explicit "verify against source before writing" instructions and expect a reconciliation pass. |
| **Files**      | `docs/pages/onboarding.md`, `docs/pages/venues.md`, `.ai/architecture/route-hierarchy.md` |

### 2026-07-02 — Broken JSX comment syntax in docs code blocks

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | documentation                                                                                                                                                                                                                                                                                                                                |
| **Issue**      | `docs/pages/floor-canvas.md` had JSX comments with spaces inside delimiters: `{/ * comment * /}` instead of `{/* comment */}`. Multi-line comment `{/ * bottom\nstatus\nbar(28\npx\n) *\n/}` broken across lines with spaces. Also a stray `}` on a separate line after a JSX comment close. IDE plug-ins parsing code blocks errored.       |
| **Fix**        | Replaced both broken comments with single-line `{/* bottom status bar (28px) */}`. Removed stray `}`.                                                                                                                                                                                                                                        |
| **Prevention** | When writing JSX comments inside markdown fenced code blocks: (1) ensure `{/*` and `*/}` have no spaces between the brace, slash, and asterisk characters, (2) keep comments single-line, (3) verify the code block can be copy-pasted as valid TSX. Run a quick check with `npx tsc --noEmit docs/pages/*.md` or grep for `{/ *` before PR. |
| **Files**      | `docs/pages/floor-canvas.md`                                                                                                                                                                                                                                                                                                                 |

### 2026-08-09 — Grid child-index changes require a repo-wide doc sweep

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | documentation                                                                                                                                                                                                                                                                                                                                |
| **Issue**      | Adding a mobile-only feed heading as a new 2nd DOM child of `dashboard-active-grid` shifted LIVE STATUS from 2nd to 3rd DOM child and Recent Activity from 4th to 5th. The primary docs were updated, but `docs/features/live-status-card.md` silently kept "2nd DOM child" claims (3 sites) — caught only by review.                          |
| **Fix**        | Updated all 5 docs to "3rd DOM child (2nd *rendered*)" / "5th DOM child (4th *rendered*)" with a note that the display:none mobile heading occupies no grid cell. Document "DOM index vs rendered index" whenever a grid renumbering happens.                                                                                                 |
| **Prevention** | When a DOM-child index changes, grep EVERY doc referencing the grid (`grep -rn "grid child\|DOM child\|r2c2" docs/ .ai/`) and update all — not just files in the change's scope list. If a doc is out of scope, flag a follow-up pass in the same pipeline. |
| **Files**      | `docs/pages/dashboard.md`, `docs/features/recent-activity-card.md`, `docs/features/live-status-card.md`, `.ai/context/dashboard-data-contract.md`, `docs/pages/testing.md`                                                                                                                                                                   |

### 2026-08-09 — Value changes must sweep docs AND memory files

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | documentation                                                                                                                                                                                                                                                                                                                                |
| **Issue**      | PAGE_SIZE 7→6 + divider `mb` 1.5→2 claims live in 5+ doc sites AND `.ai/memory/lessons-learned.md` + `.serena` memories. Docs got swept, but hidden table rows in the SAME file (Dependencies + Test-Coverage tables) still said 7/page after prose was fixed, and the memory lesson kept a stale `12px` divider claim until validator flagged it. |
| **Fix**        | Swept every doc site + updated the memory lesson's divider claim to 16px. Rule: when a constant/margin value changes, grep the full symbol across docs/ + `.ai/` + `.serena/memories/` — same-file tables and memory files go stale silently.                                                                                                   |
| **Prevention** | Value-change checklist: grep the symbol (`PAGE_SIZE`, `mb: 1.5`, etc.) across ALL knowledge files, not just the page's feature doc; check Dependencies/Test-Coverage tables in the same file the prose was fixed in. Memory files are read by agents at task start — stale values there propagate.                                              |
| **Files**      | `.ai/context/dashboard-data-contract.md`, `docs/features/recent-activity-card.md`, `docs/pages/dashboard.md`, `docs/pages/testing.md`, `docs/architecture/firestore-data-model.md`, `.ai/memory/lessons-learned.md`                                                                                                                           |

### 2026-08-09 — Never trust a task-framed git baseline — verify refs/reflog before diffing

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | architecture                                                                                                                                                                                                                                                                                                                                 |
| **Issue**      | Review task stated "HEAD is d0bba8e", but ground truth was `refs/heads/develop` = 0bf2848 with the user's alignment commit (7a157512) already in history — the reviewed change was partially committed, silently shifting the review surface. Agent commit/rebase activity makes task-framed baselines rot within hours.                              |
| **Fix**        | Reviewer checked `.git/refs/heads/*` + `.git/logs/HEAD` reflog before diffing; orchestrator confirmed via reflog that the user committed PAGE_SIZE 6 (7a157512) and pipeline changes remain uncommitted on top.                                                                                                                               |
| **Prevention** | Before reviewing/validating: read `refs/heads/<branch>` + tail of `logs/HEAD` (no shell needed) to establish the true baseline; explicitly separate committed (user) vs uncommitted (pipeline) changes in the report. Treat "working-tree diff" descriptions as provisional.                                                                    |
| **Files**      | `.git/logs/HEAD`, `src/modules/dashboard/components/RecentActivityCard.tsx` (user commit 7a157512)                                                                                                                                                                                                                                           |

### 2026-08-11 — Docs drift after constant changes

| Field          | Value                                                                                                                                                                                                                                |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | docs                                                                                                                                                                                                                                 |
| **Issue**      | PAGE_SIZE 7→6 left 6 stale claims (7 per page, 12px divider, etc.) across docs after prose was fixed elsewhere — hidden table rows were missed.                                                                                      |
| **Fix**        | Docs-drift script (`npm run docs:drift` → `scripts/docs-drift.mjs`) catches registered claim forms.                                                                                                                                  |
| **Prevention** | Run `npm run docs:drift` after any constant change; register new claim forms when writing docs.                                                                                                                                      |
| **Files**      | `package.json`, `scripts/docs-drift.mjs` (created), `.ai/workflows/docs-drift-check.md`                                                                                                                                              |

### 2026-08-11 — Grid child-index remapping sweep

| Field          | Value                                                                                                                                                                                                                                |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | docs/testing                                                                                                                                                                                                                         |
| **Issue**      | Dual-instance hidden heading shifted DOM child indices; stale indexes in 5 docs were missed until a sweep caught them.                                                                                                               |
| **Fix**        | Swept all docs for child-index/table references after the DOM structure change.                                                                                                                                                      |
| **Prevention** | When a component's DOM/child order changes, grep docs for numeric child references across ALL feature docs — not just the primary one.                                                                                               |
| **Files**      | `docs/pages/dashboard.md`, `docs/features/recent-activity-card.md`, `docs/features/live-status-card.md`, `docs/pages/testing.md`, `.ai/context/dashboard-data-contract.md`                                                            |

### 2026-08-11 — Docs vs source single-source rule

| Field          | Value                                                                                                                                                                                                                                |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | process                                                                                                                                                                                                                              |
| **Issue**      | Knowledge hub + Serena memories duplicated doc content → drift.                                                                                                                                                                      |
| **Fix**        | Canonical = `.ai/` + `docs/` + `.opencode/`; memories = session state + pointers only (recorded in `tabletune/docs-convention` + `.ai/README.md`).                                                                                   |
| **Prevention** | Hub routing tables + docs-drift script; update hub tables in the same change as any rename.                                                                                                                                          |
| **Files**      | `.ai/README.md`, `.ai/memory/lessons-learned.md`                                                                                                                                                                                     |

### 2026-08-14 — Metric semantic flip (remaining → booked) inverts the complement relationship in docs

| Field | Value |
|-------|-------|
| **Category** | documentation |
| **Issue** | Renaming "VIP Tables Remaining" → "VIP Tables Occupied" flipped the row from `total − booked` to `booked / total`. Docs + `.ai/context/dashboard-data-contract.md` asserted the exact OPPOSITE of the new behavior ("VIP Remaining is the exception — keeps BOOKED set so 'remaining' stays the complement of the metric"), caught only by the docs-writer grep sweep. |
| **Fix** | Grepped old ids/labels (`vip-remaining`, `VIP Remaining`) across `src/`, `docs/`, `.ai/` — 0 matches after sweep; rewrote the complement verdict. |
| **Prevention** | When a metric's semantics flip (remaining→occupied, complement→direct count), the old docs assert the inverse, not just a stale value. Grep the OLD label/ids repo-wide after any rename+logic change; update verdict prose, not only formula tables. |
| **Files** | `docs/features/live-status-card.md`, `docs/pages/dashboard.md`, `.ai/context/dashboard-data-contract.md`, `src/modules/dashboard/utils/dashboardOverview.ts` |

### 2026-08-14 — Cross-module component sharing must be sanctioned in module-rules BEFORE landing

| Field | Value |
|-------|-------|
| **Category** | architecture |
| **Issue** | `EventFloorPage` (floorEditor) importing `ReservationDetailModal` + types from reservations read as module-boundary drift to reviewer/validator until the exception was documented. |
| **Fix** | Added a second sanctioned-exception block in `.ai/rules/module-rules.md` (disjoint edges, no import cycle, mirrors the pre-existing reverse edge) as part of the same change set. |
| **Prevention** | When a feature crosses module boundaries, write the sanctioned exception into `module-rules.md` IN the implementation task — not after review flags it. Undocumented cross-module imports always read as drift. |

### 2026-08-15 — Verify knowledge-base writes landed (grep the file for the date/symbols)

| Field | Value |
|-------|-------|
| **Category** | process |
| **Issue** | Orchestrator reported `.ai/memory/lessons-learned.md` as a 5th modified file in an iteration, but the validator read the file and found no 08-15 entry — the write never landed, silently rotting a claimed-scope item. Also `graphify-out/graph.json` (a gitignored generated cache) flagged stale `metricToneAccent` references; validator found the dir absent entirely. |
| **Fix** | Validator greps the knowledge file for the iteration's date/symbols before confirming scope; orchestrator re-appends lessons (this entry). Generated caches: re-run the generator instead of trusting stale referential claims — gitignored files vanish between stages. |
| **Prevention** | Treat `.ai/memory` writes like code changes: after appending lessons, read back / grep for the new date before calling scope complete. Never cite gitignored generated caches as source-of-truth evidence (graphify-out absent = flag to regenerate, not a real hit). |

### 2026-08-16 — Shared layout metrics belong in `@utils/`, not a feature module — and verify import sweep after relocation

| Field | Value |
|-------|-------|
| **Category** | architecture |
| **Issue** | A cross-module `@modules/dashboard/constants/layout` file was created for bottom-nav safe-area metrics; 6 pages in floorEditor/reservations/tables/floors imported it — violating module-rules (cross-module = Redux or @utils only). Auditor flagged High; constants relocated to `src/utils/layout/constants.ts`. The relocation task was cancelled mid-run: NavigationDrawer/most consumers migrated, but FloorMapsPage still pointed at the deleted path → repo did not typecheck until a follow-up sweep found it. |
| **Fix** | Constants moved to `src/utils/layout/constants.ts` (pure CSS strings, zero imports — satisfies @utils rule), all imports updated, dangling-import grep (`@modules/dashboard/constants`) to 0. |
| **Prevention** | Shared layout/design tokens that span modules live in `@utils/` from the start. After ANY relocation/refactor, grep the old path to 0 before calling done — especially when a task was cancelled/partial: verify actual tree state, never trust the last reported diff. |

### 2026-08-16 — Sweep completeness: grep the OLD literal, not the new constant, when converting consumers

| Field | Value |
|-------|-------|
| **Category** | testing |
| **Issue** | The bottom-nav lift changed bar height 56px → 64px+. First sweep converted 6 files to MOBILE_NAV_LIFT; auditor found 6 more sibling reserves (EventsPage/StaffPage/TablesPage/ReservationsPage) still hardcoding `pb: {xs: 7}` (=56px) and one 80px site, all now short 8-34px. In-scope grep (`56px` inside changed files) missed them because those files' constants no longer carried '56px'. |
| **Fix** | Second sweep converted all remaining `pb: {xs: 7|10}` sites to the `[MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT]` fallback pair; final grep over the WHOLE src for the old literals = 0 (except documented dialog spacing). |
| **Prevention** | When a layout metric changes, grep the entire src/ for the OLD value (`56px`, `pb: 7`, `calc(100vh - 56`) — sibling patterns live outside the changed files. Pair every modified consumer with an existing test file or flag the gap explicitly. |

### 2026-08-16 — Nudge icons INSIDE a fixed-height bar, never pad the bar itself — and sweep docs for the old design

| Field | Value |
|-------|-------|
| **Category** | styling |
| **Issue** | First attempt to lift bottom-nav icons added safe-area `paddingBottom` to the fixed Paper → the WHOLE bar floated up with a gray zone under it (ugly on iPhone). Correct approach: keep the bar flush (`bottom:0`, zero padding) and move icons up with inner `paddingBottom` on the `BottomNavigation` root (MUI fixed 56px border-box → content recenters ~7px higher; bar bg covers the home-indicator zone). When the design changed, `PAPER_LIFT` became a dead export and `event-floor.md` still described the old growing bar — stale docs mislead future agents. |
| **Fix** | Paper padding removed; `paddingBottom: '14px'` on BottomNavigation; tests assert Paper has no padding AND nav emits 14px; `event-floor.md` reworded (bar flat 56px; only the reserved clearance `MOBILE_NAV_LIFT` grows). |
| **Prevention** | For fixed-height bars, prefer inner-content padding over bar padding; verify box-sizing (CssBaseline) before claiming height math. (Since 2026-12-26 the bar is a floating panel in a see-through strip, so space below it no longer shows as a gray zone.) After deleting a styled behavior, grep docs + exports for the old design description — dead-only references survive silently. |

### 2026-08-22 — Subagent Task results can return empty; verify repo state directly

| Field          | Value                                                                                                                                                                                                                                                                         |
|----------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | architecture                                                                                                                                                                                                                                                                  |
| **Issue**      | During the venues mobile UI task, the Task tool intermittently returned `state: completed` with an EMPTY `task_result` — coder once (had made zero file changes), reviewer 3×, docs-writer once despite having actually completed its edits. Trusting empty outputs would have meant shipping unreviewed code or skipping a done stage. |
| **Fix**        | Orchestrator verified every stage against the repo itself (re-read changed files, grep for expected markers) instead of trusting agent reports. After repeated empty returns from the dedicated reviewer agent, the review was executed inline by the orchestrator as a documented deviation.                                              |
| **Prevention** | Never accept an empty subagent result as success OR failure: check artifacts on disk. Retry once with explicit "non-empty final message mandatory" instruction; if still empty after 2 attempts, switch subagent_type or perform the stage inline and document the deviation in the final report.                                                 |
| **Files**      | `.ai/memory/lessons-learned.md` (this entry)                                                                                                                                                                                                                                   |

### 2026-08-29 — form gating + MUI header polish

- **Don't take a subagent's "pre-existing in working tree" claim at face value for strings/values (2026-08-30):** a coder reported a validation message change as a pre-existing diff and relabeled it—but it was a STALE value contradicting the user's explicit wording and the test's own assertion (`schema said 'Field is required'` vs test expecting `'Guests count is required'`), which would have broken tests. For any user-facing string or invariant the user explicitly specified, verify the actual current file contents directly (read/grep) after the subagent finishes; don't trust the report's framing of "not mine".
- **Keep page docs + route-hierarchy in sync in the SAME change when adding routes (2026-08-31):** validator must check BOTH `docs/pages/<feature>.md` and `.ai/architecture/route-hierarchy.md` exist before claiming docs done (.ai is gitignored — use content grep, not glob, to verify). Route additions without doc updates cause on-call drift.

---

### 2026-09-01 — delete-guard patterns + documentation epistemology

- **`createEventWithSnapshot` sets `events.floorMapSnapshotId` = snapshot doc ID, not map ID (2026-09-01):** the original-map reference only exists via `eventFloorMaps.originalFloorMapId`; delete guards must query both collections — two creation paths, different reference semantics. Never assume a single collection guards the cascade; map the write path to every reference-bearing collection before writing the guard.

### 2026-09-02 — dialog slotProps stability, tsconfig variant sweep, merge-site spread order

- **Merge-site spread order: shared base first, local overrides after (2026-09-02):** when composing styles by spreading a shared base object into a local override, always spread the base first then the override — and reuse the shared helper/mixin inside the override rather than re-inlining the values; re-inlining duplicates source-of-truth and drifts silently when the shared definition changes.

### 2026-09-08 — route-guard testing discipline

- **Verify a coder's stated premise against actual dispatch sites — "venue selected in step 1" was wrong (it is created; selectVenue only fires from VenuesPage); the real vector was persisted selectedVenueId coexisting with incomplete steps (2026-09-08):** a coder's explanation of WHY a bug exists can be factually wrong about the code's actual dispatch paths. Before accepting a fix, grep the claimed premise's call sites to confirm the mechanism; the real attack vector (stale persisted state + incomplete steps) differs from the coder's mental model.

### 2026-09-08 — onboarding exit-loader: page-owned navigation

- **"No flash on exit" must cover EVERY exit path of a page, not just the ticket-named ones (2026-09-08):** the reviewer caught event-creation completion navigating via the watcher WITHOUT `isLeaving` — same-step exits behaved differently (one loader, one all-set flash), and the docs understated the contract. Apply the loader to all completion-driven exits.

### 2026-09-09 — CreateStaffDialog gating, stale-guard refs, service batching, SR error lists

- **Failure taxonomy must survive into UI copy (2026-09-09):** collapsing "doc missing" and "doc unreadable" into one orphan state renders a false "event deleted" assertion — distinguish missed vs unreadable (`isOrphan` vs `unreadable` flag, distinct badge text).
- **Validator env may lack shell access (2026-09-09):** evidence loop must close via earlier pipeline stages' command output (targeted/full suites, tsc, lint) — never rely on the validator to execute commands.

### 2026-09-13 — role-dialog footer harmonization, system-type guards, sibling layout over event-hacks

- **Docs action-phrasing drifts from exact button copy independently (2026-09-13):** docs must mirror literal `Button` children ("Reset"), not semantic prose ("Reset to Default") — grep the shipped label, not the old doc phrase, when copy changes.

### 2026-09-14 — Reservations search across all statuses (memo deps, dead-branch tests, empty-state copy)

- **Tab-derived value stays in searchedData memo deps even when the search branch never reads it (2026-09-14):** deps `[allDisplayData, tabFiltered, searchQuery]` — `tabFiltered` is only the empty-search return value, but removing it returns stale tab results after tab switches because it's the ONLY dep capturing activeTab. Search overriding a sibling tab filter still needs the tab value in the memo.
- **Cross-tab search changes empty-state semantics — update page copy + docs together (2026-09-14):** with search over all statuses, tabs can no longer surface new results during a query; empty-state text must read "Try adjusting your search query." (search active) vs "Try adjusting the tab filter." (empty) — reservations.md delegates the split to ReservationsPage.tsx L434-438.

### 2026-09-15 — URL path-shape refactor (floor → floors, table= → /tables/:id/edit)

- **Docs that record URL shapes lag route templates — doc sweep is a mandatory parallel pipeline step with a "Last verified" stamp (2026-09-15):** current-shape docs (route-hierarchy, event-floor, module-map, routing, index) updated in lockstep; legacy `/events/:eventId/floor` refs deliberately stale and recorded as intentional no-op so later auditors don't re-flag them.

### 2026-09-15 — Edit-dialog route canonicalization (/edit suffix on 4 routes)

- **Parallel reviewer + docs-writer outputs can race — reviewer's "docs not updated" finding can be stale by the time you read it (2026-09-15):** reviewer ran before docs-writer finished; cross-check the docs-writer artifact before acting on that class of finding (here route-hierarchy.md WAS updated, reviewer finding #3 invalidated).

### 2026-09-15 — Reservations edit route canonicalization (4th `/edit` instance)

- **Reviewers must verify PRE-CHANGE state (`git show HEAD:file`) before claiming a "pre-existing bug fixed" (2026-09-15):** reviewer misread the canonicalization as fixing a dangling producer, but HEAD's old route `operations/reservations/:reservationId` DID match the old producer — it was live, pure shape change; a false positive nearly made it into the final narrative.

### 2026-09-24 — Roles/Permissions Phase-1 finish (cancel purge, rules suite, coverage gate)

- **Removing a live capability flag is a model change, not a string purge (2026-09-24):** deleting `guestSecurityNotes.view` from the catalog changed the type union (`CapabilityKey` 5→4), catalog docs (11→10), `CAPABILITY_DEFS`, `DEFAULT_ROLE_MASK_BY_KIND`, migration semantics (legacy `guests.securityNotes.view` moved from rename-map to a `LEGACY_STRING_TO_PRUNE` map — recognized but never mapped, like `reservations.cancel`), and every doc count (CATALOG_TOTAL_ACTIONS computes from keys, auto 29→28). Because the model is derived from `CAPABILITY_DEFS`/`CRUD_RESOURCE_DEFS`, most counts self-heal — only hardcoded test literals (`toBe(29)`, `toHaveLength(5)`, `11 entries`) need touching; grep for capability-count assertions (`toHaveLength(5)`, `11`, `29`) after the change, not just the removed string.
- **Parallel agents can leave formatter churn in DO-NOT-TOUCH files (2026-09-24):** the coder's tooling re-padded a markdown table in the historical `2026-09-21-roles-permissions-bitmask-refactor.md` (identical content, whitespace-only). After any parallel-agent batch, run `git status --porcelain` and restore unexpected changes to protected files (`git restore <file>`), then re-verify the file is pristine.

### 2026-10-05 — Token cost: RTK plugin + MCP schemas were the two real sinks

- **Verify an agent-facing claim with one cheap session instead of trusting config docs (2026-10-05):** `opencode mcp list` showing `disabled` plus the Code Mode tool catalog visibly dropping the server's tools is end-to-end proof the schemas left the context — faster and cheaper than diffing token counters.

### 2026-10-17 — Settings hub (authorization predicate extraction, stale-ref sweep)

- **A "deleted module" stale-ref grep must search the human-readable name too, and exclude generated artifacts (2026-10-17):** after VenueSettings was removed, the symbol grep (`VenueSettings`) was clean — but `grep -i "venue settings"` found leftover prose comments in an untouched file. Sweep BOTH the code symbol and the English name, and exclude `graphify-out/` (generated) so it doesn't produce phantom hits. Identifiers-only greps miss the prose half of a removal.
- **Layout tokens pinned in docs drift from code within the same PR (2026-10-17):** a grid `spacing` value quoted in `docs/pages/*` was changed in code during the same change, leaving the doc's pinned token stale. Keep code and doc in lockstep (or emit the value from one source) and re-verify pinned tokens at docs-writer time, not only at release.

### 2026-10-25 — MCP servers re-enabled by explicit user request (supersedes 2026-10-05)

- **A config flag is a policy change when a decision record exists — append a superseding dated entry (2026-10-25):** flipping `"disabled"` is data, but the knowledge layer stores the *rationale*, so the config and the docs silently disagree until the supersede is written. Two live contradictory policies make the next agent "fix" the config back.
- **A generated graph silently survives module deletions and keeps answering with deleted code (2026-10-25):** `graphify-out/graph.json` was 19 commits / ~2 months stale, still serving the removed `venueSettings` module and missing current `src/modules/settings/**`, while `AGENTS.md` mandated "GRAPHIFY FIRST" before planning. Regenerate with `graphify update . --force` — `--force` exists precisely for "refactors that delete code", because the default refuses to shrink the graph. Repo root is canonical (5786 nodes / 10146 edges / 422 communities over the whole repo); the narrower `src/graphify-out/` copy is non-canonical.

### 2026-11-20 — Docs drift sweep (trackers + route registries)

- **A docs-only sync is incomplete if it stops at the canonical trackers — sweep route registries too (2026-11-20):** `docs/index.md`, `.ai/memory/module-map.md`, `docs/architecture/overview.md`, `docs/stack/routing.md` and several `docs/pages/*` files still advertised the removed `/events/:eventId/floor` route while the trackers were clean. Grep every route-shaped literal across `docs/` + `.ai/` (excluding generated graph output and intentional historical notes in `lessons-learned.md`) before declaring sync complete.
- **For a long historical spec, add a current-routing note + fix the registry section instead of rewriting dozens of stale attributions (2026-11-20):** `docs/pages/floor-canvas.md` named `FloorEditorPage` as the route page 51 times, but the real route pages are `EventFloorPage` / `VenueFloorEditorPage`. A dated banner plus corrected "Integration with Routing" and component-reference rows removes the AI-facing ambiguity without a risky 115 KB rewrite; keep the body as an explicitly historical Phase 2 spec.
- **A "verified ledger" that is gitignored is local-only by design (2026-11-20):** `TODO.md` is ignored via `.gitignore:38`, so edits to it never appear in `git diff`/review. Verify its content on disk, but don't count it as a reviewed deliverable or let it be the only place a fix is recorded.

### 2026-11-21 — Mandatory docs-sync gate

- **A pipeline gate added only to the canonical flow is not enforced until every derived pointer is updated (2026-11-21):** parallel-group bullets, handoff rows, pre-read lists, skip rules and one-liners all retained stale ordering, and a single "reviewer in parallel with docs-writer" bullet reintroduces a race-based gate bypass — grep all of them, not just the canonical pipeline.
- **Prompt-level "docs must stay in sync" advice is conditional in practice (2026-11-21):** three fresh agents under pressure all self-scoped docs ("update narrowly and conditionally", "For .ai/: normally nothing") or proposed an "owned deferral", and none produced a named gate artifact — a blocking, diff-driven gate with a CLEARED report artifact changes behavior; prose rules alone did not.
- **For a docs/process-only change, objective proof comes from structural checks, not source tests (2026-11-21):** byte-compare any "verbatim" sentence against its canonical source, resolve every new relative link/path, run `npm run docs:drift`, verify a 102-file sha256 manifest for frozen doc trees, and grep stale pipeline tokens — source lint/typecheck/tests are N/A with an explicit justification.

### 2026-11-21 — Analytics & Reports pipeline (reviewer/auditor/validator/designer)

- **Independently reproduce inline docs-sync verdicts via the check scripts (2026-11-21):** legacy `validate-docs.mjs` V5 gates misfire on feature tasks because they assume a docs-only diff — don't trust an inline verdict without reproducing it.
- **Keep the authoritative verification harness aligned with final semantics (2026-11-21):** a stale harness expecting explicit values to be overwritten can contradict shipped semantics — recheck the verifier against the final requirement before trusting it.

### 2026-11-21 — Guest Tag Mix feature removal (reviewer/validator lessons)

- **When deleting a feature branch that ends a loop body, diff the original loop (`git show HEAD:…`) before declaring control flow safe (2026-11-21):** confirm the removed `continue`/`break` skipped nothing — a deleted early-exit can silently change iteration semantics even when the surrounding diff looks clean.
- **Keep "no-source-changed" docs-gate hash snapshots fresh at gate time (2026-11-21):** a sha snapshot taken before the final edits goes stale and forces validators to reconstruct the change timeline from mtimes — regenerate the hashes at the gate, not at task start.

### 2026-11-22 — reservedBy attribution change

- **Segregate the target change in a dirty tree by grepping the diff for its identifiers (2026-11-22):** prior-approved changes from earlier tasks share the tree — isolate the current change's symbols before treating unrelated file touches as scope creep.
- **Docs-sync artifacts live in session history, not the repo (2026-11-22):** verify the CLEARED verdict there plus post-gate mtimes/git status to prove no drift after clearance — don't expect a repo artifact to inspect.
- **`git status --short | wc -l` can undercount by one (2026-11-22):** output without a trailing newline loses the last line to wc — cross-check the count with `git diff --stat`.

### 2026-11-22 — trend label fix + Users investigation

- **`git status --porcelain` COLUMNS matter, not the changed-file count (2026-11-22):** a stray `git add` silently breaks a "nothing staged" criterion — read staged/unstaged/untracked columns separately; `git restore --staged .` unstages without touching content.
- **A validator can BLOCK on an unconfirmable inline DOCS-SYNC CLEARED verdict (2026-11-22):** no persisted artifact means downstream cannot independently confirm it — state the CLEARED verdict explicitly in the handoff chain (verifier-side "look in session history" alone is not enough).

### 2026-11-22 — Analytics venue filter + style parity

- **Persist the docs-sync report as a file artifact and re-hash at final validation (2026-11-22):** re-hash changed files after remediation to prove a CLEARED verdict still holds — supersedes the "artifacts live in session history / don't expect a repo artifact" approach, since no persisted artifact blocks downstream confirmation.
- **A shared worktree can be re-staged after cleanup (2026-11-22):** an external process may `git add` files again, so the orchestrator must re-check and unstage immediately before the final report — do not assume one cleanup is enough.

### 2026-11-26 — Account settings inline redesign

- **A naive docs source-path sweep flags historical "former path ... was removed" prose as missing paths — classify documented removals as intentional before calling source-path validation failed (2026-11-26):** `docs/pages/settings.md:205-206` was flagged by one sweep; gate judged PASS.

### 2026-11-26 — Settings Security/General styling rollout

- **Promoting an approved account-scoped `sx` primitive into generic settings primitives stays safe only as an identifier-only rename with verbatim values/signatures, unchanged consumer tests, zero old-name matches in `src/`, and same-diff doc wording replacement (2026-11-26):** Account/Security/General consume `settingsActionBarSx`/`settingsActionButtonSx`; `settingsDividedRowSx` stays Account-only.
- **Section-removal verification stays surface-scoped (2026-11-26):** confirm loading/error/nav hunks byte-identical via `git show HEAD:…`, pin exact section count plus removed-copy absence in the loaded-state test, and record identical copy intentionally retained on the Settings hub card (and its tests) as an explicit untouched decision, not drift.
- **Comment-only fixes still trigger docs-sync (2026-11-26):** JSDoc crediting a deleted page section is documentation drift even when no executable code changed — re-run the diff-driven gate after the comment fix.
- **External commits can sweep task files mid-flight (2026-11-26):** validate the current tree by symbol/file diff instead of commit attribution — the page-only security change stayed isolated while bd33bb1 carried unrelated styling work.
- **A docs-sync gate can report "no edits applied" while the owning doc already carries the task's changes in the diff (2026-11-26):** validate the doc's own diff, not the gate's edit-count line — a zero-edit report is not evidence the doc is untouched or stale.

### 2026-11-27 — reviewer/validator lessons

- **When a model field becomes required-nullable, sweep all document write paths including dormant auth/registration services (2026-11-27):** declaring the invariant satisfied without them is false confidence.

### 2026-11-29 — Reservations status-card filters + mobile contact fields

- [architecture] In stacked uncommitted work, classify each changed file against its own task baseline before judging scope drift or completion; a shared owning doc can legitimately carry edits from multiple approved tasks.

### 2026-11-29 — Clear-search reviewer/validator lessons

- **A DOCS-SYNC CLEARED verdict covers drift, links and status alignment — reviewers must still compare touched page docs against source for factual claims (2026-11-29):** gate clearance is not source-truth certification.
- **When external commits are accepted, review the remaining remediation diff on its own merits instead of re-litigating the accepted source commit (2026-11-29):** verify the baseline, then judge only what is still uncommitted.

### 2026-11-29 — Final highlight/mobile-search reviewer/validator lessons

- [architecture] When external commits land mid-review, pin the reviewed commit and prove `git diff <reviewed>..HEAD` is docs-only before accepting the tested source as authoritative.
