# Context Routing

## Goal

Route only relevant context to each agent to reduce noise and hallucinations.

## Baseline Context (all agents)

- `.ai/memory/repository-intelligence.md`
- `.ai/rules/coding-rules.md`
- `.ai/rules/module-rules.md`
- `.ai/context/tech-stack.md`

## Role-Based Context

### Orchestrator
- `execution-flow.md`, `escalation-rules.md`, `agent-governance.md`

### Planner
- `.ai/context/*`, `.ai/architecture/*`, relevant workflows

### Architect
- `.ai/architecture/*`, module/state/routing rules, relevant skills

### Coder
- relevant rules + skills + feature workflows + architecture contract

### Reviewer
- `.ai/skills/code-review/SKILL.md`, affected rules, architecture docs, diff

### Tester
- testing strategy/rules/workflow + affected feature context

### Validator
- original request + planner criteria + reviewer/tester outputs

## Change-Type Routing Matrix

### UI / React component change
- Inject: react/ui/typescript/rules + styling rules + accessibility skill

### Routing change
- Inject: route hierarchy, routing-rules, react-router skill

### Redux change
- Inject: state-management architecture, state-rules, redux skill

### Firebase/auth change
- Inject: firebase-integration architecture, firebase-rules, firebase skill, auth anti-patterns

### Tests change
- Inject: testing strategy/rules/workflow + testing skill

### Infra/dependencies change
- Inject: docker skill, build workflow, known-issues, escalation rules

## Context Packet Template

Each handoff should include:
1. Request summary
2. Impact map (files/modules)
3. Required `.ai` references
4. Previous stage output artifact
5. Verification constraints
