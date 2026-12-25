# Lessons: Permissions and routing

> Roles, security rules, guards, URL shapes, navigation. Search this file by keyword; don't read it whole. Index: `.ai/memory/lessons-learned.md`.

### 2026-09-21 — Rules `roles` block: dropping `type` from the model left stale rule clauses that would hard-deny every role write

| Field          | Value |
|----------------|-------|
| **Category**   | architecture |
| **Issue**      | The bitmask refactor removed `Role.type` and `Role.permissions: string[]`, but a rules-only view of the `roles` match block still carried `create … type == 'custom'` and `update … request.resource.data.type == resource.data.type`. After the app stops writing `type`, the update equality clause evaluates `null == null` on a fresh doc (succeeds) but the create gate `type == 'custom'` would **deny every org role create** — including the client's `useRoleSeed` bootstrap, leaving new orgs with no roles. The naive plan remediation ("create → isSuperAdmin() only") would have the same effect. |
| **Fix**        | `create` now allows org admins (venue_owner/manager) **only when `request.resource.data.kind in ['manager','hostess','staff']`** — the three seeded defaults — keeping `ensureOrgDefaultRoles` seeding working while blocking arbitrary custom-role creation; `update` dropped the `type` equality entirely (kept `organizationId` immutability); `delete` → `isSuperAdmin()` only (roles are never user-deletable). Deviation from the plan's literal "isSuperAdmin() only" is documented in `docs/security/roles-refactor.md` §2. Rules emulator suites re-verified (users + roles green). |
| **Prevention** | When a model field is deleted, audit EVERY rule branch (create/update/delete) for the deleted field's clauses — a leftover equality clause silently hard-denies a whole operation. Keep create-gates aligned with whatever the client must still bootstrap (seed paths need a payable rule path). Assert verdicts (allow/deny) in `scripts/rules-tests/*`, never error text. |
| **Files**      | `.config/firebase/firestore.rules`, `scripts/rules-tests/roles-rules.test.mjs`, `docs/security/roles-refactor.md` |

### 2026-09-21 — Phase 1 ships `hasPermission`/mask utilities but NO in-app enforcement — by design

| Field          | Value |
|----------------|-------|
| **Category**   | architecture |
| **Issue**      | The bitmask refactor (Phase 1) adds the centralized `hasPermission`/`hasCapability`/`countRoleActions` utilities and the fixed three-default role model, but the plan explicitly DEFERS enforcement (Phase 2): no `useCan()`, no nav/route/button gating, no per-resource rules mirroring. Treating "unused utility" as dead code and deleting it — or wiring execution-side gating prematurely — breaks the phase contract and the 90% coverage/APP-scope gates. |
| **Fix**        | Kept Phase 1 strictly at: model/type rewrite, 11-doc catalog, seed services + runtime legacy upgrade, edit-only UI (mask checkboxes + captions), rules seed-only create + super_admin-only delete, migration script, docs. Utilities are unit-tested (34 tests) and READY for Phase 2 consumers; documented boundary in `docs/security/roles-refactor.md` §6. |
| **Prevention** | Before coding, check the phase boundary section of the active plan. "Unused" exports that are part of an approved phased rollout are deliverables, not dead code. |
| **Files**      | `src/utils/permission.ts`, `src/modules/permissions/**`, `docs/security/roles-refactor.md` |

### 2026-08-11 — Firestore `users` create asymmetric pivot → P0 privilege escalation (cross-tenant RW/D)

| Field          | Value |
|----------------|-------|
| **Category**   | architecture |
| **Issue**      | The Firestore rules `users` **create** path lets a self-registering user write **any** `role`/`organizationId`/`venueIds` onto their own `users/{uid}` (only `uid == userId` required), while the **update** path is pivot **add-only** (identity fields frozen after onboarding). Because `getUserRole()/getUserOrgId()` read `users/{uid}`, a create-time forged `role: 'super_admin'` + arbitrary org/venue pivots **immediately escalates to super_admin** → bypasses every org-scope gate → cross-tenant read/write/delete. The update path is safe; the **create/update asymmetry is the hole**. |
| **Fix**        | **RESOLVED 2026-09-20** (was: "Planned — docs only, this phase"). P0: `.config/firebase/firestore.rules` `users` create is now whitelisted — self-create may only write identity fields (`uid`, `email`, `createdAt`, names) with NO `role`/`organizationId`/`venueIds`, plus a narrow owner-bootstrap exception (`organizationId == auth.uid && role == 'venue_owner'`, empty `venueIds` only). P1: org-mate create/update `role` constrained to `['venue_owner','manager','hostess','staff']` (never `super_admin`). A second P0 vector found during the fix: self-update was pivot **add-only** (could ADD `role:'super_admin'` to a role-less register doc) → now strictly pivot-IMMUTABLE. Verified via Firestore rules emulator: 29/29 assertions pass (`npm run test:rules`). Evidence: `docs/security/security-audit.md` (remediation section) + `docs/security/fix-plan.md` (per-item ✅). |
| **Prevention** | When auditing rules, check **create and update branches independently** — a hardened update path with a loose create path is a vulnerability, not a feature. Always pivot on `request.resource.data` (create) vs `resource.data`+`request.resource.data` (update) and diff the two. Verify what's actually **wired** (`.config/firebase/firestore.rules` via `firebase.json`), not what `.ai` claims was a "177-byte stub". |
| **Files**      | `.config/firebase/firestore.rules` (rules), `docs/security/security-audit.md`, `docs/security/fix-plan.md` |

### 2026-08-24 — Route-level guards need persist-whitelisted state, same change

| Field          | Value |
|----------------|-------|
| **Category**   | architecture |
| **Issue**      | A guard that decides routing from Redux state only works across refreshes if that state is in the slice's redux-persist whitelist. Adding guard-deciding state without whitelisting it makes the guard silently defeat itself on refresh. |
| **Fix**        | OnboardingGuard keys off `selectIsOnboardingComplete` (completedSteps, already whitelisted in `src/redux/venue/persistedObject.ts`). Go-to-Venues skip persists via `setCompletedSteps([1,2,3,4])`. |
| **Prevention** | Any new route guard: verify its selector's state field is persist-whitelisted in the SAME change; add a refresh-simulation test seeding the store. |
| **Files**      | `src/modules/authorization/components/OnboardingGuard.tsx`, `src/modules/routes.tsx`, `src/modules/venues/pages/VenuesOnboardingPage.tsx` |

### 2026-08-24 — Pathless route groups are the pattern for URL-proof routes

| Field          | Value |
|----------------|-------|
| **Category**   | architecture |
| **Issue**      | Protecting a single route by adding redirects inside the page component couples pages to entry logic and creates bounce loops when two pages redirect at each other. |
| **Fix**        | Wrap the target path in a pathless group `{element: <Guard/>, children: [...]}` (pattern: AuthorizationGuard → DashboardGuard → now OnboardingGuard chain). Pages stay redirect-free; loop structurally impossible. |
| **Prevention** | Never implement "page X may not render unless Y" as an in-page conditional redirect when a sibling page navigates to X — use a route-level guard group instead. |
| **Files**      | `src/modules/routes.tsx`, `src/modules/authorization/components/OnboardingGuard.tsx` |

### 2026-08-17 — Roles & Permissions feature pipeline

- **Fallback symmetry:** when one consumer of a Firestore collection gets a constants fallback for empty data, every sibling consumer needs it too — an empty seeded collection is a reachable state (RoleFormDialog dead-ended while PermissionCatalogTab self-healed).
- **Seed init gates on SUCCESS, not attempt:** a one-shot ref-guarded initialization that gates on attempt turns a transient seed failure into a permanent feature dead-end for the page lifetime.
- **Invalidation keys must match query shapes:** a dead key (roleKeys.byOrganization vs the actual roleKeys.list) silently gives false cache-hygiene confidence.
- **Delete-safety guards block by default:** treat query loading/error/empty as DISTINCT states and default to blocking, never permissive; re-verify mode inside the confirm handler (TOCTOU) — emptying users to [] made every role deletable while the users query was pending.
- **Reset-to-default must close or re-prefill the open edit form:** otherwise a stale form Save silently overwrites the restored defaults.
- **Service layer needs minimal defensive guards:** block system-role rename/delete in the service even when the UI already blocks — cheap insurance against future consumers / client bugs on permissive Firestore rules.
- **Interface types must be honest:** Role.createdBy was typed `string` while written as null — type it `string | null`.

### 2026-08-29 — form gating + MUI header polish

- **URL-driven modal state: async guards must gate on data, not just the action string (2026-08-31):** deep-linking to `/edit`/`/details` before reservations load can flash the wrong modal then disappear. Pattern: detail `open = action==='details' && !!record`; edit `open = (add|edit) && (action!=='edit' || !!record)` — gate modal open on server-state presence, not just the route suffix. Test "no modal flash while data loads".
- **Status→route maps must pair a happy-path map with a degenerate-status guard (2026-08-31):** `TABLE_ACTION_BY_STATUS = {free:'add', reserved:'details', occupied:'edit'}` plus an explicit reserved-but-no-ACTIVE-reservation→`add` guard prevents the classic bug of editing a stale (completed/cancelled) reservation doc via `/details`. Verify BOTH the normal map AND the degenerate branch in tests.
- **Deriving the return path from current URL state (not capturing it at click time) preserves query params across modal lifecycle (2026-08-31):** build `plainFloorPath` from `searchParams.get('highlight')` at render time, and close/check-in `navigate(plainFloorPath)` — the highlight survives close/back regardless of when the modal opened. Capturing the path in a callback at click time loses params added later.

### 2026-09-01 — delete-guard patterns + documentation epistemology

- **Delete-guard contract lives in query construction, not assertion wording (2026-09-01):** pin `where()` field/collection args in delete-guard tests; "error thrown + no delete" passes green even if a referenced field was renamed — the test asserts behavior, not contract correctness. Always include an assertion on the Firestore path (collection name, field name) the guard actually queries.
- **Derived query guard beats denormalized `is_used` flag for delete-blocking (2026-09-01):** no schema change/migration, cannot drift. The flag only adds value if the hot-path display needs a pre-computed lookup — otherwise the query guard alone is strictly superior (zero maintenance, zero migration, zero drift risk).

### 2026-09-02 — dialog slotProps stability, tsconfig variant sweep, merge-site spread order

- **When swapping one loading indicator for another in a component, the strongest regression guard is asserting exactly ONE progressbar renders (`getAllByRole('progressbar').length === 1`) — catches ghost overlays that a simple presence check misses (2026-09-02):** `getByRole('progressbar')` passes if ANY progressbar exists; it cannot detect that both old and new indicators render simultaneously. Exactly-one count assertion is the minimal regression guard for indicator swaps.

### 2026-09-08 — route-guard testing discipline

- **Route-guard branch reordering changes security posture — pin ALL 4 state-combination branches in tests (auth×venue×onboarding), not just the changed one (2026-09-08):** reordering guard branches silently reprioritizes which condition wins when multiple are true; testing only the touched branch leaves the other three unverified and vulnerable to precedence regressions. Every branch-reorder must assert all N×M×... state combinations that feed the guard.
- **When both redirect branches of a guard set navigation state, a from-probe test asserting that state makes the bounce-back contract observable — OnboardingGuard test lacks it (parity gap) (2026-09-08):** if both redirect branches of a guard write navigation state (e.g. `{from: location}`), tests must assert that state on the bounce-back destination to prove the contract is upheld. A guard without this assertion is a parity gap — the from-state exists in code but is never verified, leaving silent contract drift possible.

### 2026-09-08 — onboarding exit-loader: page-owned navigation

- **`completeStep(n)` silently no-ops when the step is already completed — handlers that rely on it flipping `isOnboardingComplete` strand the page on a permanent loader; exit/skip paths must force-complete via `setCompletedSteps([...])` and pin with a regression seed like `[1,2,4]` (2026-09-08):** the completion-watcher only navigates when completion actually flips, so an idempotent `completeStep` on an already-done step (auditor HIGH) hangs the whole page with no escape.
- **Exit handlers mutate state (`isLeaving` + Redux dispatch) but must NEVER call `navigate` directly — the completion-watcher effect owns routing (2026-09-08):** page-owned navigation keeps components presentational (`onGoToVenues`/`onSkipStep` fire callbacks only) and makes "navigates exactly once with replace:true" trivially assertable.
- **Swapping the whole page to a loader unmounts the triggering control, which naturally prevents double-click re-entry — usually more robust than adding a `disabled` guard (2026-09-08):** the Go-to-Venues/Skip buttons disappear in the same React commit as `isLeaving`, so a second click cannot land.

### 2026-09-09 — CreateStaffDialog gating, stale-guard refs, service batching, SR error lists

- **Stale-guard ref pattern for dialog-driven async (2026-09-09):** set a claim on trigger, check on resolution; if the dialog closed, void the claim (open flushes state) — the go-to for UI-interaction fetches that may resolve after close.
- **Dynamically-populated error-context lists need SR announcements (2026-09-09):** role=list/listitem + `aria-labelledby` + `aria-live=polite` so screen readers announce async content.

### 2026-09-13 — role-dialog footer harmonization, system-type guards, sibling layout over event-hacks

- **A "system-only" contract still needs the type check in the component (2026-09-13):** `canReset = isEditMode && role?.type === 'system' && Boolean(onReset)` — never rely on caller wiring alone (`onReset` is only passed for system roles in `PermissionsPage`); encode the domain check where the affordance renders.

### 2026-09-13 — EventAllTablesPage guest search (fallback-chain reuse, discriminating fixtures)

- **A search filter that matches displayed text must reuse the display's EXACT fallback chain (2026-09-13):** `EventAllTablesPage`'s guest search filters against `guestLookup.get(res.guestId) ?? 'Unknown'` (src/modules/tables/pages/EventAllTablesPage.tsx ~L339, the same chain the cards render) — a `!== undefined` guard silently diverges from a `|| 'Unknown'` fallback on the missing-profile path, so the filter can match strings users never see.

### 2026-09-15 — URL path-shape refactor (floor → floors, table= → /tables/:id/edit)

- **URL-shape refactors: grep BOTH directions across src (old AND new shapes), not just route templates (2026-09-15):** one sweep caught every straggler builder/parser/test pin; exclude `table={...}` JSX-prop matches from URL-segment greps (false positives) — assert the URL-specific pattern (`table=$`, `table=`) or filter props.
- **Legacy dead navigate inside a route-change scope: leave untouched per plan, but log a follow-up ticket (2026-09-15):** TableCard L51 `navigate('/events/${eventId}/floor')` targets no registered route (catch-all); silent dangling navigation gets re-flagged by later audits if undocumented.

### 2026-09-15 — Edit-dialog route canonicalization (/edit suffix on 4 routes)

- **URL canonicalization verification: grep every bare producer prefix `navigate(\`/venues/${` — every match must prove its suffix (`/edit`, `/details`, `/floors/...`, `/add`) (2026-09-15):** route-template greps alone miss builders that skip the new suffix; the zero-leaves gate (0 matches that don't terminate in a known suffix) catches missed spots in one pass.
- **Do NOT switch param-driven edit detection (`Boolean(param)`) to `endsWith('/edit')` during URL canonicalization (2026-09-15):** `/edit` is a UI-shape convention, not a mode contract; suffix-agnostic detection survives any future shape change — auditor/reviewer both gate on that exact anti-pattern being introduced.
- **Real-router suites and mocked-router suites need different URL-refactor verification (2026-09-15):** Venues/FloorMaps use real `MemoryRouter`+`<Routes>` (test-local route tables must stay in lockstep with fixtures); Events/Staff module-mock `useParams`/`useLocation` so GREEN TESTS DON'T PROVE routes.tsx — those two pages rest on static routes.tsx greps (verified, clean).
- **Route ranking: `/floor-maps/floors/:floorMapId/edit` (3 static segments) and `/floor-maps/:floorMapId/edit` (1 static + 1 dynamic) cannot shadow each other (2026-09-15):** static-segment preference + segment-count mismatch kills cross-matching; audit ranking only when two routes share segment depth and static prefix.
- **Legacy bare URLs (`/venues/v1` old shape) fall to catch-all `*` → `/` silently after canonicalization (2026-09-15):** accepted product cost, no redirect shims; record it as remaining-risk so later audits don't re-flag deep-link loss as a regression.

### 2026-09-15 — Reservations edit route canonicalization (4th `/edit` instance)

- **Canonicalization sweep = producer grep + ROUTE-PARAM grep, not just navigation templates (2026-09-15):** `:reservationId` appears in routes.tsx rows, test pathname fixtures, assertion literals, AND test titles — grep the param-string itself (`reservations/:reservationId`) across src; every hit must prove its suffix (`/edit`, `/details`, `/assign/`, floors-family). One miss = a test fixture silently testing the old bare shape.
- **Illustrative URL patterns in design docs are NOT route registries — enumerate a frozen-touch list (2026-09-15):** `responsive-strategy.md` L243 `/reservations/:reservationId` (mobile details-pages pattern, no `operations/` prefix) and legacy `/events/:eventId/floor` refs across 5 docs are deliberate no-ops — without an explicit scope-touch list in the plan, planner/docs-writer/auditor each re-litigate them.
- **Same-shape param-tail corners (details vs edit, assign vs `:id`) + old-shape deep-links → accept-and-note, never shim (2026-09-15):** `/edit` vs `/details` are disjoint static tails; `/operations/reservations/assign/edit` ties by rank → earlier row → guard error path either way; old bare deep-links → catch-all `/`. Recording them in the report stops future audits reopening them as regressions.

### 2026-09-23 — Deployed Firestore rules lagging repo rules silently DENY the org-role seed (page shows "No roles yet")

| Field          | Value |
|----------------|-------|
| **Category**   | firebase / ops |
| **Issue**      | `/admin/roles` showed "No roles yet" after the bitmask CRUD refactor, even on hard reload, and legacy `type:'system'` role docs kept reappearing in Firestore after deletion. The app's seed (`ensureOrgDefaultRoles`) writes `roles/<orgId>:<kind>` with a `kind` field and **no `type` field** (refactor removed `Role.type`), but the **deployed** ruleset (2026-09-20, commit before `272d706` rules change) still gated `roles` create on `request.resource.data.type == 'system'` → seed create was `PERMISSION_DENIED` → no org-scoped role docs ever existed → page empty state. The stale live rules ALSO still allowed any authenticated user to create legacy `type:'system'`/`organizationId == null` docs, which is why phantom legacy docs reappeared. Repo rules (`272d706`) matched the new app model but were **never deployed** — `.ai/rules/firebase-rules.md` even flagged deployment as UNVERIFIED. |
| **Fix**        | Diagnosed with firebase-tools v15 REST queries: compared live rulesets (`firebaserules.googleapis.com/v1/projects/<id>/rulesets`) vs repo `.config/firebase/firestore.rules`, confirmed the user doc's `role:venue_owner, organizationId:uid` would satisfy the new rules, then deployed: `firebase deploy --only firestore:rules --project tabletuneio` (new ruleset live, verified via rulesets list). Deleted the lingering legacy `roles/{hostess,manager,staff,venue_owner}` docs with admin REST deletes (safe — no user `roleId` referenced them). Roles now seed correctly on next mount. |
| **Prevention** | After ANY rules-file commit, verify the **live** ruleset matches (rulesets list via REST; `firebase deploy --only firestore:rules` has no dry-run gate for drift). When a client write fails `PERMISSION_DENIED` but local rules look correct, assume repo ≠ deployed. Check the live rules BEFORE debugging app code: `getUserRole()`/`getUserOrgId()` gates (user doc `role`/`organizationId`) must match what seed writes. Legacy `type:'system'` docs cannot reappear once the new ruleset is live (create now requires `kind` + org ownership). |
| **Files**      | `.config/firebase/firestore.rules`, `src/services/roles.ts` (`ensureOrgDefaultRoles`), `src/modules/permissions/hooks/useRoleSeed.ts`, `docs/archive/security/2026-09-21-roles-permissions-bitmask-refactor.md` |

### 2026-09-29 — Roles/Permissions Phase-2 finish (rules can() write gates, app permission gates)

- **App-rules parity drift is bidirectional — verify the app gate is at least as strict as the rules' enum gate (2026-09-29):** `/admin/roles` was gated on capability `roles.manage` while rules authorize role writes by enum (`roleIn(['venue_owner','manager'])`). A custom role holding `roles.manage` would see a page whose writes the rules refuse. Fix: `PermissionGuard` gained a `roles?: UserRole[]` allow-list and the route used `capability='roles.manage' roles={['manager']}` — app never shows a surface the rules will deny. When adding a rule-gated write surface, check BOTH directions of the parity.

### 2026-10-17 — Settings hub (authorization predicate extraction, stale-ref sweep)

- **Extract shared authorization predicates into `@utils/permission` instead of copying them per module (2026-10-17):** the route guard, nav drawer and settings hub now share ONE fail-closed evaluator (permission-expression evaluation + role allow-list) instead of per-module copies. The 39-test guard suite stayed green through the refactor — evidence a single evaluator is at least as strict as the deleted copies. Copied predicates drift fail-open; consolidate at the first repetition.
- **"Active nav item" is meaningless without a persistent sidebar — verify nav claims against the app's actual navigation model, not the request's wording (2026-10-17):** a request phrased as "highlight the active nav item" cannot be honored as written because TableTune's `NavigationDrawer` is `variant='temporary'` (overlay, no persistent sidebar to hold an active state). Check the real navigation model before implementing nav-state phrasing.

### 2026-11-21 — Analytics & Reports pipeline (reviewer/auditor/validator/designer)

- **Backfill only genuinely ABSENT capability keys (2026-11-21):** unconditionally reassigning keys revokes operator-granted capabilities; guard against the ORIGINAL object and beware zero-filled placeholder maps that make `hasOwn()` true for legacy docs.
- **Guard sibling legacy fields in the same mapper (2026-11-21):** guarding one legacy field access (e.g. `Array.isArray(tags)`) without its sibling string fields just moves the crash to the label builder on the next malformed document.

### 2026-11-22 — roster-based Users chart

- **Derive "current venue" rosters from `venueIds` + active-owner-by-UID only (2026-11-22):** role/orgId-based admission leaks cross-tenant users.

### 2026-11-22 — Analytics venue filter + style parity

- **Page-local venue scoping must split query inputs from gating flags (2026-11-22):** derive every query input (`id`/`orgId`/`ownerId`) from the role-aware venue descriptor, but take only gating flags (`venuesResolved`/`isLoading`/`isError`) from the global active venue — mixing the two creates cross-tenant pairs.
- **A tenant-change reset must key on global tenant identity, never the page-local selection (2026-11-22):** keying on a local venue pick wipes its own filter state; reseed the filter factory with the newly resolved active venue.
- **The strongest cross-tenant guard is a deliberately-mismatched-scope test (2026-11-22):** pass a scope different from the global active venue and assert ALL reads, filter options, labels and mapper inputs use that scope — line coverage alone cannot prove scope isolation.

### 2026-11-27 — reviewer/validator lessons

- **Privileged Admin SDK CLIs must fail closed on unknown flags and echo the resolved project/mode before writes (2026-11-27):** silent fallback risks the wrong project.

### 2026-11-29 — Wait-list Event dropdown

- [typescript] Persisted date strings can be absent or non-string: guard the runtime shape before `.slice()`/formatting and validate real calendar dates (not just a regex prefix) before display or defaulting.

### 2026-11-29 — Staff/Event pagination reviewer/tester lessons

- **Verify the installed router version does not key the matched element when testing route-driven dialog state with local page state (2026-11-29):** a real-router harness can silently remount the page and invalidate the test.

### 2026-12-25 — Whole-app bug hunt

- **A switch in the UI is not a lock (2026-12-25):** "Active" on the Staff page was stored but nothing read it, so a turned-off person kept full access. `getUserOrgId()` in the rules and `isAccountOff()` in the app now decide it. For every new setting, ask what enforces it.
- **The booking rules are close to Firestore's limit of 1000 evaluated expressions (2026-12-25):** one extra check in `getUserRole()` broke saving a booking with two tables, with a plain permission-denied. After touching a shared rule function run the venue-schedule rules test, not only the one for your change.
