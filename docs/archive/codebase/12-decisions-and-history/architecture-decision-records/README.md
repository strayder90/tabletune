# Architecture Decision Records Index

## Purpose
Answers which architecture decision records exist and where they are stored. Audience: readers tracing why a design choice was made.

## Overview
Decision records are maintained in the agent knowledge base, not as per-ADR files under `docs/codebase/`. This index lists the existing records by identifier and title and links to their canonical sources. No new ADRs are invented here.

| ID | Decision |
|---|---|
| ADR-001 | AuthStateBootstrap outside PersistGate |
| ADR-002 | Manual Zod validation (no zodResolver) |
| ADR-003 | Thunks in a separate file from the slice |
| ADR-004 | Module-level `__tests__/` directories |
| ADR-005 | Persisted auth plus Firebase listener |
| ADR-006 | TanStack Query for Firestore |
| ADR-007 | Manual organization onboarding |
| ADR-008 | Events as a Firestore collection |
| ADR-009 | Cross-event table status isolation via reservation-derived status (revised) |
| ADR-010 | Separate activity log and operations feed |
| ADR-011 | Reservation `eventId` as a single field |
| ADR-012 | Guest profile auto-dedup by phone |
| ADR-013 | Event status values |
| ADR-014 | react-konva for the floor plan editor |
| ADR-015 | Floor map persistence model |
| ADR-016 | Opaque neutral fill for placed canvas shapes |
| ADR-017 | Relative zoom display |
| ADR-018 | Table documents as pure structural objects |

## Architecture
The canonical record set is `.ai/context/decisions.md`, with a condensed view in `.ai/memory/architectural-decisions.md`. ADR-009 is a revision that supersedes its original wording; ADR-017 and ADR-018 describe the current floor-editor and table-model behavior.

## Implementation Details
Canonical sources and related history:

- [Full decision records](../../../../../.ai/context/decisions.md)
- [Architectural decisions summary](../../../../../.ai/memory/architectural-decisions.md)
- [Security and permissions refactor record](../../../security/2026-09-21-roles-permissions-bitmask-refactor.md)
- [Phase 2 RBAC summary](../../../../phase-2-rbac-summary.md)

## Source Code References
Index-only document; decision records are stored outside `docs/codebase/`.

- [Full decision records](../../../../../.ai/context/decisions.md)
- [Architectural decisions summary](../../../../../.ai/memory/architectural-decisions.md)
- [Implementation history](../implementation-history.md)

## Dependencies and Relationships
This index belongs to section 12 and links to [technical debt](../technical-debt.md), [known issues](../known-issues.md), [deprecated functionality](../deprecated-functionality.md), and [implementation history](../implementation-history.md). It is listed in the [codebase README](../../../../codebase/README.md).

## Important Considerations
- Do not create per-ADR files; the records above live in `.ai/context/decisions.md`.
- ADR-010 introduced the operations feed concept, but the `operations_feed` collection has indexes only and no implemented code (Planned).
- ADR-002 records manual validation; verify per-form resolver usage against source before generalizing.

## Related Documentation
- [Codebase README](../../../../codebase/README.md)
- [Project index](../../../../index.md)
- [Security audit](../../../../security/security-audit.md) — multi-tenancy and Firestore rules audit.

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Index of the existing 18 decision records and their sources.
> **Verified against:** `.ai/context/decisions.md`, `src/modules/floorEditor/utils/tableUtils.ts` (`deriveTableStatusMap`)
> **Not covered / gaps:** No per-ADR files exist in docs/codebase; records are linked, not copied.
