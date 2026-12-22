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

## Coder → [Docs-Writer | Auditor] (parallel) → Docs-Sync Gate → Reviewer

Docs-Writer and Auditor consume the same coder output + implementation summary independently and return their own artifact;
there is no Docs-Writer ↔ Auditor dependency. Docs-Writer output (with the coder diff) feeds the mandatory Docs-Sync gate,
and Reviewer depends on that gate's `CLEARED` report — the former direct Docs-Writer → Reviewer handoff now passes through
the gate. The validator consumes all artifacts.

Must include:
- implementation summary
- changed file list
- verification evidence (commands and outcomes)
- known tradeoffs

Docs-Writer returns:
- list of docs created/updated (under `docs/`)
- cross-reference verification
- documentation diff

Reviewer returns:
- severity-labeled findings
- unresolved risks
- reviewer recommendation

Reject handoff if no verification evidence is provided for non-trivial changes; if docs for existing features are
missing cross-references to `docs/index.md`; or if critical/high findings are not clearly statused.

## Coder/Remediation -> Docs-Sync Gate -> Reviewer/Validator (mandatory, never skippable)

The gate runs immediately after Docs-Writer (initial pass, consuming Coder output + Docs-Writer output) and again after
any Remediation-Engineer fix. It runs `syncing-docs-to-diff` against the full diff (Coder output plus any Remediation-Engineer
fixes) before Reviewer/Validator may accept the handoff. It is not bracketed, not conditional, and cannot be deferred.

Must include:
- the sync report artifact (changed code files; docs updated/checked with CURRENT/STALE/MISSING/NOT_APPLICABLE status + reason; validation results for links/anchors, Mermaid, source paths, secrets, `docs:drift`, no-source-changed; remaining gaps/UNKNOWN/NOT VERIFIED; verdict)
- evidence that affected doc updates were actually applied, not merely inspected
- verdict of `CLEARED | BLOCKED`

Reject the handoff if the sync report is missing, lacks required fields, or has verdict `BLOCKED`. Reviewer and Validator
must not proceed on a missing or `BLOCKED` report; Remediation-Engineer must re-run the gate after any fix and include a
fresh `CLEARED` report in its output. Validator must re-check that the latest report is `CLEARED` before its final verdict,
and the final response must include the sync verdict.

## Coder -> Auditor

Must include:
- coder output + full diff
- implementation summary and changed file list
- severity-ranked findings (each with severity, location, root cause, reproduction, impact, recommended fix, confidence)

Reject handoff if any finding lacks a severity rating or exact file location.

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

## Auditor -> Remediation-Engineer

Must include:
- full auditor report (severity-ranked findings with location + root cause)
- per-issue status after remediation: FIXED / PARTIALLY FIXED / NEEDS MANUAL REVIEW / INVALID REPORT
- regression checks run for each fix
- final stability summary

Reject handoff if any critical/high issue is missing a status or regression evidence.
