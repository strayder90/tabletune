# Agent Governance

## Governance Principles

1. Preserve repository architecture over speed
2. Prefer deterministic decisions over speculative abstractions
3. Keep outputs auditable and evidence-based
4. Optimize for production safety and maintainability

## Non-Negotiable Governance Rules

- Agents must consult existing `.ai` knowledge before execution
- No stage may bypass mandatory pre-read requirements
- No code work starts without planner + architect artifacts (except trivial tasks)
- No completion without validator traceability verdict
- No agent (orchestrator or otherwise) may report completion, merge/open a PR, finish a branch, or pass final validation without a CLEARED docs-sync report from the mandatory `syncing-docs-to-diff` gate — applies to every codebase change, including trivial, docs-only-looking, config/infra, and behavior-altering test changes; no deferrals or self-scoped skips

## Quality Guardrails

- No hallucinated APIs/framework behavior
- No contradiction of `.ai/rules/*`
- No module boundary violations
- No hidden scope expansion

## Reporting Standards

Every stage output must include:
- assumptions
- decisions
- risks
- evidence

## Conflict Resolution

If agents disagree:
1. Architecture/rules documents win over preferences
2. Security/correctness concerns override style/perf preferences
3. Escalate to orchestrator with evidence from both sides

## Maintenance Cadence

Update multi-agent docs when:
- stack versions change
- module architecture changes
- new critical workflows/skills are added
- recurring review/test failures reveal policy gaps
