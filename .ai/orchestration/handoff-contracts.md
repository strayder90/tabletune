# Handoff Contracts

## Purpose

Define deterministic artifacts each agent must produce before handing off.

## Planner -> Architect

Must include:
- request interpretation
- in-scope / out-of-scope
- acceptance criteria
- impacted modules/files
- risk flags

Reject handoff if acceptance criteria are missing or non-testable.

## Architect -> Coder

Must include:
- architecture contract
- file plan (add/update/delete)
- state/data flow decisions
- boundary constraints

Reject handoff if file ownership/boundaries are ambiguous.

## Coder -> Reviewer

Must include:
- concise implementation summary
- changed file list
- verification evidence (commands and outcomes)
- known tradeoffs

Reject handoff if no verification evidence is provided for non-trivial changes.

## Reviewer -> Tester

Must include:
- severity-labeled findings
- unresolved risks
- reviewer recommendation

Reject handoff if critical/high findings are not clearly statused.

## Tester -> Validator

Must include:
- runtime risk matrix
- edge-case checks
- required follow-up tests (if any)

Reject handoff if async/loading/error states were not evaluated for UI behavior changes.

## Validator -> Orchestrator

Must include:
- requirement traceability matrix
- completeness verdict (COMPLETE/PARTIAL/BLOCKED)
- final risk level

Reject closure if required criteria remain unmet.
