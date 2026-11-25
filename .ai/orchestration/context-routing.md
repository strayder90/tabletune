# Context Routing

## Goal

Route the smallest useful packet of context to each agent so work stays accurate without drowning the agent in broad
`.ai` directories. Prefer exact files over directory wildcards. Add more context only when the request, touched files,
or previous-stage findings require it.

## Baseline Context

Send this to the orchestrator for every request and to downstream agents only when they need repository-wide
orientation:

- `.ai/memory/repository-intelligence.md`
- `.ai/rules/coding-rules.md`
- `.ai/rules/module-rules.md`
- `.ai/rules/design-patterns.md`
- `.ai/context/tech-stack.md`

For long or ambiguous requests, add only the relevant memory file:

- Module ownership/locations: `.ai/memory/module-map.md`
- Dependency or package impact: `.ai/memory/dependency-map.md`
- Prior architecture rationale: `.ai/memory/architectural-decisions.md`

## Session-Start Skill

Load `skill("using-superpowers")` at the very start of every session — before reading any other context, before any
delegation. This meta-skill establishes how to discover and activate all other skills. It must be loaded before ANY
response, including clarifying questions.

Refer to `.ai/skills/using-superpowers/SKILL.md` for the canonical reference.

## Selective Context Rules

- Use exact file paths. Do not route `.ai/context/*`, `.ai/architecture/*`, `.ai/skills/*`, or `.ai/workflows/*` by
  default.
- Start with the baseline plus the files named in the change-type matrix. Add page docs from `docs/pages/` only for the
  page or business flow being changed.
- Route rules, skills, and workflows together when implementation is expected: rules define constraints, skills define
  patterns, workflows define steps.
- Include `.ai/architecture/permissions-matrix.md` for any venue, role, staff, authorization, visibility, or
  action-gating work.
- Include `.ai/context/responsive-strategy.md` and `.ai/context/component-architecture.md` for any UI, page, component,
  layout, dialog, card, list, or form work.
- Include Context7-backed dependency guidance only for library/API/package questions or dependency maintenance; do not
  use it for ordinary business-logic debugging.
- For docs-only AI knowledge updates, route only the target doc plus any exact docs needed to verify consistency.
  Source-code test rules do not apply unless code changes.

## Role-Based Context

### Orchestrator

- Always: `.ai/orchestration/execution-flow.md`, `.ai/orchestration/handoff-contracts.md`,
  `.ai/orchestration/escalation-rules.md`, `.ai/orchestration/agent-governance.md`
- Add `.ai/orchestration/governance.md` for process, agent behavior, or governance changes.
- Add this file when deciding what to pass downstream.

### Planner

- Relevant architecture files from the matrix, relevant rules, and relevant workflow only.
- Add `.ai/architecture/project-overview.md` for cross-module scope.
- Add `.ai/architecture/directory-structure.md` only when file placement is uncertain.
- Relevant workflows, architecture

### Architect

- Module boundaries: `.ai/architecture/module-architecture.md`, `.ai/rules/module-rules.md`,
  `.ai/rules/design-patterns.md`, `.ai/skills/architecture/SKILL.md`
- Data/state design: `.ai/architecture/data-flow.md`, `.ai/architecture/state-management.md`, plus Firebase/TanStack
  Query architecture when relevant.
- UI architecture: `.ai/context/component-architecture.md`, `.ai/context/responsive-strategy.md`,
  `.ai/context/design-tokens.md`

### Coder

- Approved plan and architecture contract.
- Relevant rules (include `.ai/rules/design-patterns.md` for pattern-sensitive work) + relevant skills (include
  `.ai/skills/typescript/SKILL.md` for TypeScript work) + relevant workflow from the matrix.
- Testing context for any source-code change: `.ai/skills/testing/SKILL.md`, `.ai/rules/testing-rules.md`,
  `.ai/workflows/test-workflow.md`

### Auditor

- Input: coder output + full diff.
- Context: `.ai/skills/code-review/SKILL.md` + changed-area architecture/rules files from the matrix row + relevant
  `docs/pages/`.
- Explicitly NOT the full repo baseline — the audit scope is the change + affected subsystems (per-change audit), not
  a whole-repo sweep.

### Reviewer

- `.ai/skills/code-review/SKILL.md`
- `.ai/rules/design-patterns.md`
- The diff and only the rules/architecture files relevant to changed files.
- Add `.ai/context/component-architecture.md` for UI diffs and `.ai/architecture/permissions-matrix.md` for
  permission-sensitive diffs.

### Tester

- `.ai/context/testing-strategy.md`, `.ai/rules/testing-rules.md`, `.ai/skills/testing/SKILL.md`,
  `.ai/workflows/test-workflow.md`
- Add feature/page docs and affected architecture files for behavior-specific edge cases.

### Business Analyst

- `.ai/skills/business-analysis/SKILL.md`
- `.ai/context/glossary.md`, `.ai/context/key-patterns.md`, `.ai/context/tech-stack.md`
- Relevant `docs/pages/` for the business flow being analyzed
- Add `.ai/architecture/permissions-matrix.md` if the analysis touches venue roles or user visibility

### Designer

- `.ai/context/component-architecture.md`, `.ai/context/responsive-strategy.md`, `.ai/context/design-tokens.md`
- `.ai/skills/ui/SKILL.md`, `.ai/rules/styling-rules.md`, `.ai/context/component-architecture.md`
- Relevant `docs/pages/` for the UI being designed
- Add `.ai/skills/accessibility/SKILL.md` for interaction-heavy or a11y-sensitive components

### Docs Writer

- Relevant `docs/` files for the feature being documented (pages, stack, architecture, or guides)
- Coder implementation summary and architect contract
- `.ai/skills/business-analysis/SKILL.md` only when documenting business rules

### Migration Agent

- `.ai/architecture/tanstack-query-integration.md`, `.ai/architecture/data-flow.md`, `.ai/rules/state-rules.md`
- `.ai/skills/firebase/SKILL.md`, `.ai/skills/tanstack-query/SKILL.md`
- Architect contract for intended schema changes
- Add `.ai/architecture/firebase-integration.md` for security rules changes
- Add `.ai/architecture/permissions-matrix.md` for role-scoped data visibility

### Validator

- Original request, planner acceptance criteria, architecture contract, reviewer/tester outputs, and verification
  evidence.
- Add exact source docs only when validating business rules, permissions, or documented UI behavior.

### Remediation-Engineer

- Input: auditor report.
- Context: auditor report + affected module docs (from the matrix row) + `.ai/skills/testing/SKILL.md` +
  `.ai/rules/coding-rules.md` + `.ai/rules/module-rules.md`.

## Change-Type Routing Matrix

| Change type                                               | Route these exact files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
|-----------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| New module or module restructure                          | `.ai/architecture/module-architecture.md`, `.ai/architecture/directory-structure.md`, `.ai/rules/module-rules.md`, `.ai/rules/design-patterns.md`, `.ai/skills/architecture/SKILL.md`, `.ai/workflows/add-module-workflow.md`; load `brainstorming` skill before planning for creative/design exploration                                                                                                                                                                                                                                                     |
| React component/page/layout                               | `.ai/rules/react-rules.md`, `.ai/rules/typescript-rules.md`, `.ai/skills/typescript/SKILL.md`, `.ai/rules/styling-rules.md`, `.ai/rules/design-patterns.md`, `.ai/context/component-architecture.md`, `.ai/context/responsive-strategy.md`, `.ai/context/design-tokens.md`, `.ai/skills/react/SKILL.md`, `.ai/skills/ui/SKILL.md`, `.ai/skills/accessibility/SKILL.md`, `.ai/workflows/add-component-workflow.md`; load `brainstorming` skill before planning for creative exploration; load `frontend-design` skill for design direction on new/reskinned UI |
| Forms and validation                                      | `.ai/context/component-architecture.md`, `.ai/rules/react-rules.md`, `.ai/rules/typescript-rules.md`, `.ai/skills/typescript/SKILL.md`, `.ai/skills/react-hook-form/SKILL.md`, `.ai/skills/zod/SKILL.md`, `.ai/workflows/add-form-workflow.md`                                                                                                                                                                                                                                                                                                                |
| Routing/auth guards/navigation                            | `.ai/architecture/route-hierarchy.md`, `.ai/rules/routing-rules.md`, `.ai/skills/react-router/SKILL.md`; add `.ai/architecture/permissions-matrix.md` for gated routes                                                                                                                                                                                                                                                                                                                                                                                        |
| Redux client state                                        | `.ai/architecture/state-management.md`, `.ai/rules/state-rules.md`, `.ai/skills/redux/SKILL.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| TanStack Query / Firestore server state                   | `.ai/architecture/tanstack-query-integration.md`, `.ai/architecture/data-flow.md`, `.ai/rules/state-rules.md`, `.ai/skills/tanstack-query/SKILL.md`; add `.ai/architecture/firebase-integration.md` and `.ai/skills/firebase/SKILL.md` when service/query code touches Firestore                                                                                                                                                                                                                                                                              |
| Firebase auth/services                                    | `.ai/architecture/firebase-integration.md`, `.ai/rules/firebase-rules.md`, `.ai/skills/firebase/SKILL.md`, `.ai/workflows/firebase-service-workflow.md`; add `.ai/architecture/state-management.md` for auth state sync                                                                                                                                                                                                                                                                                                                                       |
| RBAC, venue scoping, staff permissions, action visibility | `.ai/architecture/permissions-matrix.md`, `.ai/architecture/data-flow.md`, `.ai/rules/state-rules.md`; add relevant page docs from `docs/pages/`                                                                                                                                                                                                                                                                                                                                                                                                              |
| Tests or test infrastructure                              | `.ai/context/testing-strategy.md`, `.ai/rules/testing-rules.md`, `.ai/skills/testing/SKILL.md`, `.ai/workflows/test-workflow.md`                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Styling system, tokens, SASS/MUI cleanup                  | `.ai/context/design-tokens.md`, `.ai/context/component-architecture.md`, `.ai/rules/styling-rules.md`, `.ai/skills/ui/SKILL.md`                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Accessibility                                             | `.ai/skills/accessibility/SKILL.md`, `.ai/context/component-architecture.md`, `.ai/rules/react-rules.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Performance                                               | `.ai/skills/performance/SKILL.md`, relevant architecture file, relevant rules for changed layer                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Dependency/package/library/API work                       | `.ai/memory/dependency-map.md`, `.ai/skills/dependency-maintenance/SKILL.md`, `.ai/workflows/build-workflow.md`; use Context7 for current library docs                                                                                                                                                                                                                                                                                                                                                                                                        |
| Docker/container work                                     | `.ai/skills/docker/SKILL.md`, `.ai/workflows/development-workflow.md`; add dependency-maintenance only if packages or lockfiles change                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Build/lint tooling                                        | `.ai/workflows/build-workflow.md`, `.ai/workflows/lint-workflow.md`, `.ai/context/known-issues.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Business analysis or page documentation                   | `.ai/skills/business-analysis/SKILL.md`, `.ai/context/glossary.md`, `.ai/context/key-patterns.md`, relevant `docs/pages/` file                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Data migration / Firestore schema changes                 | `.ai/architecture/tanstack-query-integration.md`, `.ai/architecture/data-flow.md`, `.ai/rules/state-rules.md`, `.ai/skills/firebase/SKILL.md`, `.ai/skills/tanstack-query/SKILL.md`; add `.ai/architecture/permissions-matrix.md` for role-scoped data visibility                                                                                                                                                                                                                                                                                             |
| Docs-only `.ai` knowledge update                          | Target `.ai` file, this routing file if routing is affected, and exact referenced docs needed for consistency; no source-code skills unless code examples are being changed                                                                                                                                                                                                                                                                                                                                                                                   |
| UI component design spec                                  | `.ai/context/component-architecture.md`, `.ai/context/responsive-strategy.md`, `.ai/context/design-tokens.md`, `.ai/skills/ui/SKILL.md`, `.ai/rules/styling-rules.md`; load `frontend-design` skill for design direction                                                                                                                                                                                                                                                                                                                                      |

## External Skills (Loaded via `skill()` Tool)

These skills live outside `.ai/` (system-level in `~/.agents/skills/` or project-level in `.ai/skills/`). They are
loaded by name via the `skill()` tool when the change type matches their trigger condition. They do not appear in the
routing matrix as file paths — the orchestrator loads them when classifying the request.

| Skill                         | Location                                          | Trigger condition                                                                |
|-------------------------------|---------------------------------------------------|----------------------------------------------------------------------------------|
| `using-superpowers`           | `.ai/skills/using-superpowers/SKILL.md`           | **Session start** — load before any context read or any delegation               |
| `brainstorming`               | `.ai/skills/brainstorming/SKILL.md`               | **New feature / creative work** — load before planner for design exploration     |
| `dispatching-parallel-agents` | `.ai/skills/dispatching-parallel-agents/SKILL.md` | **Multiple independent tasks** — load during delegation planning for parallelism |
| `systematic-debugging`        | `.ai/skills/systematic-debugging/SKILL.md`        | Debugging/bug-fix tasks                                                          |
| `find-skills`                 | `~/.agents/skills/find-skills/SKILL.md`           | User asks "how do I do X" or about agent skills                                  |
| `frontend-design`             | `~/.agents/skills/frontend-design/SKILL.md`       | UI/component/page/dialog/layout/styling change                                   |
| `syncing-docs-to-diff`        | `~/.agents/skills/syncing-docs-to-diff/SKILL.md` (harness adapter → canonical `.ai/skills/syncing-docs-to-diff/SKILL.md`) | **After any codebase change** — mandatory before completion/merge/PR/final validation; stale docs, docs drift, docs/codebase sync |
| `replicating-native-mobile-filters` | `~/.agents/skills/replicating-native-mobile-filters/SKILL.md` (harness adapter → canonical `.ai/skills/replicating-native-mobile-filters/SKILL.md`) | Mobile filter dropdown/bottom sheet, native OS picker, "match styles"/compact tokens, replicating Analytics or Staff filters elsewhere |

### When to load `using-superpowers`

Load `skill("using-superpowers")` at the **start of every session**, before reading any other `.ai/` file. This
meta-skill:

- Establishes that skills must be checked before ANY response
- Defines skill priority (process skills first, implementation skills second)
- Provides the skill detection flow diagram
- Applies to every conversation, even simple questions

Once loaded, follow its instruction flow: check if ANY skill might apply before proceeding.

### When to load `brainstorming`

Load `skill("brainstorming")` before delegating to the planner stage when the request involves:

- New feature, module, or component creation
- UI/visual design changes that need upfront exploration
- Any creative or ambiguous request that benefits from structured design exploration
- "How should we build X?" type questions

The skill runs a structured design process: explore context → ask clarifying questions → propose approaches → present
design → write spec → transition to implementation. It gates implementation behind user design approval.

### When to load `dispatching-parallel-agents`

Load `skill("dispatching-parallel-agents")` during delegation planning when the orchestrator identifies 2+ independent
sub-tasks that:

- Have no shared state or sequential dependencies
- Can be investigated/repaired in isolation
- Would benefit from parallel execution (fixing multiple test files, building independent components)

The skill provides: the decision flowchart for independence check, agent prompt structure, and integration verification
steps.

### Docs-Sync Gate (mandatory — all codebase changes)

Route the full diff (`git status --short`, `git diff`, `git diff --cached`, untracked files) plus the docs/codebase map
(`docs/codebase/README.md`, `docs/codebase/DOCUMENTATION-MAINTENANCE.md`) and canonical docs (`docs/index.md`,
`docs/docs-summary.md`, `docs/pages/`, `docs/architecture/`, `docs/security/`, `docs/stack/`, `docs/guides/`, testing
and deployment docs). Load `skill("syncing-docs-to-diff")` via its harness adapter; the canonical procedure lives in
`.ai/skills/syncing-docs-to-diff/SKILL.md`. The gate is orthogonal to change type — no far-right column is added to the
change-type routing matrix.

## Files Not Routed by Default

These are useful but noisy. Include them only when the request specifically needs them:

- `.ai/context/known-issues.md` — debugging known debt, build/lint constraints, or regression risk.
- `.ai/context/decisions.md` — decision history or rationale questions.
- `.ai/context/glossary.md` — business terminology or documentation work.
- `.ai/context/key-patterns.md` — page/business pattern extraction.
- `.ai/architecture/project-overview.md` — broad product or cross-module planning.
- `.ai/architecture/directory-structure.md` — file placement or module layout changes.
- `.ai/memory/architectural-decisions.md` — when prior ADRs may constrain the solution.
- Entire `.ai/skills/` directories — route one exact `SKILL.md` at a time.
- Entire `.ai/workflows/` directories — route one exact workflow at a time.

## Context Packet Template

Each handoff should include:

1. Request summary — one paragraph with the user goal and non-goals.
2. Impact map — files/modules expected to change or be inspected.
3. Required `.ai` references — exact file paths only, grouped by why they are needed.
4. Page/business docs — exact `docs/pages/` paths when applicable.
5. Previous stage artifact — analyst notes, plan, architecture contract, diff, or test evidence.
6. Verification constraints — commands to run, docs-only exceptions, coverage expectations, and files that must not be
   touched.
