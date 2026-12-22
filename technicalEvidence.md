# Technical Appendix — Independent Professional Development Review (TableTune)

> **Purpose.** This appendix supports independent verification of the management-facing [professional development review](professionalDevelopment.md). It preserves the detailed investigation — architecture, evidence, metrics, and limitations — so that the main document can stay concise.

## 1. Project & Product Context

**TableTune** is a multi-tenant venue reservation and operations application for hospitality venues (nightclubs, restaurants, bars, lounges, event spaces). It supports venues/tenants, tables and floor maps, a floor editor, events, reservations, guests, staff/users, roles and permissions, activity logs, and analytics. The product is intended for mobile-first operational use in dark, high-pressure environments.

- Product overview: [`docs/index.md`](docs/index.md), [`docs/docs-summary.md`](docs/docs-summary.md), [`docs/architecture/overview.md`](docs/architecture/overview.md).
- Roadmap and phasing: [`docs/roadmap.md`](docs/roadmap.md), [`docs/archive/progress.md`](docs/archive/progress.md).

**Stack (verified from [`package.json`](package.json) and docs):** React 19, TypeScript (strict), Vite 8, MUI 9 + Emotion 11 + SASS, React Router 7 (`useRoutes`), Redux Toolkit 2 + redux-persist, React Hook Form 7 + Zod 4, TanStack Query 5, Firebase 12 (Auth + Firestore), Vitest 4 + React Testing Library. There is no custom backend server in the repository; Firebase is the backend-as-a-service.

**Domain model.** Multi-tenant isolation is anchored on `users/{uid}` as the source of truth for organization, venue membership, role, and permissions. Security is enforced at the Firestore rules layer, not the frontend. The RBAC model is an org-scoped bitmask CRUD model with a permission catalog and seeded default roles. See [`.ai/architecture/permissions-matrix.md`](.ai/architecture/permissions-matrix.md), [`docs/phase-2-rbac-summary.md`](docs/phase-2-rbac-summary.md), and [`docs/security/roles-refactor.md`](docs/security/roles-refactor.md).

**MVP phasing (per [`docs/roadmap.md`](docs/roadmap.md) / [`docs/archive/progress.md`](docs/archive/progress.md)):** Phase 1 Foundation, Phase 2 Tables, and Phase 3 Reservations are marked complete; Phase 4 Staff core is complete; Phase 5 Activity Logs has a completed data layer. These are repo-reported statuses, not re-tested here.

---

## 2. Complete AI Ecosystem Architecture

The AI ecosystem is two connected trees: `.opencode/agents/` (13 agent definitions) and `.ai/` (97 knowledge files across orchestration, memory, architecture, context, rules, skills, workflows), wired together by `opencode.json` and a change-type routing matrix. The orchestrator is the default entry and never edits code itself; it classifies the request, routes context, delegates to specialist subagents, and enforces stage gates.

```mermaid
flowchart LR
    U["User request"] --> O["Orchestrator (primary, delegates only)"]
    O --> BA["Business Analyst (conditional)"]
    O --> P["Planner"]
    BA --> P
    P --> A["Architect"]
    A --> D["Designer (conditional)"]
    A --> M["Migration Agent (conditional)"]
    D --> C["Coder"]
    M --> C
    C --> AU["Auditor (conditional)"]
    C --> DW["Docs Writer (conditional)"]
    AU --> DS["DOCS-SYNC gate (mandatory)"]
    DW --> DS
    DS --> R["Reviewer"]
    R --> T["Tester"]
    T --> V["Validator"]
    V -->|auditor findings| RE["Remediation Engineer"]
    RE --> DS
    V --> F["Final response"]
```

**Pipeline contract** (from [`.ai/orchestration/execution-flow.md`](docs/archive/ai-system/orchestration/execution-flow.md)):

`USER REQUEST → ORCHESTRATOR → [BUSINESS-ANALYST] → PLANNER → ARCHITECT → [DESIGNER] / [MIGRATION-AGENT] → CODER → [AUDITOR] → [DOCS-WRITER] → DOCS-SYNC (mandatory) → REVIEWER → TESTER → VALIDATOR → [REMEDIATION-ENGINEER (on auditor findings; re-runs DOCS-SYNC)] → FINAL RESPONSE`

Bracketed stages are conditional; unbracketed stages are required for non-trivial changes. The DOCS-SYNC gate is never bracketed and never skipped — a `CLEARED` verdict is required before reviewer/tester/validator completion. Change-size routing (trivial/standard/large) determines how much of the pipeline runs, but docs-sync is mandatory for every codebase change.

---

## 4. The 13 Agent Definitions and Responsibilities

All 13 files exist under `.opencode/agents/`. Permission fields are taken from each file's frontmatter this session.

| Agent | File | Mode | Permissions | Role |
|---|---|---|---|---|
| Orchestrator | [`orchestrator.md`](.opencode/agents/orchestrator.md) | all (primary) | edit deny; bash ask; task allow to 12 subagents | Classifies requests, routes context, delegates, enforces gates, escalates |
| Business Analyst | [`business-analyst.md`](docs/archive/ai-system/agents/business-analyst.md) | subagent | edit allow; bash ask; task deny | Requirements, feasibility, business documentation |
| Planner | [`planner.md`](.opencode/agents/planner.md) | subagent | edit deny; bash ask; task deny | Scope, acceptance criteria, risk flags |
| Architect | [`architect.md`](docs/archive/ai-system/agents/architect.md) | subagent | edit deny; bash ask; task deny | Module boundaries, data flow, file plan |
| Designer | [`designer.md`](docs/archive/ai-system/agents/designer.md) | subagent | edit deny; bash ask; task deny | Component specs, tokens, responsive layout |
| Migration Agent | [`migration-agent.md`](docs/archive/ai-system/agents/migration-agent.md) | subagent | edit allow; bash ask; task deny | Firestore schema, migrations, rules updates |
| Coder | [`coder.md`](.opencode/agents/coder.md) | subagent | edit allow; bash allow; task deny | Implementation + tests + docs-sync report |
| Auditor | [`auditor.md`](.opencode/agents/auditor.md) | subagent | edit deny; bash allow; task allow | Bug, race, security, and stability audit |
| Docs Writer | [`docs-writer.md`](.opencode/agents/docs-writer.md) | subagent | edit allow; bash ask; task deny | Documentation creation/update |
| Reviewer | [`reviewer.md`](.opencode/agents/reviewer.md) | subagent | edit deny; bash ask; task deny | Severity-ranked code review |
| Tester | [`tester.md`](docs/archive/ai-system/agents/tester.md) | subagent | edit deny; bash allow; task deny | Runtime/edge-case validation |
| Validator | [`validator.md`](docs/archive/ai-system/agents/validator.md) | subagent | edit deny; bash ask; task deny | Acceptance and traceability verdict |
| Remediation Engineer | [`remediation-engineer.md`](docs/archive/ai-system/agents/remediation-engineer.md) | subagent | edit allow; bash allow; task deny | Fix validated findings; re-run docs-sync |

Notable design choices: read-only roles (planner, architect, designer, reviewer, validator) cannot edit; only coder, docs-writer, migration-agent, remediation-engineer, and business-analyst may edit; the auditor and tester may run bash to verify but not edit; the orchestrator delegates but never edits. The ecosystem map is documented in [`docs/archive/ai-ecosystem.md`](docs/archive/ai-ecosystem.md) and [`.opencode/README.md`](.opencode/README.md).

---

## 5. The 23 AI Skills and Purposes

`.ai/skills/**/SKILL.md` = 23 files (verified). Each is a reusable procedure loaded by agents.

| Skill | Purpose |
|---|---|
| [`accessibility`](docs/archive/ai-system/skills/accessibility/SKILL.md) | ARIA, labels, focus, keyboard navigation |
| [`architecture`](docs/archive/ai-system/skills/architecture/SKILL.md) | Module design and adding features |
| [`brainstorming`](docs/archive/ai-system/skills/brainstorming/SKILL.md) | Structured design exploration before implementation |
| [`business-analysis`](docs/archive/ai-system/skills/business-analysis/SKILL.md) | Business logic analysis, feasibility, documentation |
| [`code-review`](docs/archive/ai-system/skills/code-review/SKILL.md) | Production-grade review rubric |
| [`dependency-maintenance`](docs/archive/ai-system/skills/dependency-maintenance/SKILL.md) | Context7-backed audits, upgrades, CI/CD review |
| [`dispatching-parallel-agents`](docs/archive/ai-system/skills/dispatching-parallel-agents/SKILL.md) | Running independent tasks in parallel |
| [`docker`](docs/archive/ai-system/skills/docker/SKILL.md) | Container commands |
| [`firebase`](docs/archive/ai-system/skills/firebase/SKILL.md) | Service layer, auth listener, error handling |
| [`performance`](docs/archive/ai-system/skills/performance/SKILL.md) | Code splitting and memoization |
| [`react`](docs/archive/ai-system/skills/react/SKILL.md) | Component patterns and hooks rules |
| [`react-hook-form`](docs/archive/ai-system/skills/react-hook-form/SKILL.md) | Form hook, register, setError |
| [`react-router`](docs/archive/ai-system/skills/react-router/SKILL.md) | Route config, auth guard, redirect |
| [`redux`](docs/archive/ai-system/skills/redux/SKILL.md) | Slices, thunks, selectors, store |
| [`replicating-native-mobile-filters`](.ai/skills/replicating-native-mobile-filters/SKILL.md) | Native mobile filter picker recipe |
| [`syncing-docs-to-diff`](.ai/skills/syncing-docs-to-diff/SKILL.md) | Mandatory diff-driven docs-sync gate |
| [`systematic-debugging`](docs/archive/ai-system/skills/systematic-debugging/SKILL.md) | Root-cause investigation before fixes |
| [`tanstack-query`](docs/archive/ai-system/skills/tanstack-query/SKILL.md) | TanStack Query 5 + Firestore patterns |
| [`testing`](.ai/skills/testing/SKILL.md) | Vitest + RTL, Firebase mocking |
| [`typescript`](docs/archive/ai-system/skills/typescript/SKILL.md) | Strict mode, types, aliases |
| [`ui`](.ai/skills/ui/SKILL.md) | MUI 9 `sx`/`styled`, SASS rules |
| [`using-superpowers`](docs/archive/ai-system/skills/using-superpowers/SKILL.md) | Meta-skill discovery and activation |
| [`zod`](docs/archive/ai-system/skills/zod/SKILL.md) | Schema definition, Zod 4 syntax |

---

## 6. Workflows and Engineering Rules

### 6.1 Workflows (9)

| Workflow | Purpose |
|---|---|
| [`add-component-workflow.md`](docs/archive/ai-system/workflows/add-component-workflow.md) | Add a component consistently |
| [`add-form-workflow.md`](docs/archive/ai-system/workflows/add-form-workflow.md) | Add a form with validation |
| [`add-module-workflow.md`](.ai/workflows/add-module-workflow.md) | Add a feature module |
| [`build-workflow.md`](.ai/workflows/build-workflow.md) | Build steps |
| [`development-workflow.md`](.ai/workflows/development-workflow.md) | Day-to-day development loop |
| [`docs-drift-check.md`](.ai/workflows/docs-drift-check.md) | Documentation drift check |
| [`firebase-service-workflow.md`](docs/archive/ai-system/workflows/firebase-service-workflow.md) | Firebase service layer work |
| [`lint-workflow.md`](.ai/workflows/lint-workflow.md) | Lint procedure |
| [`test-workflow.md`](.ai/workflows/test-workflow.md) | Test procedure |

### 6.2 Rules (10)

| Rule | Constraint |
|---|---|
| [`coding-rules.md`](.ai/rules/coding-rules.md) | General coding constraints |
| [`design-patterns.md`](.ai/rules/design-patterns.md) | Pattern selection requirements |
| [`firebase-rules.md`](.ai/rules/firebase-rules.md) | Service-layer, auth-listener, deployment reality |
| [`module-rules.md`](.ai/rules/module-rules.md) | Module boundaries and dependency direction |
| [`react-rules.md`](.ai/rules/react-rules.md) | Component/hooks rules |
| [`routing-rules.md`](.ai/rules/routing-rules.md) | Route and guard rules |
| [`state-rules.md`](.ai/rules/state-rules.md) | Redux vs TanStack Query ownership |
| [`styling-rules.md`](.ai/rules/styling-rules.md) | Styling and theme discipline |
| [`testing-rules.md`](.ai/rules/testing-rules.md) | Testing requirements |
| [`typescript-rules.md`](.ai/rules/typescript-rules.md) | Type strictness and aliases |

These files convert preferences into enforce-at-review constraints; the reviewer and auditor stages cite them.

---

## 7. MCP Integrations

`opencode.json` configures four local MCP servers (verified by parsing the file):

| Server | Config command (summary) | Intended role | Status |
|---|---|---|---|
| `graphify` | Python module `graphify.serve` pointing at `graphify-out/graph.json` | Codebase knowledge-graph queries | **Configured but runtime usage unverified** (artifact exists; per-session call logs not retained) |
| `serena` | `serena start-mcp-server --context ide --project-from-cwd` | Semantic navigation and project memory | **Configured but runtime usage unverified** |
| `mui` | `npx -y @mui/mcp@0.1.8` | Live MUI 9 API/pattern lookup | **Configured but runtime usage unverified** |
| `sequential-thinking` | `npx -y @modelcontextprotocol/server-sequential-thinking@1.0.0` | Structured multi-step reasoning for planning | **Configured but runtime usage unverified** |

The graphify CLI was used during earlier investigation work; the MCP servers' runtime invocation frequency is not logged in-repo, so I do not claim it here. `AGENTS.md` documents the local-vs-MCP preference (prefer the cheaper local CLI/read path when it answers the question).

---

## 8. OpenCode Configuration

[`opencode.json`](opencode.json) sets:

- `default_agent: "orchestrator"` — every session starts routed through the orchestrator.
- `experimental.subagent_depth: 3` — nested delegation is bounded.
- `agents.build` and `agents.plan` each have a permission allowing the `orchestrator` subagent — so the built-in primary agents still route project work through the orchestrator rather than acting directly.
- The four MCP servers listed in §7.

Agent permissions (from frontmatter) enforce separation of concerns: the orchestrator cannot edit, read-only specialists cannot edit, and only implementation roles can. This is the mechanism that makes "delegation without unauthorized edits" real rather than aspirational.

---

## 9. Context Engineering and Memory Architecture

The central engineering idea is **externalized context**. Rather than relying on a long prompt, project knowledge lives in versioned files that agents load on demand.

- `.ai/` = 97 files (verified): `architecture/` 10, `context/` 10, `memory/` 5, `orchestration/` 6, `rules/` 10, `skills/` 23 (`SKILL.md`), `workflows/` 9.
- `docs/codebase/` = 102 files (verified) — a navigation hub indexed by [`docs/codebase/README.md`](docs/codebase/README.md) with maintenance rules in [`docs/archive/codebase/DOCUMENTATION-MAINTENANCE.md`](docs/archive/codebase/DOCUMENTATION-MAINTENANCE.md).
- `.ai/orchestration/context-routing.md` defines a change-type → context matrix, and the orchestrator injects the smallest useful packet per stage (baseline + change-type files + affected page docs + prior stage output).
- `.ai/memory/` holds repository intelligence, architectural decisions, module/dependency maps, and a 230 KB [`lessons-learned.md`](.ai/memory/lessons-learned.md).

The design goal is to reduce context-window pressure, cross-module drift, and stale assumptions. The trade-off is maintenance: more context files mean more surfaces that can drift, which is exactly why the docs-sync gate exists.

---

## 10. Graphify and Serena Integration

**Graphify.** `graphify-out/graph.json` is 6,315,285 bytes (verified via `wc -c`). Per [`docs/graphify.md`](docs/graphify.md), the graph was regenerated 2026-10-25 with **5,786 nodes, 10,146 edges, 422 communities** — these node/edge/community counts are **doc-reported**, not recomputed this session. The graph is a navigation accelerator, not a source of truth; it can go stale and should be regenerated after structural changes.

**Serena.** `.serena/project.yml` plus 16 memory files (verified count) provide project-aware memory pointers. Per the repository convention, docs and `.ai/` are canonical and Serena memories are pointers, not copies. The Serena MCP server is configured (§7); its runtime usage in any given session is **Configured but runtime usage unverified**.

---

## 11. Context7 Documentation Integration

[`CONTEXT7_LIBRARY.md`](CONTEXT7_LIBRARY.md) maps the project's dependencies to Context7 library identifiers so agents can fetch current API documentation instead of relying on stale memory. The repository rule prefers Context7 lookups before coding against a library API.

Status: the mapping file is an **Implemented and verified** artifact. Live Context7 lookups were **not performed in this session**, so actual documentation retrieval is **Configured but runtime usage unverified**. The value is methodological: it encodes "check current docs before asserting an API fact".

---

## 12. Technical Diagrams

### 12.1 Agent pipeline

The canonical agent-pipeline diagram is in §3; the system-architecture view follows in §12.2.

### 12.2 High-level system architecture

```mermaid
flowchart TD
    U["Venue staff or owner"] --> SPA["React 19 SPA with MUI 9 and Vite 8"]
    SPA --> RR["React Router 7 route guards"]
    SPA --> RS["Redux Toolkit client state: auth and venue"]
    SPA --> TQ["TanStack Query v5 server-state cache"]
    TQ --> HK["Hooks: src/hooks"]
    HK --> SV["Services: src/services"]
    SV --> FA["Firebase Auth"]
    SV --> FS["Cloud Firestore"]
    SPA --> PB["AuthStateBootstrap and RoleSeedBootstrap"]
    PB --> RS
    PB --> TQ
    subgraph SEC["Security boundary"]
        FS --> FR["Firestore Security Rules: .config/firebase/firestore.rules"]
    end
```

*Note:* the architecture diagram is a simplified, implemented view. No deployed Cloud Functions runtime is claimed; migration and rules tooling live in `scripts/`.

---

## 13. Git History and Development Timeline

### 13.1 The 384-vs-50 resolution (explicit)

An early inspection returned **50** commits. That was a **pager/RTK-truncated default-page view**, not the true total. Re-running without truncation gives the authoritative count:

- `git rev-list --all --count` → **384**
- `git log --all --max-count=100000 --oneline | wc -l` → **384**

**384 is authoritative.** The earlier 50 was a display artifact and is documented here so the discrepancy is not mistaken for history loss.

### 13.2 Branches and tags

| Ref | Commits |
|---|---:|
| `develop` | 360 |
| `origin/develop` | 360 |
| `master` | 63 |
| `origin/master` | 63 |
| Release tags (`release-develop-vNNN-...`) | 187 |

The public GitHub remote is `git@github.com:strayder90/tabletune.git` (public repository: <https://github.com/strayder90/tabletune>). `develop` (360) is fully pushed; `master` (63) is a smaller, older mirror line. This branch asymmetry is expected and is not evidence of missing history. Commit permalinks in this document point at full SHAs reachable from `origin/develop`.

### 13.3 Month buckets for all 384 commits - commits per month

| Month | Commits |
|---|---:|
| 2025-08 | 41 |
| 2025-10 | 2 |
| 2026-01 | 7 |
| 2026-04 | 1 |
| 2026-05 | 38 |
| 2026-06 | 45 |
| 2026-07 | 80 |
| 2026-08 | 68 |
| 2026-09 | 57 |
| 2026-10 | 5 |
| 2026-11 | 40 |
| **Total** | **384** |


### 13.4 Substantiating the "last 8 months"

The 2026-04-30 commit `TABLETUNE-4: Add AGENTS.md file…` anchors the structured-engineering phase. From 2026-04-30 to 2026-11-29 the buckets contain:

That is **334 of 384** commits (~87%) inside the eight-month window. The review therefore presents an eight-month *arc* of AI-structured engineering sitting on top of earlier foundation history that begins with the 2025-08-06 initial commit, within a total history of ~16 months. This corrects the prior draft's "only ~12 weeks visible" claim, which was itself an artifact of the truncated 50-commit view.

### 13.5 Reconstruction stages (from the earlier draft, corrected)

| Stage | Approx. window | Evidence |
|---|---|---|
| Foundation / bootstrap | 2025-08 onward | Initial commits; Phase 1 docs; Redux auth/venue, Firebase services, MUI theme, guards |
| Conventional feature delivery | 2026-05..2026-07 (dense buckets) | Tables, floor editor, reservations, services, hooks, tests |
| Early AI workflow artifacts | by 2026-09 | Agent definitions, `.ai/` structure, orchestrator routing |
| Governance/routing hardening | 2026-09-20..09-22 | Commits `7d2e7c1`, `593bc61`; `default_agent: orchestrator` |
| Security/RBAC push | 2026-09-20..10-05 | Security docs, rules fixes, RBAC refactor, rules tests |
| Knowledge-base maturation | 2026-10..11 | `.ai/` growth, codebase docs hub, graphify |
| Docs-sync governance | 2026-11-21 | Docs-sync skill and gate iterations |
| Product polish | 2026-10..11 | Analytics, settings, staff, reservations, mobile filters |

Dates are grounded in commits/buckets where cited; stage boundaries are **Inferred** where they generalize across many commits.

---

## 14. Complex Engineering Examples

### 14.1 Privilege escalation via `users` create/update pivot asymmetry

- **Problem:** Firestore rules allowed dangerous pivot writes (role/org/venue membership) through create and self-update paths; an identity pivot could be forged.
- **Why complex:** authorization depended on `users/{uid}` as the source of truth, and create/update/delete branches behaved differently; the frontend was never the boundary.
- **Resolution:** P0/P1 rule hardening, identity-only self-create, immutable self-update pivot, role allow-list for org-mate writes, and emulator tests.
- **Evidence:** [`docs/security/security-audit.md`](docs/security/security-audit.md), [`docs/security/fix-plan.md`](docs/security/fix-plan.md), [`scripts/rules-tests/users-rules.test.mjs`](scripts/rules-tests/users-rules.test.mjs), [`.config/firebase/firestore.rules`](.config/firebase/firestore.rules).
- **Lesson:** audit create, update, and delete paths independently; verify the file that `firebase.json` actually deploys, not a stale backup.

### 14.2 RBAC bitmask migration without breaking isolation

- **Problem:** move from a legacy role model to org-scoped bitmask CRUD + capabilities with seeded defaults.
- **Why complex:** touched data model, rules, services, hooks, UI, tests, migrations, and docs while preserving tenant isolation.
- **Resolution:** deterministic role IDs `<orgId>:kind`, a 12-document permission catalog, bitmask utilities, edit-only role UI, a dry-run-by-default migration script, and a runbook.
- **Evidence:** commits [`064964d`](https://github.com/strayder90/tabletune/commit/064964d4c5f7b1abf1d3eef25c5a1aefe626a3c5) and [`f7a0ddb`](https://github.com/strayder90/tabletune/commit/f7a0ddb72d18e51df08835ca6e7d6a1ba4167368); [`docs/security/roles-refactor.md`](docs/security/roles-refactor.md); [`docs/archive/security/2026-09-21-roles-permissions-bitmask-refactor.md`](docs/archive/security/2026-09-21-roles-permissions-bitmask-refactor.md); [`scripts/migrate-role-bitmasks.mjs`](scripts/migrate-role-bitmasks.mjs).
- **Lesson:** ship refactors in explicit phases; "unused" Phase-1 utilities may be intentional deliverables.

### 14.3 Agent handoff blocked by permission/tier constraints

- **Problem:** OpenCode subagent handoff was blocked by a permission/free-tier constraint.
- **Why complex:** a tooling limitation intersected with orchestration design and could silently degrade the workflow.
- **Resolution:** switched the bash permission from deny to an ask gate; documented the session-snapshot limitation.
- **Evidence:** commit [`593bc61`](https://github.com/strayder90/tabletune/commit/593bc61142fb1e1344165b72def190fac1a9b984); [`.ai/memory/lessons-learned.md`](.ai/memory/lessons-learned.md).
- **Lesson:** treat agent configuration as debuggable infrastructure; validate availability at session start.

### 14.4 Rules emulator / Java toolchain constraint

- **Problem:** the Firestore rules emulator requires Java; host constraints blocked verification.
- **Why complex:** security verification was blocked by environment, not code.
- **Resolution:** a containerized Node + Temurin JRE pattern and `npm run test:rules`.
- **Evidence:** [`.ai/memory/lessons-learned.md`](.ai/memory/lessons-learned.md), [`package.json`](package.json), [`scripts/rules-tests/`](scripts/rules-tests/).
- **Lesson:** make verification reproducible in containers; never accept unverified rules changes.

### 14.5 Test isolation bug from mock implementation leakage

- **Problem:** `vi.clearAllMocks()` did not reset rejected implementations, so later tests failed.
- **Why complex:** the failure looked like an implementation bug but was test-order leakage.
- **Resolution:** switched to `vi.resetAllMocks()` where tests set per-test implementations.
- **Evidence:** [`.ai/memory/lessons-learned.md`](.ai/memory/lessons-learned.md).
- **Lesson:** use `resetAllMocks()` when a test sets per-test implementations.

### 14.6 Documentation drift across fast-moving work

- **Problem:** docs risked falling behind rapid UI/RBAC/security changes across many surfaces (`docs/`, `.ai/`, page docs, security docs).
- **Resolution:** the codebase docs hub, docs summary/index, `docs:drift` script, and the mandatory diff-driven docs-sync gate.
- **Evidence:** [`scripts/docs-drift.mjs`](scripts/docs-drift.mjs), [`.ai/skills/syncing-docs-to-diff/SKILL.md`](.ai/skills/syncing-docs-to-diff/SKILL.md), commits [`7f84d99`](https://github.com/strayder90/tabletune/commit/7f84d99b201a82c408b1d7fd61d05614e5c5ae78) and [`f5f0f28`](https://github.com/strayder90/tabletune/commit/f5f0f2871a7566d85e0a48899514104ceedfce01).
- **Lesson:** "small change" is not a valid reason to skip documentation verification.

---

## 15. Security and RBAC (Role based access control) Work

`firebase.json` wires `firestore.rules` to [`.config/firebase/firestore.rules`](.config/firebase/firestore.rules) and indexes to [`.config/firebase/firestore.indexes.json`](.config/firebase/firestore.indexes.json). The RBAC model uses org-scoped role IDs, a bitmask of CRUD capabilities, rules helpers (`getUserRoleId`, `roleMask`, `can`), and permission gates in the app (`PermissionGuard`, `usePermissionGate`).

**Current status, stated precisely:** the P0/P1 privilege-escalation fixes are **implemented and emulator-verified (2026-09-20)**. [`docs/security/fix-plan.md`](docs/security/fix-plan.md) reports that [`scripts/rules-tests/users-rules.test.mjs`](scripts/rules-tests/users-rules.test.mjs) passes **29/29** via `npm run test:rules`. That 29/29 result is **doc-reported, not re-executed this session**.

**Live production rules deployment is still pending** — it requires a manual `firebase deploy --only firestore:rules`. I do **not** claim the fixes are deployed or live. Status: *implemented and emulator-verified; production deployment pending.*

The four rules suites (verified files) are:
[`users-rules.test.mjs`](scripts/rules-tests/users-rules.test.mjs),
[`roles-rules.test.mjs`](scripts/rules-tests/roles-rules.test.mjs),
[`permissions-rules.test.mjs`](scripts/rules-tests/permissions-rules.test.mjs), and
[`resource-permissions-rules.test.mjs`](scripts/rules-tests/resource-permissions-rules.test.mjs). The migration script is [`scripts/migrate-role-bitmasks.mjs`](scripts/migrate-role-bitmasks.mjs).

---

## 16. Testing Infrastructure

| Item | Value | Status |
|---|---:|---|
| Source test files (`src/`) | 231 | **Implemented but not independently verified** |
| Script test files (`scripts/`) | 7 | **Implemented but not independently verified** |
| Rules-test suites | 4 (`scripts/rules-tests/`) | **Implemented but not independently verified** |
| Vitest config | [`vitest.config.ts`](vitest.config.ts) | **Implemented and verified (file present)** |

Scripts in [`package.json`](package.json) include `lint`, `test`, `test:coverage`, `test:rules`, `test:migrations`, `docs:drift`, and `typecheck:prod`.

**Explicit honesty statement:** this documentation-only task did **not** run `npm run lint`, `npm run typecheck:prod`, `npm test`, `npm run test:rules`, or `npm run test:migrations`. I therefore do not claim a fresh passing status for any suite. The infrastructure exists; its current pass/fail state is unverified here. Status: *Implemented but not independently verified.*

The repository run plans (`docs/superpowers/plans/`) note that host `npm test` can fail due to root-owned artifacts in `node_modules/.vite-temp` and `coverage/`; tests are run via Docker (`docker exec -w /usr/src/app react_app npx vitest run <path>`).

---

## 17. Technical Metrics

| Metric | Value | Source command / file |
|---|---:|---|
| Agent definition files | 13 | `ls .opencode/agents/*.md` |
| AI skills (`SKILL.md`) | 23 | `find .ai/skills -name SKILL.md \| wc -l` |
| Workflows | 9 | `ls .ai/workflows/*.md` |
| Rules | 10 | `ls .ai/rules/*.md` |
| Architecture docs | 10 | `ls .ai/architecture/*.md` |
| Context docs | 10 | `ls .ai/context/*.md` |
| Memory docs | 5 | `ls .ai/memory/*` |
| Orchestration docs | 6 | `ls .ai/orchestration/*.md` |
| `.ai/` total files | 97 | `find .ai -type f \| wc -l` |
| `docs/` files | 189 (185 `.md`) | `find docs -type f \| wc -l` |
| `docs/codebase/` files | 102 | `find docs/codebase -type f \| wc -l` |
| Source test files | 231 | `find src -name '*.test.*' -o -name '*.spec.*' \| wc -l` |
| Script test files | 7 | `find scripts -name '*.test.*' \| wc -l` |
| Rules suites | 4 | `ls scripts/rules-tests/` |
| `src/modules/` entries | 14 (incl. `__tests__/`) + `routes.tsx` | `ls src/modules/` |
| Services | 14 | `ls src/services/*.ts \| wc -l` |
| Graph JSON size | 6,315,285 bytes | `wc -c graphify-out/graph.json` |
| Graph nodes / edges / communities | 5,786 / 10,146 / 422 *(doc-reported, 2026-10-25)* | [`docs/graphify.md`](docs/graphify.md) |
| MCP servers configured | 4 | [`opencode.json`](opencode.json) |
| CI workflows | 1 | `ls .github/workflows/` |
| Commits (all refs) | 384 | `git rev-list --all --count` |
| `develop` / `origin/develop` | 360 / 360 | `git rev-list --count` |
| `master` / `origin/master` | 63 / 63 | `git rev-list --count` |
| Release tags | 187 | `git tag \| wc -l` |
| Serena memory files | 16 | `find .serena/memories -type f \| wc -l` |

---

## 18. Detailed key files

| Area | File |
|---|---|
| Global rules | [`AGENTS.md`](AGENTS.md) |
| Agent config | [`opencode.json`](opencode.json), [`.opencode/README.md`](.opencode/README.md) |
| Orchestration | [`.ai/orchestration/execution-flow.md`](docs/archive/ai-system/orchestration/execution-flow.md), [`.ai/orchestration/context-routing.md`](docs/archive/ai-system/orchestration/context-routing.md) |
| Memory | [`.ai/memory/lessons-learned.md`](.ai/memory/lessons-learned.md) |
| Knowledge index | [`.ai/README.md`](.ai/README.md), [`docs/codebase/README.md`](docs/codebase/README.md) |
| Docs maintenance | [`docs/archive/codebase/DOCUMENTATION-MAINTENANCE.md`](docs/archive/codebase/DOCUMENTATION-MAINTENANCE.md) |
| Docs-sync | [`.ai/skills/syncing-docs-to-diff/SKILL.md`](.ai/skills/syncing-docs-to-diff/SKILL.md), [`scripts/docs-drift.mjs`](scripts/docs-drift.mjs) |
| Graphify | [`docs/graphify.md`](docs/graphify.md), `graphify-out/graph.json` |
| Context7 map | [`CONTEXT7_LIBRARY.md`](CONTEXT7_LIBRARY.md) |
| Security | [`docs/security/security-audit.md`](docs/security/security-audit.md), [`docs/security/fix-plan.md`](docs/security/fix-plan.md) |
| Security rules | [`.config/firebase/firestore.rules`](.config/firebase/firestore.rules), [`.config/firebase/firestore.indexes.json`](.config/firebase/firestore.indexes.json), [`firebase.json`](firebase.json) |
| RBAC | [`.ai/architecture/permissions-matrix.md`](.ai/architecture/permissions-matrix.md), [`docs/phase-2-rbac-summary.md`](docs/phase-2-rbac-summary.md) |
| Tests | [`vitest.config.ts`](vitest.config.ts), [`scripts/rules-tests/`](scripts/rules-tests/) |
| Product docs | [`docs/pages/analytics-reports.md`](docs/pages/analytics-reports.md), [`docs/pages/settings.md`](docs/pages/settings.md), [`docs/pages/reservations.md`](docs/pages/reservations.md) |

---
