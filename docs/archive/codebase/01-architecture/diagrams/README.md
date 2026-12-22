# Architecture Diagrams Index

## Purpose
Answers where each of the ten codebase diagrams is defined. Audience: readers locating a diagram and its surrounding explanation.

## Overview
This index contains no diagrams. Each link points to the host document and the exact diagram anchor; the host owns the diagram and its explanation.

| ID | Diagram | Host |
|---|---|---|
| D1 | High Level System | [system-architecture.md](../system-architecture.md) |
| D2 | Module Relationships | [module-dependencies.md](../module-dependencies.md) |
| D3 | Auth Lifecycle | [authentication-flow.md](../authentication-flow.md) |
| D4 | Rbac | [authorization-and-rbac.md](../../06-auth-and-security/authorization-and-rbac.md) |
| D5 | Tenant Isolation | [multi-tenant-isolation.md](../../06-auth-and-security/multi-tenant-isolation.md) |
| D6 | Firestore Data Relationships | [entity-relationships.md](../../../../codebase/05-data-model/entity-relationships.md) |
| D7 | Reservation Lifecycle | [reservations.md](../../07-features/reservations.md) |
| D8 | Event Floor Map Relationships | [floor-editor.md](../../07-features/floor-editor.md) |
| D9 | Deployment Pipeline | [ci-cd-pipelines.md](../../../../codebase/02-infrastructure/ci-cd-pipelines.md) |
| D10 | Important App Data Flows | [data-flow.md](../data-flow.md) |

## Architecture
Diagram hosts are spread across architecture, infrastructure, security, data-model, and feature sections. Anchors correspond to the exact `### Diagram D…` headings in each host.

## Implementation Details
Direct anchors:

- [D1 High Level System](../system-architecture.md#diagram-d1-high-level-system)
- [D2 Module Relationships](../module-dependencies.md#diagram-d2-module-relationships)
- [D3 Auth Lifecycle](../authentication-flow.md#diagram-d3-auth-lifecycle)
- [D4 Rbac](../../06-auth-and-security/authorization-and-rbac.md#diagram-d4-rbac)
- [D5 Tenant Isolation](../../06-auth-and-security/multi-tenant-isolation.md#diagram-d5-tenant-isolation)
- [D6 Firestore Data Relationships](../../../../codebase/05-data-model/entity-relationships.md#diagram-d6-firestore-data-relationships)
- [D7 Reservation Lifecycle](../../07-features/reservations.md#diagram-d7-reservation-lifecycle)
- [D8 Event Floor Map Relationships](../../07-features/floor-editor.md#diagram-d8-event-floor-map-relationships)
- [D9 Deployment Pipeline](../../../../codebase/02-infrastructure/ci-cd-pipelines.md#diagram-d9-deployment-pipeline)
- [D10 Important App Data Flows](../data-flow.md#diagram-d10-important-app-data-flows)

## Source Code References
Index-only document; it links to hosts that carry source references.

- [System architecture](../system-architecture.md)
- [Application architecture](../application-architecture.md)
- [Data flow](../data-flow.md)

## Dependencies and Relationships
This index belongs to section 01 and is linked from the [system architecture hub](../system-architecture.md). It also appears in the [codebase README](../../../../codebase/README.md).

## Important Considerations
- All ten diagram hosts exist, and every anchor below resolves to its exact registry heading.
- Index files intentionally contain no Mermaid fences; the ten fences live in the ten host documents.

## Related Documentation
- [Codebase README](../../../../codebase/README.md)
- [Project index](../../../../index.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Index of all ten diagram hosts and anchors.
> **Verified against:** `docs/codebase/01-architecture/system-architecture.md`
> **Not covered / gaps:** None.
