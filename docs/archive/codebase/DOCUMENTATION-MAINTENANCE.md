# Documentation Maintenance

## Purpose

This page defines how `docs/codebase/` stays synchronized with Table Tune source. It is for developers and AI agents
adding or changing features, infrastructure, data, security rules, or business logic.

## Overview

Any meaningful architectural, infrastructure, database, security, API or business-logic change must include corresponding documentation updates in the same development task.

The set is a 102-file navigation tree: 13 section hubs, section child docs, and two registry READMEs. Source is
authoritative; this page supplies the procedures, not product facts.

## Architecture

[README](../../codebase/README.md) is the navigation hub; `01-architecture/diagrams/README.md` and
`12-decisions-and-history/architecture-decision-records/README.md` are registry indexes. Every other file follows the
nine-heading skeleton and ends with a four-line Documentation Status block. Link depth is fixed by file location.

## Implementation Details

### Change-type to affected-doc map

| Change                     | Docs to update under `docs/codebase/`                                                                                                   |
|----------------------------|--------------------------------------------------------------------------------------------------------------------------------------|
| New module                 | [Frontend overview](03-frontend/frontend-overview.md), [Module dependencies](01-architecture/module-dependencies.md), owning `07-features/*` doc |
| New route                  | [Frontend overview](03-frontend/frontend-overview.md), [Authentication flow](01-architecture/authentication-flow.md) if guards change, owning feature doc |
| New component              | Owning `07-features/*` or `03-frontend/*` doc; [Coding standards](11-development-guidelines/coding-standards.md) if it sets a UI pattern  |
| New hook                   | [Backend overview](../../codebase/04-backend/backend-overview.md), owning feature doc, [Data flow](01-architecture/data-flow.md) if flow changes       |
| New service                | [Backend overview](../../codebase/04-backend/backend-overview.md), [API overview](08-api-and-integrations/api-overview.md), owning feature doc         |
| New Firestore collection   | [Data model overview](../../codebase/05-data-model/data-model-overview.md), [Entity relationships](../../codebase/05-data-model/entity-relationships.md), rules docs in `06-auth-and-security/` |
| New field                  | [Data model overview](../../codebase/05-data-model/data-model-overview.md), [Entity relationships](../../codebase/05-data-model/entity-relationships.md), any feature doc that displays or writes it |
| Architecture change        | [System architecture](01-architecture/system-architecture.md), [Module dependencies](01-architecture/module-dependencies.md), [Data flow](01-architecture/data-flow.md), this README if the map changes |
| Security rule change       | [Security architecture](06-auth-and-security/security-architecture.md), [Authorization and RBAC](06-auth-and-security/authorization-and-rbac.md), [Multi-tenant isolation](06-auth-and-security/multi-tenant-isolation.md) |
| CI change                  | [CI/CD pipelines](../../codebase/02-infrastructure/ci-cd-pipelines.md), [Deployment overview](../../codebase/10-deployment-and-operations/deployment-overview.md)    |

### Procedures

#### New Firestore collection

1. Add the type in `src/types/firestore.ts`, a service in `src/services/`, a hook in `src/hooks/`, composite indexes in
   `.config/firebase/firestore.indexes.json`, and read/write rules in `.config/firebase/firestore.rules`.
2. Update the data model docs and [Entity relationships](../../codebase/05-data-model/entity-relationships.md) (diagram D6), the rules
   docs in section 06, and [Data flow](01-architecture/data-flow.md) if the flow changes.
3. Run `npm run docs:drift`. Do not present indexes-only collections such as `operations_feed` as implemented.

#### New field

1. Update the type, mappers, and any tenant-scoped rule logic in source.
2. Update the field list in the data model docs, the relationship doc if the field is a foreign key, and every feature doc
   that displays or writes the field.
3. Run `npm run docs:drift` to catch stale numeric or constant claims.

#### Architectural change

1. Update [System architecture](01-architecture/system-architecture.md) (D1); update
   [Module dependencies](01-architecture/module-dependencies.md) (D2) and [Data flow](01-architecture/data-flow.md)
   (D10) when boundaries or flows shift.
2. Update the affected section hub and this README if the documentation map, navigation, or reading order changes.
3. Set the status block of each touched file to the least complete status of any capability it presents as current.

#### New diagram

1. Add exactly one mermaid fence to the defining file, immediately under the exact heading from the registry.
2. Register the ID, heading, and defining file in `01-architecture/diagrams/README.md`.
3. Add the anchor link to the [README diagram index](../../codebase/README.md). Index READMEs contain no mermaid.
4. Keep to the registry rules: one fence per host file, quoted node labels, 6-12 nodes, no styling or directives.

### Status-label update rules

- `Implemented`: exists in source today with a real entry point and exported symbols.
- `Partial`: core path exists, but sub-behaviour, UI, wiring, or test layer is missing.
- `Deprecated`: present but superseded; name the replacement and link
  [Deprecated functionality](12-decisions-and-history/deprecated-functionality.md).
- `Planned`: no implementation; roadmap or vision only (Firebase Storage, Cloud Function scaffold, E2E framework,
  `operations_feed` viewer).
- `UNKNOWN`: no evidence after checking source; state what was checked. Never use as a default.
- The file-level status is the least complete status of any capability presented as current, ordered
  `UNKNOWN > Planned > Deprecated > Partial > Implemented`. Update the block in the same task as the change.

## Source Code References

### Source-reference verification

- Authority order: repository source > fact sheet > legacy `docs/` and `.ai/` notes. Record a conflict; never copy a
  stale claim into a current doc.
- Reference format: repo-relative path with extension, no leading `/` or `./`, plus the exported symbol where
  applicable. Use a line number only when verified. For docs, `.ai/`, scripts, and config paths, use backticks without a
  symbol.
- Tooling checked during verification: `scripts/docs-drift.mjs`, `package.json`,
  `.config/firebase/firestore.rules`, `.config/firebase/firestore.indexes.json`, `firebase.json`, and
  `.github/workflows/firebase-hosting-merge.yml`.
- Secrets are key names only: never values or value-like placeholders.

### Stale-doc detection

- Run `npm run docs:drift` after any change that alters a numeric constant; the checker exits 1 on drift.
- Cross-check documented counts against source: 13 modules, 14 services, 12 Firestore collections, 32 composite indexes.
- Treat any non-`Implemented` Documentation Status block as a scope limit, not a current capability.
- Reconcile against the [Documentation index](../../index.md) and [Documentation audit](../documentation-audit.md) before
  changing a long-standing claim.

## Dependencies and Relationships

### Relative link depth

| From                                                                                              | Section hub / root doc          | `docs/index.md` | `docs/pages/*` | `.ai/*`        | `AGENTS.md`       |
|---------------------------------------------------------------------------------------------------|---------------------------------|-----------------|----------------|----------------|-------------------|
| `docs/codebase/README.md`, `docs/codebase/DOCUMENTATION-MAINTENANCE.md`                           | `README.md`                     | `../index.md`   | `../pages/x.md` | `../../.ai/x`  | `../../AGENTS.md` |
| `docs/codebase/03-frontend/hooks.md`                                                              | `../README.md`                  | `../../index.md` | `../../pages/x.md` | `../../../.ai/x` | `../../../AGENTS.md` |
| `docs/codebase/01-architecture/diagrams/README.md`, `12-*/architecture-decision-records/README.md` | `../../README.md`               | `../../../index.md` | `../../../pages/x.md` | `../../../../.ai/x` | `../../../../AGENTS.md` |

### Duplicate avoidance

- Link, never copy: give one or two orientation sentences, then link to the existing table, diagram, or prose.
- Keep each fact in one owning file; all other docs link to that file.
- Register each diagram once; index READMEs never repeat mermaid fences.

## Important Considerations

### Root instruction file

Deliberate decision: do NOT create a root `CLAUDE.md`. [AGENTS.md](../../../AGENTS.md) is the authoritative root
instruction file; this note records the decision instead of adding a competing instruction file.

### Recorded conflicts

- `AGENTS.md` omits `RoleSeedBootstrap` from the provider hierarchy; source mounts it alongside `AuthStateBootstrap` in
  `src/main.tsx`. Source wins.
- Project instructions require >=90% coverage per new artifact while `vitest.config.ts` enforces an 85% global
  threshold. Flag the mismatch; do not silently treat either as resolved.

### Validation gates (docs-only task)

- 102 files under `docs/codebase/`.
- Exactly nine `##` headings plus the four-line status block in every file, with the status block last.
- All source paths exist; all relative links and anchors resolve.
- Exactly 10 mermaid fences across 10 distinct files.
- No `.env` values; key names only.
- `git diff` confined to `docs/codebase/`; the 64 existing docs remain sha256-unchanged.
- `npm run docs:drift` reports no new drift.
- Source-code test and coverage rules are WAIVED for this docs-only task: do not run `npm test`/coverage or create
  per-component tests. For code work, `npm run lint` and `npm run typecheck:prod` remain required before commits.

## Related Documentation

- [README](../../codebase/README.md) — navigation hub and quick technical reference.
- [Root instruction file](../../../AGENTS.md) — authoritative development rules.
- [Documentation index](../../index.md) — top-level documentation index.
- [Documentation audit](../documentation-audit.md) — latest docs-to-code reconciliation.

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Change-to-doc mapping, update procedures, link and status rules, and docs-only validation gates.
> **Verified against:** `scripts/docs-drift.mjs`
> **Not covered / gaps:** None.
