---
name: syncing-docs-to-diff
description: Use when any codebase change occurs — feature, bugfix, refactor, config/infra, Firestore schema, rules or index, dependency upgrade, or behavior-altering test change — before reporting implementation complete, merging, opening a PR, or final validation; also use for stale docs, docs drift, and docs/codebase sync.
---

# Syncing Docs To Diff

Keep documentation in lockstep with the actual diff. This is a blocking gate, not a suggestion.

## MANDATORY POST-IMPLEMENTATION GATE

All agents MUST NOT report implementation complete, MUST NOT merge/open PR/finish branch, MUST NOT pass final validation until this skill has run and the sync report verdict is `CLEARED`. This applies to EVERY codebase change — including trivial, docs-only-looking, config/infra, and behavior-altering test changes. No deferral to a follow-up ticket; documentation updates belong in the same task. A missing or `BLOCKED` report stops the pipeline.

## Inputs

- `git status --short`
- `git diff` (unstaged) and `git diff --cached` (staged)
- untracked files and the full changed-file list
- task context and acceptance criteria
- relevant docs and the changed source files

## Procedure

1. **Discover** changed code/config/infra/test files from status + diffs + untracked list.
2. **Classify** each change: frontend/routing/state/form/error; backend/service/Firestore; data model/index/migration; auth/RBAC/security rules; feature behavior; infra/deploy/CI; dependency/tooling; testing.
3. **Map** each change to affected docs using [docs/codebase/README.md](../../../docs/codebase/README.md), [docs/codebase/DOCUMENTATION-MAINTENANCE.md](../../../docs/codebase/DOCUMENTATION-MAINTENANCE.md), the section ownership map, `docs/index.md`, `docs/docs-summary.md`, and canonical docs (`docs/pages/`, `docs/architecture/`, `docs/security/`, data model docs, `docs/stack/`, `docs/guides/`, testing and deployment docs).
4. **Verify against source** — open the source; never invent behavior. Preserve `Implemented/Partial/Planned/Deprecated/UNKNOWN` status labels.
5. **Update ONLY affected docs** — avoid duplication, prefer links, keep source paths/symbols accurate, update Mermaid diagrams when architecture/flow changes, bump status/verification dates, and record discrepancies when source conflicts with legacy docs.
6. **Run checks** — internal link/path/anchor sweep; Mermaid structural check; source-path existence check; secret scan (key names only, never values); `npm run docs:drift`; confirm the sync step changed no source files (source lint/test only if the repo gate requires it).
7. **Emit the sync report** (format below).

## Decision Table

| Change type | Owning docs (update / verify) |
|---|---|
| Product overview, route table, module map | `docs/index.md`, `docs/docs-summary.md` |
| Architecture, data flow, module boundaries | `docs/codebase/` hubs + child docs, `docs/architecture/` |
| Feature behavior, page/business rules | `docs/pages/`, owning `docs/codebase/07-features/*` |
| Frontend/routing/state/form/error | `docs/codebase/03-frontend/*`, owning `docs/pages/` |
| Backend/service/API | `docs/codebase/04-backend/*`, `docs/codebase/08-api-and-integrations/*` |
| Data model/index/migration | `docs/codebase/05-data-model/*`, `docs/architecture/firestore-data-model.md` |
| Auth/RBAC/security rules | `docs/security/`, `docs/codebase/06-auth-and-security/*` |
| Stack/tooling/dependency | `docs/stack/`, `docs/codebase/02-infrastructure/*`, `docs/codebase/11-development-guidelines/*` |
| Guides/setup/how-to | `docs/guides/` |
| Testing | Testing docs (`docs/pages/testing.md`, `docs/codebase/09-testing/*`) |
| Deploy/CI/infra | Deployment docs (`docs/pages/deployment.md`, `docs/codebase/10-deployment-and-operations/*`) |
| No doc impact | State explicit evidence/reason (what diff was checked and why no doc owns it) — never a silent skip |

## Conflict Rules

- Authority: repository source > fact sheet > legacy `docs/` and `.ai/` notes.
- Record every discrepancy in the affected doc's status block/discrepancy register; never silently pick one.
- Docs never override source.
- Ambiguous/unverifiable → mark `UNKNOWN`/`NOT VERIFIED` and state exactly what was checked.
- Keep the least-complete status rule when a doc spans multiple capabilities.
- Link, never copy.

Any meaningful architectural, infrastructure, database, security, API or business-logic change must include corresponding documentation updates in the same development task.

## Rationalizations — STOP

| Excuse | Reality |
|---|---|
| "small change" | Size is not a criterion; the gate applies to every change. |
| "docs-only so no docs needed" | Docs-only changes still need cross-reference/consistency verification. |
| "just this once / 20-minute deadline" | Deadlines do not lift a blocking gate. |
| "we'll defer docs to a follow-up ticket" | Deferral is prohibited; docs ship in the same task. |
| "docs-writer will handle it later" | The gate is diff-driven and mandatory now; "later" is not `CLEARED`. |
| "only docs/index.md needs a touch" | The owning doc, not just the index, must be verified. |
| "docs are advisory" | Docs are part of the deliverable; drift blocks completion. |
| "no .ai/ docs affected" | Canonical docs must be checked, not silently scoped out. |
| "tests passed so docs are fine" | Green tests say nothing about doc accuracy. |
| "docs:drift is enough" | The checker covers numeric constants only, not links, diagrams, or behavior. |

## Red Flags — STOP

- Treating docs as conditional or self-judged.
- Skipping the gate for trivial, docs-only-looking, config/infra, or test changes.
- Deferring docs to a follow-up ticket.
- Assuming docs-writer or a future step covers it.
- Touching only `docs/index.md`.
- Declaring ".ai/ not affected" without checking canonical docs.
- Citing passing tests or `docs:drift` as proof docs are synced.
- Reporting completion without a `CLEARED` report.

## Quick Reference

- Diff: `git status --short`, `git diff`, `git diff --cached`
- Map/verify: `docs/codebase/README.md`, `docs/codebase/DOCUMENTATION-MAINTENANCE.md`
- Check: links/anchors, Mermaid, source paths, secret key names, `npm run docs:drift`, no-source-changed
- Verdict: `CLEARED` only with evidence for every line below.

## Sync Report (REQUIRED ARTIFACT)

```
Changed code files: <list>
Docs updated / checked:
  - <path> — CURRENT | STALE | MISSING | NOT_APPLICABLE — <reason>
Validation results:
  - links/anchors: <pass/fail + detail>
  - Mermaid: <pass/fail + detail>
  - source paths: <pass/fail + detail>
  - secrets: <pass/fail + detail>
  - docs:drift: <pass/fail + detail>
  - no-source-changed: <pass/fail + detail>
Remaining gaps / UNKNOWN / NOT VERIFIED: <list or none>
Verdict: CLEARED | BLOCKED
```

## Anti-Patterns

- Skipping because "docs-only" or "small change".
- Updating only `docs/index.md`.
- Copying code wholesale into docs.
- Duplicating the same fact across docs.
- Claiming tests passed when they were not run.

Related knowledge bases: [docs/codebase/README.md](../../../docs/codebase/README.md), [docs/codebase/DOCUMENTATION-MAINTENANCE.md](../../../docs/codebase/DOCUMENTATION-MAINTENANCE.md).
