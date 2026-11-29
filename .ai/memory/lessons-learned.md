# Lessons Learned

> Living document. Add entries whenever a recurring pattern of mistakes is identified and fixed.
> Agents: read this before starting any task to avoid repeating these mistakes.

## Format

Each entry follows this template:

| Field          | Description                                                                     |
|----------------|---------------------------------------------------------------------------------|
| **Date**       | When the fix was applied                                                        |
| **Category**   | One of: dependencies, typescript, documentation, testing, linting, architecture |
| **Issue**      | What went wrong                                                                 |
| **Fix**        | What corrected it                                                               |
| **Prevention** | How to notice/avoid it next time                                                |
| **Files**      | Files changed in the fix                                                        |

---

## Entries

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

### 2026-09-21 — `vi.clearAllMocks()` does NOT reset implementations; a rejected mock leaks into later tests and poisons seeding tests

| Field          | Value |
|----------------|-------|
| **Category**   | testing |
| **Issue**      | In `src/services/__tests__/roles.test.ts`, a "throws FirestoreServiceError" test set `updateDocMock.mockRejectedValue({code:'firestore/not-found'})`. `beforeEach(() => vi.clearAllMocks())` clears call records but keeps implementations, so the rejection leaked into the `ensureOrgDefaultRoles` seeding tests — their legacy-upgrade path also calls `updateDoc` (manager doc exists with `capabilities === undefined`), which then rejected with "Document not found" and failed seeding. |
| **Fix**        | Switched the service test `beforeEach` to `vi.resetAllMocks()` so every test starts with fresh no-op implementations and sets exactly what it needs. |
| **Prevention** | When a test file sets `mockRejectedValue`/`mockResolvedValue` per test, use `resetAllMocks()` (resets implementations) or explicitly re-implement every mock each test — never rely on `clearAllMocks()` + test-ordering to isolate. Failures that look like the implementation is broken but only occur later in the file are the classic leak signature. |
| **Files**      | `src/services/__tests__/roles.test.ts` |

### 2026-09-21 — firebase-admin `cert()` validates the RSA private key: a fabricated dummy service-account JSON fails with "Failed to parse private key"

| Field          | Value |
|----------------|-------|
| **Category**   | testing |
| **Issue**      | When validating the Firestore migration script against the emulator, a hand-written dummy SA JSON with a fake PEM (`-----BEGIN PRIVATE KEY-----` + junk) failed at `initializeApp({credential: cert(creds)})` with `FirebaseAppError: Failed to parse private key` (Node's OpenSSL decode error), even though the Admin SDK talks only to the local emulator and never uses the credential for auth. |
| **Fix**        | Generated a REAL RSA key (`openssl genrsa 2048`) and embedded it in the dummy SA JSON. With `FIRESTORE_EMULATOR_HOST` set, the Admin SDK then connects to the emulator fine with the (unused) dummy credential. Migration validated end-to-end: dry-run writes nothing, apply converts correctly, re-apply is a no-op, `--purge-custom` deletes only kind-less docs. |
| **Prevention** | For Admin-SDK-vs-emulator validation, either generate a real throwaway key with `openssl` or use `firebase-admin` test creds; don't paste pseudo-PEM. Also note ESM module resolution: aux scripts mounted OUTSIDE the repo (`/aux`) cannot resolve the workspace's `node_modules` — run them from inside the workspace tree (or copy them in), and clean up after. |
| **Files**      | `scripts/migrate-role-bitmasks.mjs` (validated, no production run) |

### 2026-09-20 — Rules emulator "evaluation error" on cross-doc get/exists is deny-safe; and don't let earlier tests delete shared fixtures

| Field          | Value |
|----------------|-------|
| **Category**   | testing |
| **Issue**      | While adding `scripts/rules-tests/roles-rules.test.mjs`, three expected-ALLOWED assertions failed with `evaluation error at L163:24 for 'update'`. Root causes were TWO separate things: (1) the test suite had **deleted the very role docs it later assigned** — section "delete" tests removed `roles/org-a:manager` + `roles/org-a:bouncer` before the roleId-assignment section referenced them, so the lookup hit a missing doc and denied; (2) in the rules emulator, `exists()`/`get()` on a missing doc — or on a doc whose own read rule denies the caller — surfaces as an **"evaluation error"** (deny-safe) instead of a clean `false`/`null`. The production engine evaluates cross-doc `get()/exists()` without consulting the target's read rules and returns `null` for missing docs, so it DENIES identically — the "error" is noise, not a security or correctness bug. |
| **Fix**        | Re-seeded the default + custom role docs (security-disabled context) immediately before the assignment section; removed a temporary probe (`scripts/rules-tests/probe-roleid.mjs`) that isolated the behavior across rule variants (colon vs no-colon ids, scalar vs map-param `$()` substitution, `.data.get()` null-safety). Verified colon ids (`org-a:manager`) work: own-org → ALLOWED, cross-org → DENIED, dangling → DENIED. Full `npm run test:rules` (users + roles suites) green. |
| **Prevention** | For any rules test that expects an operation to be ALLOWED and gets denied: FIRST check whether an earlier test in the same emulator run mutated/deleted the referenced document (order-dependent fixtures). "Evaluation error" in emulator output does not mean the rule is broken — build a small allow/deny matrix probe around the exact lookups (existing own-org / existing cross-org / missing) and assert the VERDICTS, not the error text. Remember `get()/exists()` cross-doc reads are exempt from rules authz in production; never gate a check on the presence of a "clean" false. |
| **Files**      | `scripts/rules-tests/roles-rules.test.mjs`, `.config/firebase/firestore.rules` (unchanged — rules were correct), `package.json` |

### 2026-09-20 — Agent catalog snapshots at session launch: agent-mode config changes need a NEW session

| Field          | Value |
|----------------|-------|
| **Category**   | architecture |
| **Issue**      | `AGENTS.md` (and `opencode.json`) route ALL project work through the `orchestrator` subagent. During a security-fix session the orchestrator spawn failed with *"OpenCode's free tier can only be used from within OpenCode"* — the harness **catalog of agents/models is snapshotted at session launch**. Changing `default_agent`/agent-mode config, provider routing, or `.opencode/agents/*.md` permissions mid-session has NO effect on the currently running session's agent catalog; the new behavior only appears in a freshly launched session. |
| **Fix**        | Proceeded inline (Build mode) with full transparency, executed the rules P0/P1/P2 fixes + emulator verification directly, and reported the routing deviation to the user. To get orchestrator routing: launch a NEW session after config changes. |
| **Prevention** | Verify agent/model spawn availability at session START (a probe `task` to the orchestrator) before planning around it. If a subagent spawn fails with a provider/catalog error, do not retry the same spawn repeatedly — either fall back to inline execution (documented) or restart the session. Check `opencode.json` + `.opencode/agents/` only in a fresh context. |
| **Files**      | `.config/firebase/firestore.rules`, `scripts/rules-tests/users-rules.test.mjs`, `docs/security/fix-plan.md`, `docs/security/security-audit.md`, `.ai/rules/firebase-rules.md`, `.ai/skills/firebase/SKILL.md`, `.ai/architecture/permissions-matrix.md`, `.ai/context/known-issues.md` |

### 2026-09-20 — Firestore rules emulator needs Java 21; run it in a throwaway node:22 container

| Field          | Value |
|----------------|-------|
| **Category**   | testing |
| **Issue**      | `firebase emulators:exec` (firebase-tools v15) requires Java ≥21. The host had no Java, no passwordless sudo, and no `npx sudo`; `@firebase/rules-unit-testing` cannot talk to a mock server unless the rules emulator is running — rules work cannot be verified without it. |
| **Fix**        | Added `npm run test:rules` (`firebase emulators:exec --project demo-tabletune --only firestore "node scripts/rules-tests/users-rules.test.mjs"`) + devDeps `@firebase/rules-unit-testing@^5.0.2` + `firebase-tools@^15.30.2`. Emulator runs in a THROWAWAY `node:22` Docker container that downloads a Temurin 21 JRE tarball at runtime: `docker run --rm -v "$PWD:/workspace" -w /workspace node:22 bash -lc "curl -fsSL -o /tmp/jre.tar.gz 'https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jre/hotspot/normal/eclipse' && mkdir -p /opt/java && tar -xzf /tmp/jre.tar.gz -C /opt/java --strip-components=1 && export JAVA_HOME=/opt/java && export PATH=$JAVA_HOME/bin:$PATH && npm run test:rules"`. |
| **Prevention** | For rules changes: write `scripts/rules-tests/*.test.mjs` with `@firebase/rules-unit-testing`, and keep the docker-based runner as the canonical verification (host Java is not guaranteed). Emulator container leaves `firestore-debug.log` (git-ignored via `*.log`). Note: `npm install` of firebase-tools adds ~25 audit findings to the tree (transitive deps) — do not auto-fix; it's a devDep-only concern, flag it for the dependency-maintenance pass. |
| **Files**      | `package.json`, `package-lock.json`, `scripts/rules-tests/users-rules.test.mjs` |

### 2026-08-11 — Firestore `users` create asymmetric pivot → P0 privilege escalation (cross-tenant RW/D)

| Field          | Value |
|----------------|-------|
| **Category**   | architecture |
| **Issue**      | The Firestore rules `users` **create** path lets a self-registering user write **any** `role`/`organizationId`/`venueIds` onto their own `users/{uid}` (only `uid == userId` required), while the **update** path is pivot **add-only** (identity fields frozen after onboarding). Because `getUserRole()/getUserOrgId()` read `users/{uid}`, a create-time forged `role: 'super_admin'` + arbitrary org/venue pivots **immediately escalates to super_admin** → bypasses every org-scope gate → cross-tenant read/write/delete. The update path is safe; the **create/update asymmetry is the hole**. |
| **Fix**        | **RESOLVED 2026-09-20** (was: "Planned — docs only, this phase"). P0: `.config/firebase/firestore.rules` `users` create is now whitelisted — self-create may only write identity fields (`uid`, `email`, `createdAt`, names) with NO `role`/`organizationId`/`venueIds`, plus a narrow owner-bootstrap exception (`organizationId == auth.uid && role == 'venue_owner'`, empty `venueIds` only). P1: org-mate create/update `role` constrained to `['venue_owner','manager','hostess','staff']` (never `super_admin`). A second P0 vector found during the fix: self-update was pivot **add-only** (could ADD `role:'super_admin'` to a role-less register doc) → now strictly pivot-IMMUTABLE. Verified via Firestore rules emulator: 29/29 assertions pass (`npm run test:rules`). Evidence: `docs/security/security-audit.md` (remediation section) + `docs/security/fix-plan.md` (per-item ✅). |
| **Prevention** | When auditing rules, check **create and update branches independently** — a hardened update path with a loose create path is a vulnerability, not a feature. Always pivot on `request.resource.data` (create) vs `resource.data`+`request.resource.data` (update) and diff the two. Verify what's actually **wired** (`.config/firebase/firestore.rules` via `firebase.json`), not what `.ai` claims was a "177-byte stub". |
| **Files**      | `.config/firebase/firestore.rules` (rules), `docs/security/security-audit.md`, `docs/security/fix-plan.md` |

### 2026-08-24 — Loading-state header must structurally match loaded header

| Field          | Value |
|----------------|-------|
| **Category**   | architecture |
| **Issue**      | A loading early-return rendered PageHeader WITH onBack while the loaded state's custom header had none — back arrow appeared then vanished on data resolve (layout jump + phantom affordance). |
| **Fix**        | Loading branches must mirror the loaded header's STRUCTURAL props (onBack/onToggleDrawer), omitting only data-dependent ones (counts/tools/helper derived from data). Enforced app-wide across 8 pages. |
| **Prevention** | When adding a loading early-return: diff its header props against the loaded-path header line-by-line before committing. |
| **Files**      | `src/modules/venues/pages/VenuesPage.tsx`, 7 other page files |

### 2026-08-24 — isFetching guards are NOT dead after isLoading early-return

| Field          | Value |
|----------------|-------|
| **Category**   | typescript |
| **Issue**      | Dead-guard cleanup after an isLoading early-return nearly stripped `!isFetching` conditions — but isFetching is true during background refetches when isLoading is false; removing them would flash empty-state banners over stale data. |
| **Prevention** | Only strip `!isLoading &&` fragments post-early-return. Treat `!isFetching` as live logic (background refetch protection), never cleanup fodder. |
| **Files**      | `src/modules/tables/pages/TablesPage.tsx` (preserved) |

### 2026-08-24 — App-wide loading UX standard: header+divider+spinner only

| Field          | Value |
|----------------|-------|
| **Category**   | architecture |
| **Issue**      | Pages previously kept tabs/toolbars/search visible around an inline spinner during load — inconsistent and visually noisy. |
| **Fix**        | Standard: any page with header+divider renders ONLY shell > header(+divider) > centered <LoadingSpinner/> while isLoading. Skeletons fully removed app-wide; LoadingSpinner wrapper self-centers via flex + responsive minHeight floor ({xs:280, md:360}) so it centers in any parent context. |
| **Prevention** | New pages copy the PermissionsPage/VenuesPage early-return reference; do not reintroduce per-page inline loading chrome or MUI Skeleton. |
| **Files      ** | `.ai/context/component-architecture.md` (pattern rule), all applied page files |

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

### 2026-08-24 — Parallel agents race disk state; verify landed truth before documenting

| Field          | Value |
|----------------|-------|
| **Category**   | documentation |
| **Issue**      | Docs-writer ran concurrently with coder and documented a pre-write snapshot — docs claimed a guard "does not exist" while it was on disk; required a second correction pass. |
| **Fix**        | Re-verified disk via grep/glob from orchestrator; dispatched targeted docs fix-up with verified source truth. |
| **Prevention** | When dispatching parallel agents where one documents another's output, sequence them OR give the writer explicit "verify against source before writing" instructions and expect a reconciliation pass. |
| **Files**      | `docs/pages/onboarding.md`, `docs/pages/venues.md`, `.ai/architecture/route-hierarchy.md` |

### 2026-08-24 — 'First row of list query' is not 'the active record'

| Field          | Value |
|----------------|-------|
| **Category**   | typescript |
| **Issue**      | `useFloorMapsByVenue(...)[0]` returns most-recently-updated floor, not `activeMap === true`; multi-floor venues get wrong map prefilled in onboarding step 2 (pre-existing latent bug surfaced during review). |
| **Fix**        | Ticketed — purpose-built `useActiveFloorMap(venueId)` exists in `@/hooks/floorMaps.hooks`; swap recommended as follow-up. |
| **Prevention** | For semantic lookups prefer purpose-built single-record hooks/selectors over positional access into sorted lists. |
| **Files**      | `src/modules/venues/pages/VenuesOnboardingPage.tsx` (follow-up) |

### 2026-06-11 — react-konva version must match React major version

| Field          | Value                                                                                                                                                                                                                                                                                                                                                                                                                                       |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | dependencies                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Issue**      | Installed `react-konva@^18.2.16` and `konva@^9.3.22`, but the project uses React 19. The v18 line of react-konva internally references `React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED` (specifically `ReactCurrentOwner`), which was renamed in React 19 to `__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE`. This caused a runtime crash: `Cannot read properties of undefined (reading 'ReactCurrentOwner')`. |
| **Fix**        | Upgraded to `react-konva@^19.2.4` and `konva@^10.3.0`. The v19 line of react-konva is compatible with React 19. No API surface changes needed.                                                                                                                                                                                                                                                                                              |
| **Prevention** | Before installing any package, check its peer dependency requirements against the project's React version. Rule: `react-konva` + `konva` versions must match the React major version: `react 18 → react-konva 18.x` and `react 19 → react-konva 19.x`.                                                                                                                                                                                      |
| **Files**      | `package.json`                                                                                                                                                                                                                                                                                                                                                                                                                              |

### 2026-06-11 — Clear Vite cache after package upgrades

| Field          | Value                                                                                                                                                                                                                                                                                                              |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | dependencies                                                                                                                                                                                                                                                                                                       |
| **Issue**      | After upgrading react-konva/konva in `package.json` and running `npm install`, the runtime error persisted. This was because Vite's pre-bundled dependency cache (`node_modules/.vite/deps/react-konva.js`) still contained the old v18 bundle. Vite doesn't automatically invalidate this cache on version bumps. |
| **Fix**        | Deleted `node_modules/.vite/` so Vite re-bundles from the fresh `node_modules` on next page load. Alternative: run `npx vite --force`.                                                                                                                                                                             |
| **Prevention** | After ANY dependency version change, always run `rm -rf node_modules/.vite` or start the dev server with `npx vite --force`. Add to the dependency-update checklist.                                                                                                                                               |
| **Files**      | `node_modules/.vite/` (deleted)                                                                                                                                                                                                                                                                                    |

### 2026-06-11 — Valid standalone TypeScript/TSX in markdown code blocks

| Field          | Value                                                                                                                                                                                                                                                                                                                                                                                                              |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | documentation                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Issue**      | Several markdown code blocks in `docs/pages/floor-canvas.md` and `docs/pages/tanstack-query-hooks.md` contained content that isn't valid standalone TypeScript: (a) bare `{ ... }` at block start (ambiguous: block statement vs object literal vs type literal), (b) `function foo(): ReturnType` without a `{ }` body (only valid in `.d.ts` files), (c) unclosed JSX elements like `<Stage ... >` without `/>`. |
| **Fix**        | Wrapped bare type literals in `type X = { ... };`, converted bare object literals to `const x = { ... };`, changed `function` signatures to `type X = (params) => ReturnType;`, closed unclosed JSX with `/>`.                                                                                                                                                                                                     |
| **Prevention** | Every code block tagged `typescript` or `tsx` must be valid standalone TypeScript/TSX. Quick checklist: (1) does the block start with `{`? → wrap in `type`/`const`/`interface`. (2) does it use `function` without `{ }`? → convert to `type`. (3) are all JSX elements closed? → add `/>`.                                                                                                                       |
| **Files**      | `docs/pages/floor-canvas.md`, `docs/pages/tanstack-query-hooks.md`                                                                                                                                                                                                                                                                                                                                                 |

### 2026-06-11 — No empty lines within import groups

| Field          | Value                                                                                                                                                                                                                                                                                                                                                                                                      |
|----------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | linting                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Issue**      | Added `import type {Table} from '@/types/firestore';` in `tables.hooks.test.ts` with a blank line separating it from the preceding external type imports. ESLint's `import/order` rule with `newlines-between: 'always'` flags this because the blank line segments imports into groups, but this import is in the wrong position relative to the group ordering (`external → internal → parent/sibling`). |
| **Fix**        | Moved `import type {Table}` to sit with the other internal imports (after `import {FirestoreServiceError}`), respecting the ESLint group order. No blank lines within the same group.                                                                                                                                                                                                                      |
| **Prevention** | When adding a new import: (1) determine its group (external, internal, parent/sibling, index), (2) place it alphabetically within that group, (3) use blank lines ONLY between groups, never within a group. Rule: `import type` goes in its matching source group (external types with external, internal types with internal).                                                                           |
| **Files**      | `src/hooks/__tests__/tables.hooks.test.ts`                                                                                                                                                                                                                                                                                                                                                                 |

### 2026-06-11 — Extract duplicate test helpers to shared file

| Field          | Value                                                                                                                                                                                                                                 |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | testing                                                                                                                                                                                                                               |
| **Issue**      | `tables.hooks.test.ts` and `floorMaps.hooks.test.ts` both contained identical copies of `createTestQueryClient()`, `createWrapper()`, and `createTestContext()`. This violates DRY — when one needs to change, both must be updated.  |
| **Fix**        | Extracted the three functions to `src/hooks/__tests__/testUtils.ts`. Both test files now import from there.                                                                                                                           |
| **Prevention** | Before adding any helper function to a test file, check if a similar function already exists elsewhere. If the same pattern appears in 2+ files, extract to a shared `__tests__/testUtils.ts` in the nearest common parent directory. |
| **Files**      | `src/hooks/__tests__/testUtils.ts` (created), `src/hooks/__tests__/tables.hooks.test.ts`, `src/hooks/__tests__/floorMaps.hooks.test.ts`                                                                                               |

### 2026-06-11 — Type casting for Firebase Timestamp in fixtures

| Field          | Value                                                                                                                                                                                                                                                                                                                                     |
|----------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | typescript                                                                                                                                                                                                                                                                                                                                |
| **Issue**      | Test fixtures for `Table` and `FloorMap` interfaces contain `createdAt: {seconds: 1000, nanoseconds: 0}` — a plain object — but the interfaces expect Firebase `Timestamp` class instances. TypeScript rejects the structural mismatch: `{seconds: number, nanoseconds: number} is not assignable to type Timestamp`.                     |
| **Fix**        | Added `as Table` / `as FloorMap` type assertions on the fixture object definitions. This tells TypeScript to accept the structurally-compatible mock data without requiring a real `Timestamp` instance.                                                                                                                                  |
| **Prevention** | When creating fixtures for Firebase document interfaces that include `Timestamp` fields, always append `as InterfaceName` to the fixture definition. Never try to import and instantiate the real `Timestamp` class — it has complex internal state. Rule: `const mockDoc = { ..., createdAt: {seconds: N, nanoseconds: 0} } as DocType;` |
| **Files**      | `src/hooks/__tests__/tables.hooks.test.ts`, `src/hooks/__tests__/floorMaps.hooks.test.ts`                                                                                                                                                                                                                                                 |

---

### 2026-06-13 — Use `React.createElement` for custom test elements

| Field          | Value                                                                                                                                                                                                                                                                                                                                                    |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | typescript                                                                                                                                                                                                                                                                                                                                               |
| **Issue**      | Konva test mocks use lowercase JSX elements (`<group>`, `<circle>`, `<rect>`, `<text>`, `<stage>`, `<layer>`, `<shape>`) to create DOM elements that can be queried via `document.querySelector('group')`. TypeScript rejects these with `TS2339: Property 'X' does not exist on type 'JSX.IntrinsicElements'` because these aren't valid HTML elements. |
| **Fix**        | Replace JSX with `React.createElement('tag', props, children)` inside the mock functions. `React.createElement` accepts any string as the tag name without TypeScript validation, producing the same DOM elements at runtime.                                                                                                                            |
| **Prevention** | When writing a react-konva test mock that renders a DOM element for querySelector, use `React.createElement('tag', props)` instead of JSX `<tag .../>`. Never declare custom JSX intrinsic elements — it's fragile across React versions.                                                                                                                |
| **Files**      | `TableShape.test.tsx`, `FloorCanvas.test.tsx`, `TableLayer.test.tsx`                                                                                                                                                                                                                                                                                     |

---

### 2026-06-13 — Use `Parameters<typeof hook>[N]` for test parameter types

| Field          | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | typescript                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Issue**      | Tests for `useAutoCreateFloorMap` defined a local `QueryResultShape` interface to type the hook's parameter, with `data: {id?: string; name?: string; gridStep?: number} \| null \| undefined`. This didn't match the hook's actual parameter type `Pick<UseQueryResult<FloorMap \| null, FirestoreServiceError>, 'data' \| 'isLoading' \| 'isError'>` because `FloorMap` has many required fields. Result: `TS2345: Argument type is not assignable to parameter type`. |
| **Fix**        | Removed the local interface and used `Parameters<typeof useAutoCreateFloorMap>[1]` as the return type of the test helper function, with an `as` cast: `return {...} as Parameters<typeof useAutoCreateFloorMap>[1]`. This derives the type directly from the hook function signature, always staying in sync.                                                                                                                                                            |
| **Prevention** | Never re-define a function's parameter type in tests. Use TypeScript's `Parameters<typeof fn>[index]` utility type to derive the exact type from the implementation. This eliminates manual type alignment.                                                                                                                                                                                                                                                              |
| **Files**      | `useAutoCreateFloorMap.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                         |

---

## 9. Konva `<Text>` vertical centering

**Problem:** Setting `y` and `height` to center a text bounding box does not center the text glyphs visually — Konva
`<Text>` renders text at the top of the bounding box by default.

**Fix:** Always add `verticalAlign='middle'` when vertically centering text within a bounding box in Konva:

```tsx
<Text
    y={centerY - 10}
    height={20}
    verticalAlign='middle'
    ...
/>
```

**Why:** Without `verticalAlign='middle'`, the text baseline sits at the top of the bounding box, making it appear ~10px
too high relative to the shape center.

---

### 2026-07-02 — `as const` on union-typed test mock fields

| Field          | Value                                                                                                                                                                                                                                                                                                                          |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | testing                                                                                                                                                                                                                                                                                                                        |
| **Issue**      | Test mocks for `Event` had `status: 'confirmed'` inferred as `string`, but `Event.status` expects `EventStatus` union (`'draft' \| 'confirmed' \| 'completed' \| 'cancelled'`). TypeScript rejected: `Type 'string' is not assignable to type 'EventStatus'`. Same issue in `eventMapper.test.ts` for `mockFormValues.status`. |
| **Fix**        | Added `as const` to all literal union values in mock data: `status: 'confirmed' as const`. Also added missing fields (`status`, `category`) to `baseFormValues` in `useEventsCrud.test.tsx` to match the Zod schema.                                                                                                           |
| **Prevention** | When mocking data with union-typed enum fields, always suffix with `as const`. After changing any union type in Firestore types or Zod schemas, grep all test files for the old union values to find mocks that need updating. Check that mock form values include ALL required form schema fields.                            |
| **Files**      | `src/modules/events/__tests__/hooks/useEventsCrud.test.tsx`, `src/modules/events/__tests__/eventMapper.test.ts`                                                                                                                                                                                                                |

---

### 2026-07-02 — Konva Stage ref type in FloorCanvas tests

| Field          | Value                                                                                                                                                                                                                                                                         |
|----------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | typescript                                                                                                                                                                                                                                                                    |
| **Issue**      | `createStageRef()` returned `{ current: { draggable: vi.fn(), ... } }` which doesn't match `React.RefObject<Konva.Stage \| null>`. TypeScript rejected: `Type is missing 239+ properties from type Stage`.                                                                    |
| **Fix**        | Added return type annotation `React.RefObject<Konva.Stage \| null>` + `as unknown as Konva.Stage` cast on the `current` property. Added `import type Konva from 'konva'` for the type reference.                                                                              |
| **Prevention** | When mocking Konva refs in tests, always add the `Konva.Stage` type assertion. Pattern: `function createStageRef(): React.RefObject<Konva.Stage \| null> { return { current: { ... } as unknown as Konva.Stage }; }`. Import `import type Konva from 'konva'` at top of file. |
| **Files**      | `src/modules/floorEditor/__tests__/components/FloorCanvas.test.tsx`                                                                                                                                                                                                           |

---

### 2026-07-05 — CircularProgress replaces LinearProgress project-wide

| Field          | Value                                                                                                                                                                                                                                                                                             |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | styling                                                                                                                                                                                                                                                                                           |
| **Issue**      | Various pages used `<LinearProgress />` for loading states (full-page spinner that hides all chrome, or inline bar). This was inconsistent with the project's modern MUI aesthetic and created a jarring visual mismatch.                                                                         |
| **Fix**        | LinearProgress partially replaced. Still used in StaffPage loading state, CreateStaffDialog submission, EventFormDialog submission, VenuesPage loading, CreateVenueDialog submission, VenuesOnboarding. Prefer CircularProgress for new loading states. |
| **Prevention** | Prefer `<CircularProgress size={40} />` for new loading states. Don't assume all LinearProgress uses have been migrated. Check StaffPage, dialogs, and onboarding components before adding new LinearProgress. Use `CircularProgress` for any new data-fetching loading state. |
| **Files**      | `src/modules/tables/pages/TablesPage.tsx`, `src/modules/tables/pages/EventAllTablesPage.tsx`, `src/modules/floors/pages/FloorMapsPage.tsx`                                                                                                                                                        |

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

### 2026-07-02 — Broken JSX comment syntax in docs code blocks

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | documentation                                                                                                                                                                                                                                                                                                                                |
| **Issue**      | `docs/pages/floor-canvas.md` had JSX comments with spaces inside delimiters: `{/ * comment * /}` instead of `{/* comment */}`. Multi-line comment `{/ * bottom\nstatus\nbar(28\npx\n) *\n/}` broken across lines with spaces. Also a stray `}` on a separate line after a JSX comment close. IDE plug-ins parsing code blocks errored.       |
| **Fix**        | Replaced both broken comments with single-line `{/* bottom status bar (28px) */}`. Removed stray `}`.                                                                                                                                                                                                                                        |
| **Prevention** | When writing JSX comments inside markdown fenced code blocks: (1) ensure `{/*` and `*/}` have no spaces between the brace, slash, and asterisk characters, (2) keep comments single-line, (3) verify the code block can be copy-pasted as valid TSX. Run a quick check with `npx tsc --noEmit docs/pages/*.md` or grep for `{/ *` before PR. |
| **Files**      | `docs/pages/floor-canvas.md`                                                                                                                                                                                                                                                                                                                 |

---

### 2026-07-07 — Edit dialog close flashes create form

| Field          | Value                                                                                                                                                                                                                                                                                                                       |
|----------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | architecture                                                                                                                                                                                                                                                                                                                |
| **Issue**      | All edit dialogs used one state for both `open` prop and `editTarget`/`staff` prop. When closing, clearing the state immediately killed `isEditMode`. MUI Dialog keeps content visible during exit animation — user saw title/button flash to "Create" mode. Happened in events, floor maps, and staff forms independently. |
| **Fix**        | Split into two states: `isFormOpen` (controls `open` prop) and `editTarget` (controls values prop). `closeForm` only sets `isFormOpen=false`. `openCreateForm` clears `editTarget` before opening. Cleanup on successful mutation.                                                                                          |
| **Prevention** | Any new edit dialog MUST use two separate states: one for `open`, one for values. Never clear the values state in the close handler. Keep the pattern: `close → setIsOpen(false)` only. See `.ai/rules/react-rules.md#edit-dialogs`.                                                                                        |
| **Files**      | `src/modules/events/hooks/useEventsCrud.ts`, `src/modules/floors/hooks/useFloorMaps.ts`, `src/modules/staff/pages/StaffPage.tsx`                                                                                                                                                                                            |

---

### 2026-07-07 — type='number' fields lock to 0 on clear

| Field          | Value                                                                                                                                                                                                                                                                                    |
|----------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | forms                                                                                                                                                                                                                                                                                    |
| **Issue**      | Canvas width/height/grid step used `number` state with `parseInt` in onChange. When user cleared the field, `parseInt('')` returned `NaN`, which was converted to `0`. The controlled input re-rendered with `value={0}`, making it impossible to clear the field and type a new number. |
| **Fix**        | Changed `canvasWidth`, `canvasHeight`, `gridStep` from `number` to `string` state. `onChange` does direct string set — no `parseInt` interference. Empty string stays empty. Numbers parsed at submit time: `canvasWidth === '' ? 0 : parseInt(canvasWidth, 10)`.                        |
| **Prevention** | NEVER use `number` state with `type='number'` inputs and `parseInt` convert. Always use `string` state for number inputs. Parse at submit time. See `.ai/rules/react-rules.md#number-fields-string-state-not-number-state`.                                                              |
| **Files**      | `src/modules/floors/components/CreateFloorMapDialog.tsx`                                                                                                                                                                                                                                 |

---

### 2026-07-07 — Form validation fires on dialog open (onBlur + noValidate missing)

| Field          | Value                                                                                                                                                                                                                                                                                                                                                                                       |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | forms                                                                                                                                                                                                                                                                                                                                                                                       |
| **Issue**      | CreateFloorMapDialog had `onBlur` handlers on all fields. With `autoFocus` on the name field, opening the dialog focused the name field, then blur fired immediately on any interaction, showing "Name is required" before the user touched submit. Also, `<form>` was missing `noValidate`, so browser-native "Please fill out this field" appeared when submitting empty required fields. |
| **Fix**        | Removed all `onBlur` handlers (validate only on submit). Added `noValidate` to `<form>`. Removed unused `handleBlur`, `_touched`, `setTouched`.                                                                                                                                                                                                                                             |
| **Prevention** | New forms: (1) always add `noValidate` to `<form>`, (2) validate only in `handleSubmit` via Zod `safeParse`, (3) no `onBlur` validation — it fires prematurely on dialog open with autoFocus. See `.ai/rules/react-rules.md#validate-only-on-submit-no-onblur-validation`.                                                                                                                  |
| **Files**      | `src/modules/floors/components/CreateFloorMapDialog.tsx`                                                                                                                                                                                                                                                                                                                                    |

---

### 2026-07-07 — Save button not disabled until change in edit mode

| Field          | Value                                                                                                                                                                                                                                                                           |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | forms                                                                                                                                                                                                                                                                           |
| **Issue**      | Event form dialog and staff form dialog allowed clicking Save without any changes. User expected Save to be disabled until a field was modified.                                                                                                                                |
| **Fix**        | Events (RHF): added `(isEditMode && !isDirty)` to submit button's `disabled`. Staff (manual state): computed `hasChanges` comparing each form field against original staff values.                                                                                              |
| **Prevention** | Every edit dialog must disable Save until a field changes. RHF forms: `formState.isDirty`. Manual state forms: compute `hasChanges`. Create mode: always allow submit (fields start empty). See `.ai/rules/react-rules.md#save-disabled-until-change-dirty-check-in-edit-mode`. |
| **Files**      | `src/modules/events/components/EventFormDialog.tsx`, `src/modules/staff/components/CreateStaffDialog.tsx`                                                                                                                                                                       |

---

### 2026-08-09 — Grid child-index changes require a repo-wide doc sweep

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | documentation                                                                                                                                                                                                                                                                                                                                |
| **Issue**      | Adding a mobile-only feed heading as a new 2nd DOM child of `dashboard-active-grid` shifted LIVE STATUS from 2nd to 3rd DOM child and Recent Activity from 4th to 5th. The primary docs were updated, but `docs/features/live-status-card.md` silently kept "2nd DOM child" claims (3 sites) — caught only by review.                          |
| **Fix**        | Updated all 5 docs to "3rd DOM child (2nd *rendered*)" / "5th DOM child (4th *rendered*)" with a note that the display:none mobile heading occupies no grid cell. Document "DOM index vs rendered index" whenever a grid renumbering happens.                                                                                                 |
| **Prevention** | When a DOM-child index changes, grep EVERY doc referencing the grid (`grep -rn "grid child\|DOM child\|r2c2" docs/ .ai/`) and update all — not just files in the change's scope list. If a doc is out of scope, flag a follow-up pass in the same pipeline. |
| **Files**      | `docs/pages/dashboard.md`, `docs/features/recent-activity-card.md`, `docs/features/live-status-card.md`, `.ai/context/dashboard-data-contract.md`, `docs/pages/testing.md`                                                                                                                                                                   |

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

### 2026-08-09 — Gate visible headers on the data condition, not the loading flag

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | architecture                                                                                                                                                                                                                                                                                                                                 |
| **Issue**      | The feed heading must hide only when NO active event exists (req 2). Gating on `isLoading` instead of `hasActiveEvent` would hide it during the brief partial-load window (event query resolved, slower sources settling) — or show it over the no-event empty state. Also: the mobile copy lives INSIDE the loading-gated grid, so during partial load only the desktop instance renders.                     |
| **Fix**        | Gate on `hasActiveEvent` only. Documented partial-load behavior (desktop instance may show above the spinner) and added a dedicated test (`isLoading` + resolved event → exactly 1 instance + progressbar) plus an `isError` + active event test (gated on hasActiveEvent, not isError).                                                       |
| **Prevention** | When hiding/showing a header by data availability, gate on the data predicate itself, not loading/error flags; lock the exact partial-load and error-with-data states with tests — otherwise a refactor re-gating on `!isLoading` silently regresses the UX.                                                                                   |
| **Files**      | `src/modules/dashboard/pages/Dashboard.tsx`, `src/modules/dashboard/__tests__/pages/Dashboard.test.tsx`                                                                                                                                                                                                                                       |


---

### 2026-08-09 — Content-size hacks for grid bottom-alignment are one-directional

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | architecture                                                                                                                                                                                                                                                                                                                                 |
| **Issue**      | Bottom alignment between Recent Activity and Floor Preview relies on `alignItems: 'start'` + `alignSelf: 'stretch'` on the recent wrapper — this ONLY works while recent content stays SHORTER than the floor card (track height = tallest item). Adding the header Divider pushed recent over floor height → floor bottom floated above recent. User fixed via PAGE_SIZE 7→6 (content shrink) — recurrence #3 (10→8→6). |
| **Fix**        | PAGE_SIZE 6 + divider `mb: 2` keep recent below floor height; stretch pulls the bottom flush again. Robust alternative (floor wrapper `alignSelf:'stretch'` + floor Paper `height:'100%'`) was evaluated but NOT applied — user chose content shrink.                                                                                          |
| **Prevention** | Treat content-size knobs (PAGE_SIZE, margins) as fragile alignment fixes: every content-height change (row density, typography, pagination, divider margin) MUST re-verify bottom alignment at lg+. If the taller-of-the-two card ever flips, stretch silently stops working — the robust fix is symmetric stretch on BOTH wrappers + `height:'100%'` Papers, not more shrinking.                                  |
| **Files**      | `src/modules/dashboard/components/RecentActivityCard.tsx`, `src/modules/dashboard/__tests__/components/RecentActivityCard.test.tsx`                                                                                                                                                                                                          |

### 2026-08-09 — Value changes must sweep docs AND memory files

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | documentation                                                                                                                                                                                                                                                                                                                                |
| **Issue**      | PAGE_SIZE 7→6 + divider `mb` 1.5→2 claims live in 5+ doc sites AND `.ai/memory/lessons-learned.md` + `.serena` memories. Docs got swept, but hidden table rows in the SAME file (Dependencies + Test-Coverage tables) still said 7/page after prose was fixed, and the memory lesson kept a stale `12px` divider claim until validator flagged it. |
| **Fix**        | Swept every doc site + updated the memory lesson's divider claim to 16px. Rule: when a constant/margin value changes, grep the full symbol across docs/ + `.ai/` + `.serena/memories/` — same-file tables and memory files go stale silently.                                                                                                   |
| **Prevention** | Value-change checklist: grep the symbol (`PAGE_SIZE`, `mb: 1.5`, etc.) across ALL knowledge files, not just the page's feature doc; check Dependencies/Test-Coverage tables in the same file the prose was fixed in. Memory files are read by agents at task start — stale values there propagate.                                              |
| **Files**      | `.ai/context/dashboard-data-contract.md`, `docs/features/recent-activity-card.md`, `docs/pages/dashboard.md`, `docs/pages/testing.md`, `docs/architecture/firestore-data-model.md`, `.ai/memory/lessons-learned.md`                                                                                                                           |

### 2026-08-09 — Re-derive pagination test numbers from ceil/slice, never port old counts

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | testing                                                                                                                                                                                                                                                                                                                                      |
| **Issue**      | When `PAGE_SIZE` changed 7→6, porting old boundary counts would have produced wrong expectations (8 items → "2 pages, page 2 holds item 7" is stale; the 6-item-hide test would fail because 6 items now = exactly 1 page boundary vs 7 previously = 2 pages).                                                                                |
| **Fix**        | Re-derived every number from `ceil(n/PAGE_SIZE)` and `slice((p-1)*PAGE_SIZE, p*PAGE_SIZE)`: 6→1 page/hide, 7→2 pages (page 2 = item 6), 12→2 full pages (6/6), 20→4 pages (6/6/6/2). Added a boundary test at exactly 2×PAGE_SIZE (full page 2, pins off-by-one leak/drop).                                                                   |
| **Prevention** | Whenever a pagination constant changes: recompute boundary fixtures from the formulas (never adjust old numbers by hand), and keep a test at exactly N and 2N items. Boundary-value tests on slice math belong in the component's own suite.                                                                                                     |
| **Files**      | `src/modules/dashboard/__tests__/components/RecentActivityCard.test.tsx`                                                                                                                                                                                                                                                                     |

### 2026-08-09 — Never trust a task-framed git baseline — verify refs/reflog before diffing

| Field          | Value                                                                                                                                                                                                                                                                                                                                        |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | architecture                                                                                                                                                                                                                                                                                                                                 |
| **Issue**      | Review task stated "HEAD is d0bba8e", but ground truth was `refs/heads/develop` = 0bf2848 with the user's alignment commit (7a157512) already in history — the reviewed change was partially committed, silently shifting the review surface. Agent commit/rebase activity makes task-framed baselines rot within hours.                              |
| **Fix**        | Reviewer checked `.git/refs/heads/*` + `.git/logs/HEAD` reflog before diffing; orchestrator confirmed via reflog that the user committed PAGE_SIZE 6 (7a157512) and pipeline changes remain uncommitted on top.                                                                                                                               |
| **Prevention** | Before reviewing/validating: read `refs/heads/<branch>` + tail of `logs/HEAD` (no shell needed) to establish the true baseline; explicitly separate committed (user) vs uncommitted (pipeline) changes in the report. Treat "working-tree diff" descriptions as provisional.                                                                    |
| **Files**      | `.git/logs/HEAD`, `src/modules/dashboard/components/RecentActivityCard.tsx` (user commit 7a157512)                                                                                                                                                                                                                                           |

### 2026-08-11 — Divider/height interplay breaks bottom alignment

| Field          | Value                                                                                                                                                                                                                                |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | ui/layout                                                                                                                                                                                                                            |
| **Issue**      | Adding a header `<Divider>` (`mb: 2`) shortens RecentActivityCard, breaking the bottom-aligned grid — `alignItems: 'start'` + `alignSelf: 'stretch'` is one-directional (only works while recent stays shorter than the floor card). Recurrence #4 across the PAGE_SIZE 7→8→10 history. |
| **Fix**        | Alignment fix + PAGE_SIZE bump keep recent content below the floor-card height so the stretch pulls the bottoms flush again.                                                                                                         |
| **Prevention** | When touching ANY divider or margin inside bottom-aligned flex/grid children, re-verify bottom edges on ALL breakpoints and document the alignment directionality — content-size knobs are fragile alignment fixes.                  |
| **Files**      | `src/modules/dashboard/components/RecentActivityCard.tsx`, `src/modules/dashboard/__tests__/components/RecentActivityCard.test.tsx`                                                                                                  |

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

### 2026-08-11 — Graphify: scan `src/` not repo root; existing install may be stale

| Field          | Value                                                                                                                                                                                                                             |
|----------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | dependencies                                                                                                                                                                                                                      |
| **Issue**      | Graphify build on repo root would hit the 500-file/2M-word warning (node_modules) and stall for a narrowing prompt; existing pipx `graphifyy` was 0.9.4 vs latest 0.9.38.                                                            |
| **Fix**        | Built on `src/` only (code-only → AST extraction, no LLM, no API key). Reuse binary if present, else `uv tool install --upgrade graphifyy`.                                                                                        |
| **Prevention** | Run graphify on `src/` (or `.ai/` for docs); check `graphify --version` and upgrade to latest before builds. Doc: `docs/graphify.md`.                                                                                             |
| **Files**      | `graphify-out/` (created), `docs/graphify.md` (created)                                                                                                                                                                           |

### 2026-08-14 — Metric semantic flip (remaining → booked) inverts the complement relationship in docs

| Field | Value |
|-------|-------|
| **Category** | documentation |
| **Issue** | Renaming "VIP Tables Remaining" → "VIP Tables Occupied" flipped the row from `total − booked` to `booked / total`. Docs + `.ai/context/dashboard-data-contract.md` asserted the exact OPPOSITE of the new behavior ("VIP Remaining is the exception — keeps BOOKED set so 'remaining' stays the complement of the metric"), caught only by the docs-writer grep sweep. |
| **Fix** | Grepped old ids/labels (`vip-remaining`, `VIP Remaining`) across `src/`, `docs/`, `.ai/` — 0 matches after sweep; rewrote the complement verdict. |
| **Prevention** | When a metric's semantics flip (remaining→occupied, complement→direct count), the old docs assert the inverse, not just a stale value. Grep the OLD label/ids repo-wide after any rename+logic change; update verdict prose, not only formula tables. |
| **Files** | `docs/features/live-status-card.md`, `docs/pages/dashboard.md`, `.ai/context/dashboard-data-contract.md`, `src/modules/dashboard/utils/dashboardOverview.ts` |

### 2026-08-14 — Value-format-identical flips need discriminating fixtures

| Field | Value |
|-------|-------|
| **Category** | testing |
| **Issue** | Remaining→booked flip left many strings identical ('1 / 2' with 1 reserved), so stale expectations passed green. Only fixtures where the formulas disagree prove the inversion. |
| **Fix** | Added discriminating cases: 1 reserved + 1 occupied → '2 / 2' (old formula: '0 / 2'); occupied-only → '1 / 1' (old: '0 / 1'). Also leveraged `Record<LiveStatusRowId, RowConfig>` — keying the config off the union makes id-rename parity a compile-time guarantee. |
| **Prevention** | After any numerator-semantics flip, add at least one fixture where old and new formulas yield DIFFERENT strings; same-format value tests cannot catch the inversion. |
| **Files** | `src/modules/dashboard/__tests__/utils/dashboardOverview.test.ts` |

### 2026-08-14 — Cross-module component sharing must be sanctioned in module-rules BEFORE landing

| Field | Value |
|-------|-------|
| **Category** | architecture |
| **Issue** | `EventFloorPage` (floorEditor) importing `ReservationDetailModal` + types from reservations read as module-boundary drift to reviewer/validator until the exception was documented. |
| **Fix** | Added a second sanctioned-exception block in `.ai/rules/module-rules.md` (disjoint edges, no import cycle, mirrors the pre-existing reverse edge) as part of the same change set. |
| **Prevention** | When a feature crosses module boundaries, write the sanctioned exception into `module-rules.md` IN the implementation task — not after review flags it. Undocumented cross-module imports always read as drift. |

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

### 2026-08-15 — Verify knowledge-base writes landed (grep the file for the date/symbols)

| Field | Value |
|-------|-------|
| **Category** | process |
| **Issue** | Orchestrator reported `.ai/memory/lessons-learned.md` as a 5th modified file in an iteration, but the validator read the file and found no 08-15 entry — the write never landed, silently rotting a claimed-scope item. Also `graphify-out/graph.json` (a gitignored generated cache) flagged stale `metricToneAccent` references; validator found the dir absent entirely. |
| **Fix** | Validator greps the knowledge file for the iteration's date/symbols before confirming scope; orchestrator re-appends lessons (this entry). Generated caches: re-run the generator instead of trusting stale referential claims — gitignored files vanish between stages. |
| **Prevention** | Treat `.ai/memory` writes like code changes: after appending lessons, read back / grep for the new date before calling scope complete. Never cite gitignored generated caches as source-of-truth evidence (graphify-out absent = flag to regenerate, not a real hit). |

---

### 2026-08-15 — Absolute decorative chip must have sm release-values test-locked or xs rule wins at every width

| Field | Value |
|-------|-------|
| **Category** | styling |
| **Issue** | For the responsive dashboard-card chip, `position: {xs:'absolute', sm:'static'}` was implemented but the sm release values (`top:'auto'`, `right:'auto'`, `transform:'none'`) were not asserted until a reviewer flagged it: emotion's xs `(min-width:0px)` media rule applies at ALL widths, so dropping a sm override key silently leaves the chip floating at desktop — 20px displaced — with a fully green suite. |
| **Fix** | Tone-loop test now asserts BOTH breakpoints (0 AND 600) for chip width/height/position/top/right/transform and icon font-size, mirroring the existing value font-size both-end convention. |
| **Prevention** | Any responsive style that switches an element's positioning/layout mode at a breakpoint must pin the release values (`auto`/`none`/`static`) at the upper breakpoint in the same test — the xs base rule alone passes positive-only assertions. |

### 2026-08-15 — Mobile one-line labels: static truncation + title tooltip is the layout-lock, not refits

| Field | Value |
|-------|-------|
| **Category** | UI |
| **Issue** | User required "Expected Guests"/"Average Occupancy"/"Active reservations" render FULL text on one line on mobile. Wrapping-content refits and hyphenation were tried; the reliable lock is static single-line truncation (`white-space: nowrap / text-overflow: ellipsis / overflow: hidden` + `min-width: 0`) with a native `title` attribute as the accessibility fallback — and freeing full content width by making the chip absolutely positioned on mobile. |
| **Fix** | Label + description: static truncation trio at ALL breakpoints + `title`; chip absolute right:12 / top:50% / translateY(-50%) on mobile (values are ≤60px, no collision) so text gets the whole card width; docs documented the ≥360px-complete / 320px-ellipsis floor. |
| **Prevention** | When a user demands "full text, one line" on a compact mobile card, ship truncation + title + width-freed layout, and state the exact viewport floor where truncation kicks in (320px-class) in docs — not a silent promise of full text everywhere. |

---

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

### 2026-08-16 — Wall-clock fixture dates rot test suites — derive from `Date.now()`

| Field          | Value                                                                                                                                                                                                                                                                                                                                                                                                         |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | testing                                                                                                                                                                                                                                                                                                                                                                                                       |
| **Issue**      | `TablesPage.test.tsx` `createMockEvent` hardcoded `startDate: '2026-08-15T20:00:00Z'`; TablesPage filters All Events to `datePart >= todayISO`. When the wall clock crossed 2026-08-16 the fixture became "past" → 11 content tests failed with empty state, and the suite had been green the day before. The failure was blamed on a style sweep before root-cause proved date drift (git blame + DOM dump). |
| **Fix**        | Factory derives `futureDate`/`nextDay` from `Date.now() + 86400000` (+2d for endDate), preserving the 20:00→next-day-03:00 shape. Explicit `'2026-09-15'` overrides noted as future-drift candidates.                                                                                                                                                                                                         |
| **Prevention** | Any fixture with a date that must be "now or future" derives from `Date.now()` at factory time — never a hardcoded ISO. When an "unrelated" sweep is blamed for failures, check wall-clock date boundaries before touching the sweep.                                                                                                                                                                         |

---

### 2026-08-16 — Nudge icons INSIDE a fixed-height bar, never pad the bar itself — and sweep docs for the old design

| Field | Value |
|-------|-------|
| **Category** | styling |
| **Issue** | First attempt to lift bottom-nav icons added safe-area `paddingBottom` to the fixed Paper → the WHOLE bar floated up with a gray zone under it (ugly on iPhone). Correct approach: keep the bar flush (`bottom:0`, zero padding) and move icons up with inner `paddingBottom` on the `BottomNavigation` root (MUI fixed 56px border-box → content recenters ~7px higher; bar bg covers the home-indicator zone). When the design changed, `PAPER_LIFT` became a dead export and `event-floor.md` still described the old growing bar — stale docs mislead future agents. |
| **Fix** | Paper padding removed; `paddingBottom: '14px'` on BottomNavigation; tests assert Paper has no padding AND nav emits 14px; `event-floor.md` reworded (bar flat 56px; only the reserved clearance `MOBILE_NAV_LIFT` grows). |
| **Prevention** | For fixed-height bars, prefer inner-content padding over bar padding; verify box-sizing (CssBaseline) before claiming height math. After deleting a styled behavior, grep docs + exports for the old design description — dead-only references survive silently. |

---

### 2026-08-17 — Roles & Permissions feature pipeline

- **Fallback symmetry:** when one consumer of a Firestore collection gets a constants fallback for empty data, every sibling consumer needs it too — an empty seeded collection is a reachable state (RoleFormDialog dead-ended while PermissionCatalogTab self-healed).
- **Seed init gates on SUCCESS, not attempt:** a one-shot ref-guarded initialization that gates on attempt turns a transient seed failure into a permanent feature dead-end for the page lifetime.
- **Invalidation keys must match query shapes:** a dead key (roleKeys.byOrganization vs the actual roleKeys.list) silently gives false cache-hygiene confidence.
- **Delete-safety guards block by default:** treat query loading/error/empty as DISTINCT states and default to blocking, never permissive; re-verify mode inside the confirm handler (TOCTOU) — emptying users to [] made every role deletable while the users query was pending.
- **Reset-to-default must close or re-prefill the open edit form:** otherwise a stale form Save silently overwrites the restored defaults.
- **Service layer needs minimal defensive guards:** block system-role rename/delete in the service even when the UI already blocks — cheap insurance against future consumers / client bugs on permissive Firestore rules.
- **Interface types must be honest:** Role.createdBy was typed `string` while written as null — type it `string | null`.

---

### 2026-08-18 — Mobile layout regression fixes (subtitle, bottom-bar clearance, header visibility)

- **Re-verify HEAD + working tree between stages:** user commits can land mid-pipeline — always re-verify HEAD + working tree between stages before trusting diffs (a mid-pipeline commit silently removed `position: fixed` from the mobile bottom bar and broke its test).
- **env() needs fallback-first/last-valid-wins pair discipline:** CSS `env()` needs the same fallback-first/last-valid-wins pair discipline as `max()`/`dvh` — a bare `calc(x + env(...))` declaration is dropped entirely by env()-less engines, collapsing padding to 0.
- **mockClear() before mount+effect-triggered actions:** test assertions on mount+effect-triggered behavior must `mockClear()` before the action — otherwise the mount call makes the test unfalsifiable.
- **Enumerate ALL fixed-header surfaces for safe-area changes:** when shipping a site-wide safe-area/viewport-fit change, enumerate ALL fixed-header surfaces first — the entry/landing screen is the one that gets missed.
- **Shell-less doc checks can miss line-wrapped prose:** validator/doc-check sessions may lack shell access — "no grep hits" for prose can miss text split across line wraps in .md docs; check docs for staleness even when tests pass.

---

### 2026-08-18 — Header standardization (Events/FloorMaps/Staff/Permissions → Tables/Reservations template)

- **Hand-copied header JSX now exists on 6 pages — high drift risk:** extract a shared `PageHeader` component at the next touch of these files.
- **Merging separate Containers into a fixed (`flexShrink:0`) header is safe for slim interactive tools but steals scroll budget when the merged block is tall (stat-card grids):** gate container merges by rendered height.
- **aria-labels on icon buttons survive pixel-parity header sweeps:** a11y additions are position-neutral — canonical cleanup must not strip them.
- **Throwaway QA test files must live under /tmp:** a stale untracked test at repo root (`.tmp-qacheck/`) broke lint + the full suite gates.
- **Validator/doc sessions without shell can't prove header-only diffs:** attach `git diff` output to handoffs for stronger evidence.
- **Entity-encoded apostrophes in helper text (`&apos;s`) are content-preservation tripwires:** compare rendered text, not raw source.

---

### 2026-08-18 — Header rhythm 5/5/10 + venues/staff canonicalization

- **navigate(-1) is a dead button on landing/redirect pages:** /venues is the post-login landing (replace history) — fresh deep-link makes back a no-op and login-flow back can exit the SPA; only pages with a deterministic parent should use navigate(-1), otherwise hide the arrow or use an explicit target.
- **Validate N-page margin rhythms with a count grep, scoped to the header region:** `mb: '5px'` ×2 + `mb: '10px'` ×1 per file across 8 files beats per-file reading — and scope stray-margin checks to title/helper/divider ONLY; tools rows directly under dividers legitimately keep their own margins.
- **Partial regex assertions miss dropped copy suffixes:** `/3 venues/` passes when the em-dash suffix is deleted — assert the full copy string whenever copy is part of the diff intent.
- **DOM-order assertions pin structural moves text queries can't:** `divider.compareDocumentPosition(button) === Node.DOCUMENT_POSITION_FOLLOWING` locks button-below-divider relocations that `getByRole` alone never catches.
- **LSP diagnostics on tsconfig-excluded test files are false positives:** `tsconfig.app.json` excludes `src/**/*.test.*` — check the tsconfig exclude list before flagging test-file "type errors" against the prod typecheck gate.
- **Live counts in error state mislead:** "Manage users - 0 users" during a load failure implies empty, not failed — mirror the page's own error copy in the helper when the query errors.

---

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

---

### 2026-08-22 — Subagent Task results can return empty; verify repo state directly

| Field          | Value                                                                                                                                                                                                                                                                         |
|----------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | architecture                                                                                                                                                                                                                                                                  |
| **Issue**      | During the venues mobile UI task, the Task tool intermittently returned `state: completed` with an EMPTY `task_result` — coder once (had made zero file changes), reviewer 3×, docs-writer once despite having actually completed its edits. Trusting empty outputs would have meant shipping unreviewed code or skipping a done stage. |
| **Fix**        | Orchestrator verified every stage against the repo itself (re-read changed files, grep for expected markers) instead of trusting agent reports. After repeated empty returns from the dedicated reviewer agent, the review was executed inline by the orchestrator as a documented deviation.                                              |
| **Prevention** | Never accept an empty subagent result as success OR failure: check artifacts on disk. Retry once with explicit "non-empty final message mandatory" instruction; if still empty after 2 attempts, switch subagent_type or perform the stage inline and document the deviation in the final report.                                                 |
| **Files**      | `.ai/memory/lessons-learned.md` (this entry)                                                                                                                                                                                                                                   |

---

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

---

## Session 2026-08-29 — form gating + MUI header polish (one line each)

- **MUI Typography `color` dotted-palette rejection (2026-08-29):** `color` prop rejects dotted palette paths (`text.disabled`, `theme.palette.text.disabled`) at typecheck; it accepts single tokens or sx. For dotted paths use `sx={{color: 'text.disabled'}}`. Helper gray standard: `<Typography variant='body2' sx={{mt:'5px', color:'text.disabled'}}>`.
- **MUI `sx={{objName, ...}}` object-shorthand silently kills the style object (2026-08-29):** `<TableCell sx={{headerCellSx, textAlign:'center'}}>` renders `headerCellSx` as a non-CSS key → its declarations (weight/color/size/letterSpacing/uppercase) silently vanish. MUST spread `{...headerCellSx, ...}`. A bare-`sx={{name,` is a guaranteed dead-style bug; grep it to audit.
- **Duplicating submit-coercion for a "button-disabled-iff-valid" gate = drift bomb (2026-08-29):** CreateFloorMapDialog `formIsValid = floorMapSchema.safeParse({...})` copied handleSubmit's coercion verbatim. Correct today; any future schema/coercion edit breaks the invariant silently. Extract ONE shared payload builder for both gate and submit.
- **Disabling a submit button kills Enter-key implicit submit (2026-08-29):** validity-gated button makes the on-submit error branch + `helperText` unreachable for invalid input — user sees a disabled button, no explanation. Pair any validity gate with live field errors or an always-visible "complete required fields" hint.
- **`parseInt` on `type='number'` silently truncates decimals/exponents (2026-08-29):** `'24.5'`→24, `'1e3'`→1, both PASS schema post-coercion. Validate the RAW string (`/^\d+$/`) or `Number()` before the schema; don't trust parseInt to match user intent.
- **Center EVERY cell in a MUI table column — header AND body (2026-08-29):** StaffTable "Venue": body cell already centered but header omitted `textAlign` → header left-aligned among centered siblings. Diff header vs body of THAT column (plus sibling pattern) when one column looks off-center.
- **A hex that EQUALS a token today is still a token violation tomorrow (2026-08-29):** login alert styled with `#F9F9F9`/`#F87171`/`rgba(239,68,68,…)` — every value matched a real theme token but was re-echoed as a literal; theme.ts drift would silently desync the alert. Reference `text.primary`/`error.light`/`t.palette.error.main` in a theme-callback sx; only translucent tints (rgba backgrounds/borders) may stay literal.
- **Porting the canned glow recipe keeps the canonical 0x55 alpha (2026-08-29):** `0 8px 24px ${color}55` is the repo toast language; using 0.20 renders visibly dimmer than the toast it's meant to match. Always port the 55 alpha (~0.33), never a re-derived lower value.
- **Red tint on `#12161F` needs ≥0.45 alpha to read as a border (2026-08-29):** 0.30 ≈ 1.4:1 (invisible), 0.08–0.14 is for backgrounds only. EventCard:105 uses 0.45 for error borders on dark.
- **jsdom keeps 8-digit hex, not rgba — style-pin assertions must match (2026-08-29):** token-derived glow `${theme.palette.error.main}55` renders as `#EF444455` in jsdom (not parsed to rgba), so a `boxShadow contains 'rgba(239,68,68'` assertion fails. Pin the token-faithful hex form, or keep the rgba pin on the border (which is a literal translucent tint).
- **Computed-radius style assertions need the app's ThemeProvider in render (2026-08-29):** `borderRadius: 2` resolves to `16px` only under the real theme (`shape.borderRadius: 8`); default RTL render gives 4px/other. Wrap render in ThemeProvider (matches EventCard/EventsPage test precedent) when pinning radius/sizing.
- **A submit-gating button without live inline errors is a silent dead-end (2026-08-29):** gating Create on `schema.safeParse(watch()).success` with NO RHF resolver means field errors (helperText, populated only via `setError` in the submit handler) are unreachable — the disabled button blocks submit, so the user never sees WHY. Any "disable until valid" gate must ship with live validation (wire `@utils/zodResolver` into the form hook; mode 'onBlur' renders errors as users tab through) or an always-visible hint. EventFormDialog/ReservationFormDialog/RoleFormDialog = canonical live-resolver pattern; they do NOT keep a backstop safeParse in submit (RHF short-circuits on resolver failure).
- **A "does not call onSubmit on invalid" test degrades to a tautology once the button is gated (2026-08-29):** it stops exercising the submit-validation failure path (now reachable only via edit-mode). Re-check test INTENT after adding disabled-gating; add a live-error regression test instead (type invalid name → blur → helperText visible while button stays disabled).
- **Hardcoded boolean UI gates rot into undefined-handler crashes (2026-08-30):** `const canDelete = true;` rendered the Delete button in every mode — clicking it called `onClick={onDelete}` with an undefined handler → TypeError. Gate render conditions on the ACTUAL props they consume (`Boolean(isEditMode && role?.type === 'custom' && onDelete)`), matching the component docstring's per-mode matrix. Catchable: the test contract (create = no Delete, system = no Delete, custom = Delete) was violated across two tests simultaneously — a hardcoded gate fails multiple mode assertions at once; grep `= true;` near conditional-render buttons.
- **Mode-matrix exhaustiveness is the verification tool for conditional layout routing (2026-08-30):** JSX routed through nested ternaries (e.g. `{isEditMode ? tagField : guestsCountField}`) must be validated by enumerating EVERY mode combination and confirming each field name mounts exactly once per path. A zero or dual mount on ANY path is a defect. The pre-swap ReservationFormDialog had 4 paths (create/edit × normal/wait-list) — three covered by existing `getByLabelText` throw-on-duplication, but edit+wait-list was unasserted. When the swap later became uniform (create == edit), collapse the ternaries and lock the invariant with an exactly-one-field regression test instead of brittle position asserts.
- **RHF registration survives JSX repositioning; never `useMemo` a field element (2026-08-30):** moving a `register`/`Controller` field between tree positions (standalone ↔ grid row) across renders is safe because React Hook Form keys by field NAME. The real trap is memoizing field JSX and capturing stale `errors`/`isSubmitting` — always recreate field elements on every render (plain consts → fresh reactive props), never `useMemo`.
- **`getByLabelText` throwing on duplicates = a free layout invariant (2026-08-30):** a single-match `getByLabelText(/Guests Count/)` already guards "exactly one field" on a given render path — it throws on both absence and duplication. When refactoring/duplicating field JSX, extend the same query to every mode permutation before adding brittle position assertions, and add an explicit `getAllByLabelText(...).toHaveLength(1)` regression test.
- **Don't take a subagent's "pre-existing in working tree" claim at face value for strings/values (2026-08-30):** a coder reported a validation message change as a pre-existing diff and relabeled it—but it was a STALE value contradicting the user's explicit wording and the test's own assertion (`schema said 'Field is required'` vs test expecting `'Guests count is required'`), which would have broken tests. For any user-facing string or invariant the user explicitly specified, verify the actual current file contents directly (read/grep) after the subagent finishes; don't trust the report's framing of "not mine".
- **URL-driven modal state: async guards must gate on data, not just the action string (2026-08-31):** deep-linking to `/edit`/`/details` before reservations load can flash the wrong modal then disappear. Pattern: detail `open = action==='details' && !!record`; edit `open = (add|edit) && (action!=='edit' || !!record)` — gate modal open on server-state presence, not just the route suffix. Test "no modal flash while data loads".
- **Status→route maps must pair a happy-path map with a degenerate-status guard (2026-08-31):** `TABLE_ACTION_BY_STATUS = {free:'add', reserved:'details', occupied:'edit'}` plus an explicit reserved-but-no-ACTIVE-reservation→`add` guard prevents the classic bug of editing a stale (completed/cancelled) reservation doc via `/details`. Verify BOTH the normal map AND the degenerate branch in tests.
- **Deriving the return path from current URL state (not capturing it at click time) preserves query params across modal lifecycle (2026-08-31):** build `plainFloorPath` from `searchParams.get('highlight')` at render time, and close/check-in `navigate(plainFloorPath)` — the highlight survives close/back regardless of when the modal opened. Capturing the path in a callback at click time loses params added later.
- **Keep page docs + route-hierarchy in sync in the SAME change when adding routes (2026-08-31):** validator must check BOTH `docs/pages/<feature>.md` and `.ai/architecture/route-hierarchy.md` exist before claiming docs done (.ai is gitignored — use content grep, not glob, to verify). Route additions without doc updates cause on-call drift.

---

## Session 2026-09-01 — delete-guard patterns + documentation epistemology (one line each)

- **Delete-guard contract lives in query construction, not assertion wording (2026-09-01):** pin `where()` field/collection args in delete-guard tests; "error thrown + no delete" passes green even if a referenced field was renamed — the test asserts behavior, not contract correctness. Always include an assertion on the Firestore path (collection name, field name) the guard actually queries.
- **`createEventWithSnapshot` sets `events.floorMapSnapshotId` = snapshot doc ID, not map ID (2026-09-01):** the original-map reference only exists via `eventFloorMaps.originalFloorMapId`; delete guards must query both collections — two creation paths, different reference semantics. Never assume a single collection guards the cascade; map the write path to every reference-bearing collection before writing the guard.
- **Monotonic template-lock semantics break silently if any path cascade-cleans the reference on event delete (2026-09-01):** in-use = ANY event including past events. Never release the lock on deleteEvent — snapshots are the audit trail. Any Firestore path that cascade-removes event-to-template references on delete can silently unlock a template the system considers in-use.
- **Derived query guard beats denormalized `is_used` flag for delete-blocking (2026-09-01):** no schema change/migration, cannot drift. The flag only adds value if the hot-path display needs a pre-computed lookup — otherwise the query guard alone is strictly superior (zero maintenance, zero migration, zero drift risk).
- **Dialog error retention through exit animation is only safe if the "open" handler unconditionally resets it (2026-09-01):** verify the single open path before removing the clear from a "close" handler.
- **Exit-animation error retention is inert only when the error display binds to the same target state that gates the dialog `open` prop (2026-09-01):** not safe as a separate snackbar/global surface.
- **Cross-module `deleteError`/`closeDelete` names appear in events/permissions/floorEditor too (2026-09-01):** scope blast-radius by module, not by symbol name.

---

## Session 2026-09-02 — dialog slotProps stability, tsconfig variant sweep, merge-site spread order

- **Dialog slotProps `paper.sx` must be a stable named-function reference (2026-09-02):** an inline anonymous `(theme) =>` fn passed to `paper.sx` in slotProps creates a new function object every render — when a shared const is forwarded to many components, per-render prop churn defeats shallow-equality checks and causes unnecessary re-renders of MUI Dialog internals. Extract the callback as a module-level named function or `useCallback`.
- **When adding a bare path alias, update ALL tsconfig variants (app + test) (2026-09-02):** adding a new alias (e.g. `@constants` for a barrel export) to `tsconfig.app.json` without also updating `tsconfig.test.json` (or whichever test config exists) leaves the test typecheck broken while dev/build pass silently — latent failures surface only when CI runs the separate test tsconfig.
- **Merge-site spread order: shared base first, local overrides after (2026-09-02):** when composing styles by spreading a shared base object into a local override, always spread the base first then the override — and reuse the shared helper/mixin inside the override rather than re-inlining the values; re-inlining duplicates source-of-truth and drifts silently when the shared definition changes.

- **When a plan resolves a requirement by "already satisfied" logic (e.g. dialogs already close on mutation success), still verify the actual closing hook/navigation path at validation time — don't trust the plan claim without evidence (2026-09-02):** plan assertions about pre-existing behavior can be stale or wrong; always trace the actual effect/callback chain (onSuccess → mutate → closeForm → setIsOpen(false)) and confirm the wire exists before marking the requirement met.
- **When swapping one loading indicator for another in a component, the strongest regression guard is asserting exactly ONE progressbar renders (`getAllByRole('progressbar').length === 1`) — catches ghost overlays that a simple presence check misses (2026-09-02):** `getByRole('progressbar')` passes if ANY progressbar exists; it cannot detect that both old and new indicators render simultaneously. Exactly-one count assertion is the minimal regression guard for indicator swaps.
- **Per-control `disabled` gating must cover nested sub-controls too, not just the top-level field (2026-09-02):** a MUI DatePicker/TimePicker given `slotProps.textField.disabled` leaves its `openPickerButton` IconButton live — the picker still opens and mutates state mid-load despite the textField being inert. Track down every interactive sub-slot (openPickerButton, filter icons, adornments) when the invariant is "form fully disabled."
- **Escape/backdrop dismissal must be gated on pending in the Dialog `onClose`, not just the close buttons (2026-09-02):** gating only the visible close/cancel/confirm buttons leaves Escape-key + backdrop-click still closing the dialog mid-submission. `onClose` receives escape/backdrop events; wrap it `onClose={() => { if (!pending) close(); }}` to make "cannot dismiss during request" actually true.
- **Full-form-inert scoping: verify the OPTIONAL loads are excluded, not just that the REQUIRED one is included (2026-09-02):** full-form disable is correct ONLY when a required dependency gates submission. Confirm optional loads (guest/user fetch, venues, permission catalog) stay out of the disable expressions — otherwise user-visible fields freeze over non-blocking lookups.
- **RHF `mode` + `autoFocus` on the same field = premature validation on dialog open (2026-09-03):** `mode:'onBlur'` with an autofocused first field validates that field the instant the user clicks anything else — reads as "validation shows immediately on open." Form DIALOGS in this project use default `onSubmit` mode (no `mode` prop) + zodResolver; errors appear only on submit attempt. `onBlur` (LoginForm) and `onChange` (ReservationFormDialog) are deliberate exceptions. Never pair `onBlur` with `autoFocus` in a dialog.
- **MUI `Button` `startIcon` slot breaks centering for icon-only-on-mobile buttons (2026-09-03):** the `startIcon` slot adds a `.MuiButton-startIcon` left-indent offset, so when the text label is `display:none` (responsive icon-only), the lone icon renders RIGHT of true center. Fix: drop `startIcon`, render the icon as a direct child; MUI's default `justify-content:center` then centers it. Add `gap:{sm:1}` for desktop icon+label spacing. For a11y, add `aria-label` since the hidden label isn't in the accessible-name tree for an icon-only button.
- **Dashboard visibility gates are per-subtree, not global — header-row needs its own !isLoading gate (title/subtitle/desktop feed heading), the grid needs its own for the mobile feed heading; update .serena/memories/tabletune/dashboard/state.md + docs/pages/dashboard.md when a visibility gate changes.**
- **Regex for confirmation strings must match the rendered template literal verbatim** — spaces inside the sentence and `\?` escape; never append stray `\.` or collapse spaces.
- **In flexWrap:'nowrap' Grid cell pairs (e.g. DatePicker/TimePicker row), shrink font-size on the field that overflows only** — same-row partner keeps its size; note the intentional asymmetry in a comment or reviewers flag it as a bug.

---

## Session 2026-09-06 — coverage/parity/height-estimation (one line each)

- **100% line coverage does not pin behavior (2026-09-06):** a smoke test that merely EXECUTES a ternary branch proves nothing about its VALUES — when a diff's entire purpose is pixel values, assert computed styles (`getComputedStyle`) rather than trusting branch-execution coverage.
- **Byte-parity refactors (responsive-value ternaries) need one pinning assertion on the legacy branch too (2026-09-06):** without an assertion on the unchanged desktop branch, the "desktop is untouched" guarantee is CI-invisible — a regression there passes green.
- **Fixed-size icon containers absorb font-size shrink (2026-09-06):** an icon 36→28px inside a 64→48px box saves ZERO layout height — estimate height savings from the CONTAINER delta only, never from the icon font-size delta.

---

## Session 2026-09-08 — route-guard testing discipline

- **Route-guard branch reordering changes security posture — pin ALL 4 state-combination branches in tests (auth×venue×onboarding), not just the changed one (2026-09-08):** reordering guard branches silently reprioritizes which condition wins when multiple are true; testing only the touched branch leaves the other three unverified and vulnerable to precedence regressions. Every branch-reorder must assert all N×M×... state combinations that feed the guard.
- **Verify a coder's stated premise against actual dispatch sites — "venue selected in step 1" was wrong (it is created; selectVenue only fires from VenuesPage); the real vector was persisted selectedVenueId coexisting with incomplete steps (2026-09-08):** a coder's explanation of WHY a bug exists can be factually wrong about the code's actual dispatch paths. Before accepting a fix, grep the claimed premise's call sites to confirm the mechanism; the real attack vector (stale persisted state + incomplete steps) differs from the coder's mental model.
- **When both redirect branches of a guard set navigation state, a from-probe test asserting that state makes the bounce-back contract observable — OnboardingGuard test lacks it (parity gap) (2026-09-08):** if both redirect branches of a guard write navigation state (e.g. `{from: location}`), tests must assert that state on the bounce-back destination to prove the contract is upheld. A guard without this assertion is a parity gap — the from-state exists in code but is never verified, leaving silent contract drift possible.

## Session 2026-09-08 — onboarding exit-loader: page-owned navigation (one line each)

- **`completeStep(n)` silently no-ops when the step is already completed — handlers that rely on it flipping `isOnboardingComplete` strand the page on a permanent loader; exit/skip paths must force-complete via `setCompletedSteps([...])` and pin with a regression seed like `[1,2,4]` (2026-09-08):** the completion-watcher only navigates when completion actually flips, so an idempotent `completeStep` on an already-done step (auditor HIGH) hangs the whole page with no escape.
- **Exit handlers mutate state (`isLeaving` + Redux dispatch) but must NEVER call `navigate` directly — the completion-watcher effect owns routing (2026-09-08):** page-owned navigation keeps components presentational (`onGoToVenues`/`onSkipStep` fire callbacks only) and makes "navigates exactly once with replace:true" trivially assertable.
- **A transient page-level `isLeaving` flag belongs in LOCAL state, not persisted Redux; guard-chain order is isLoading → isLeaving → error so each unrelated state stays independently reachable (2026-09-08):** placing the leave-loader after the loading guard but before the error guard means no content (Tip card, h1) leaks during an exit that coincides with a refetch or a stale error.
- **"No flash on exit" must cover EVERY exit path of a page, not just the ticket-named ones (2026-09-08):** the reviewer caught event-creation completion navigating via the watcher WITHOUT `isLeaving` — same-step exits behaved differently (one loader, one all-set flash), and the docs understated the contract. Apply the loader to all completion-driven exits.
- **Swapping the whole page to a loader unmounts the triggering control, which naturally prevents double-click re-entry — usually more robust than adding a `disabled` guard (2026-09-08):** the Go-to-Venues/Skip buttons disappear in the same React commit as `isLeaving`, so a second click cannot land.

## Session 2026-09-08 — banner copy sync (one line each)

- **Error-message copy must match test assertions byte-for-byte incl. trailing period — `findByText` silently fails on period mismatch; sync via project-wide grep of BOTH old and new strings until old = 0 and new = exactly 2 (component + test) (2026-09-08):** a third new-string hit signals a missed stale reference; docs only change when a doc LITERALLY quotes the string, behavioral mentions (e.g. "reserved/occupied rule") are not grounds for edits.
- **Styling-only diffs carry consistency debt — the same `submitError` state can render through two different Alert styles (create banner modern, delete-confirm plain) in one flow (2026-09-08):** reviewer flag, not merge blocker when scoped; paint both or extract a shared banner style before the drift becomes a visual-bug ticket.
- **Historically, a `boxShadow` glow inside `overflow-y: auto` containers (DialogContent) clips at the scrollport edge — a reference banner reproduced inside a dialog won't render the identical glow (2026-09-08):** reduce shadow or render above the scroll container if the full glow matters.

## Session 2026-09-09 — free-detach-to-waiting (one line each)

- **A guard's test must actually exercise the guarded path — "dirty form → close fade → click still-mounted Save" is the only meaningful closed-dialog-guard test; asserting "not called" on a never-submitted form is vacuous (2026-09-09):** both auditor and reviewer caught the no-op assertion; the real `if (!open) return` / `if (isSubmitting) return` guards were only pinned once the test clicked Save after close and after a pending mutation.
- **A mutation returning success while discarding same-submit field edits is data loss wearing a success banner — detach/replace writes must merge `extraUpdates` into the same `updateDoc`, with type-level `Omit<'status'|'tableId'>` so the invariant can't be overridden at compile time (2026-09-09):** the initial contract dropped guestsCount/notes/date/time/tag/reservedBy on Free edits (architect-level regression caught at audit); one-write with hardcoded base fields is the fix.
- **Derivation maps are the silent correctness driver — `deriveTableStatusMap` maps `waiting`→`reserved` only when `tableId` is set, so a detach-to-waiting MUST write `tableId:null` or the table never frees; dual-field hardcoded writes exist because of the derivation, not by accident (2026-09-09):** judge "redundant" field writes against the status derivation before removing them.
- **Terminal reservations must never auto-resurrect — gating the move on origin status (`completed/cancelled/no_show` stay on the old `LIFECYCLE_STATUS` path; only live + legacy-waiting origins detach to waiting) matches user intent "table already Reserved or Occupied" (2026-09-09):** the first idempotency test encoded completed→waiting resurrection; remediation corrected it to completed stays terminal.
- **Firestore mock snapshots need explicit `empty: true/false` — `QuerySnapshot.empty` is a getter, not a serialized property, so `{docs: []}` makes `!snapshot.empty` throw (2026-09-09):** pre-existing mocks never touched `.empty`; new duplicate-validation tests hit it immediately.

## Session 2026-09-09 — CreateStaffDialog gating, stale-guard refs, service batching, SR error lists (one line each)

- **Effect deps on a derived object prop re-fire on identity-only changes (2026-09-09):** a `staffMembers.find()` result re-derived every render changes identity each render — gate population effects on the stable target id (ref guard, reset on close), or a mid-edit refetch silently wipes unsaved edits and re-locks Save (CreateStaffDialog).
- **Snapshot-compare dirty-gating keeps create-mode presence gates untouched (2026-09-09):** manual `useState` baseline dirty-gating (CreateStaffDialog) mirrors CreateFloorMapDialog precedent — migrating to RHF `formState.isDirty` couples the dirty gate with create-mode presence gates and risks create regressions.
- **A test reversed to assert new gating behavior is provable only if the old assertion fails pre-change (2026-09-09):** flip the assertion, run against pre-change source, confirm it fails — a green both-ways test proves nothing.
- **Stale-guard ref pattern for dialog-driven async (2026-09-09):** set a claim on trigger, check on resolution; if the dialog closed, void the claim (open flushes state) — the go-to for UI-interaction fetches that may resolve after close.
- **Cross-reference name resolution must batch, not loop (2026-09-09):** in services, fetch by distinct IDs + `Promise.all` in parallel, never sequential per-row; verify "N+1 bounded" claims actually have a limit set.
- **Failure taxonomy must survive into UI copy (2026-09-09):** collapsing "doc missing" and "doc unreadable" into one orphan state renders a false "event deleted" assertion — distinguish missed vs unreadable (`isOrphan` vs `unreadable` flag, distinct badge text).
- **Dynamically-populated error-context lists need SR announcements (2026-09-09):** role=list/listitem + `aria-labelledby` + `aria-live=polite` so screen readers announce async content.
- **Validator env may lack shell access (2026-09-09):** evidence loop must close via earlier pipeline stages' command output (targeted/full suites, tsc, lint) — never rely on the validator to execute commands.

## Session 2026-09-12 — MUI grid ratio sizing, CSS cascade scrollbars, jsdom layout limits, responsive-token removal, dialog scroll modal (one line each)

- **MUI Grid v2 `columns`/`size` are ratio-based, not absolute (2026-09-12):** `size:12` inside a `columns:1` grid = 1200% width. Omit `columns` (default 12) and use `size` parts of 12, or pair matching values (RoleFormDialog grid fix).
- **CSS cascade silently forces `overflow-x:auto` (2026-09-12):** `overflow-y:auto` without explicit `overflow-x` computes `overflow-x` to `auto` — pair `overflowX:'hidden'` on scroll regions to prevent unwanted horizontal scrollbars.
- **jsdom computes no CSS layout (2026-09-12):** grid/flex sizing bugs pass structural test assertions — assert injected Emotion rule text (CSS vars) or fall back to visual regression for layout-critical tokens.
- **Token removal over default restatement (2026-09-12):** deleting an overridden breakpoint token (e.g. `sm:'initial'`) re-inherits the MUI component default — a zero-drift fix vs re-asserting the default value.
- **`useMediaQuery` mock is only proven by an assertion on the flipped branch (2026-09-12):** e.g. the `MuiDialog-paperFullScreen` class — computed-style assertions alone can pass on the sm-cascade in jsdom.
- **In jsdom every `@media` rule matches (2026-09-12):** never `toHaveStyle` a value that has an opposing breakpoint token — assert injected Emotion rule text via the repo `injectedStyleText()` helper.
- **Fullscreen-style fixed-footer scroll modal works without `fullScreen` (2026-09-12):** paper flex column + form `flex:1 1 auto; minHeight:0` + content `flex:1; minHeight:0; overflowY:auto` + actions `flexShrink:0` pins header/footer and scrolls content inside MUI's `scroll='paper'` height cap.

## Session 2026-09-13 — role-dialog footer harmonization, system-type guards, sibling layout over event-hacks (one line each)

- **Copying a sibling footer's markup isn't enough — copy its label lengths too (2026-09-13):** flex equal-thirds at xs makes long labels wrap because MUI Button has no `white-space: nowrap` — the "Reset to Default" mobile-wrap that forced the rename to "Reset" in `RoleFormDialog`.
- **A "system-only" contract still needs the type check in the component (2026-09-13):** `canReset = isEditMode && role?.type === 'system' && Boolean(onReset)` — never rely on caller wiring alone (`onReset` is only passed for system roles in `PermissionsPage`); encode the domain check where the affordance renders.
- **Sibling layout can replace stopPropagation (2026-09-13):** placing the master checkbox OUTSIDE the collapse-trigger button (sibling in the group-card header) satisfies "checkbox ≠ collapse toggle" with zero event-hacks — validate functional intent + its test, not the literal call.
- **Docs action-phrasing drifts from exact button copy independently (2026-09-13):** docs must mirror literal `Button` children ("Reset"), not semantic prose ("Reset to Default") — grep the shipped label, not the old doc phrase, when copy changes.
- **"Byte-level match" claims overstate (2026-09-13):** pattern-identical footers still vary padding tokens per-dialog (`px {xs: 2, sm: 3}` in `RoleFormDialog` vs 1.5 in `EventFormDialog`) — verify pattern + sizing guarantees, not byte equality.

## Session 2026-09-13 — EventAllTablesPage guest search (fallback-chain reuse, discriminating fixtures)

- **A search filter that matches displayed text must reuse the display's EXACT fallback chain (2026-09-13):** `EventAllTablesPage`'s guest search filters against `guestLookup.get(res.guestId) ?? 'Unknown'` (src/modules/tables/pages/EventAllTablesPage.tsx ~L339, the same chain the cards render) — a `!== undefined` guard silently diverges from a `|| 'Unknown'` fallback on the missing-profile path, so the filter can match strings users never see.
- **Fixtures where all result rows share one guest value can't prove the filter KEY (2026-09-13):** when every fixture reservation resolves to the same guest, a search test passes whether the filter keys on guest NAME or merely on "has a guest" — EventAllTablesPage.test.tsx keeps a same-shape NON-matching row (res-3 → `guest-2`/Jane vs the John defaults) so "filters by name" is discriminated from "filters by presence".

## Session 2026-09-14 — Reservations search across all statuses (memo deps, dead-branch tests, empty-state copy)

- **Tab-derived value stays in searchedData memo deps even when the search branch never reads it (2026-09-14):** deps `[allDisplayData, tabFiltered, searchQuery]` — `tabFiltered` is only the empty-search return value, but removing it returns stale tab results after tab switches because it's the ONLY dep capturing activeTab. Search overriding a sibling tab filter still needs the tab value in the memo.
- **When a search filter swaps which dataset it scans, tests stacking search + invalid/other-tab state must clear search first (2026-09-14):** the old "invalid tab → 0 results" assertion silently became a dead branch once search bypassed the tab — `setSearchQuery('')` before the tab assertion, and pin the transition (clear restores tab filtering) or regressions ship green.
- **Cross-tab search changes empty-state semantics — update page copy + docs together (2026-09-14):** with search over all statuses, tabs can no longer surface new results during a query; empty-state text must read "Try adjusting your search query." (search active) vs "Try adjusting the tab filter." (empty) — reservations.md delegates the split to ReservationsPage.tsx L434-438.

## Session 2026-09-14 — Staff dialog destructive-action layout (flex auto-margin)

- **`mr: 'auto'` on first child of `width: 100%` flex group pins destructive action far-left while siblings stay right (2026-09-14):** positive auto margin consumes free space before justifyContent applies, so `flex-end` coexists with it — canonical MUI way to split Delete from Cancel/Save on mobile (CreateStaffDialog L519/L538).
- **`{xs: v1, md: v2}` responsive sx silently applies v1 across the whole sm range (600–899px) (2026-09-14):** the mobile Delete pinned-left styling also lands at sm widths where the mobile button is visible — verify the intermediate range matches intent, not just xs; here it fixed the same mis-tap risk, but can be an unintended layout regression otherwise.

## Session 2026-09-14 — Dashboard floor preview full-label fix (ellipsis vs nowrap)

- **`textOverflow: 'ellipsis'` on a constrained-width map label degrades short fixed-format labels ("T32") to "T..." on mobile scale (2026-09-14):** EventFloorPreview table labels rendered via `overflow: hidden` + `text-overflow: ellipsis` truncated when the scaled table shape was narrower than the label; fix = `whiteSpace: 'nowrap'` with no overflow rule — full label always renders, symmetric spill outside tiny shapes is clipped by the map frame's own `overflow: hidden`.
- **Negative style pins (`text-overflow ≠ ellipsis`) only guard the element's own emotion rule (2026-09-14):** reintroducing the clipping trio on a PARENT (shape Box) or global rule escapes the pin test entirely — pair negative asserts with a positive `white-space: nowrap` assert (the real guard) and scoped comment.

## Session 2026-09-14 — Staff dialog restyle to reservations convention (regression pins)

- **When a change kills duplicate-DOM ambiguity, pin it with an exact-count assertion (2026-09-14):** removing the desktop/mobile double Delete button also removed the jsdom quirk that made `/delete/i` queries resolve — `getAllByRole('button', {name:/^delete$/i})` `toHaveLength(1)` in edit mode prevents silent reintroduction of a second Delete.
- **Mode-gated controls need absence assertions, not just presence tests (2026-09-14):** `{isEditMode && onDelete && ...Delete}` / `{!isEditMode && ...Reset}` gates unprotected by `queryByText('Reset')`/`queryByRole(delete)` not-in-document asserts — refactors rendering both gates unconditionally pass the suite otherwise.

## Session 2026-09-15 — URL path-shape refactor (floor → floors, table= → /tables/:id/edit)

- **URL-shape refactors: grep BOTH directions across src (old AND new shapes), not just route templates (2026-09-15):** one sweep caught every straggler builder/parser/test pin; exclude `table={...}` JSX-prop matches from URL-segment greps (false positives) — assert the URL-specific pattern (`table=$`, `table=`) or filter props.
- **Route-param rename: test-file mock keys (`useParams` returns) are the real contract pins (2026-09-15):** router-mocked suites only guard the parser — keep ≥1 real-router (BrowserRouter) assertion on the emitted URL string (ReservationDetailModal.test L167); a missed mock key silently degrades to the no-highlight path and can still pass.
- **Docs that record URL shapes lag route templates — doc sweep is a mandatory parallel pipeline step with a "Last verified" stamp (2026-09-15):** current-shape docs (route-hierarchy, event-floor, module-map, routing, index) updated in lockstep; legacy `/events/:eventId/floor` refs deliberately stale and recorded as intentional no-op so later auditors don't re-flag them.
- **Legacy dead navigate inside a route-change scope: leave untouched per plan, but log a follow-up ticket (2026-09-15):** TableCard L51 `navigate('/events/${eventId}/floor')` targets no registered route (catch-all); silent dangling navigation gets re-flagged by later audits if undocumented.
- **Coverage `functions 89.19% < 90%` is pre-existing and CANNOT move on a string-only diff (2026-09-15):** functions coverage counts defined functions; 24+/24− expression-level edits have zero function-count delta — verify via symbol inventory, don't misattribute the standing gate failure to innocent refactors.

## Session 2026-09-15 — Edit-dialog route canonicalization (/edit suffix on 4 routes)

- **URL canonicalization verification: grep every bare producer prefix `navigate(\`/venues/${` — every match must prove its suffix (`/edit`, `/details`, `/floors/...`, `/add`) (2026-09-15):** route-template greps alone miss builders that skip the new suffix; the zero-leaves gate (0 matches that don't terminate in a known suffix) catches missed spots in one pass.
- **Do NOT switch param-driven edit detection (`Boolean(param)`) to `endsWith('/edit')` during URL canonicalization (2026-09-15):** `/edit` is a UI-shape convention, not a mode contract; suffix-agnostic detection survives any future shape change — auditor/reviewer both gate on that exact anti-pattern being introduced.
- **Parallel reviewer + docs-writer outputs can race — reviewer's "docs not updated" finding can be stale by the time you read it (2026-09-15):** reviewer ran before docs-writer finished; cross-check the docs-writer artifact before acting on that class of finding (here route-hierarchy.md WAS updated, reviewer finding #3 invalidated).
- **Real-router suites and mocked-router suites need different URL-refactor verification (2026-09-15):** Venues/FloorMaps use real `MemoryRouter`+`<Routes>` (test-local route tables must stay in lockstep with fixtures); Events/Staff module-mock `useParams`/`useLocation` so GREEN TESTS DON'T PROVE routes.tsx — those two pages rest on static routes.tsx greps (verified, clean).
- **Route ranking: `/floor-maps/floors/:floorMapId/edit` (3 static segments) and `/floor-maps/:floorMapId/edit` (1 static + 1 dynamic) cannot shadow each other (2026-09-15):** static-segment preference + segment-count mismatch kills cross-matching; audit ranking only when two routes share segment depth and static prefix.
- **Legacy bare URLs (`/venues/v1` old shape) fall to catch-all `*` → `/` silently after canonicalization (2026-09-15):** accepted product cost, no redirect shims; record it as remaining-risk so later audits don't re-flag deep-link loss as a regression.
- **Log pre-existing test gaps found in review as debt, don't expand the diff to fix them (2026-09-15):** EventsPage.test lacks base-route (`/operations/events`) + add-mode dialog-state assertions — fixing requires rewriting its mocked-router setup, out of scope for a string-only change; follow-up ticket instead.

## Session 2026-09-15 — Reservations edit route canonicalization (4th `/edit` instance)

- **Canonicalization sweep = producer grep + ROUTE-PARAM grep, not just navigation templates (2026-09-15):** `:reservationId` appears in routes.tsx rows, test pathname fixtures, assertion literals, AND test titles — grep the param-string itself (`reservations/:reservationId`) across src; every hit must prove its suffix (`/edit`, `/details`, `/assign/`, floors-family). One miss = a test fixture silently testing the old bare shape.
- **Illustrative URL patterns in design docs are NOT route registries — enumerate a frozen-touch list (2026-09-15):** `responsive-strategy.md` L243 `/reservations/:reservationId` (mobile details-pages pattern, no `operations/` prefix) and legacy `/events/:eventId/floor` refs across 5 docs are deliberate no-ops — without an explicit scope-touch list in the plan, planner/docs-writer/auditor each re-litigate them.
- **`matchRoutes` node one-liner = cheap runtime ranking proof for mocked-router suites (2026-09-15):** green mocked-router tests can't prove routes.tsx; cloning the 6 reservations rows into `matchRoutes` and asserting every URL lands its route (incl. `/reservations/edit` → catch-all, `/assign/edit` tie → earlier row) closes the gap statically without a router-integration test.
- **Reviewers must verify PRE-CHANGE state (`git show HEAD:file`) before claiming a "pre-existing bug fixed" (2026-09-15):** reviewer misread the canonicalization as fixing a dangling producer, but HEAD's old route `operations/reservations/:reservationId` DID match the old producer — it was live, pure shape change; a false positive nearly made it into the final narrative.
- **Same-shape param-tail corners (details vs edit, assign vs `:id`) + old-shape deep-links → accept-and-note, never shim (2026-09-15):** `/edit` vs `/details` are disjoint static tails; `/operations/reservations/assign/edit` ties by rank → earlier row → guard error path either way; old bare deep-links → catch-all `/`. Recording them in the report stops future audits reopening them as regressions.

### 2026-09-16 — Selecting a MUI icon by class selector breaks when a close-X is inserted earlier in the DOM

| Field | Value |
|-------|-------|
| **Category** | testing |
| **Issue** | A dialog title-bar close-X IconButton was inserted into dialogs; a test helper that picked the first `.MuiSvgIcon-root` inside the dialog (`openColorPicker()`) silently started targeting the new X instead of the color swatch. |
| **Fix** | Target the icon via its auto-generated test id: MUI's createSvgIcon sets `data-testid="<IconName>"` in dev/test builds (e.g. `data-testid="ColorizeIcon"`), so the selector became `[data-testid="ColorizeIcon"]` — unambiguous even when a new icon renders earlier in the DOM. |
| **Prevention** | When writing a test selector for a single MUI icon, prefer its data-testid (`getByTestId('ColorizeIcon')` / querySelector on it) over generic classes like `.MuiSvgIcon-root` — a first-match class selector breaks the moment any icon is inserted earlier in the DOM. |
| **Files** | `src/modules/floors/components/__tests__/CreateFloorMapDialog.test.tsx` |

### 2026-09-16 — DialogTitle: wrap the bare text node, never decompose it into Typography children

| Field | Value |
|-------|-------|
| **Category** | testing |
| **Issue** | Adding a close-X IconButton to a plain-text DialogTitle (e.g. "Delete Venue?") could have broken every `getByText(/title/)` assertion if the title had been restructured as child elements. |
| **Fix** | Wrap the existing bare text node in a flex Box (`<DialogTitle><Box sx={{display:'flex', alignItems:'center', justifyContent:'space-between'}}>{title}<IconButton .../></Box></DialogTitle>`) rather than moving/restyling the text. The title stays a bare text child so DOM-text content is preserved byte-for-byte; existing getByText title queries keep passing. |
| **Prevention** | When adding UI elements to a DialogTitle, wrap the existing title text node, don't decompose it into Typography children — preserves all RTL title assertions for free. |
| **Files** | 13 dialog files (src/modules/events/components/ConfirmActivateDialog.tsx, DeleteEventDialog.tsx, floors/CreateFloorMapDialog.tsx, RenameFloorMapDialog.tsx, permissions/ResetRoleDialog.tsx, etc.) |

### 2026-09-17 — Page-level tab/date filters hide fixtures that component tests never see

| Field          | Value |
|----------------|-------|
| **Category**   | testing |
| **Issue**      | A TablesPage mobile test "shows dash for time when no T separator" failed with "Unable to find an element with the text: All Day Event" even though the desktop EventsTable twin passed. Two page-level filters hid the fixture: (1) the default Today tab only keeps active events, and (2) the All Events tab drops past events (`datePart >= todayISO`). A fixed date like '2026-07-15' is in the past once today passes it, so the card never rendered. |
| **Fix**        | Use a relative future date (tomorrow as `YYYY-MM-DD`, still no T separator) + click the All Events tab before asserting. The `'—'` dash path stays exercised because the page's time formatting only checks for the literal 'T' in startDate. |
| **Prevention** | When a page-level test renders data through a page with tab/date filters, mirrors of component tests must (a) click the All Events/All tab and (b) use dates relative to `new Date()` — never fixed dates that can drift into the past. Follow the repo's existing comment in TablesPage.test.tsx createMockEvent: "Derive event dates relative to 'now' so fixtures never drift into the past". |
| **Files**      | `src/modules/tables/pages/__tests__/TablesPage.test.tsx` |

### 2026-09-17 — `tsc -p tsconfig.app.json` silently excludes test files — verify with root `tsc --noEmit`

| Field          | Value |
|----------------|-------|
| **Category**   | typescript |
| **Issue**      | `tsc -p tsconfig.app.json --noEmit` silently EXCLUDES `src/**/*.test.tsx` (tsconfig.app.json exclude list), so test-file type errors (e.g. TS2353 isFetching excess-property in a hoisted `vi.fn(() => ({...}))` mock whose inferred return type lacked isFetching) sail through the pre-commit guard green. |
| **Fix**        | Use ROOT `npx tsc --noEmit` (what `npm run typecheck:prod` runs) for verification — it includes test files. Both commands must be clean before commit. |
| **Prevention** | Never verify with `tsc -p tsconfig.app.json` alone for test-adjacent changes; always run the root config. When a vi.mock/hoisted default return shape is widened (add a field), any mockReturnValue call site passing that field must match the newly inferred type. |
| **Files**      | `src/modules/tables/pages/__tests__/TablesPage.test.tsx`, `tsconfig.app.json` |

### 2026-09-19 — Removing OpenCode v1 dropped all MCP servers; V2 daemon caches connection failures

| Field          | Value |
|----------------|-------|
| **Category**   | dependencies |
| **Issue**      | Uninstalling OpenCode v1 wiped the MCP setup (context7, MUI); graphify's graph MCP was also dead (`ModuleNotFoundError: mcp`). V2's long-running service caches per-server connect status for its whole lifetime and does not re-attempt after a fix, so `opencode mcp list` keeps showing the stale "Connection closed" until a NEW session (or restart) triggers a reconnect. The V1 leftover plugin entry in `~/.opencode/opencode.json` also spams `failed to load plugin` warnings every startup. |
| **Fix**        | Global `~/.config/opencode/opencode.json`: `context7` (remote, `CONTEXT7_API_KEY` header via `{env:CONTEXT7_API_KEY}`) + `mui` (local `npx -y @mui/mcp@latest`). Project `opencode.json`: `graphify` (local, pipx venv python `-m graphify.serve graphify-out/graph.json`). Installed `pipx inject graphifyy "mcp"`. Restored skills to `~/.agents/skills/` (superpowers set + graphify). Set `~/.opencode/opencode.json` `plugin: []`. Exported `CONTEXT7_API_KEY` in `~/.bashrc`. Reconnect proven via fresh-session log: `mcp connected server=graphify tools=10`. |
| **Prevention** | After fixing a broken local MCP server, verify with a NEW session or restart — never trust a stale `opencode mcp list`. MCP config lives in `~/.config/opencode/opencode.json` (global) or `<project>/opencode.json` (`mcp.servers`), NOT V1 `.mcp.json`/plugin files. |
| **Files**      | `~/.config/opencode/opencode.json`, `opencode.json`, `~/.bashrc`, `~/.agents/skills/`, `~/.opencode/opencode.json` |

### 2026-09-19 — RTK plugin: V1 shape won't load in V2; `execFileSync` drops successful rewrites

| Field          | Value |
|----------------|-------|
| **Category**   | dependencies |
| **Issue**      | `rtk init -g --opencode` generates a V1-shape plugin (`Plugin.define`) that the opencode V2 loader cannot resolve from the global plugins dir (`@opencode/plugin` import caching), so RTK never fires. After the zero-import V2 port, a second bug silently neutered it: `rtk rewrite` exits **3 = successfully rewrote** (1 = not a target), and `execFileSync` throws on any non-zero exit → the catch swallowed the rewritten command and passed the original through unchanged (daemon log showed plain `/bin/bash -c "git status"`). |
| **Fix**        | Port to V2 zero-import shape (`export default { id, setup }`, only builtin `node:child_process`); use `spawnSync` (reports `status`, never throws) and apply `stdout` regardless of exit code. Verified end-to-end: `opencode plugin list` shows `rtk.bash-rewrite`, and the spawn log shows `/bin/bash -c "rtk git status"` with compact rtk-formatted output (`* develop...origin/develop` + `XY path` lines) instead of verbose git prose. |
| **Prevention** | Never use `execFileSync` for CLIs with signal-style exit codes (rg/rtk: 1 = no match, 3 = rewrote, etc.) — `spawnSync` + read `stdout` is safe. Re-running `rtk init -g --opencode` overwrites the V2 port with the V1 file again; the file header warns to re-apply. After loading new plugins, verify the SPAWNED command (daemon log) — a loaded plugin ≠ a working hook. |
| **Files**      | `~/.config/opencode/plugins/rtk.ts` |

### 2026-09-23 — Deployed Firestore rules lagging repo rules silently DENY the org-role seed (page shows "No roles yet")

| Field          | Value |
|----------------|-------|
| **Category**   | firebase / ops |
| **Issue**      | `/admin/roles` showed "No roles yet" after the bitmask CRUD refactor, even on hard reload, and legacy `type:'system'` role docs kept reappearing in Firestore after deletion. The app's seed (`ensureOrgDefaultRoles`) writes `roles/<orgId>:<kind>` with a `kind` field and **no `type` field** (refactor removed `Role.type`), but the **deployed** ruleset (2026-09-20, commit before `272d706` rules change) still gated `roles` create on `request.resource.data.type == 'system'` → seed create was `PERMISSION_DENIED` → no org-scoped role docs ever existed → page empty state. The stale live rules ALSO still allowed any authenticated user to create legacy `type:'system'`/`organizationId == null` docs, which is why phantom legacy docs reappeared. Repo rules (`272d706`) matched the new app model but were **never deployed** — `.ai/rules/firebase-rules.md` even flagged deployment as UNVERIFIED. |
| **Fix**        | Diagnosed with firebase-tools v15 REST queries: compared live rulesets (`firebaserules.googleapis.com/v1/projects/<id>/rulesets`) vs repo `.config/firebase/firestore.rules`, confirmed the user doc's `role:venue_owner, organizationId:uid` would satisfy the new rules, then deployed: `firebase deploy --only firestore:rules --project tabletuneio` (new ruleset live, verified via rulesets list). Deleted the lingering legacy `roles/{hostess,manager,staff,venue_owner}` docs with admin REST deletes (safe — no user `roleId` referenced them). Roles now seed correctly on next mount. |
| **Prevention** | After ANY rules-file commit, verify the **live** ruleset matches (rulesets list via REST; `firebase deploy --only firestore:rules` has no dry-run gate for drift). When a client write fails `PERMISSION_DENIED` but local rules look correct, assume repo ≠ deployed. Check the live rules BEFORE debugging app code: `getUserRole()`/`getUserOrgId()` gates (user doc `role`/`organizationId`) must match what seed writes. Legacy `type:'system'` docs cannot reappear once the new ruleset is live (create now requires `kind` + org ownership). |
| **Files**      | `.config/firebase/firestore.rules`, `src/services/roles.ts` (`ensureOrgDefaultRoles`), `src/modules/permissions/hooks/useRoleSeed.ts`, `docs/security/2026-09-21-roles-permissions-bitmask-refactor.md` |

## Session 2026-09-24 — Roles/Permissions Phase-1 finish (cancel purge, rules suite, coverage gate)

- **Docker `--rm` worktree mounts leave root-owned artifacts in `node_modules/.vite-temp` and `coverage/` (2026-09-24):** after running `docker run --rm -v $PWD:/workspace ...` (the Java-less `test:rules` invocation), the host-side `npm run test:coverage` fails with `EACCES: permission denied, open/unlink .../coverage/base.css` — the container ran as root and its writes are root-owned on the host. Fix: `docker run --rm -v $PWD:/workspace alpine rm -rf coverage` (or chown) before re-running host vitest; check with `ls -ld coverage node_modules/.vite-temp`.
- **A standing `functions < 90%` coverage gate IS closable via domain-relevant unit tests, not threshold edits (2026-09-24):** functions 89.57% → 90.19% by covering the auth layer (`authenticationActions.ts` 0/5 → 100%, `authenticationSelectors.ts` → 100%) — the module the roles refactor governs (`users.role`, `authInitialized`); dispatch a coder with the coverage-final.json function inventory, compute the exact gap (7 functions), and target the cheapest in-domain file instead of widening scope into floors/floorEditor debt.
- **"Remove X everywhere" must distinguish live-model removal from legacy-data migration handlers (2026-09-24):** `reservations.cancel` purge removed it from catalog/defaults/rules/live docs/seed-defaults, but `migrate-role-bitmasks.mjs` KEEPS a `reservations.cancel → UPDATE` mapping — deleting it would corrupt migrations of production docs that already contain the old key. Docs that record the removal (roles-refactor.md, plan, agent-prompt) stay as the audit record; only "ships it as live" references are purge targets.
- **Removing a live capability flag is a model change, not a string purge (2026-09-24):** deleting `guestSecurityNotes.view` from the catalog changed the type union (`CapabilityKey` 5→4), catalog docs (11→10), `CAPABILITY_DEFS`, `DEFAULT_ROLE_MASK_BY_KIND`, migration semantics (legacy `guests.securityNotes.view` moved from rename-map to a `LEGACY_STRING_TO_PRUNE` map — recognized but never mapped, like `reservations.cancel`), and every doc count (CATALOG_TOTAL_ACTIONS computes from keys, auto 29→28). Because the model is derived from `CAPABILITY_DEFS`/`CRUD_RESOURCE_DEFS`, most counts self-heal — only hardcoded test literals (`toBe(29)`, `toHaveLength(5)`, `11 entries`) need touching; grep for capability-count assertions (`toHaveLength(5)`, `11`, `29`) after the change, not just the removed string.
- **Historical/migration-record docs keep the removed capability's NAME (2026-09-24):** `roles-refactor.md` legitimately retains `guests.securityNotes.view` in removal/prune context ("pruned — the capability no longer exists, nothing to rename to") — the runbook must tell operators what happens to legacy data, same class as `reservations.cancel`. A mechanically-zero residual grep conflicts with the runbook's operational precision; judge residuals by whether the reference "ships as live" or documents removal.
- **Parallel agents can leave formatter churn in DO-NOT-TOUCH files (2026-09-24):** the coder's tooling re-padded a markdown table in the historical `2026-09-21-roles-permissions-bitmask-refactor.md` (identical content, whitespace-only). After any parallel-agent batch, run `git status --porcelain` and restore unexpected changes to protected files (`git restore <file>`), then re-verify the file is pristine.
- **The v8 `coverage-final.json` branch format is per-location arrays (2026-09-24):** `b[key]` is an array of hit counts, one per `branchMap[key].locations[]` entry — to compute branch coverage correctly, iterate each branchMap entry, sum `locations.length` as total, and count each `locations[i]` hit when `b[key][i] > 0` (a lenient `some()` gets inflated ~96% vs the true ~90.4%). Statements/functions are simple hit-count arrays (`s`/`f`) against `statementMap`/`fnMap`.

## Session 2026-09-29 — Roles/Permissions Phase-2 finish (rules can() write gates, app permission gates)

- **App-rules parity drift is bidirectional — verify the app gate is at least as strict as the rules' enum gate (2026-09-29):** `/admin/roles` was gated on capability `roles.manage` while rules authorize role writes by enum (`roleIn(['venue_owner','manager'])`). A custom role holding `roles.manage` would see a page whose writes the rules refuse. Fix: `PermissionGuard` gained a `roles?: UserRole[]` allow-list and the route used `capability='roles.manage' roles={['manager']}` — app never shows a surface the rules will deny. When adding a rule-gated write surface, check BOTH directions of the parity.
- **Rules-language limits (no bitwise, no `if`, no path literals in `let`) force non-obvious encodings — write them into the rules file header (2026-09-29):** `can(resource, action)` uses modulo bit-testing (`mask % (action * 2) >= action`) because rules have no bitwise operators; `exists()` MUST precede `get()` or a missing doc is a whole-rule evaluation error; bare action identifiers silently deny (null value) so all call sites use numeric literals; raw inequality `null != null` is false so org-guards need explicit `getUserOrgId() != null`. Next refactor must not "clean these up" into compile-time-accepted, runtime-denying forms.
- **Untracked root-owned backups from dockerized test runs are a `git add .` accident waiting to happen (2026-09-29):** the emulator/coverage runs left `coverage-root-owned.bak/` (7.8M root-owned, untracked) at repo root. Flag it in validation output so the commit step excludes it deliberately; `git status --porcelain` before any `git add .` in dockerized workflows.

## Session 2026-10-01 — ReactQueryDevtools hidden on mobile + prod

- **MUI `useMediaQuery` with a raw string query needs NO ThemeProvider (2026-10-01):** verified in `@mui/system`: only *function* queries call `queryInput(theme)`; string queries are used verbatim. This is the safe pattern for providers mounted ABOVE `ThemeProvider` (QueryProvider), where `theme` is null — a semantic `theme.breakpoints.up('sm')` query would crash there.
- **A passing `vi.stubEnv('DEV', false)` prod-gate test is empirical proof `import.meta.env.DEV` is stubbable in Vitest 4 (2026-10-01):** piggyback on it instead of re-assuming; the prod-case test failing loudly is the feature (devtools would reappear).
- **Pinning a mount gate with a module-mocked testid marker converts "renders" smoke tests into real branch assertions (2026-10-01):** one case per gate branch (mobile/dev hidden, desktop/dev shown, desktop/prod hidden) — removing or inverting the gate fails at least one case.

## Session 2026-10-05 — Token cost: RTK plugin + MCP schemas were the two real sinks

- **96% of input tokens are cache reads, not fresh input (2026-10-05):** `~/.local/share/opencode/opencode.db` → `session_message.data.tokens` over 80 sessions / 6,014 messages gave input 21.3M, output 4.0M, **cache read 475.2M**, cache write 0. Optimizing the system prompt alone is marginal; what matters is anything that slows *context growth per turn* and anything re-sent on every turn. Heaviest sessions held 1,465 messages at 140K peak context.
- **A connected MCP server is a per-request tax on EVERY turn, and unused ones are pure loss (2026-10-05):** measured with a stdio JSON-RPC `tools/list` probe against the live servers — serena 22 tools = 27,500 B ≈ 6,875 tokens, graphify 10 tools = 6,056 B ≈ 1,514 tokens, per request. A `session_message` tool-name census over 20,000 messages found **context7 = 1 call, graphify = 0, serena = 0, mui = 0** — ~10k tokens/turn bought literally nothing. Setting `"disabled": true` (NOT deletion, NOT an `enabled` field) drops the schema entirely while keeping the server one `/mcps` click away. V2 has no per-agent `tools` field and no lazy MCP load, so `disabled` is the only real on-demand lever.
- **Before adding an MCP server, check whether a local path already covers it (2026-10-05):** graphify's MCP duplicated the `graphify query` CLI that `.opencode/agents/orchestrator.md` already mandated (and which self-caps at ~2000 tokens via `--budget`); serena's 22 tools duplicated `grep`/`glob`/`read`, and its "knowledge" is just 16 plain `.serena/memories/**/*.md` files (112K) that need no server. Prefer the CLI/file path and keep the MCP disabled-but-configured.
- **RTK's hook only rewrites shell calls — native read/search tools bypass it (2026-10-05):** `~/.config/opencode/plugins/rtk.ts` hooks `tool.execute.before` for `bash`/`shell` only, so `read`/`grep`/`glob` output is unfiltered. Use `rtk read <file>`, `rtk grep <pat> .`, `rtk ls <dir>` explicitly when you want those condensed. Also: do NOT run `rtk init -g --opencode` on this machine — upstream ≤ 0.42.4 ships a V1-shape plugin that fails to load under OpenCode V2; the file at `~/.config/opencode/plugins/rtk.ts` is a hand-ported V2 `{ id, setup }` version (backup: `rtk.ts.v2-port.bak`) and re-running init overwrites it with the broken shape.
- **Verify an agent-facing claim with one cheap session instead of trusting config docs (2026-10-05):** `opencode mcp list` showing `disabled` plus the Code Mode tool catalog visibly dropping the server's tools is end-to-end proof the schemas left the context — faster and cheaper than diffing token counters.

## Session 2026-10-17 — Settings hub (authorization predicate extraction, stale-ref sweep)

- **A "deleted module" stale-ref grep must search the human-readable name too, and exclude generated artifacts (2026-10-17):** after VenueSettings was removed, the symbol grep (`VenueSettings`) was clean — but `grep -i "venue settings"` found leftover prose comments in an untouched file. Sweep BOTH the code symbol and the English name, and exclude `graphify-out/` (generated) so it doesn't produce phantom hits. Identifiers-only greps miss the prose half of a removal.
- **Extract shared authorization predicates into `@utils/permission` instead of copying them per module (2026-10-17):** the route guard, nav drawer and settings hub now share ONE fail-closed evaluator (permission-expression evaluation + role allow-list) instead of per-module copies. The 39-test guard suite stayed green through the refactor — evidence a single evaluator is at least as strict as the deleted copies. Copied predicates drift fail-open; consolidate at the first repetition.
- **"Active nav item" is meaningless without a persistent sidebar — verify nav claims against the app's actual navigation model, not the request's wording (2026-10-17):** a request phrased as "highlight the active nav item" cannot be honored as written because TableTune's `NavigationDrawer` is `variant='temporary'` (overlay, no persistent sidebar to hold an active state). Check the real navigation model before implementing nav-state phrasing.
- **Layout tokens pinned in docs drift from code within the same PR (2026-10-17):** a grid `spacing` value quoted in `docs/pages/*` was changed in code during the same change, leaving the doc's pinned token stale. Keep code and doc in lockstep (or emit the value from one source) and re-verify pinned tokens at docs-writer time, not only at release.

## Session 2026-10-25 — MCP servers re-enabled by explicit user request (supersedes 2026-10-05)

- **The 2026-10-05 "keep MCP disabled-but-configured" entries are SUPERSEDED (2026-10-25):** the user explicitly requested `graphify`, `serena` and `mui` connected, and all four servers (`context7`, `graphify`, `serena`, `mui`) are now connected. Standing policy is now **connected by default; prefer the cheap local path when it answers equally well**. Do NOT re-disable them on the strength of the old token-census entry — that measurement described a state the user has since overruled. The per-turn cost is real (~9-10.5k tokens/turn for serena+graphify+mui) and is accepted deliberately; `96% cache-read input` keeps it tolerable.
- **A config flag is a policy change when a decision record exists — append a superseding dated entry (2026-10-25):** flipping `"disabled"` is data, but the knowledge layer stores the *rationale*, so the config and the docs silently disagree until the supersede is written. Two live contradictory policies make the next agent "fix" the config back.
- **Two consumers of one artifact must be proven to read the same path — test with data that exists ONLY in the newer copy (2026-10-25):** the graphify MCP read `src/graphify-out/graph.json` while the documented `graphify query` CLI defaulted to root `graphify-out/graph.json`, so the two disagreed. A `connected` status proves transport only. Probe with a symbol added after the newer build (`changeEmailSchema` -> "No matching nodes found." on the stale copy) and one deleted since (`venuesettings` -> 51 nodes of deleted code) to prove which data source a tool actually reads.
- **A generated graph silently survives module deletions and keeps answering with deleted code (2026-10-25):** `graphify-out/graph.json` was 19 commits / ~2 months stale, still serving the removed `venueSettings` module and missing current `src/modules/settings/**`, while `AGENTS.md` mandated "GRAPHIFY FIRST" before planning. Regenerate with `graphify update . --force` — `--force` exists precisely for "refactors that delete code", because the default refuses to shrink the graph. Repo root is canonical (5786 nodes / 10146 edges / 422 communities over the whole repo); the narrower `src/graphify-out/` copy is non-canonical.
- **Per-project MCP scope beats global for stack-specific servers (2026-10-25):** `mui` was enabled via `npx -y @mui/mcp@latest` in the GLOBAL config, taxing every unrelated project on the machine and re-resolving an unpinned package each session. Moved to the project `opencode.json` and pinned (`@mui/mcp@0.1.8`). Keep only genuinely cross-project servers (e.g. `context7`) global.

## Session 2026-11-20 — Docs drift sweep (trackers + route registries)

- **A docs-only sync is incomplete if it stops at the canonical trackers — sweep route registries too (2026-11-20):** `docs/index.md`, `.ai/memory/module-map.md`, `docs/architecture/overview.md`, `docs/stack/routing.md` and several `docs/pages/*` files still advertised the removed `/events/:eventId/floor` route while the trackers were clean. Grep every route-shaped literal across `docs/` + `.ai/` (excluding generated graph output and intentional historical notes in `lessons-learned.md`) before declaring sync complete.
- **For a long historical spec, add a current-routing note + fix the registry section instead of rewriting dozens of stale attributions (2026-11-20):** `docs/pages/floor-canvas.md` named `FloorEditorPage` as the route page 51 times, but the real route pages are `EventFloorPage` / `VenueFloorEditorPage`. A dated banner plus corrected "Integration with Routing" and component-reference rows removes the AI-facing ambiguity without a risky 115 KB rewrite; keep the body as an explicitly historical Phase 2 spec.
- **A "verified ledger" that is gitignored is local-only by design (2026-11-20):** `TODO.md` is ignored via `.gitignore:38`, so edits to it never appear in `git diff`/review. Verify its content on disk, but don't count it as a reviewed deliverable or let it be the only place a fix is recorded.

## Session 2026-11-21 — Mandatory docs-sync gate

- **A pipeline gate added only to the canonical flow is not enforced until every derived pointer is updated (2026-11-21):** parallel-group bullets, handoff rows, pre-read lists, skip rules and one-liners all retained stale ordering, and a single "reviewer in parallel with docs-writer" bullet reintroduces a race-based gate bypass — grep all of them, not just the canonical pipeline.
- **Prompt-level "docs must stay in sync" advice is conditional in practice (2026-11-21):** three fresh agents under pressure all self-scoped docs ("update narrowly and conditionally", "For .ai/: normally nothing") or proposed an "owned deferral", and none produced a named gate artifact — a blocking, diff-driven gate with a CLEARED report artifact changes behavior; prose rules alone did not.
- **For a docs/process-only change, objective proof comes from structural checks, not source tests (2026-11-21):** byte-compare any "verbatim" sentence against its canonical source, resolve every new relative link/path, run `npm run docs:drift`, verify a 102-file sha256 manifest for frozen doc trees, and grep stale pipeline tokens — source lint/typecheck/tests are N/A with an explicit justification.

## Session 2026-11-21 — Analytics & Reports pipeline (reviewer/auditor/validator/designer)

- **A migration's "already canonical → skip" guard must detect BOTH stale keys AND missing new keys (2026-11-21):** a guard that only notices unknown extra keys silently no-ops an additive capability backfill on already-migrated docs; check for missing new keys too.
- **Backfill only genuinely ABSENT capability keys (2026-11-21):** unconditionally reassigning keys revokes operator-granted capabilities; guard against the ORIGINAL object and beware zero-filled placeholder maps that make `hasOwn()` true for legacy docs.
- **Verify the exact code path credited with a security-relevant backfill (2026-11-21):** docs may credit a migration script when a runtime create-if-absent seed is the real mechanism, with different trigger guarantees — trace the code before trusting the claim.
- **Guard sibling legacy fields in the same mapper (2026-11-21):** guarding one legacy field access (e.g. `Array.isArray(tags)`) without its sibling string fields just moves the crash to the label builder on the next malformed document.
- **Make a shared chart's unit label a per-chart prop (2026-11-21):** a presentational component hardcoding "Reservations" while one datum counts distinct guests propagates the wrong unit into axis, aria-label, tests and spec — parameterize the unit and pin it with a regression test.
- **Stage every new source/test file imported by staged code (2026-11-21):** a green local build proves nothing about an index-only commit that omits untracked files — verify `git status` for new imports before calling the commit complete.
- **Independently reproduce inline docs-sync verdicts via the check scripts (2026-11-21):** legacy `validate-docs.mjs` V5 gates misfire on feature tasks because they assume a docs-only diff — don't trust an inline verdict without reproducing it.
- **Keep the authoritative verification harness aligned with final semantics (2026-11-21):** a stale harness expecting explicit values to be overwritten can contradict shipped semantics — recheck the verifier against the final requirement before trusting it.

## Session 2026-11-21 — Analytics chart title/layout change

- **Numeric-height MUI X charts are safe inside a `height:100%` flex-column card (2026-11-21):** MUI X needs a numeric height (fixed height prop or fixed-pixel wrapper); that fixed box cannot be "fought" by a percentage-height parent, so let the flex column own equal-height/centering geometry rather than trying to stretch the chart — the chart's height stays deterministic.
- **When a requested label is not literally in source, confirm the mapped candidate via its data binding before assuming the request was missed (2026-11-21):** a designer-supplied "title" may resolve to a data-driven value (e.g. `model.byStaff`); verify the binding plus negative assertions (`queryByText` for the literal/legacy string) before treating the request as unimplemented.
- **Scratch vitest configs inherit the container's path layout — re-point aliases before trusting a red probe (2026-11-21):** a container app root such as `/usr/src/app` differs from the host root, so a scratch config with host-rooted path aliases fails spuriously; confirm the actual cwd/root and fix the aliases before reading the failure as evidence.

## Session 2026-11-21 — Guest Tag Mix feature removal (reviewer/validator lessons)

- **When deleting a feature branch that ends a loop body, diff the original loop (`git show HEAD:…`) before declaring control flow safe (2026-11-21):** confirm the removed `continue`/`break` skipped nothing — a deleted early-exit can silently change iteration semantics even when the surrounding diff looks clean.
- **A test helper whose only reason to exist was a now-deleted code path becomes misleading scaffolding (2026-11-21):** rename/remove it (e.g. `makeGuestWithoutTags`) and strip the stale premise from test TITLES too, not just the assertions — a helper named for a branch that no longer exists makes green tests lie about what they cover.
- **Pair positional chart assertions with a content/aria check so a wrong order fails loudly (2026-11-21):** re-indexing `charts[0]`/`charts[1]` after removing a series is error-prone — assert each index's label + series data (aria/label), not just position, so swapped charts don't silently pass.
- **Keep "no-source-changed" docs-gate hash snapshots fresh at gate time (2026-11-21):** a sha snapshot taken before the final edits goes stale and forces validators to reconstruct the change timeline from mtimes — regenerate the hashes at the gate, not at task start.
- **Re-run test/coverage commands yourself at validation time (2026-11-21):** prior-stage logs are stale artifacts; an earlier green run doesn't prove the current tree — execute the commands fresh before signing off.
- **Check artifact timestamps before treating a full-suite failure as a regression (2026-11-21):** an unrelated module failure in a full-suite log can predate the change under review — verify the log is newer than the diff before attributing the failure to the feature.

## Session 2026-11-22 — reservedBy attribution change

- **Segregate the target change in a dirty tree by grepping the diff for its identifiers (2026-11-22):** prior-approved changes from earlier tasks share the tree — isolate the current change's symbols before treating unrelated file touches as scope creep.
- **A field-attribution migration needs guarded derivation + proof the old field is dead (2026-11-22):** createdBy→reservedBy is sound only if the derivation guards legacy/non-string values and grep=0 + typecheck confirm createdBy is unused.
- **The divergent-case fixture is the highest-value test for an attribution migration (2026-11-22):** creator ≠ owner is the only case where createdBy/reservedBy disagree — assert it across every consumer surface (rows, team rows, top-creator summary).
- **Docs-sync artifacts live in session history, not the repo (2026-11-22):** verify the CLEARED verdict there plus post-gate mtimes/git status to prove no drift after clearance — don't expect a repo artifact to inspect.
- **`git status --short | wc -l` can undercount by one (2026-11-22):** output without a trailing newline loses the last line to wc — cross-check the count with `git diff --stat`.
- **A one-line attribution source swap can satisfy a large behavioral requirement (2026-11-22):** pairing it with a dedicated divergent-case test plus an edge-case trio is what makes the minimal change provable — resist expanding the diff.

## Session 2026-11-22 — trend label fix + Users investigation

- **getComputedStyle width stubs must track the media-query viewport helper (2026-11-22):** a fixed stub width makes every "responsive" chart case render at one width — pin the stub to the same viewport value the matchMedia helper returns so sizing assertions aren't false confidence.
- **MUI X partial margins merge, they don't replace (2026-11-22):** `defaultizeMargin` merges `{right: 48}` with `DEFAULT_MARGINS` so top/bottom/left insets survive; the point-scale edge label gets `2 * rightMargin` width — assert the merged inset, not just the supplied key.
- **A `tickLabelInterval` callback disables MUI X overlap filtering (2026-11-22):** first/last label preservation becomes the caller's job (incl. a single-day divide-by-zero guard) — stride-only checks silently drop edge labels.
- **`git status --porcelain` COLUMNS matter, not the changed-file count (2026-11-22):** a stray `git add` silently breaks a "nothing staged" criterion — read staged/unstaged/untracked columns separately; `git restore --staged .` unstages without touching content.
- **A validator can BLOCK on an unconfirmable inline DOCS-SYNC CLEARED verdict (2026-11-22):** no persisted artifact means downstream cannot independently confirm it — state the CLEARED verdict explicitly in the handoff chain (verifier-side "look in session history" alone is not enough).
- **Chart label/data contract must be checked on rename (2026-11-22):** relabeling "Bookings by X" → "Users" without changing its activity-derived source shows only entities with matching activity, not a roster — verify the title promises only what the data delivers.

## Session 2026-11-22 — roster-based Users chart

- **Prove a roster-sourced chart with full-object equality (2026-11-22):** when rows flip from activity-derived to roster-derived, assert the entire row set including `count: 0` roster rows and non-roster `Unknown` buckets — line coverage alone cannot catch a silent revert to activity-only sourcing.
- **Empty-state gates on reports must include roster size (2026-11-22):** key on `hasData || rosterSize > 0`, not data presence alone, or a valid zero-activity window hides the whole report.
- **Verify "no new Firestore read" by diffing for query primitives (2026-11-22):** owner identity should ride on the already-fetched venue document, not trigger a second lookup.
- **Derive "current venue" rosters from `venueIds` + active-owner-by-UID only (2026-11-22):** role/orgId-based admission leaks cross-tenant users.

## Session 2026-11-22 — integer Users-chart ticks

- **`tickMinStep` caps tick count, it does not just set step size (2026-11-22):** MUI X computes `maxTicks = floor(range / step)`, so the prop guarantees integer labels ONLY when the value domain is integer-valued and the computed step is ≥1 — verify the data mapper's domain, not just the prop's presence.
- **Real-MUI-X chart tests need only three shims (2026-11-22):** happy-dom/jsdom runs require just `getBBox`/`getComputedStyle`/`ResizeObserver` stubs, and asserting tick-label text from `.MuiChartsAxis-tickLabel` catches fractional-axis regressions that mocked charts hide.
- **A zero-count roster yields a safe degenerate axis domain (2026-11-22):** all-zero counts give MUI X a `[0,0]` domain, which it renders as a single `0` tick — a zero-reservation window does not break the numeric axis.

## Session 2026-11-22 — Analytics venue filter + style parity

- **Page-local venue scoping must split query inputs from gating flags (2026-11-22):** derive every query input (`id`/`orgId`/`ownerId`) from the role-aware venue descriptor, but take only gating flags (`venuesResolved`/`isLoading`/`isError`) from the global active venue — mixing the two creates cross-tenant pairs.
- **A tenant-change reset must key on global tenant identity, never the page-local selection (2026-11-22):** keying on a local venue pick wipes its own filter state; reseed the filter factory with the newly resolved active venue.
- **The strongest cross-tenant guard is a deliberately-mismatched-scope test (2026-11-22):** pass a scope different from the global active venue and assert ALL reads, filter options, labels and mapper inputs use that scope — line coverage alone cannot prove scope isolation.
- **Persist the docs-sync report as a file artifact and re-hash at final validation (2026-11-22):** re-hash changed files after remediation to prove a CLEARED verdict still holds — supersedes the "artifacts live in session history / don't expect a repo artifact" approach, since no persisted artifact blocks downstream confirmation.
- **Reuse an existing page's filter `sx` verbatim for cross-page style parity (2026-11-22):** copying its heights/radius/tokens unchanged is the cheapest reliable way to satisfy style-parity acceptance criteria — don't re-derive the values.
- **Native MUI `Select` needs real `<option>` children (2026-11-22):** with `native: true` use `<option>` elements; `<MenuItem component='option'>` breaks native option behavior — match the component's existing native selects instead of inventing a variant.
- **A shared worktree can be re-staged after cleanup (2026-11-22):** an external process may `git add` files again, so the orchestrator must re-check and unstage immediately before the final report — do not assume one cleanup is enough.

## Session 2026-11-26 — Account settings inline redesign (one line each)

- **Account-scoped sx exports let a redesigned surface borrow dialog geometry without editing shared settings styles or importing cross-module UI (2026-11-26):** `src/modules/settings/styles/Settings.styles.ts` adds `accountActionBarSx`/`accountActionButtonSx`/`accountOverviewRowSx` after L102; shared exports byte-identical.
- **A local reset that restores the current user prop behind an in-flight guard stays write-free and race-safe without touching the mutation path (2026-11-26):** `useAccountForm.ts` `resetForm` re-seeds from `user` and returns early on `inFlightRef.current`; no `mutateAsync` call.
- **When a user supersedes a stacked mobile action row with an inline row, document and assert the exact DOM button order — geometry changes but order still defines tab flow (2026-11-26):** AccountProfileForm tests pin `['Reset', 'Save']` in the action bar plus the full form tab sequence after the mobile-inline revision.
- **CSS min-height/flex-direction assertions prove touch targets and inline layout but NOT absence of horizontal scroll — state the missing real-browser viewport proof explicitly (2026-11-26):** 44px/inline CSS assertions landed with no browser runner; do not imply full viewport verification.
- **A naive docs source-path sweep flags historical "former path ... was removed" prose as missing paths — classify documented removals as intentional before calling source-path validation failed (2026-11-26):** `docs/pages/settings.md:205-206` was flagged by one sweep; gate judged PASS.

## Session 2026-11-26 — Settings Security/General styling rollout (one line each)

- **Promoting an approved account-scoped `sx` primitive into generic settings primitives stays safe only as an identifier-only rename with verbatim values/signatures, unchanged consumer tests, zero old-name matches in `src/`, and same-diff doc wording replacement (2026-11-26):** Account/Security/General consume `settingsActionBarSx`/`settingsActionButtonSx`; `settingsDividedRowSx` stays Account-only.
- **For visual-parity rollouts, pin negative action contracts beside positive geometry — exact button-name set, no `contained`/`Cancel`/`Reset`/dialog, alert-before-bar — because a styling-only diff can silently add an action (2026-11-26).**
- **A "visual parity only" task can legitimately need one undeclared page-level spacing line: record it as assumption A1 and pin the caption gap in a test instead of silently widening scope — the 12px rhythm can live in the page wrapper, not just the inner form stack (2026-11-26).**
- **In read-only validator sessions, Vitest's bundled config loader fails on read-only `.vite-temp`; a plain-object scratch config with `--configLoader runner` yields fresh test/coverage evidence without touching the repo (2026-11-26).**
- **Section-removal verification stays surface-scoped (2026-11-26):** confirm loading/error/nav hunks byte-identical via `git show HEAD:…`, pin exact section count plus removed-copy absence in the loaded-state test, and record identical copy intentionally retained on the Settings hub card (and its tests) as an explicit untouched decision, not drift.
- **Comment-only fixes still trigger docs-sync (2026-11-26):** JSDoc crediting a deleted page section is documentation drift even when no executable code changed — re-run the diff-driven gate after the comment fix.
- **External commits can sweep task files mid-flight (2026-11-26):** validate the current tree by symbol/file diff instead of commit attribution — the page-only security change stayed isolated while bd33bb1 carried unrelated styling work.
- **A retained-but-unrendered profile gate is render-timing preservation, not a data dependency (2026-11-26):** document it that way or the next cleanup will "fix" an intentional hook by deleting it.
- **A docs-sync gate can report "no edits applied" while the owning doc already carries the task's changes in the diff (2026-11-26):** validate the doc's own diff, not the gate's edit-count line — a zero-edit report is not evidence the doc is untouched or stale.
- **Removing a custom JS media query shifts responsive proof to emitted `.MuiGrid-grid-*` class counts (2026-11-26):** assert the counts under BOTH matchMedia stub states so the retained nav-only `useMediaQuery` is proven independent (a fixed-boolean stub cannot distinguish grid from nav), and re-derive expected counts for a retained `fullWidth` slot from a sibling `size` change without editing that branch.
- **Verify semantic breakpoints against the actual theme and MUI Grid class generator before trusting docs that quote pixel cutovers (2026-11-26):** semantic `sm`/`md` removes custom-breakpoint drift; a doc's 600/900px claim can disagree with the theme, so pin the emitted classes rather than the pixel prose.

## Session 2026-11-27 — reviewer/validator lessons (one line each)

- **For apply-as-you-type fixes, remove the commit callback from shared component props AND types too (2026-11-27):** a leftover Enter handler keeps the old split-state contract alive.
- **Pair component callback-spy tests with page-level rendered-list assertions in both viewports (2026-11-27):** that combination catches stale-applied-state regressions reliably.
- **For privileged Admin SDK CLIs, reject duplicate conflicting flags during parsing and assert no Firestore client is opened (2026-11-27):** "an error was thrown" alone proves nothing.
- **Coverage passing exactly at the threshold is one uncovered function from a red gate (2026-11-27):** cover operator credential-loading branches to keep headroom.
- **A coverage gate glob built around CLI entrypoint filenames silently excludes the shared helper holding destructive logic (2026-11-27):** assert the implementation module appears in the coverage table.
- **Privileged Admin SDK CLIs must fail closed on unknown flags and echo the resolved project/mode before writes (2026-11-27):** silent fallback risks the wrong project.
- **When a model field becomes required-nullable, sweep all document write paths including dormant auth/registration services (2026-11-27):** declaring the invariant satisfied without them is false confidence.
- **When a shared dialog gains a field, enumerate every onSubmit consumer (2026-11-27):** record excluded consumers as owned deferrals instead of widening the frozen diff.
- **Frozen layout decisions can intentionally conflict with generic responsive guidance (2026-11-27):** cite the frozen decision explicitly when validating narrow-width behavior.
- **Naive source-path checkers flag glob tokens as missing paths (2026-11-27):** filter globs before treating results as drift.
- **When a coverage include-glob is broadened to count a shared helper, disclose it explicitly (2026-11-27):** reviewers must not read the higher union as threshold manipulation.

### 2026-11-29 — Wait-list Event dropdown (one line each)

- [typescript] In MUI 9, `renderValue` belongs on `slotProps.select.renderValue` of `TextField select`; a top-level `renderValue` prop is forwarded to `FormControl` and silently does nothing.
- [architecture] A shared form's opt-in field needs ONE gate for query args, resolver/validation, defaulting, render, and submit payload — hidden modes otherwise fetch or write a field that was never enabled.
- [typescript] Persisted date strings can be absent or non-string: guard the runtime shape before `.slice()`/formatting and validate real calendar dates (not just a regex prefix) before display or defaulting.
- [testing] For an RHF `Controller` select, a deliberate clear must mark the field touched (`field.onBlur()`); a truthy-value guard cannot distinguish an empty default from an intentional clear during refetch-defaulting.
- [testing] Negative submit assertions must flush RHF's async `handleSubmit` via `await act(async () => fireEvent.submit(form))`; an immediate `not.toHaveBeenCalled()` can pass before the resolver/onValid callback runs.
- [testing] For selects with formatted option labels, assert both the closed `renderValue` (name only) and the open menu text (name + formatted date), including invalid/missing-date fallback to name-only.

### 2026-11-29 — Reservations status-card filters + mobile contact fields (one line each)

- [testing] When a requirement says “exact icons,” assert icon-to-control association (e.g. `within(card).getByTestId(...)`), not just that all icon IDs exist somewhere in the tree.
- [architecture] In stacked uncommitted work, classify each changed file against its own task baseline before judging scope drift or completion; a shared owning doc can legitimately carry edits from multiple approved tasks.
- [testing] Host Vitest `EACCES` / RTK parsing failure is a tooling-output failure, not a test failure; rerun the identical command via the documented Docker fallback before drawing conclusions.

### 2026-11-29 — Status-card → listing spacing (one line each)

- **Before flagging a removed optional styling prop as a regression, verify the shared component's default-prop/fallback branch actually supplies the intended value when the prop is absent** — `PageScrollArea` merges `...(containerSx ? [containerSx] : [])`, so omitting it cleanly falls back to the default Container sx.
- **When reducing whitespace by deleting a container's `pt`, confirm the upstream element's own `mb`/`pb` still yields a standard spacing token at every breakpoint, including the conditional banner-with-results case** — `StatCards` `mb: {xs: 1.5, md: 2.5}` + `PageHeader` `pb: 1` leave ~20px xs / ~28px md.

### 2026-11-29 — Clear-search reviewer/validator lessons (one line each)

- **Prove a shared UI adornment helper in two layers — its own strict-predicate/native-semantics/responsive-CSS boundary, then each field boundary via the owning callbacks (2026-11-29):** helper-level tests alone don't prove a consumer wired visibility and clicks correctly.
- **A DOCS-SYNC CLEARED verdict covers drift, links and status alignment — reviewers must still compare touched page docs against source for factual claims (2026-11-29):** gate clearance is not source-truth certification.
- **When external commits are accepted, review the remaining remediation diff on its own merits instead of re-litigating the accepted source commit (2026-11-29):** verify the baseline, then judge only what is still uncommitted.

### 2026-11-29 — Staff/Event pagination reviewer/tester lessons (one line each)

- **A render-time page clamp can mask a missing filter-reset (2026-11-29):** prove `setPage(1)` with a fixture whose filtered result set still spans multiple pages.
- **Verify the installed router version does not key the matched element when testing route-driven dialog state with local page state (2026-11-29):** a real-router harness can silently remount the page and invalidate the test.
- **A full-suite test-count delta in a concurrent dirty tree can belong to another workstream (2026-11-29):** attribute it by diff before treating it as a regression.
- **Pagination absence in zero-result states is source-deterministic, but assert it directly (2026-11-29):** don't infer it only from empty-state tests.

### 2026-11-29 — Reservations pagination reviewer/tester/validator lessons (one line each)

- **A display-only pagination slice needs paired assertions on the unpaged consumers (2026-11-29):** URL-derived detail lookup, empty-state copy and stat counts still read the full array — they break silently before the visible list does.
- **Duplicate desktop and mobile-sheet filter mounts must each call the page-reset wrapper (2026-11-29):** a single wired mount passes most happy-path tests.
- **Verify responsive `sx` slot-selector contracts at the emitted CSS level, not via Pagination prop presence (2026-11-29):** a prop-existence assertion cannot prove `& .MuiPagination-*` rules landed.

### 2026-11-29 — Reservations stat-card reorder reviewer/validator lessons (one line each)

- **Pin a default-filter flip at the hook boundary (2026-11-29):** assert both the hook's `activeTab` default and the first rendered list — page tests with a mocked hook pass green while the source default is still unchanged.
- **For a pure DOM-order change, assert visible label order AND click→state mapping (2026-11-29):** positional-only assertions survive a partial revert where cards move but their handlers stay wired to the old filters.

### 2026-11-29 — Tables/headers UI change reviewer/validator lessons (one line each)

- **Header-level canvas controls can be inert until the canvas ref/container is measured (2026-11-29):** parity with a reference page does not prove the control exists or works in every state.
- **Mock only the callback you need from a hook, not the whole hook (2026-11-29):** keeping the real implementation behind the stub preserves gesture/props regression coverage.
- **Spy on `fitToScreen` at the hook boundary to pin header-control behavior (2026-11-29):** DOM can assert exactly one accessible button without reaching into Konva internals.

### 2026-11-29 — Final highlight/mobile-search reviewer/validator lessons (one line each)

- [architecture] A global selection visual belongs in the shared renderer (`TableShape`); verify all four consumers pass `selectedTableId` so no page duplicates the effect or accidentally bumps the status border by +1px.
- [testing] For a Konva selection effect, tween ONLY the overlay node and assert the static ring has no opacity prop — otherwise a ref/geometry tweak can silently reintroduce ring pulsing.
- [architecture] When external commits land mid-review, pin the reviewed commit and prove `git diff <reviewed>..HEAD` is docs-only before accepting the tested source as authoritative.
