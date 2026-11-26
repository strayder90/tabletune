# Venues and Onboarding

## Purpose

This page describes owner onboarding and venue CRUD. It is written for developers working on first-run setup and for reviewers checking onboarding gates and owner-document creation.

## Overview

`VenuesOnboardingPage` guides a new owner through four steps; `VenuesPage` lists, creates, and edits venues. Completion is tracked in the persisted Redux `venue` slice (`completedSteps`, `hasVenues`), and `useEnsureOwnerDoc` delegates to the shared `useEnsureOwnerUserDoc` guard, which creates a missing owner profile and seeds default roles without overwriting an existing one.

| Route | Page |
|---|---|
| `onboarding` | `VenuesOnboardingPage` |
| `venues`, `venues/add`, `venues/:venueId/edit` | `VenuesPage` |

## Architecture

Onboarding is manual: no automatic org creation occurs. `useVenuesByOwner` reads venues, `createVenueSchema` validates input, and `useEnsureOwnerUserDoc` (reached from both pages and from venue-create success) reads `users/{uid}` first: an existing profile is a strict no-op, while a missing one is created once and default roles are seeded after that create. `setHasVenues(true)` auto-completes steps 1-4 for legacy owners.

## Implementation Details

1. **Entry point:** `onboarding` renders `VenuesOnboardingPage`; `venues` renders `VenuesPage` (`src/modules/venues/pages/VenuesPage.tsx`).
2. **Components:** `VenuesOnboarding`, `VenuesOnboardingStep`, `VenuesHeader`, `VenueCard`, `VenuesTable`, `CreateVenueDialog`, `VenuesErrorState`.
3. **Hooks / state:** `useVenuesQuery`, `useCreateVenueForm`, `useVenueCrudDialogs`, `useEnsureOwnerDoc`, `useEnsureOwnerUserDoc`; Redux `selectHasVenues`, `selectCompletedSteps`, `selectIsOnboardingComplete`.
4. **Services called:** `src/services/venues.ts` (`getVenuesByOwner`, `createVenue`, `updateVenue`, `deleteVenue`), `src/services/users.ts`, `src/services/roles.ts` (`ensureOrgDefaultRoles`, `findDefaultRoleByKind`).
5. **Collections accessed:** `venues`, `users`, `roles`, and production `floorMaps` (onboarding step 2 creates real floor maps through the shared `floorMaps.hooks`); no `organizations` document is created.
6. **Authorization checks:** `onboarding` needs only `AuthorizationGuard`; `venues` needs `OnboardingGuard` plus `PermissionGuard` `any[{venues,READ},{capability venues.switch}]`; add/edit require venues CREATE/UPDATE.
7. **Post-success behaviour:** `selectVenue` records the chosen venue, `setHasVenues` advances onboarding, and venue/role query keys are invalidated.
8. **Error handling:** `createVenueSchema` validates the form; `VenuesErrorState` and normalized service errors surface read failures.

## Source Code References

- `src/modules/venues/pages/VenuesOnboardingPage.tsx` (`VenuesOnboardingPage`)
- `src/modules/venues/pages/VenuesPage.tsx` (`VenuesPage`)
- `src/modules/venues/hooks/useVenuesQuery.ts` (`useVenuesQuery`)
- `src/modules/venues/hooks/useEnsureOwnerDoc.ts` (`useEnsureOwnerDoc`)
- `src/redux/venue/VenueSlice.ts`

## Dependencies and Relationships

Onboarding depends on auth state from [Authentication and Guards](../07-features/authentication-and-guards.md) and seeds roles described in [Migrations and Seeding](../05-data-model/migrations-and-seeding.md). Venue documents are detailed in [Collections and Documents](../05-data-model/collections-and-documents.md). External reference is [Pages: Onboarding](../../pages/onboarding.md).

## Important Considerations

- `useVenuesQuery` sets owner-onboarding `hasVenues` from a staff member's assigned venues; the reset branch is unreachable (accepted finding M10).
- The venue-owner "1-4 venues" claim in older docs is a business convention; no code enforcement was found.
- `/venues` is reachable by staff, who bypass onboarding and pick from `AppUser.venueIds`.

## Related Documentation

- [Pages: Onboarding](../../pages/onboarding.md)
- [Authentication and Guards](../07-features/authentication-and-guards.md)
- [Floor Maps](../07-features/floor-maps.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Onboarding flow, venue CRUD, gates, and owner-document seeding.
> **Verified against:** `src/modules/venues/hooks/useVenuesQuery.ts` (`useVenuesQuery`), `src/redux/venue/VenueSlice.ts`
> **Not covered / gaps:** Staff onboarding state bleed is a deferred finding.
