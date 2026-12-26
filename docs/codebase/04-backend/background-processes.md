# Background Processes

## Purpose
Identifies the asynchronous and periodic work that runs outside direct user interactions. Audience: developers and operators reasoning about freshness, automation, and scheduled work.

## Overview
There is no server-side scheduler or worker. Recurring behaviour consists of client-side live listeners, PWA service-worker activity, build-info generation during build, one-shot operator scripts, and the hosting deployment workflow. Server-side scheduled jobs are not implemented.

| Mechanism | Trigger | Scope |
|---|---|---|
| Live reads | Firestore `onSnapshot` while the data is on screen, and 60 seconds after | Events, floor maps, reservations, tables |
| PWA service worker | Browser lifecycle | Asset caching with prompt registration |
| Build-info generation | `prestart` and `prebuild` scripts | Local build metadata |
| Data migration scripts | Manual operator invocation | Role, organization, and phone-number data migrations |
| Hosting deployment | Push to `develop` or manual dispatch | Firebase Hosting |

## Architecture
`src/hooks/liveQuery.ts` shares one listener per query key and writes its values into the TanStack Query cache; the listeners themselves are in `src/services/liveReads.ts`. `vite-plugin-pwa` with `workbox-window` manages offline assets; development service-worker registration is disabled and `src/main.tsx` performs dev-only unregistration. `scripts/generate-build-info.mjs` emits metadata served at `/build-info.json`. Migration scripts use `firebase-admin` and run manually. `.github/workflows/firebase-hosting-merge.yml` deploys hosting and indexes. A production deployment also deploys the rules and creates a `vX.Y.Z` tag with a GitHub Release.

## Implementation Details
How the listeners behave is described in [Live reads](../../pages/tanstack-query-hooks.md#live-reads-uselivequery). `DASHBOARD_TICK_MS` (30,000 ms) in `src/modules/dashboard/utils/dashboardOverview.ts` reads no data; it only redraws relative times on the Dashboard. Operator scripts include `backfill-org-default-roles.mjs`, `migrate-org-roles.mjs`, `migrate-role-bitmasks.mjs`, `upgrade-staff-dashboard-caps.mjs`, and the phone-number rename scripts `migrate-guest-profiles-phone-number.mjs` and `migrate-users-phone-number.mjs`. No Cloud Function trigger is configured. The Docker image runs the Vite development server via `npm start`, not a production server process.

## Source Code References
- `src/services/liveReads.ts` — the Firestore listeners.
- `src/hooks/liveQuery.ts` — sharing, closing and retrying of listeners.
- `scripts/generate-build-info.mjs` — build metadata generation.
- `vite.config.ts` — service-worker setup via `vite-plugin-pwa`.
- `.github/workflows/firebase-hosting-merge.yml` — deployment workflow.

## Dependencies and Relationships
Live reads are used by the query hooks in [Hooks](../../pages/tanstack-query-hooks.md) and on the query client in [State Management](../../stack/state-management.md). The absence of scheduled compute is covered in [Cloud Functions](cloud-functions.md). Adjacent hub: [Data Model Overview](../05-data-model/data-model-overview.md).

## Important Considerations
Only events, floor maps, tables and reservations are live; do not describe other data as real time. Migration scripts are one-shot and manual, not scheduled automation. Hardened rules and indexes are not deployed by CI. The Docker image is a development image, so it must not be described as a production-serving process.

## Related Documentation
- [Section hub](backend-overview.md) and [Cloud Functions](cloud-functions.md).
- [Project documentation index](../../index.md) and [Deployment page guide](../../pages/deployment.md).
- [CI/CD notes](../../architecture/overview.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Live reads, PWA, build-info, manual scripts, and hosting deployment.
> **Verified against:** `src/services/liveReads.ts`, `src/hooks/liveQuery.ts`, `.github/workflows/firebase-hosting-merge.yml`
> **Not covered / gaps:** No server-side scheduled jobs; Cloud Functions Planned; rules/indexes not deployed by CI.
