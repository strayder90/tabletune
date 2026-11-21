# Multi-Agent Execution Flow

## Canonical Pipeline

`USER REQUEST -> ORCHESTRATOR -> [BUSINESS-ANALYST] -> PLANNER -> ARCHITECT -> [DESIGNER] / [MIGRATION-AGENT] -> CODER -> [AUDITOR] -> [DOCS-WRITER] -> REVIEWER -> TESTER -> VALIDATOR -> [REMEDIATION-ENGINEER (on auditor findings)] -> DOCS-SYNC (mandatory) -> FINAL RESPONSE`

## Stage-by-Stage

1. **Orchestrator**
   - classifies request and risk
   - chooses participating agents
   - loads baseline repo intelligence
   - **calls Sequential Thinking** for medium/high risk, new features, or multi-file refactors (5+ files)

2. **[Business-Analyst]** (conditional — new features only)
   - reads business analysis docs
   - produces feasibility assessment, business logic notes, documentation plan

3. **Planner**
   - defines scope, assumptions, acceptance criteria
   - identifies impacted modules/files

4. **Architect**
   - produces architecture contract
   - sets module boundaries and state/data flow

5. **[Designer]** (conditional — UI/component changes only)
   - reads component architecture, responsive strategy, UI skill
   - produces component specs, design tokens, responsive layout

6. **[Migration-Agent]** (conditional — Firestore schema changes only)
   - reads TanStack Query + Firebase docs
   - produces schema change plan, migration strategy, security rules

   **Parallel**: stages 5 and 6 both depend only on architect output — dispatch together when both apply.

7. **Coder**
   - implements approved contract
   - runs verification commands
   - MUST load `syncing-docs-to-diff` after implementation; its diff feeds the mandatory Docs-Sync gate (stage 14)

8.5 **Auditor** (conditional — after code changes; skips if no audit impact)
    - produces severity-ranked findings (bugs, race conditions, security, stability)
    - delegates approved fixes to Remediation-Engineer (stage 13) via Task tool

9. **[Docs-Writer]** (conditional — any change with doc impact)
   - reads coder output, affected page docs, architect contract
   - creates/updates documentation for new/modified features

   **Parallel**: stages 9 and 10 both consume coder output — dispatch together (then tester, then validator).

10. **Reviewer**
    - performs severity-based technical review
    - validates architecture and production risk

11. **Tester**
    - verifies runtime and edge-case behavior
    - checks loading/error/async paths

12. **Validator**
    - compares result against request and acceptance criteria
    - issues completion verdict

13. **[Remediation-Engineer]** (conditional — on auditor findings)
    - consumes auditor findings and fixes validated issues
    - follows batch-fixing order (critical security/data integrity first)
    - MUST re-run `syncing-docs-to-diff` after any fix; its diff also feeds stage 14

14. **Docs-Sync (mandatory)** — single gate point after ALL implementation-producing stages (Coder and any Remediation-Engineer fixes)
    - loads `skill("syncing-docs-to-diff")`, runs it against the full diff (`git status --short`, `git diff`, `git diff --cached`, untracked files), and actually applies affected doc updates
    - emits the required sync report; pipeline is BLOCKED unless the verdict is `CLEARED` — no deferral, no self-scoped skip, no bracketed/conditional handling

## Skip Rules

Allowed only for low-risk informational tasks:
- If no code changes are required, planner + validator may be enough
- If docs-only change, architect/coder/tester may be reduced

**Never skippable:** Docs-Sync (stage 14) is mandatory for EVERY codebase change — trivial, docs-only-looking, config/infra, dependency, and behavior-altering test changes included. It has no bracketed/conditional status and no deferral path.

Not allowed for risky changes:
- auth/authorization
- routing guards
- Redux store/persistence
- Firebase service/config
- Docker/infra/dependency upgrades

## Change Size Routing

| Size | Examples | Stages run |
|------|----------|------------|
| trivial | typo, single-line CSS fix, comment | coder + reviewer only; skip auditor/docs-writer/tester/validator unless risk — document skip; Docs-Sync still mandatory |
| standard (default) | typical feature/bugfix | full pipeline as defined above |
| large | multi-module refactor, auth/security, data migration, dependency upgrade | full pipeline + auditor always, extra parallel validation |

Rules: never skip reviewer for code changes; never skip validator unless trivial; never skip Docs-Sync at any size.

## Completion Gate

A task is complete only when:
- acceptance criteria are met
- no unresolved critical/high findings remain
- required verification commands are executed
- validator marks COMPLETE
- Docs-Sync (stage 14) produced a sync report with verdict `CLEARED` (missing or `BLOCKED` => not complete)

## Example Execution

### Input
"Add reservation load indicator to dashboard event cards"

### Flow
- Orchestrator: classify as medium-risk UI+state change
- Planner: define acceptance criteria (indicator appears for each card, responsive behavior)
- Architect: constrain changes to `dashboard/components` + style rules
- Designer: produce component spec for the loading indicator (states, tokens, responsive behavior)
- Coder: implement and run lint/typecheck/tests
- Auditor: check the new indicator for race conditions / stale state
- Docs-Writer: update dashboard page doc if UI section changed
- Reviewer: check rerender/perf and style-token consistency
- Tester: verify loading and empty states
- Validator: trace criteria -> final verdict
- Docs-Sync (mandatory): run `syncing-docs-to-diff` on the full diff, apply doc updates, emit sync report with `CLEARED` verdict before final response
