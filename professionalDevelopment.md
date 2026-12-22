# Independent Professional Development (TableTune)

> **What this document is.** This review covers work I did on TableTune, an independent personal project I build outside my regular employment. It is self-directed professional development: continuous learning, independent initiative, and deliberate experimentation with advanced AI-assisted engineering. Any relevance to the organization is transferable knowledge and future potential.
>
> **Evidence discipline.** Every claim below is traceable to a repository file, artifact, or commit; I do not invent metrics, dates, or model usage. The full verification method and command-level evidence live in the [technical evidence appendix](technicalEvidence.md).

---

## 1. Executive Summary

Over roughly eight months (late April 2026 to the end of November 2026) I used TableTune — a multi-tenant venue reservation and operations application built on React 19, TypeScript (strict), Vite 8, MUI 9, Redux Toolkit, TanStack Query 5, and Firebase 12 — as a deliberate environment for professional growth. The repository records that arc: approximately 334 of its 384 commits fall inside that window, including the 2026-04-30 commit that introduced `AGENTS.md` and began the structured-engineering phase.

My most significant development is not a single feature. It is the shift from ad-hoc AI-assisted coding to designing the system that governs AI-assisted engineering: a 13-agent orchestration pipeline with explicit stage gates, a 97-file AI knowledge base, context-routing rules, 23 reusable skills, and a mandatory documentation-synchronization gate. Alongside that I did substantive architecture and security work: a multi-tenant Firestore model, a bitmask RBAC refactor, hardened security rules with emulator-verified test suites, and a 102-file codebase documentation hub.

## 2. Independent Professional Development: The Last 8 Months

The last 8 months framing is grounded, not asserted. The 2026-04-30 commit `TABLETUNE-4: Add AGENTS.md file…` is a clear anchor for the structured-engineering phase, and from that date to the latest commit on 2026-11-29 the repository records approximately 334 of its 384 commits so I describe this as an eight-month of AI-structured engineering.

What makes this independent development rather than routine project work is intent. I was not asked to build an agent pipeline, knowledge base, or governance model. I chose to treat a real domain — multi-tenant authorization, operational workflows, and a large frontend surface — as a laboratory for learning to engineer *with* AI systematically, reading unfamiliar tooling, hitting real constraints, and iterating on the process itself basically exploring the capabilities of AI.

## 3. Evolution of My AI Engineering Capabilities

My progression has five recognizable stages, each visible in the repository:

1. **Ad-hoc assistance.** Early work was conventional feature delivery with AI help; value was local and process improvised.
2. **Repo-aware instructions.** I began codifying project constraints in `AGENTS.md` and `.ai/` rules so humans and agents received consistent guidance.
3. **Specialized roles.** I split work into planner, architect, coder, reviewer, tester, auditor, and related roles, then made the [orchestrator](.opencode/agents/orchestrator.md) the default entry point (`default_agent: orchestrator` in [`opencode.json`](opencode.json)).
4. **Context engineering.** I externalized project knowledge into a 97-file knowledge base and a change-type [context-routing matrix](docs/archive/ai-system/orchestration/context-routing.md), so each stage receives the smallest useful context packet instead of the entire repository.
5. **Quality-gated delivery.** I turned review, testing, security auditing, and documentation sync into blocking gates, with a mandatory diff-driven [docs-sync skill](.ai/skills/syncing-docs-to-diff/SKILL.md) that cannot be deferred.

## 4. Key Technical Achievements

| Achievement | Supporting evidence | Demonstrated competency |
|---|---|---|
| Agentic orchestration system — 13 agents, explicit pipeline and gates | [Orchestrator](.opencode/agents/orchestrator.md), [execution flow](docs/archive/ai-system/orchestration/execution-flow.md), [AI ecosystem map](docs/archive/ai-ecosystem.md), commit [`7d2e7c1`](https://github.com/strayder90/tabletune/commit/7d2e7c16feb4440bc987c76f756cb4395c27a96b) — **Implemented and verified (config/docs)**; per-task runtime usage is not instrumented | AI systems design, technical governance, separation of concerns |
| Security hardening + emulator-verified tests | [Security audit](docs/security/security-audit.md), [fix plan](docs/security/fix-plan.md), [users rules test](scripts/rules-tests/users-rules.test.mjs), commits [`90d5ac5`](https://github.com/strayder90/tabletune/commit/90d5ac5df6f33323a448edca1518ed0eee9d3925), [`46c4d5d`](https://github.com/strayder90/tabletune/commit/46c4d5dc157711b28a9a464a98eb6e49258ca213) — **Implemented and emulator-verified; production deploy pending** | Threat modelling, security boundaries, verification-first engineering |
| RBAC bitmask refactor and enforcement | [phase-2 summary](docs/phase-2-rbac-summary.md), [permissions matrix](.ai/architecture/permissions-matrix.md) — **Implemented and verified in code**; deploy pairs with a data migration | Data modelling, authorization design, phased migration |
| Context and knowledge engineering | [`.ai/` index](.ai/README.md), [graphify guide](docs/graphify.md), [`CONTEXT7_LIBRARY.md`](CONTEXT7_LIBRARY.md) — **Implemented and verified (artifacts)**; some MCP runtime usage **Configured but runtime usage unverified** | Context management, retrieval design, reusable patterns |
| Documentation-sync governance | [Docs-sync skill](.ai/skills/syncing-docs-to-diff/SKILL.md), [drift script](scripts/docs-drift.mjs)— **Implemented and verified (policy)** | Process design, documentation discipline, change control |
| Test infrastructure: 231 source test files, 7 script tests, 4 rules suites | [`vitest.config.ts`](vitest.config.ts), [`package.json`](package.json) scripts, suites under `src/**/__tests__/`, [rules tests](scripts/rules-tests/users-rules.test.mjs) — **Implemented but not independently verified in this session** | Quality assurance, regression safety, executable verification |
| Product delivery — analytics, settings, reservations | [routes](src/modules/routes.tsx), [analytics docs](docs/pages/analytics-reports.md) — **Implemented and verified (artifacts/commits)**; runtime QA not re-run | Product engineering, UI/UX consistency, feature delivery |

## 5. Engineering Competencies Developed

**Software architecture and system design.** I designed and documented a multi-tenant data model, module boundaries, route guards, and the separation of client state (Redux) from server state (TanStack Query). The [architecture overview](docs/architecture/overview.md) and [permissions matrix](.ai/architecture/permissions-matrix.md) reflect decisions I made, not inherited defaults.

**Technical governance.** I turned constraints into enforced mechanisms: module-boundary rules, "no Firebase SDK in components", hierarchical query keys, and a required orchestration route. Governance here means the system resists the wrong change, not that a document asks.

**Context management.** The hardest recurring problem in AI-assisted engineering is context. I addressed it structurally — externalized knowledge, a routing matrix, graph and semantic tooling, and a library-documentation map — rather than by writing longer prompts.

**Engineering quality and security.** I built review, audit, test, and validation stages, plus emulator-based security tests and a docs-sync gate. I treat "verified" as evidence-backed, distinct from "written" and "deployed".

**Agentic AI understanding.** I now understand multi-agent systems as distributed systems with handoffs, permissions, failure modes, and observability needs — not as a chat interface. designing agent roles, permissions, handoffs, and gates instead of unstructured prompting.
