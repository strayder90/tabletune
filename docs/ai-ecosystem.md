# AI Ecosystem Map — Table Tune

> **TL;DR**: Two directories (`.opencode/agents/` + `.ai/`) connected by 13 agents and a change-type routing matrix. The
> orchestrator delegates work through a conditional pipeline. Every agent reads specific `.ai/` files determined by both
> its own Pre-Read section and the orchestrator's change-type routing matrix. This document maps every connection, every
> file, and every dependency.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Visual Pipeline Map](#2-visual-pipeline-map)
3. [Agent-by-Agent Dependency Table](#3-agent-by-agent-dependency-table)
4. [The Change-Type Routing Matrix](#4-the-change-type-routing-matrix)
5. [Agent-to-.ai-File Connection Matrix](#5-agent-to-ai-file-connection-matrix)
    - 5.1 Orchestration
    - 5.2 Memory
    - 5.3 Architecture
    - 5.4 Context
    - 5.5 Rules
    - 5.6 Skills
    - 5.7 Workflows
6. [Reverse Map: .ai File → Which Agents Use It](#6-reverse-map-ai-file--which-agents-use-it)
7. [ORPHAN / UNUSED Analysis](#7-orphan--unused-analysis)
8. [Visual Summary Diagram](#8-visual-summary-diagram)

---

## 1. Overview

```
┌────────────────────────────────────────────────────────────┐
│                    TABLE TUNE AI ECOSYSTEM                 │
├────────────────────────────────────────────────────────────┤
│                                                            │
│  .opencode/agents/         .ai/               docs/       │
│  (13 agent definitions)    (knowledge base)    (docs)      │
│                                                            │
│  Root: opencode.json                                       │
│  └─ default_agent: orchestrator                            │
│                                                            │
│  Agents read .ai/ files via:                               │
│    ① Pre-Read sections (in agent definition)               │
│    ② Change-Type Routing Matrix (in orchestrator)          │
│                                                            │
│  Agents write docs/pages/ files when features change        │
└────────────────────────────────────────────────────────────┘
```

- **`.opencode/agents/`** — 13 agent definition files (1 primary orchestrator, 12 subagents)
- **`.ai/`** — 85 knowledge files across 7 subdirectories (orchestration, memory, architecture, context, rules, skills,
  workflows) — 84 of 85 are referenced; 1 orphan (`.ai/architecture/functions-deployment.md`)

  | Subdirectory     | Purpose                                                                                              |
  |------------------|------------------------------------------------------------------------------------------------------|
  | `orchestration/` | Pipeline definition, handoff contracts, escalation rules, agent governance, per-stage context routing |
  | `memory/`        | Long-term repository intelligence, decisions, dependency map, lessons learned                        |
  | `architecture/`  | What the system is and how it is built (modules, routes, data flow, permissions matrix, ADRs)         |
  | `context/`       | Why decisions were made, known issues, glossary, key patterns, responsive/component strategy          |
  | `rules/`         | Non-negotiable coding/module/styling/state/Firebase rules enforced at review time                     |
  | `skills/`        | Library- and domain-specific how-tos (React, MUI, Redux, Firebase, testing, RBAC, Docker, …)          |
  | `workflows/`     | Step-by-step procedures (add module, test, lint, docs drift check, deploy)                            |
- **`opencode.json`** — root config, sets orchestrator as `default_agent`
- **`AGENTS.md`** — rules shared by every assistant (opencode, ChatGPT/Codex, Claude Code); its last section is opencode-only
- **`CLAUDE.md`** — Claude Code adapter; imports `AGENTS.md` and adds no project rules of its own
- **`docs/`** — user-facing documentation (pages, stack guides, architecture, guides, roadmap)

Every agent is configured to pre-read specific `.ai/` files. The orchestrator additionally injects files based on a
change-type routing matrix to give each stage the minimal relevant context.

---

## 2. Visual Pipeline Map

```
                          USER REQUEST
                              │
                              ▼
          ┌─────────────────────────────────────────────────────┐
          │                   ORCHESTRATOR                       │
          │   primary agent — delegates, NEVER codes/edits      │
          │   Reads: .ai/memory/, .ai/rules/, .ai/orch/,        │
          │          .ai/architecture/permissions-matrix.md,    │
          │          .ai/context/responsive-strategy.md,         │
          │          .ai/context/component-architecture.md       │
          └──────────────────────┬──────────────────────────────┘
                                 │
                    ┌────────────┼────────────┐
                    │            │            │
                    ▼            ▼            ▼
          ┌─────────────────┐  PLANNER    (skip if
          │[BUSINESS-ANALYST]│    │        non-code
          │ (conditional:   │    │         request)
          │  new-feature /  │    │
          │  business-anal- │    │
          │  ysis change)   │    │
          └────────┬────────┘    │
                   │             │
                   └─────────────┘
                         │
                         ▼
               ┌─────────────────┐
               │    ARCHITECT    │
               └────────┬────────┘
                        │
              ┌─────────┼──────────┐
              │         │          │
              ▼         ▼          │
     ┌────────────┐ ┌──────────┐   │
     │[DESIGNER]  │ │[MIGRATION│   │
     │(conditional│ │ -AGENT]  │   │
     │ UI/comp. / │ │(condit.: │   │
     │ styling)   │ │ firestore│   │
     └─────┬──────┘ │ /data-   │   │
           │        │ migrat.) │   │
           │        └────┬─────┘   │
           └─────────────┼─────────┘
                         │
                         ▼
               ┌─────────────────┐
               │     CODER       │
               └────────┬────────┘
                        │
               ┌────────┘
               ▼
             ┌──────────┐
             │ [AUDITOR]│
             │ (cond.:  │
             │  after   │
             │  code    │
             │  changes)│
             └────┬─────┘
                  │
                  ▼
     ┌──────────────────┐
     │  [DOCS-WRITER]   │
     │ (conditional:    │
     │  any change with │
     │  doc impact)     │
     └────────┬─────────┘
              │
              ▼
     ┌──────────────────┐
     │  DOCS-SYNC       │
     │  (mandatory)     │
     │  CLEARED before  │
     │  reviewer        │
     └────────┬─────────┘
              │
              ▼
          ┌──────────┐
          │ REVIEWER │
          └────┬─────┘
               │
               ▼
           ┌────────┐
           │ TESTER │
           └───┬────┘
               │
               ▼
          ┌───────────┐
          │ VALIDATOR │
          └─────┬─────┘
                │
                ▼
     ┌────────────────────┐
     │ [REMEDIATION-      │
     │  ENGINEER]         │
     │ (conditional: on   │
     │  auditor findings; │
     │  re-runs DOCS-SYNC)│
     └─────────┬──────────┘
               │
               ▼
         FINAL RESPONSE

  LEGEND:
  ┌───┐  = mandatory stage (always runs)
  [───] = conditional stage (skipped unless change type requires it)
  ───►  = handoff direction (artifact passed to next stage)
  ...►  = parallel/optional path
```

### Stage Conditions

| Stage            | Runs when change type involves...                          |
|------------------|------------------------------------------------------------|
| Business-Analyst | New feature, business concept, or business-analysis change |
| Designer         | UI/component, styling, or UI component design spec changes |
| Migration-Agent  | Firestore schema changes or data migration                 |
| Auditor          | After code changes (conditional; skipped if no audit impact) |
| Docs-Writer      | Any code change with doc impact (skipped if no doc impact) |
| Remediation-Engineer | Stage 13 — runs on auditor findings, after Validator (conditional); re-runs Docs-Sync after any fix |

### Skip Rules

- **Non-code requests** (e.g., questions, research): only Planner + Validator may run
- **Docs-only updates**: Architect, Coder, Tester may be skipped
- **Docs-Sync (mandatory)**: never skippable for any codebase change (trivial, docs-only, config/infra, dependency, or behavior-altering test changes included) — runs after Docs-Writer/Coder and is re-run by Remediation-Engineer after any fix
- **High-risk changes** (auth, routing, Redux, Firebase, Docker, dependencies): full pipeline required, no skips

---

## 3. Agent-by-Agent Dependency Table

### 3.1 Orchestrator

| Attribute                | Value                                                                                                                                                                                                                                                                                                     |
|--------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**                 | `.opencode/agents/orchestrator.md`                                                                                                                                                                                                                                                                        |
| **Mode**                 | `primary`                                                                                                                                                                                                                                                                                                 |
| **Permissions**          | `edit: deny`, `bash: deny`, `task: allow` (all 12 subagents)                                                                                                                                                                                                                                              |
| **Pre-Read (mandatory)** | • `docs/index.md`<br>• `.ai/memory/repository-intelligence.md`<br>• `.ai/rules/coding-rules.md`<br>• `.ai/rules/module-rules.md`<br>• `.ai/rules/design-patterns.md`<br>• `.ai/architecture/permissions-matrix.md`<br>• `.ai/context/responsive-strategy.md`<br>• `.ai/context/component-architecture.md` |
| **Conditional reads**    | • `.ai/skills/dependency-maintenance/SKILL.md` (dependency/package changes)<br>• `.ai/skills/business-analysis/SKILL.md` (new features/business concepts)<br>• `docs/pages/<feature>.md` (affected pages)                                                                                                 |
| **Also always reads**    | • `.ai/orchestration/execution-flow.md`<br>• `.ai/orchestration/handoff-contracts.md`<br>• `.ai/orchestration/escalation-rules.md`<br>• `.ai/orchestration/agent-governance.md`<br>• `.ai/orchestration/context-routing.md`                                                                               |
| **Produces**             | Delegation plan — which agents to call, what context to inject per stage                                                                                                                                                                                                                                  |
| **Handoff to**           | [Business-Analyst] (conditional) → Planner → Architect                                                                                                                                                                                                                                                    |

---

### 3.2 Planner

| Attribute             | Value                                                                                                                                                                                                                                                                      |
|-----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**              | `.opencode/agents/planner.md`                                                                                                                                                                                                                                              |
| **Mode**              | `subagent`                                                                                                                                                                                                                                                                 |
| **Permissions**       | `edit: deny`, `bash: deny`, `task: deny`                                                                                                                                                                                                                                   |
| **Pre-Read**          | • `docs/index.md`<br>• `docs/pages/` (relevant)<br>• `.ai/context/tech-stack.md`<br>• `.ai/context/known-issues.md`<br>• `.ai/architecture/module-architecture.md`<br>• `.ai/workflows/add-module-workflow.md` (if feature work)<br>• Relevant skill docs in `.ai/skills/` |
| **Conditional reads** | • `.ai/architecture/project-overview.md` (cross-module scope)<br>• `.ai/architecture/directory-structure.md` (file placement uncertainty)<br>• Relevant workflows, architecture files from routing matrix                                                                  |
| **Produces**          | Scope definition, assumptions, acceptance criteria (numbered), impacted modules, risk flags, execution proposal                                                                                                                                                            |
| **Handoff to**        | Architect                                                                                                                                                                                                                                                                  |

---

### 3.3 Architect

| Attribute             | Value                                                                                                                                                                                                                                                                                                                                                                                                                                           |
|-----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**              | `.opencode/agents/architect.md`                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Mode**              | `subagent`                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Permissions**       | `edit: deny`, `bash: deny`, `task: deny`                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Pre-Read**          | • `docs/index.md`<br>• `docs/pages/` (relevant)<br>• `.ai/architecture/module-architecture.md`<br>• `.ai/architecture/data-flow.md`<br>• `.ai/architecture/route-hierarchy.md`<br>• `.ai/rules/module-rules.md`<br>• `.ai/rules/state-rules.md`<br>• `.ai/rules/routing-rules.md`<br>• `.ai/rules/design-patterns.md`                                                                                                                           |
| **Conditional reads** | • `.ai/architecture/state-management.md` (Redux/state design)<br>• `.ai/architecture/tanstack-query-integration.md` (Firestore query design)<br>• `.ai/architecture/firebase-integration.md` (Firebase service design)<br>• `.ai/context/component-architecture.md` (UI architecture)<br>• `.ai/context/responsive-strategy.md` (UI architecture)<br>• `.ai/context/design-tokens.md` (UI architecture)<br>• `.ai/skills/architecture/SKILL.md` |
| **Produces**          | Architecture contract, file plan, data/state flow, API/service boundaries, risks                                                                                                                                                                                                                                                                                                                                                                |
| **Handoff to**        | [Designer] (conditional) → [Migration-Agent] (conditional) → Coder                                                                                                                                                                                                                                                                                                                                                                              |

---

### 3.4 Designer

| Attribute             | Value                                                                                                                                                                                                                                      |
|-----------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**              | `.opencode/agents/designer.md`                                                                                                                                                                                                             |
| **Mode**              | `subagent`                                                                                                                                                                                                                                 |
| **Permissions**       | `edit: deny`, `bash: deny`, `task: deny`                                                                                                                                                                                                   |
| **Pre-Read**          | • `docs/index.md`<br>• `docs/pages/` (relevant)<br>• `.ai/context/component-architecture.md`<br>• `.ai/context/responsive-strategy.md`<br>• `.ai/context/design-tokens.md`<br>• `.ai/skills/ui/SKILL.md`<br>• `.ai/rules/styling-rules.md` |
| **Conditional reads** | • `.ai/skills/accessibility/SKILL.md` (interaction-heavy or a11y-sensitive components)                                                                                                                                                     |
| **Produces**          | Component tree, per-component spec (purpose, states, layout, tokens, interactions, a11y), design token usage                                                                                                                               |
| **Handoff to**        | Coder                                                                                                                                                                                                                                      |

---

### 3.5 Migration-Agent

| Attribute             | Value                                                                                                                                                                                                                                                                  |
|-----------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**              | `.opencode/agents/migration-agent.md`                                                                                                                                                                                                                                  |
| **Mode**              | `subagent`                                                                                                                                                                                                                                                             |
| **Permissions**       | `edit: allow`, `bash: deny`, `task: deny`                                                                                                                                                                                                                              |
| **Pre-Read**          | • `docs/pages/` (relevant)<br>• `.ai/architecture/tanstack-query-integration.md`<br>• `.ai/architecture/data-flow.md`<br>• `.ai/skills/firebase/SKILL.md`<br>• `.ai/skills/tanstack-query/SKILL.md`<br>• `.ai/rules/state-rules.md`<br>• Architect contract (injected) |
| **Conditional reads** | • `.ai/architecture/firebase-integration.md` (security rules changes)<br>• `.ai/architecture/permissions-matrix.md` (role-scoped data visibility)                                                                                                                      |
| **Produces**          | Schema change plan, migration strategy with rollback, security rules impact, implementation order                                                                                                                                                                      |
| **Handoff to**        | Coder                                                                                                                                                                                                                                                                  |

---

### 3.6 Business-Analyst

| Attribute             | Value                                                                                                                                                          |
|-----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**              | `.opencode/agents/business-analyst.md`                                                                                                                         |
| **Mode**              | `subagent`                                                                                                                                                     |
| **Permissions**       | `edit: allow` (docs only), `bash: deny`, `task: deny`                                                                                                          |
| **Pre-Read**          | • `.ai/skills/business-analysis/SKILL.md`<br>• `docs/index.md`<br>• `docs/pages/` (relevant)<br>• `.ai/context/glossary.md`<br>• `.ai/context/key-patterns.md` |
| **Conditional reads** | • `.ai/context/tech-stack.md`<br>• `.ai/architecture/permissions-matrix.md` (venue roles/user visibility)                                                      |
| **Produces**          | Request intent, feasibility assessment, business logic notes, documentation plan                                                                               |
| **Handoff to**        | Planner                                                                                                                                                        |

---

### 3.7 Coder

| Attribute             | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
|-----------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**              | `.opencode/agents/coder.md`                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Mode**              | `subagent`                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Permissions**       | `edit: allow`, `bash: allow`, `task: deny`                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Pre-Read**          | • `.ai/rules/coding-rules.md`<br>• `.ai/rules/typescript-rules.md`<br>• `.ai/skills/typescript/SKILL.md`<br>• `.ai/rules/react-rules.md`<br>• `.ai/rules/styling-rules.md`<br>• `.ai/rules/design-patterns.md`<br>• Relevant library skills in `.ai/skills/`<br>• Relevant execution workflow in `.ai/workflows/`<br>• `.ai/skills/testing/SKILL.md`<br>• `.ai/rules/testing-rules.md`<br>• `.ai/workflows/test-workflow.md`<br>• `docs/pages/` (relevant) |
| **Conditional reads** | All remaining files from the change-type routing matrix row (rules, skills, workflows, context files applicable to the change type)                                                                                                                                                                                                                                                                                                                        |
| **Produces**          | Implementation (source code), test files, coverage report, lint/typecheck/test results, design decisions documentation                                                                                                                                                                                                                                                                                                                                     |
| **Handoff to**        | [Auditor] (conditional) → [Docs-Writer] (conditional) → DOCS-SYNC (mandatory) → Reviewer                                                                                                                                                                                                                                            |

---

### 3.8 Auditor

| Attribute             | Value                                                                                                                                                                        |
|-----------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**              | `.opencode/agents/auditor.md`                                                                                                                                                |
| **Mode**              | `subagent`                                                                                                                                                                   |
| **Permissions**       | `edit: deny`, `bash: allow`, `task: allow`                                                                                                                                    |
| **Pre-Read**          | • `docs/index.md`<br>• `.ai/memory/repository-intelligence.md`<br>• `.ai/memory/lessons-learned.md`<br>• `.ai/rules/coding-rules.md`<br>• `.ai/rules/module-rules.md`<br>• `.ai/rules/design-patterns.md`<br>• `.ai/context/decisions.md`<br>• `.ai/architecture/permissions-matrix.md`<br>• `docs/architecture/firestore-data-model.md`<br>• `docs/architecture/floor-plan-editor.md`<br>• `docs/progress.md`<br><br>**Pipeline-stage scoping**: when invoked as a pipeline stage, audit the change + affected subsystems first (diff-driven), then widen only if warranted; the full-repo sweep applies to standalone audit requests |
| **Conditional reads** | • As a pipeline stage, returns the report to Orchestrator — no direct user prompt; Orchestrator owns whether to dispatch Remediation-Engineer (stage 13)<br>• Delegates to `remediation-engineer` via Task tool only when invoked standalone / explicitly asked to proceed |
| **Produces**          | Severity-ranked findings (bugs, race conditions, security, performance, stability risks); audit verdict                                                                        |
| **Handoff to**        | Orchestrator (final report); [Remediation-Engineer] (conditional — standalone / explicit approval only, via Task tool)                                                          |

---

### 3.9 Docs-Writer

| Attribute             | Value                                                                                                                                                                                                                                                                                               |
|-----------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**              | `.opencode/agents/docs-writer.md`                                                                                                                                                                                                                                                                   |
| **Mode**              | `subagent`                                                                                                                                                                                                                                                                                          |
| **Permissions**       | `edit: allow` (docs only), `bash: deny`, `task: deny`                                                                                                                                                                                                                                               |
| **Pre-Read**          | • `docs/index.md`<br>• `docs/` (all relevant — pages, stack, architecture, guides)<br>• Coder's implementation summary (injected)<br>• Architect's contract (injected)<br>• Planner's acceptance criteria (injected)<br>• `.ai/skills/business-analysis/SKILL.md` (when documenting business rules) |
| **Conditional reads** | • Relevant `docs/pages/` from routing matrix<br>• Architect contract                                                                                                                                                                                                                                |
| **Produces**          | Documentation audit, changes applied list (files created/updated under `docs/`), key information captured                                                                                                                                                                                           |
| **Handoff to**        | DOCS-SYNC (mandatory) → Reviewer                                                                                                                                                                                                                                                                                            |

---

### 3.10 Reviewer

| Attribute             | Value                                                                                                                                                                                                                                                      |
|-----------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**              | `.opencode/agents/reviewer.md`                                                                                                                                                                                                                             |
| **Mode**              | `subagent`                                                                                                                                                                                                                                                 |
| **Permissions**       | `edit: deny`, `bash: deny`, `task: deny`                                                                                                                                                                                                                   |
| **Pre-Read**          | • `.ai/skills/code-review/SKILL.md`<br>• All relevant `.ai/rules/` files for changed area<br>• `.ai/rules/design-patterns.md`<br>• `.ai/skills/testing/SKILL.md`<br>• Relevant `.ai/architecture/` files for touched modules<br>• `docs/pages/` (relevant) |
| **Conditional reads** | • `.ai/context/component-architecture.md` (UI diffs)<br>• `.ai/architecture/permissions-matrix.md` (permission-sensitive diffs)                                                                                                                            |
| **Produces**          | Findings sorted by severity (Critical → High → Medium → Low), recommendation (approve / approve with changes / reject)                                                                                                                                     |
| **Handoff to**        | Tester                                                                                                                                                                                                                                                     |

---

### 3.11 Tester

| Attribute             | Value                                                                                                                                                                                                             |
|-----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**              | `.opencode/agents/tester.md`                                                                                                                                                                                      |
| **Mode**              | `subagent`                                                                                                                                                                                                        |
| **Permissions**       | `edit: deny`, `bash: allow`, `task: deny`                                                                                                                                                                         |
| **Pre-Read**          | • `.ai/context/testing-strategy.md`<br>• `.ai/skills/testing/SKILL.md`<br>• `.ai/rules/testing-rules.md`<br>• `.ai/workflows/test-workflow.md`<br>• Feature-specific architecture/context/docs from `docs/pages/` |
| **Conditional reads** | • Affected architecture files for behavior-specific edge cases<br>• Feature/page docs                                                                                                                             |
| **Produces**          | Test coverage assessment, runtime risk matrix, required tests list, verification steps                                                                                                                            |
| **Handoff to**        | Validator                                                                                                                                                                                                         |

---

### 3.12 Validator

| Attribute             | Value                                                                                                                                                   |
|-----------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**              | `.opencode/agents/validator.md`                                                                                                                         |
| **Mode**              | `subagent`                                                                                                                                              |
| **Permissions**       | `edit: deny`, `bash: deny`, `task: deny`                                                                                                                |
| **Pre-Read**          | • Original user request<br>• Planner acceptance criteria<br>• Architect contract<br>• Reviewer + Tester outputs<br>• `docs/pages/` (relevant page docs)<br>• Mandatory `syncing-docs-to-diff` gate report (verdict `CLEARED \| BLOCKED`) |
| **Conditional reads** | • Exact source docs only when validating business rules, permissions, or documented UI behavior                                                         |
| **Produces**          | Requirement traceability matrix, drift check, test coverage check, final verdict (COMPLETE / PARTIAL / BLOCKED)                                         |
| **Handoff to**        | Orchestrator (final response synthesis)                                                                                                                 |

---

### 3.13 Remediation-Engineer

| Attribute             | Value                                                                                                                                                                        |
|-----------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **File**              | `.opencode/agents/remediation-engineer.md`                                                                                                                                    |
| **Mode**              | `subagent`                                                                                                                                                                   |
| **Permissions**       | `edit: allow`, `bash: allow`, `task: deny`                                                                                                                                    |
| **Pre-Read**          | • `.ai/rules/` (whole directory)<br>• `.ai/memory/lessons-learned.md`<br>• `.ai/skills/testing/SKILL.md`<br>• `.ai/context/`                                                     |
| **Conditional reads** | • Specific architecture files for the modules touched by the fix                                                                                                              |
| **Produces**          | Validated fixes for auditor findings, stability confidence score, updated tests                                                                                              |
| **Handoff to**        | Orchestrator (final response synthesis)                                                                                                                                        |

---

## 4. The Change-Type Routing Matrix

This matrix lives in `.ai/orchestration/context-routing.md`. The orchestrator looks up the change type to determine *
*which exact `.ai` files** to inject into each stage's context.

| #  | Change type                               | Routed `.ai` files (exact paths)                                                                                                                                                                                                                                                                                                                                                                                  |
|----|-------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 1  | New module or module restructure          | `.ai/architecture/module-architecture.md`, `.ai/architecture/directory-structure.md`, `.ai/rules/module-rules.md`, `.ai/rules/design-patterns.md`, `.ai/skills/architecture/SKILL.md`, `.ai/workflows/add-module-workflow.md`                                                                                                                                                                                     |
| 2  | React component/page/layout               | `.ai/rules/react-rules.md`, `.ai/rules/typescript-rules.md`, `.ai/skills/typescript/SKILL.md`, `.ai/rules/styling-rules.md`, `.ai/rules/design-patterns.md`, `.ai/context/component-architecture.md`, `.ai/context/responsive-strategy.md`, `.ai/context/design-tokens.md`, `.ai/skills/react/SKILL.md`, `.ai/skills/ui/SKILL.md`, `.ai/skills/accessibility/SKILL.md`, `.ai/workflows/add-component-workflow.md` |
| 3  | Forms and validation                      | `.ai/context/component-architecture.md`, `.ai/rules/react-rules.md`, `.ai/rules/typescript-rules.md`, `.ai/skills/typescript/SKILL.md`, `.ai/skills/react-hook-form/SKILL.md`, `.ai/skills/zod/SKILL.md`, `.ai/workflows/add-form-workflow.md`                                                                                                                                                                    |
| 4  | Routing/auth guards/navigation            | `.ai/architecture/route-hierarchy.md`, `.ai/rules/routing-rules.md`, `.ai/skills/react-router/SKILL.md`; add `.ai/architecture/permissions-matrix.md` for gated routes                                                                                                                                                                                                                                            |
| 5  | Redux client state                        | `.ai/architecture/state-management.md`, `.ai/rules/state-rules.md`, `.ai/skills/redux/SKILL.md`                                                                                                                                                                                                                                                                                                                   |
| 6  | TanStack Query / Firestore server state   | `.ai/architecture/tanstack-query-integration.md`, `.ai/architecture/data-flow.md`, `.ai/rules/state-rules.md`, `.ai/skills/tanstack-query/SKILL.md`; add `.ai/architecture/firebase-integration.md` and `.ai/skills/firebase/SKILL.md` when service/query touches Firestore                                                                                                                                       |
| 7  | Firebase auth/services                    | `.ai/architecture/firebase-integration.md`, `.ai/rules/firebase-rules.md`, `.ai/skills/firebase/SKILL.md`, `.ai/workflows/firebase-service-workflow.md`; add `.ai/architecture/state-management.md` for auth state sync                                                                                                                                                                                           |
| 8  | RBAC, venue scoping, staff permissions    | `.ai/architecture/permissions-matrix.md`, `.ai/architecture/data-flow.md`, `.ai/rules/state-rules.md`; add relevant page docs from `docs/pages/`                                                                                                                                                                                                                                                                  |
| 9  | Tests or test infrastructure              | `.ai/context/testing-strategy.md`, `.ai/rules/testing-rules.md`, `.ai/skills/testing/SKILL.md`, `.ai/workflows/test-workflow.md`                                                                                                                                                                                                                                                                                  |
| 10 | Styling system, tokens, SASS/MUI cleanup  | `.ai/context/design-tokens.md`, `.ai/context/component-architecture.md`, `.ai/rules/styling-rules.md`, `.ai/skills/ui/SKILL.md`                                                                                                                                                                                                                                                                                   |
| 11 | Accessibility                             | `.ai/skills/accessibility/SKILL.md`, `.ai/context/component-architecture.md`, `.ai/rules/react-rules.md`                                                                                                                                                                                                                                                                                                          |
| 12 | Performance                               | `.ai/skills/performance/SKILL.md`, relevant architecture file, relevant rules for changed layer                                                                                                                                                                                                                                                                                                                   |
| 13 | Dependency/package/library/API work       | `.ai/memory/dependency-map.md`, `.ai/skills/dependency-maintenance/SKILL.md`, `.ai/workflows/build-workflow.md`; use Context7 for current library docs                                                                                                                                                                                                                                                            |
| 14 | Docker/container work                     | `.ai/skills/docker/SKILL.md`, `.ai/workflows/development-workflow.md`; add dependency-maintenance only if packages/lockfiles change                                                                                                                                                                                                                                                                               |
| 15 | Build/lint tooling                        | `.ai/workflows/build-workflow.md`, `.ai/workflows/lint-workflow.md`, `.ai/context/known-issues.md`                                                                                                                                                                                                                                                                                                                |
| 16 | Business analysis or page documentation   | `.ai/skills/business-analysis/SKILL.md`, `.ai/context/glossary.md`, `.ai/context/key-patterns.md`, relevant `docs/pages/` file                                                                                                                                                                                                                                                                                    |
| 17 | Data migration / Firestore schema changes | `.ai/architecture/tanstack-query-integration.md`, `.ai/architecture/data-flow.md`, `.ai/rules/state-rules.md`, `.ai/skills/firebase/SKILL.md`, `.ai/skills/tanstack-query/SKILL.md`; add `.ai/architecture/permissions-matrix.md` for role-scoped data visibility                                                                                                                                                 |
| 18 | Docs-only `.ai` knowledge update          | Target `.ai` file, `context-routing.md` if routing is affected, exact referenced docs for consistency; no source-code skills unless code examples change                                                                                                                                                                                                                                                          |
| 19 | UI component design spec                  | `.ai/context/component-architecture.md`, `.ai/context/responsive-strategy.md`, `.ai/context/design-tokens.md`, `.ai/skills/ui/SKILL.md`, `.ai/rules/styling-rules.md`                                                                                                                                                                                                                                             |

### Baseline Context (always sent)

These files are added to **every** code-change task regardless of change type:

| File                                    | Purpose                                              |
|-----------------------------------------|------------------------------------------------------|
| `.ai/memory/repository-intelligence.md` | Current repo state                                   |
| `.ai/rules/coding-rules.md`             | Code standards, imports, naming, testing conventions |
| `.ai/rules/module-rules.md`             | Module boundaries, dependency rules                  |
| `.ai/rules/design-patterns.md`          | SOLID principles, project patterns                   |
| `.ai/context/tech-stack.md`             | Tech stack overview                                  |

### Files Not Routed by Default

These exist but are added only when the request specifically needs them:

| File                                      | When to add                                  |
|-------------------------------------------|----------------------------------------------|
| `.ai/context/known-issues.md`             | Debugging known debt, build/lint constraints |
| `.ai/context/decisions.md`                | Decision history or rationale questions      |
| `.ai/context/glossary.md`                 | Business terminology work                    |
| `.ai/context/key-patterns.md`             | Page/business pattern extraction             |
| `.ai/architecture/project-overview.md`    | Broad product or cross-module planning       |
| `.ai/architecture/directory-structure.md` | File placement or module layout changes      |
| `.ai/memory/architectural-decisions.md`   | Prior ADRs that may constrain solution       |
| Entire `.ai/skills/` directories          | Route one exact `SKILL.md` at a time         |
| Entire `.ai/workflows/` directories       | Route one exact workflow at a time           |

---

## 5. Agent-to-.ai-File Connection Matrix

> **Legend**: `R` = Pre-Read (agent always reads this in its Pre-Read section)  
> `r` = Routing matrix (agent reads this conditionally, injected by orchestrator per change type)  
> `W` = Agent writes/edits this file  
> `-` = Not used by this agent

### 5.1 Orchestration Files (6 files)

| .ai file                                 | Orch | Plan | Arch | Des | Migr | BA | Coder | DW | Rev | Test | Val | Aud | Rem |
|------------------------------------------|:----:|:----:|:----:|:---:|:----:|:--:|:-----:|:--:|:---:|:----:|:---:|:---:|:---:|
| `.ai/orchestration/context-routing.md`   |  R   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/orchestration/handoff-contracts.md` |  R   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/orchestration/execution-flow.md`    |  R   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/orchestration/escalation-rules.md`  |  R   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/orchestration/agent-governance.md`  |  R   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/orchestration/governance.md`        |  -   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |

> **Note**: `governance.md` is a 5-line redirect stub to `agent-governance.md`. No agent reads it directly; it exists
> for backward compatibility with workflows that reference it.

### 5.2 Memory Files (5 files)

| .ai file                                | Orch | Plan | Arch | Des | Migr | BA | Coder | DW | Rev | Test | Val | Aud | Rem |
|-----------------------------------------|:----:|:----:|:----:|:---:|:----:|:--:|:-----:|:--:|:---:|:----:|:---:|:---:|:---:|
| `.ai/memory/repository-intelligence.md` |  R   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  R  |  -  |
| `.ai/memory/module-map.md`              |  -   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/memory/dependency-map.md`          |  -   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/memory/architectural-decisions.md` |  -   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/memory/lessons-learned.md`         |  -   |  -   |  -   |  -  |  -   | -  |   r   | r  |  r  |  -   |  -  |  R  |  R  |

> **Note**: `repository-intelligence.md` is baseline context (always sent to every code-change task via the
> orchestrator). The others are listed in "Files Not Routed by Default" — added only when specifically needed.

### 5.3 Architecture Files (10 files)

| .ai file                                         | Orch | Plan | Arch | Des | Migr | BA | Coder | DW | Rev | Test | Val | Aud | Rem |
|--------------------------------------------------|:----:|:----:|:----:|:---:|:----:|:--:|:-----:|:--:|:---:|:----:|:---:|:---:|:---:|
| `.ai/architecture/module-architecture.md`        |  -   |  R   |  R   |  -  |  -   | -  |   r   | -  |  r  |  -   |  -  |  -  |  -  |
| `.ai/architecture/data-flow.md`                  |  -   |  -   |  R   |  -  |  R   | -  |   r   | -  |  r  |  -   |  -  |  -  |  -  |
| `.ai/architecture/route-hierarchy.md`            |  -   |  -   |  R   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/architecture/state-management.md`           |  -   |  -   |  r   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/architecture/permissions-matrix.md`         |  R   |  -   |  -   |  -  |  r   | r  |   r   | -  |  r  |  -   |  -  |  R  |  -  |
| `.ai/architecture/tanstack-query-integration.md` |  -   |  -   |  r   |  -  |  R   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/architecture/firebase-integration.md`       |  -   |  -   |  r   |  -  |  r   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/architecture/project-overview.md`           |  -   |  r   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/architecture/directory-structure.md`        |  -   |  r   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/architecture/functions-deployment.md`       |  -   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |

> **Note**: `functions-deployment.md` is currently **orphaned** — no agent or routing-matrix row references it (see
> [Section 7](#7-orphan--unused-analysis)).

### 5.4 Context Files (9 files)

| .ai file                                | Orch | Plan | Arch | Des | Migr | BA | Coder | DW | Rev | Test | Val | Aud | Rem |
|-----------------------------------------|:----:|:----:|:----:|:---:|:----:|:--:|:-----:|:--:|:---:|:----:|:---:|:---:|:---:|
| `.ai/context/component-architecture.md` |  R   |  -   |  r   |  R  |  -   | -  |   r   | -  |  r  |  -   |  -  |  -  |  -  |
| `.ai/context/responsive-strategy.md`    |  R   |  -   |  r   |  R  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/context/design-tokens.md`          |  -   |  -   |  r   |  R  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/context/tech-stack.md`             |  -   |  R   |  -   |  -  |  -   | r  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/context/known-issues.md`           |  -   |  R   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/context/glossary.md`               |  -   |  -   |  -   |  -  |  -   | R  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/context/key-patterns.md`           |  -   |  -   |  -   |  -  |  -   | R  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/context/testing-strategy.md`       |  -   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  R   |  -  |  -  |  -  |
| `.ai/context/decisions.md`              |  -   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  R  |  r  |

### 5.5 Rules Files (10 files)

| .ai file                        | Orch | Plan | Arch | Des | Migr | BA | Coder | DW | Rev | Test | Val | Aud | Rem |
|---------------------------------|:----:|:----:|:----:|:---:|:----:|:--:|:-----:|:--:|:---:|:----:|:---:|:---:|:---:|
| `.ai/rules/coding-rules.md`     |  R   |  -   |  -   |  -  |  -   | -  |   R   | -  |  r  |  -   |  -  |  R  |  R  |
| `.ai/rules/module-rules.md`     |  R   |  -   |  R   |  -  |  -   | -  |   -   | -  |  r  |  -   |  -  |  R  |  R  |
| `.ai/rules/styling-rules.md`    |  -   |  -   |  -   |  R  |  -   | -  |   R   | -  |  r  |  -   |  -  |  -  |  R  |
| `.ai/rules/typescript-rules.md` |  -   |  -   |  -   |  -  |  -   | -  |   R   | -  |  r  |  -   |  -  |  -  |  R  |
| `.ai/rules/react-rules.md`      |  -   |  -   |  -   |  -  |  -   | -  |   R   | -  |  r  |  -   |  -  |  -  |  R  |
| `.ai/rules/state-rules.md`      |  -   |  -   |  R   |  -  |  R   | -  |   r   | -  |  r  |  -   |  -  |  -  |  R  |
| `.ai/rules/routing-rules.md`    |  -   |  -   |  R   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  R  |
| `.ai/rules/firebase-rules.md`   |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  R  |
| `.ai/rules/testing-rules.md`    |  -   |  -   |  -   |  -  |  -   | -  |   R   | -  |  r  |  R   |  -  |  -  |  R  |
| `.ai/rules/design-patterns.md`  |  R   |  -   |  R   |  -  |  -   | -  |   R   | -  |  R  |  -   |  r  |  R  |  R  |

### 5.6 Skills Files (21 files)

| .ai file                                          | Orch | Plan | Arch | Des | Migr | BA | Coder | DW | Rev | Test | Val | Aud | Rem |
|---------------------------------------------------|:----:|:----:|:----:|:---:|:----:|:--:|:-----:|:--:|:---:|:----:|:---:|:---:|:---:|
| `.ai/skills/architecture/SKILL.md`                |  -   |  -   |  r   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/ui/SKILL.md`                          |  -   |  -   |  -   |  R  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/firebase/SKILL.md`                    |  -   |  -   |  -   |  -  |  R   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/tanstack-query/SKILL.md`              |  -   |  -   |  -   |  -  |  R   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/testing/SKILL.md`                     |  -   |  -   |  -   |  -  |  -   | -  |   R   | -  |  R  |  R   |  -  |  -  |  R  |
| `.ai/skills/react/SKILL.md`                       |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/react-hook-form/SKILL.md`             |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/zod/SKILL.md`                         |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/react-router/SKILL.md`                |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/redux/SKILL.md`                       |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/accessibility/SKILL.md`               |  -   |  -   |  -   |  r  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/performance/SKILL.md`                 |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/business-analysis/SKILL.md`           |  r   |  -   |  -   |  -  |  -   | R  |   -   | r  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/code-review/SKILL.md`                 |  -   |  -   |  -   |  -  |  -   | -  |   -   | -  |  R  |  -   |  -  |  -  |  -  |
| `.ai/skills/dependency-maintenance/SKILL.md`      |  r   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/docker/SKILL.md`                      |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/typescript/SKILL.md`                  |  -   |  -   |  -   |  -  |  -   | -  |   R   | -  |  -  |  -   |  r  |  -  |  -  |
| `.ai/skills/brainstorming/SKILL.md`               |  r   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/using-superpowers/SKILL.md`           |  R   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/dispatching-parallel-agents/SKILL.md` |  r   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/skills/systematic-debugging/SKILL.md`        |  -   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |

### 5.7 Workflows Files (8 files)

| .ai file                                     | Orch | Plan | Arch | Des | Migr | BA | Coder | DW | Rev | Test | Val | Aud | Rem |
|----------------------------------------------|:----:|:----:|:----:|:---:|:----:|:--:|:-----:|:--:|:---:|:----:|:---:|:---:|:---:|
| `.ai/workflows/test-workflow.md`             |  -   |  -   |  -   |  -  |  -   | -  |   R   | -  |  -  |  R   |  -  |  -  |  -  |
| `.ai/workflows/add-component-workflow.md`    |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/workflows/add-module-workflow.md`       |  -   |  r   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/workflows/add-form-workflow.md`         |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/workflows/firebase-service-workflow.md` |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/workflows/development-workflow.md`      |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/workflows/lint-workflow.md`             |  -   |  -   |  -   |  -  |  -   | -  |   -   | -  |  -  |  -   |  -  |  -  |  -  |
| `.ai/workflows/build-workflow.md`            |  -   |  -   |  -   |  -  |  -   | -  |   r   | -  |  -  |  -   |  -  |  -  |  -  |

---

## 6. Reverse Map: .ai File → Which Agents Use It

### Orchestration

| .ai file                                 | Pre-Read (R) by | Routing matrix (r) by |
|------------------------------------------|-----------------|-----------------------|
| `.ai/orchestration/context-routing.md`   | Orchestrator    | —                     |
| `.ai/orchestration/handoff-contracts.md` | Orchestrator    | —                     |
| `.ai/orchestration/execution-flow.md`    | Orchestrator    | —                     |
| `.ai/orchestration/escalation-rules.md`  | Orchestrator    | —                     |
| `.ai/orchestration/agent-governance.md`  | Orchestrator    | —                     |
| `.ai/orchestration/governance.md`        | —               | —                     |

### Memory

| .ai file                                | Pre-Read (R) by | Routing matrix (r) by        |
|-----------------------------------------|-----------------|------------------------------|
| `.ai/memory/repository-intelligence.md` | Orchestrator, Auditor | Coder                 |
| `.ai/memory/module-map.md`              | —               | —                            |
| `.ai/memory/dependency-map.md`          | —               | —                            |
| `.ai/memory/architectural-decisions.md` | —               | —                            |
| `.ai/memory/lessons-learned.md`         | Auditor         | Coder, Docs-Writer, Reviewer, Remediation-Engineer |

### Architecture

| .ai file                                         | Pre-Read (R) by            | Routing matrix (r) by                |
|--------------------------------------------------|----------------------------|--------------------------------------|
| `.ai/architecture/module-architecture.md`        | Planner, Architect         | Coder, Reviewer                      |
| `.ai/architecture/data-flow.md`                  | Architect, Migration-Agent | Coder, Reviewer                      |
| `.ai/architecture/route-hierarchy.md`            | Architect                  | Coder                                |
| `.ai/architecture/state-management.md`           | —                          | Architect, Coder                     |
| `.ai/architecture/permissions-matrix.md`         | Orchestrator, Auditor      | Migration-Agent, BA, Coder, Reviewer |
| `.ai/architecture/tanstack-query-integration.md` | Migration-Agent            | Architect, Coder                     |
| `.ai/architecture/firebase-integration.md`       | —                          | Architect, Migration-Agent, Coder    |
| `.ai/architecture/project-overview.md`           | —                          | Planner                              |
| `.ai/architecture/directory-structure.md`        | —                          | Planner                              |
| `.ai/architecture/functions-deployment.md`       | —                          | —                                    |

### Context

| .ai file                                | Pre-Read (R) by        | Routing matrix (r) by      |
|-----------------------------------------|------------------------|----------------------------|
| `.ai/context/component-architecture.md` | Orchestrator, Designer | Architect, Coder, Reviewer |
| `.ai/context/responsive-strategy.md`    | Orchestrator, Designer | Architect, Coder           |
| `.ai/context/design-tokens.md`          | Designer               | Architect, Coder           |
| `.ai/context/tech-stack.md`             | Planner                | BA, Coder                  |
| `.ai/context/known-issues.md`           | Planner                | —                          |
| `.ai/context/glossary.md`               | BA                     | —                          |
| `.ai/context/key-patterns.md`           | BA                     | —                          |
| `.ai/context/testing-strategy.md`       | Tester                 | —                          |
| `.ai/context/decisions.md`              | Auditor        | Remediation-Engineer              |

### Rules

| .ai file                        | Pre-Read (R) by                          | Routing matrix (r) by                        |
|---------------------------------|------------------------------------------|----------------------------------------------|
| `.ai/rules/coding-rules.md`     | Orchestrator, Coder, Auditor, Remediation-Engineer | Reviewer                          |
| `.ai/rules/module-rules.md`     | Orchestrator, Architect, Auditor, Remediation-Engineer | Reviewer                     |
| `.ai/rules/styling-rules.md`    | Designer, Coder, Remediation-Engineer | Reviewer                            |
| `.ai/rules/typescript-rules.md` | Coder, Remediation-Engineer     | Reviewer                                     |
| `.ai/rules/react-rules.md`      | Coder, Remediation-Engineer     | Reviewer                                     |
| `.ai/rules/state-rules.md`      | Architect, Migration-Agent, Remediation-Engineer | Coder, Reviewer              |
| `.ai/rules/routing-rules.md`    | Architect, Remediation-Engineer | Coder                                        |
| `.ai/rules/firebase-rules.md`   | Remediation-Engineer            | Coder                                        |
| `.ai/rules/testing-rules.md`    | Coder, Tester, Remediation-Engineer | Reviewer                                |
| `.ai/rules/design-patterns.md`  | Orchestrator, Architect, Coder, Reviewer, Remediation-Engineer | Routing Matrix (module, component, baseline) |

### Skills

| .ai file                                     | Pre-Read (R) by         | Routing matrix (r) by                  |
|----------------------------------------------|-------------------------|----------------------------------------|
| `.ai/skills/architecture/SKILL.md`           | —                       | Architect, Coder                       |
| `.ai/skills/ui/SKILL.md`                     | Designer                | Coder                                  |
| `.ai/skills/firebase/SKILL.md`               | Migration-Agent         | Coder                                  |
| `.ai/skills/tanstack-query/SKILL.md`         | Migration-Agent         | Coder                                  |
| `.ai/skills/testing/SKILL.md`                | Coder, Reviewer, Tester, Remediation-Engineer | —                                      |
| `.ai/skills/react/SKILL.md`                  | —                       | Coder                                  |
| `.ai/skills/react-hook-form/SKILL.md`        | —                       | Coder                                  |
| `.ai/skills/zod/SKILL.md`                    | —                       | Coder                                  |
| `.ai/skills/react-router/SKILL.md`           | —                       | Coder                                  |
| `.ai/skills/redux/SKILL.md`                  | —                       | Coder                                  |
| `.ai/skills/accessibility/SKILL.md`          | —                       | Designer, Coder                        |
| `.ai/skills/performance/SKILL.md`            | —                       | Coder                                  |
| `.ai/skills/business-analysis/SKILL.md`      | BA                      | Orchestrator, Docs-Writer              |
| `.ai/skills/code-review/SKILL.md`            | Reviewer                | —                                      |
| `.ai/skills/dependency-maintenance/SKILL.md` | —                       | Orchestrator                           |
| `.ai/skills/docker/SKILL.md`                 | —                       | Coder                                  |
| `.ai/skills/typescript/SKILL.md`             | Coder                   | Routing Matrix (component/page, forms) |
| `.ai/skills/systematic-debugging/SKILL.md`   | —                       | —                                      |

### Workflows

| .ai file                                     | Pre-Read (R) by | Routing matrix (r) by |
|----------------------------------------------|-----------------|-----------------------|
| `.ai/workflows/test-workflow.md`             | Coder, Tester   | —                     |
| `.ai/workflows/add-component-workflow.md`    | —               | Coder                 |
| `.ai/workflows/add-module-workflow.md`       | —               | Planner, Coder        |
| `.ai/workflows/add-form-workflow.md`         | —               | Coder                 |
| `.ai/workflows/firebase-service-workflow.md` | —               | Coder                 |
| `.ai/workflows/development-workflow.md`      | —               | Coder                 |
| `.ai/workflows/lint-workflow.md`             | —               | —                     |
| `.ai/workflows/build-workflow.md`            | —               | Coder                 |

---

## 7. ORPHAN / UNUSED Analysis

> ✅ Both `.ai/skills/typescript/SKILL.md` and `.ai/rules/design-patterns.md` have been connected as of the latest
> update — they now appear in Pre-Read sections and/or the routing matrix.
>
> ⚠️ `.ai/architecture/functions-deployment.md` is **orphaned** — no agent Pre-Read, routing-matrix row, or skill
> loader references it (verified: zero matches for `functions-deployment` across `.ai/` and `docs/`).

### Files that exist but are NOT referenced by any agent or routing matrix

| File                                       | Status                                                              |
|--------------------------------------------|---------------------------------------------------------------------|
| `.ai/architecture/functions-deployment.md` | **ORPHAN** — Cloud Functions deployment plan; no agent or matrix row reads it. Candidates: wire into routing matrix row 7 (Firebase auth/services) or fold into `firebase-integration.md`. |

### Files that exist but are conditionally referenced only

| File                       | Path             | Status                                                                                                                                                                        |
|----------------------------|------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `.ai/context/decisions.md` | Decision history | **NOT ORPHAN** — listed in "Files Not Routed by Default" in `context-routing.md`. Referenced as available on demand but never auto-included. Optional "add when needed" file. |

### External skills (loaded via skill tool, not in `.ai/skills/`)

| Skill                  | Location                                    | Purpose                                                                | Trigger condition                    |
|------------------------|---------------------------------------------|------------------------------------------------------------------------|--------------------------------------|
| `brainstorming`        | `.ai/skills/brainstorming/SKILL.md`         | Idea generation, structured brainstorming                              | On-demand via skill tool             |
| `systematic-debugging` | `.ai/skills/systematic-debugging/SKILL.md`  | Debug methodology, root-cause tracing, defense-in-depth                | On-demand via skill tool             |
| `find-skills`          | `~/.agents/skills/find-skills/SKILL.md`     | Discover and install agent skills when user asks "how do I do X"       | On-demand via skill tool             |
| `frontend-design`      | `~/.agents/skills/frontend-design/SKILL.md` | Distinctive visual design guidance for new UI or reshaping existing UI | UI/component/page/dialog/layout work |

> **Note**: `brainstorming` and `systematic-debugging` live in `.ai/skills/` (project-local). `find-skills` and
`frontend-design` live in `~/.agents/skills/` (system-level). All four are loaded via the `skill()` tool by name.
> Neither appears in any agent's Pre-Read or routing matrix — they are on-demand only, triggered by the orchestrator
> when
> the user's request matches their purpose.

### Files with note-worthy status

| File                                          | Path                   | Status                                                                                                                                                                                      |
|-----------------------------------------------|------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `.ai/orchestration/governance.md`             | Governance stub        | **REDIRECT STUB** — contains 5 lines redirecting to `agent-governance.md`. Exists for backward compatibility with workflows that reference `governance.md` directly. Not read by any agent. |
| `.ai/memory/module-map.md`                    | Module ownership map   | **NOT ORPHAN** — listed in "Files Not Routed by Default" in `context-routing.md`. Available on demand for long/ambiguous requests.                                                          |
| `.ai/memory/dependency-map.md`                | Dependency tracking    | **NOT ORPHAN** — listed in "Files Not Routed by Default" in `context-routing.md`. Also mentioned individually in the routing matrix for Dependency/package changes (row 13).                |
| `.ai/memory/architectural-decisions.md`       | ADR memory             | **NOT ORPHAN** — listed in "Files Not Routed by Default" in `context-routing.md`. Available on demand when prior ADRs may constrain a solution.                                             |
| `.ai/workflows/lint-workflow.md`              | Lint process           | **SINGLE-USE** — referenced only in routing matrix row 15 (Build/lint tooling) alongside `build-workflow.md` and `known-issues.md`. Not in any agent's Pre-Read section.                    |
| `.ai/architecture/project-overview.md`        | Broad product overview | **NOT ORPHAN** — listed in "Files Not Routed by Default" and in the routing matrix's role-based context for Planner.                                                                        |
| `.ai/architecture/directory-structure.md`     | File placement guide   | **NOT ORPHAN** — listed in "Files Not Routed by Default" and in routing matrix row 1 (New module/module restructure).                                                                       |
| `.ai/skills/brainstorming/` (4 files)         | Idea generation        | **NOT ORPHAN** — loaded via skill tool by name. Available on demand for brainstorming tasks. Not in any agent's Pre-Read or routing matrix.                                                 |
| `.ai/skills/systematic-debugging/` (11 files) | Debug methodology      | **NOT ORPHAN** — loaded via skill tool by name. Available on demand for debugging tasks. Not in any agent's Pre-Read or routing matrix.                                                     |

### Summary counts

| Category                                            | Count | Files                                                                                                                                                                                                                                                                               |
|-----------------------------------------------------|:-----:|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Fully orphaned** (no agent reads them)            |   1   | `.ai/architecture/functions-deployment.md`                                                                                                                                                                                                                                         |
| **Redirect stub** (not read, exists for compat)     |   1   | `.ai/orchestration/governance.md`                                                                                                                                                                                                                                                   |
| **Conditional/on-demand only**                      |   8   | `.ai/context/decisions.md`, `.ai/memory/module-map.md`, `.ai/memory/dependency-map.md`, `.ai/memory/architectural-decisions.md`, `.ai/architecture/project-overview.md`, `.ai/architecture/directory-structure.md`, `.ai/skills/brainstorming/`, `.ai/skills/systematic-debugging/` |
| **Single-use** (referenced in one routing row only) |   1   | `.ai/workflows/lint-workflow.md`                                                                                                                                                                                                                                                    |
| **External skills** (loaded via skill tool)         |   4   | `brainstorming`, `systematic-debugging`, `find-skills`, `frontend-design` — not in `.ai/` directory, loaded by name via `skill()` tool                                                                                                                                              |
| **Total .ai/ files examined**                       |  85   | All files under `.ai/`                                                                                                                                                                                                                                                              |
| **Total referenced** (R or r by any agent)          |  84   | 85 on disk, 84 referenced — 1 orphan (`.ai/architecture/functions-deployment.md`).                                                                                                                                                                                                  |

### Non-.ai files check

| File                                      | Status                                             |
|-------------------------------------------|----------------------------------------------------|
| All 13 agent files in `.opencode/agents/` | **In use** — orchestrator delegates to all of them |
| `opencode.json`                           | **In use** — sets orchestrator as default_agent    |
| `.opencode/package.json`                  | **In use** — references `@opencode-ai/plugin`      |

---

## 8. Visual Summary Diagram

The diagram below shows the complete flow of knowledge between `.opencode/` agents and `.ai/` knowledge files.
Connected .ai/ files to .opencode/agents are mapped, 84/85, ~99% of the files are referenced (1 orphan).

```
  ┌─────────────────────────────────────────────────────────────────────────┐
  │                     TABLE TUNE — AI ECOSYSTEM MAP                       │
  │                                                                         │
  │   USER REQUEST                                                          │
  │       │                                                                 │
  │       ▼                                                                 │
  │  ┌──────────┐                                                           │
  │  │ opencode │  (config: orchestrator as default_agent)                  │
  │  │  .json   │                                                           │
  │  └──────────┘                                                           │
  │       │                                                                 │
  └───────┼─────────────────────────────────────────────────────────────────┘
          │
  ┌───────┴─────────────────────────────────────────────────────────────────┐
  │                      .opencode/agents/                                  │
  │                                                                         │
  │  orchestrator.md                                                        │
  │    ├──reads──► .ai/memory/                                              │
  │    │           ├── repository-intelligence.md                           │
  │    │           └── (module-map.md | dependency-map.md |                 │
  │    │                architectural-decisions.md — on demand)             │
  │    │                                                                    │
  │    ├──reads──► .ai/rules/                                               │
  │    │           ├── coding-rules.md                                      │
  │    │           └── module-rules.md                                      │
  │    │                                                                    │
  │    ├──reads──► .ai/orchestration/                                       │
  │    │           ├── execution-flow.md                                    │
  │    │           ├── handoff-contracts.md                                 │
  │    │           ├── escalation-rules.md                                  │
  │    │           ├── agent-governance.md                                  │
  │    │           └── context-routing.md                                   │
  │    │                                                                    │
  │    ├──reads──► .ai/architecture/permissions-matrix.md                   │
  │    │                                                                    │
  │    ├──reads──► .ai/context/                                             │
  │    │           ├── component-architecture.md                            │
  │    │           └── responsive-strategy.md                               │
  │    │                                                                    │
  │    ├──reads──► .ai/skills/ (conditional)                                │
  │    │           ├── dependency-maintenance/SKILL.md                      │
  │    │           ├── business-analysis/SKILL.md                           │
  │    │           └── (also triggers frontend-design via skill tool)       │
  │    │                                                                    │
  │    ├──reads──► ~/.agents/skills/ (conditional, via skill tool)          │
  │    │           ├── frontend-design/SKILL.md (UI/comp./page/dialog)      │
  │    │           └── find-skills/SKILL.md (user asks "how do I do X")    │
  │    │                                                                    │
  │    ├──► planner.md ──reads──► .ai/architecture/module-architecture.md   │
  │    │   │                    .ai/context/tech-stack.md                   │
  │    │   │                    .ai/context/known-issues.md                 │
  │    │   │                    .ai/workflows/add-module-workflow.md        │
  │    │   │                    (relevant .ai/skills/)                      │
  │    │   │                                                                │
  │    │   └──► architect.md ──reads──► .ai/architecture/                   │
  │    │       │                    ├── module-architecture.md              │
  │    │       │                    ├── data-flow.md                        │
  │    │       │                    └── route-hierarchy.md                  │
  │    │       │                    .ai/rules/                              │
  │    │       │                    ├── module-rules.md                     │
  │    │       │                    ├── state-rules.md                      │
  │    │       │                    ├── routing-rules.md                    │
  │    │       │                    └── design-patterns.md                  │
  │    │       │                                                            │
  │    │       ├──► designer.md ──reads──► .ai/context/                     │
  │    │       │   │                    ├── component-architecture.md       │
  │    │       │   │                    ├── responsive-strategy.md          │
  │    │       │   │                    └── design-tokens.md                │
  │    │       │   │                    .ai/skills/ui/SKILL.md              │
  │    │       │   │                    .ai/rules/styling-rules.md          │
  │    │       │   │                    (optional: .ai/skills/accessibility)│
  │    │       │   │                                                        │
  │    │       │   └──► coder.md ────reads──► .ai/rules/ (all applicable)   │
  │    │       │       │                    .ai/skills/ (relevant)          │
  │    │       │       │                    .ai/workflows/ (relevant)       │
  │    │       │       │                    .ai/skills/testing/SKILL.md     │
  │    │       │       │                    .ai/rules/testing-rules.md      │
  │    │       │       │                    .ai/skills/typescript/SKILL.md  │
  │    │       │       │                    .ai/workflows/test-workflow.md  │
  │    │       │       │                   ┌► reviewer.md ──reads──►        │
  │    │       │       │                   │  .ai/skills/code-review/SKILL  │
  │    │       │       │                   │  .ai/skills/testing/SKILL.md   │
  │    │       │       │                   │  (relevant .ai/rules/)         │
  │    │       │       │                   │  (relevant .ai/architecture/)  │
  │    │       │       │                   │                                │
  │    │       │       │                   └► tester.md ──reads──►          │
  │    │       │       │                      .ai/context/testing-strategy  │
  │    │       │       │                      .ai/skills/testing/SKILL.md   │
  │    │       │       │                      .ai/rules/testing-rules.md    │
  │    │       │       │                      .ai/workflows/test-workflow   │
  │    │       │       │                                                    │
  │    │       │       └──► docs-writer.md ──reads──► .ai/skills/           │
  │    │       │                              business-analysis/SKILL.md    │
  │    │       │                              (and relevant docs/ files)    │
  │    │       │                                                            │
  │    │       └──► migration-agent.md ─reads──► .ai/architecture/          │
  │    │                                   ├── tanstack-query-integration   │
  │    │                                   └── data-flow.md                 │
  │    │                                   .ai/skills/                      │
  │    │                                   ├── firebase/SKILL.md            │
  │    │                                   └── tanstack-query/SKILL.md      │
  │    │                                   .ai/rules/state-rules.md         │
  │    │                                                                    │
  │    └──► business-analyst.md ─reads──► .ai/skills/business-analysis      │
  │                                      .ai/context/glossary.md            │
  │                                      .ai/context/key-patterns.md        │
  │                                                                         │
  └─────────────────────────────────────────────────────────────────────────┘

  LEGEND:
  ──reads──► = agent reads this file in its Pre-Read section
  ──┬──      = conditional branch (agent only runs for certain change types)
  (on demand)= file is in "Files Not Routed by Default" — added only when needed
```

### Key Takeaways

1. **The orchestrator is the hub** — it's the only agent that reads orchestration files, and it controls which files
   downstream agents receive via the routing matrix.
2. **Coder is the most connected agent** — reads 4+ rules files directly, plus conditional access to nearly every skill
   and workflow. This is by design: the coder needs the most context to implement correctly.
3. **The routing matrix is the intelligence layer** — it maps 19 change types to exact file lists, ensuring agents get
   minimal relevant context without drowning in noise.
4. **All files are now connected — except one** — both formerly orphaned files (`.ai/skills/typescript/SKILL.md` and
   `.ai/rules/design-patterns.md`) have been wired into agent Pre-Read sections and/or the routing matrix. The remaining
   orphan is `.ai/architecture/functions-deployment.md`, which no agent or routing row references. The ecosystem is
   84/85 (~99%) connected.
5. **Backward compatibility has a cost** — `.ai/orchestration/governance.md` exists solely as a redirect stub so old
   workflow references don't break.
6. **External skills expand the ecosystem** — `find-skills` and `frontend-design` live at the system level (
   `~/.agents/skills/`) but are documented here so the orchestrator knows when to trigger them. `frontend-design` is
   loaded via `skill()` tool for UI/component/page/dialog/layout work.
7. **Validators need the least .ai context** — they work from the outputs of prior stages (plans, contracts, diffs, test
   results) and only consult `.ai/` files when validating specific business rules.

---

*Generated from the live project structure. Last updated: 2026-08-09.*
