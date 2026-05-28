# Multi-Agent Execution Flow

## Canonical Pipeline

`USER REQUEST -> ORCHESTRATOR -> PLANNER -> ARCHITECT -> CODER -> REVIEWER -> TESTER -> VALIDATOR -> FINAL RESPONSE`

## Stage-by-Stage

1. **Orchestrator**
   - classifies request and risk
   - chooses participating agents
   - loads baseline repo intelligence

2. **Planner**
   - defines scope, assumptions, acceptance criteria
   - identifies impacted modules/files

3. **Architect**
   - produces architecture contract
   - sets module boundaries and state/data flow

4. **Coder**
   - implements approved contract
   - runs verification commands

5. **Reviewer**
   - performs severity-based technical review
   - validates architecture and production risk

6. **Tester**
   - verifies runtime and edge-case behavior
   - checks loading/error/async paths

7. **Validator**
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
- Coder: implement and run lint/typecheck/tests
- Reviewer: check rerender/perf and style-token consistency
- Tester: verify loading and empty states
- Validator: trace criteria -> final verdict
