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

## Business-Analyst -> Planner

Must include:
- feasibility assessment
- business logic notes
- documentation plan

Reject handoff if business rules are incompletely documented.

## Architect -> Coder

Must include:
- architecture contract
- file plan (add/update/delete)
- state/data flow decisions
- boundary constraints

Reject handoff if file ownership/boundaries are ambiguous.

## Architect -> Designer (if Designer is active)

Must include:
- architecture contract
- module boundaries
- data flow decisions

Reject handoff if UI module boundaries are ambiguous.

## Architect -> Migration-Agent (if Migration-Agent is active)

Must include:
- architecture contract
- data flow decisions
- Firestore collection/schema intent

Reject handoff if data ownership or schema intent is ambiguous.

## Designer -> Coder (if Designer is active)

Must include:
- component spec (per component: purpose, states, layout, tokens, interactions, a11y)
- responsive behavior for all breakpoints
- design token usage

Reject handoff if components lack state or responsive specification.

## Migration-Agent -> Coder (if Migration-Agent is active)

Must include:
- schema change plan
- migration strategy with rollback
- security rules impact

Reject handoff if no rollback plan is provided.

## Coder -> Reviewer

Must include:
- concise implementation summary
- changed file list
- verification evidence (commands and outcomes)
- known tradeoffs

Reject handoff if no verification evidence is provided for non-trivial changes.

## Coder -> Docs-Writer (if Docs-Writer is active)

Must include:
- implementation summary
- changed files list
- verification evidence

Reject handoff if no summary of what changed is provided.

## Docs-Writer -> Reviewer

Must include:
- list of docs created/updated (under `docs/`)
- cross-reference verification
- documentation diff

Reject handoff if docs for existing features are missing cross-references to `docs/index.md`.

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
