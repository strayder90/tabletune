# Deprecated Functionality

## Purpose
Answers which previously used identifiers, routes, wrappers, and shapes have been superseded, and what replaced them. Audience: readers interpreting older documentation or migrating links and data.

## Overview
Most entries below record identifiers, routes, rules files, and data shapes replaced by current implementations; the declared `@tanstack-query-firebase/react` dependency is listed only to record that its usage is not verified. Items that are merely unused or planned are tracked in [technical debt](technical-debt.md) and [system capabilities](../00-overview/system-capabilities.md), not here.

| Deprecated item | Replacement | Status |
|---|---|---|
| `clubId` field | `venueId` | Removed from source |
| `/admin/venue/floors/:floorMapId/edit` route | `/floor-maps/floors/:floorMapId/edit` | Removed |
| `@tanstack-query-firebase/react` | None confirmed | Declared in `package.json`; no import found in `src/` (NOT VERIFIED as used) |
| `firestore.rules.backup`, `firestore.rules.backup.2` | `.config/firebase/firestore.rules` | Historical; do not deploy |
| Legacy `OnboardingFloorMap` shape | Production `FloorMap` shape | Legacy; still supported for existing docs |

## Architecture
Replacements live in the current model (`src/types/firestore.ts`), route table (`src/modules/routes.tsx` `RoutesConfig`), query layer (`src/hooks/`), and active ruleset (`.config/firebase/firestore.rules`). The decision records explaining several of these changes are indexed in [architecture decision records](architecture-decision-records/README.md).

## Implementation Details
- `clubId` no longer occurs in `src/`; venue scoping uses `venueId` on venue-scoped documents (`src/types/firestore.ts` `Venue`, `Table`, `Event`, `Reservation`). The claim is consistent with older docs but was not independently re-grepped in the source-verified snapshot.
- The floor-editor route formerly available at `/admin/venue/floors/:floorMapId/edit` is removed; the current editor route is `/floor-maps/floors/:floorMapId/edit`, guarded by `AuthorizationGuard` → `PermissionGuard resource='floors' action={UPDATE}` and outside `DashboardGuard`/`DashboardLayout`.
- `@tanstack-query-firebase/react` is declared in `package.json`; no import was found in `src/` (usage NOT VERIFIED). Current Firestore access uses hooks such as `src/hooks/events.hooks.ts` (`useEventsByVenue`) over the service layer.
- Historical rule files are explicitly marked as backups; only `.config/firebase/firestore.rules` is wired in `firebase.json`.
- The legacy onboarding map shape (`ownerId` + `hasBeenUpdated`) shares `floorMaps` with the production shape (`organizationId` + canvas); rules branch on key presence to keep legacy documents readable.

## Source Code References
- `src/modules/routes.tsx` (`RoutesConfig`) — current route table.
- `src/types/firestore.ts` (`Venue`) — current venue-scoped model.
- `src/hooks/events.hooks.ts` (`useEventsByVenue`) — replacement query-hook pattern.
- `.config/firebase/firestore.rules` — active ruleset.
- `.ai/architecture/route-hierarchy.md` — record of the removed route.

## Dependencies and Relationships
Supersession relates to [application modules](../00-overview/application-modules.md), [firebase configuration](../../../codebase/02-infrastructure/firebase-configuration.md), and [known issues](known-issues.md). The [implementation history](implementation-history.md) provides chronology.

## Important Considerations
- Do not document the removed editor route or `clubId` as current; older docs may still mention them.
- "Dead SASS" is not listed here: SASS remains active (`src/main.tsx` imports `src/sass/style.scss`); only an empty styles stub exists, tracked in technical debt.
- The removed `syncUserClaims` Cloud Function is not listed here because it has no replacement; a revival decision is not recorded (see [external infrastructure](../../../codebase/02-infrastructure/external-infrastructure.md)).

## Related Documentation
- [Technical debt](technical-debt.md)
- [Existing route hierarchy note](../../../../.ai/architecture/route-hierarchy.md)
- [Project index](../../../index.md)

## Documentation Status

> **Status:** Deprecated
> **Scope covered:** Deprecated identifiers, routes, rules files, data shapes, and a declared-but-unverified dependency.
> **Verified against:** `src/modules/routes.tsx` (`RoutesConfig`), `firebase.json`
> **Not covered / gaps:** `clubId` absence and `@tanstack-query-firebase/react` usage are not independently re-verified in this snapshot.
