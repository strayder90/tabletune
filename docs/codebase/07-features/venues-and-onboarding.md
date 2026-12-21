# Venues and Onboarding

## Purpose

This page describes owner onboarding and venue CRUD. It is written for developers working on first-run setup and for reviewers checking onboarding gates and owner-document creation.

## Overview

Venue forms support a timezone and weekly service hours, including overnight periods. The searchable timezone dropdown uses the runtime's IANA zone list and a validated fallback when `Intl.supportedValuesOf` is unavailable. It excludes Asia, India, Pacific, Atlantic, Australia, Africa, Antarctica, and Arctic, including aliases into those regions. Existing saved values remain unchanged and visible until replaced. New venues use the device timezone when selectable and UTC otherwise. The inline Configure control expands a weekday editor with open/closed switches and compact time pickers. Opening or closing the editor leaves form values unchanged. Editing periods preserves date overrides and the temporary closure flag. These settings drive the restaurant schedule and dashboard. Staff can book outside configured hours.

`VenuesOnboardingPage` guides a new owner through four steps; `VenuesPage` lists, creates, and edits venues. Completion is tracked in the persisted Redux `venue` slice (`completedSteps`, `hasVenues`), and `useEnsureOwnerDoc` delegates to the shared `useEnsureOwnerUserDoc` status guard. An existing profile is a strict no-op; a missing owner doc is attempted once through the atomic `users.createUserIfAbsent` transaction, and default roles are seeded only when that write reports that it wrote.

| Route | Page |
|---|---|
| `onboarding` | `VenuesOnboardingPage` |
| `venues`, `venues/add`, `venues/:venueId/edit` | `VenuesPage` |

## Architecture

The shared venue form saves `dayToDayBusiness` on create and update. The optional venue field defaults to false
when reading older records. The Day to day operations setting controls the working-hours editor and the fallback reservation mode. An active event takes precedence for reservations and the schedule. Without an active event, enabled venues use service bookings and the restaurant schedule. Disabled or legacy venues remain event-based. Existing hours are preserved when disabled.
The venue dialog's form content is keyboard-focusable and scrolls independently with its scrollbar hidden.

Onboarding is manual: no automatic `organizations/` document is created. `useVenuesByOwner` reads venues, `createVenueSchema` validates input, and `useEnsureOwnerUserDoc` (reached from both pages and from venue-create success) returns `'present'` for an existing `users/{uid}`, `'unresolved'` for a read that did not settle, or `'create-attempted'` after dispatching the atomic `createUserIfAbsent` transaction. The transaction re-reads the doc and writes only when it is absent; only `created === true` triggers default role seeding and `roleKeys.all` invalidation. `useEnsureOwnerDoc` locks only on resolved statuses, so unresolved reads retry and a uid switch re-arms it. Names overwritten by earlier bootstrap runs must be re-entered once on [Account](../../pages/settings-account.md). `setHasVenues(true)` auto-completes steps 1-4 for legacy owners.

## Implementation Details

1. **Entry point:** `onboarding` renders `VenuesOnboardingPage`; `venues` renders `VenuesPage` (`src/modules/venues/pages/VenuesPage.tsx`).
2. **Components:** `VenuesOnboarding`, `VenuesOnboardingStep`, `VenuesHeader`, `VenueCard`, `VenuesTable`, `CreateVenueDialog`, `VenuesErrorState`.
3. **Hooks / state:** `useVenuesQuery`, `useCreateVenueForm`, `useVenueCrudDialogs`, `useEnsureOwnerDoc`, `useEnsureOwnerUserDoc`, `useCreateUserIfAbsent`; Redux `selectHasVenues`, `selectCompletedSteps`, `selectIsOnboardingComplete`.
4. **Services called:** `src/services/venues.ts` (`getVenuesByOwner`, `createVenue`, `updateVenue`, `deleteVenue`), `src/services/users.ts` (`createUserIfAbsent`), `src/services/roles.ts` (`ensureOrgDefaultRoles`, `findDefaultRoleByKind`).
5. **Collections accessed:** `venues`, `users`, `roles`, and production `floorMaps` (onboarding step 2 creates real floor maps through the shared `floorMaps.hooks`); no `organizations` document is created.
6. **Authorization checks:** `onboarding` needs only `AuthorizationGuard`; `venues` needs `OnboardingGuard` plus `PermissionGuard` on `venues` READ (the `venues.switch` OR gate was retired 2026-12-12; active-venue switching needs no capability flag). Add/edit require venues CREATE/UPDATE.
7. **Post-success behaviour:** `selectVenue` records the chosen venue, `setHasVenues` advances onboarding, and venue/role query keys are invalidated.
8. **Error handling:** `createVenueSchema` validates the form; `VenuesErrorState` and normalized service errors surface read failures.

## Source Code References

- `src/modules/venues/pages/VenuesOnboardingPage.tsx` (`VenuesOnboardingPage`)
- `src/modules/venues/pages/VenuesPage.tsx` (`VenuesPage`)
- `src/modules/venues/hooks/useVenuesQuery.ts` (`useVenuesQuery`)
- `src/modules/venues/hooks/useEnsureOwnerDoc.ts` (`useEnsureOwnerDoc`)
- `src/modules/venues/hooks/useEnsureOwnerUserDoc.ts` (`useEnsureOwnerUserDoc`)
- `src/hooks/users.hooks.ts` (`useCreateUserIfAbsent`)
- `src/services/users.ts` (`createUserIfAbsent`)
- `src/modules/venues/types.ts` (`EnsureOwnerUserDocStatus`, `EnsureOwnerUserDocReturn`)
- `src/redux/venue/VenueSlice.ts`

## Dependencies and Relationships

Onboarding depends on auth state from [Authentication and Guards](../07-features/authentication-and-guards.md) and seeds roles described in [Migrations and Seeding](../05-data-model/migrations-and-seeding.md). Venue documents are detailed in [Collections and Documents](../05-data-model/collections-and-documents.md). External reference is [Pages: Onboarding](../../pages/onboarding.md).

## Important Considerations

- `useVenuesQuery` sets owner-onboarding `hasVenues` from a staff member's assigned venues; the reset branch is unreachable (accepted finding M10).
- The venue-owner "1-4 venues" claim in older docs is a business convention; no code enforcement was found.
- `/venues` is reachable by staff, who bypass onboarding and pick from `AppUser.venueIds`.
- Owner bootstrap uses `createUserIfAbsent` for atomicity; Firestore rules, indexes, and migrations were not changed.

## Related Documentation

- [Pages: Onboarding](../../pages/onboarding.md)
- [Authentication and Guards](../07-features/authentication-and-guards.md)
- [Floor Maps](../07-features/floor-maps.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Onboarding flow, venue CRUD, gates, and atomic owner-document seeding.
> **Verified against:** `src/modules/venues/hooks/useVenuesQuery.ts` (`useVenuesQuery`), `src/modules/venues/hooks/useEnsureOwnerUserDoc.ts` (`useEnsureOwnerUserDoc`), `src/hooks/users.hooks.ts` (`useCreateUserIfAbsent`), `src/services/users.ts` (`createUserIfAbsent`), `docs/settingsProgress.md` (remediation log), `src/redux/venue/VenueSlice.ts`
> **Not covered / gaps:** Staff onboarding state bleed is a deferred finding.
