# Escalation Rules

## Escalation Triggers

Escalate review depth and strictness when change touches:
- authentication/authorization/route guards
- Redux persistence/store wiring
- Firebase service/config
- Docker/infra/build configuration
- dependency upgrades
- payment/permission/business-critical flows

## Escalation Levels

### Level 1 (Standard)
- default feature/UI work
- normal reviewer + tester depth

### Level 2 (High Sensitivity)
- auth, routing, state persistence, external API boundaries
- require explicit architecture + security + runtime checks

### Level 3 (Critical)
- security-sensitive or infra-sensitive changes
- require full stage pipeline and explicit validator approval

## Mandatory Checks by Level

### Level 1
- lint + typecheck

### Level 2
- lint + typecheck + targeted tests
- reviewer must provide severity matrix

### Level 3
- lint + typecheck + tests + build
- unresolved critical/high findings block merge recommendation

## Block Conditions

Stop pipeline and return REQUEST CHANGES when:
- critical security/auth issue exists
- architecture boundary violation is unresolved
- acceptance criteria are missing or unmet
- verification evidence is missing for risky changes

## De-Escalation

Only after:
- findings resolved or explicitly accepted with rationale
- validator confirms requirement completeness
