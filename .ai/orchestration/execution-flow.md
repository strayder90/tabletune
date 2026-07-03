# Multi-Agent Execution Flow

## Canonical Pipeline

`USER REQUEST -> ORCHESTRATOR -> [BUSINESS-ANALYST] -> PLANNER -> ARCHITECT -> [DESIGNER] / [MIGRATION-AGENT] -> CODER -> [DOCS-WRITER] -> REVIEWER -> TESTER -> VALIDATOR -> FINAL RESPONSE`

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

7. **Coder**
   - implements approved contract
   - runs verification commands

8. **[Docs-Writer]** (conditional — any change with doc impact)
   - reads coder output, affected page docs, architect contract
   - creates/updates documentation for new/modified features

9. **Reviewer**
   - performs severity-based technical review
   - validates architecture and production risk

10. **Tester**
    - verifies runtime and edge-case behavior
    - checks loading/error/async paths

11. **Validator**
    - compares result against request and acceptance criteria
    - issues completion verdict

## Skip Rules

Allowed only for low-risk informational tasks:
- If no code changes are required, planner + validator may be enough
- If docs-only change, architect/coder/tester may be reduced

Not allowed for risky changes:
- auth/authorization
- routing guards
- Redux store/persistence
- Firebase service/config
- Docker/infra/dependency upgrades

## Completion Gate

A task is complete only when:
- acceptance criteria are met
- no unresolved critical/high findings remain
- required verification commands are executed
- validator marks COMPLETE

## Example Execution

### Input
"Add reservation load indicator to dashboard event cards"

### Flow
- Orchestrator: classify as medium-risk UI+state change
- Planner: define acceptance criteria (indicator appears for each card, responsive behavior)
- Architect: constrain changes to `dashboard/components` + style rules
- Designer: produce component spec for the loading indicator (states, tokens, responsive behavior)
- Coder: implement and run lint/typecheck/tests
- Reviewer: check rerender/perf and style-token consistency
- Tester: verify loading and empty states
- Validator: trace criteria -> final verdict
