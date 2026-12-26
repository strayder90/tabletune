# Troubleshooting

## Purpose

This page lists common failure modes and the checks that resolve them. It is written for developers debugging local issues and for operators diagnosing deployment problems.

## Overview

Most failures fall into configuration, gate, or deployment categories: missing Firebase environment keys, denied permission gates, rules that are not live, or a dev server that will not start. The checks below are ordered from local to deployed.

| Symptom | First check |
|---|---|
| App fails at startup | Seven `VITE_FIREBASE_*` keys present |
| Route shows "No access" | Role doc and capability gate |
| Writes denied | Rules deployment and `roleId` scope |
| Empty live view | Connection and query filters |
| Lint/typecheck fails | Local Node and script versions |

## Architecture

Configuration is read in `src/firebase/config.ts`; gates resolve through `usePermissionGate` and `src/modules/routes.tsx`; server enforcement lives in `.config/firebase/firestore.rules`. Hosting serves `dist`, so a stale bundle can mask a source fix.

## Implementation Details

- Startup throws from `getRequiredEnvVar` when a required `VITE_FIREBASE_*` key is missing.
- A denied `PermissionGuard` renders inline "No access"; `Can` hides controls; neither redirects.
- Rules writes fail closed when `roleId` is missing, dangling, or from another org (`roleMask` returns 0).
- Live views use Firestore listeners (`src/services/liveReads.ts`). Without a connection they keep what they had. A refused listener, for example while an index is being built, falls back to a plain read and listens again after 30 seconds.
- `npm run docs:drift` fails when docs contain stale numeric constants.
- `npm run test:rules` exercises rules in the emulator with project `demo-tabletune`.

## Source Code References

- `src/firebase/config.ts`
- `src/hooks/permissions.hooks.ts` (`usePermissionGate`)
- `.config/firebase/firestore.rules`
- `package.json`
- `scripts/docs-drift.mjs`

## Dependencies and Relationships

Diagnosis draws on [Environment Management](../10-deployment-and-operations/environment-management.md), [Authorization and RBAC](../../pages/permissions.md), and [Deployment Process](../10-deployment-and-operations/deployment-process.md). External reference is [Known Issues](../../../.ai/context/known-issues.md).

## Important Considerations

- Rules not deployed to the live project is the highest operational risk; emulator success does not prove remote enforcement.
- `PermissionGuard` misuse branches render `null` without a recovery message, which can look like a blank page.
- The Docker image runs the dev server; a container on port 5173 is not a production deployment.
- No remote logs exist, so browser console and local reproduction are the main diagnostics.

## Related Documentation

- [Known Issues](../../../.ai/context/known-issues.md)
- [Operational Runbooks](../10-deployment-and-operations/operational-runbooks.md)
- [Environment Management](../10-deployment-and-operations/environment-management.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Symptom-to-check guidance for config, gates, rules, and caching.
> **Verified against:** `src/firebase/config.ts`, `src/hooks/permissions.hooks.ts` (`usePermissionGate`)
> **Not covered / gaps:** Live project state is NOT VERIFIED.
