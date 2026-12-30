# Firebase Configuration

## Purpose
Answers how the Firebase SDK, security rules, indexes, and function scaffold are configured. Audience: engineers and operators managing Firebase project wiring.

## Overview
`firebase.json` points Hosting at `dist`, wires the active Firestore rules and indexes, and defines two hosting targets. The client initializes only the Firebase app, Auth, and Firestore. A standalone function scaffold exists under `.config/firebase/functions/` but is not part of the deploy surface.

| Artifact | Status |
|---|---|
| Firebase app / Auth / Firestore init | Implemented |
| `firestore.rules` (1 active ruleset) | Implemented; emulator-verified, not confirmed live-deployed |
| `firestore.indexes.json` (32 composite indexes) | Implemented; some fields stale |
| Rule backups (`.backup`, `.backup.2`) | Historical; do not deploy |
| Cloud Function scaffold (`syncUserClaims`) | Planned / absent from deploy |

## Architecture
`src/firebase/firebase.ts` (`app`, `auth`, `db`) initializes the SDK; `src/firebase/config.ts` (`firebaseConfig`) supplies configuration from environment keys. `firebase.json` references `.config/firebase/firestore.rules` and `.config/firebase/firestore.indexes.json`. The rules use deny-by-default with explicit per-collection whitelists and emulate CRUD bitmasks with modulo arithmetic. See [hosting and domains](hosting-and-domains.md).

## Implementation Details
- Rules helper functions include `isAuthenticated`, `getUserRole`, `roleMask`, `can`, `isOrgScope`, `getVenueOrg`, and `isVenueInOrg`; failure returns a zero mask (fail-closed).
- `eventFloorMaps` rules set `update: false` (immutable); `activity_logs` are append-only; both allow super-admin deletion.
- `floorMaps` rules branch on the presence of `organizationId` to handle production and legacy onboarding shapes in one collection.
- The 32 composite indexes include stale fields (`events.dateIso`, `roles.type`) and two indexes for the unimplemented `operations_feed` collection; which are actively used is not verified.
- The entire `syncUserClaims` function body in `.config/firebase/functions/src/index.ts` is commented out, and `firebase.json` has no `functions` key; do not invent endpoints.

## Source Code References
- `src/firebase/firebase.ts` (`db`) — Firebase initialization.
- `firebase.json` — rules/index/hosting wiring.
- `.config/firebase/firestore.rules` — active ruleset.
- `.config/firebase/firestore.indexes.json` — composite indexes.
- `.config/firebase/functions/src/index.ts` — commented-out function scaffold.

## Dependencies and Relationships
Firebase wiring depends on the keys in [environment configuration](environment-configuration.md) and is deployed by [CI/CD pipelines](ci-cd-pipelines.md). Security semantics are covered by [authorization and RBAC](../../pages/permissions.md) and the parent [infrastructure overview](infrastructure-overview.md).

## Important Considerations
- Hardened rules are local/emulator-verified but not confirmed deployed to the live project, and no CI step deploys rules/indexes — the highest operational risk recorded.
- Older documentation citing 18 indexes is stale; the authoritative count is 32.
- Rule backups are explicitly historical ("do not deploy").
- Firebase Storage and Cloud Messaging/Analytics SDK init are absent. Of remote monitoring there are only [speed reports](../../performance/real-users.md).

## Related Documentation
- [Hosting and domains](hosting-and-domains.md)
- [Existing Firestore data model](../../architecture/firestore-data-model.md)
- [Project index](../../index.md)

## Documentation Status

> **Status:** Partial
> **Scope covered:** SDK init, rules/index wiring, and function-scaffold status.
> **Verified against:** `firebase.json`, `.config/firebase/firestore.rules`
> **Not covered / gaps:** Rules not confirmed live-deployed; Cloud Function Planned; stale index fields not fully audited.
