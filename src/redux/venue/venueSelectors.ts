import type {RootState} from '@redux/store';

/**
 * Simple selector for selected venue ID.
 */
export const selectSelectedVenueId = (state: RootState): string | null => state.venue.selectedVenueId;

/**
 * Persisted flag: true=user has venues, false=no venues, null=never loaded.
 * Used by VenuesPage to show the correct loading skeleton.
 */
export const selectHasVenues = (state: RootState): boolean | null => state.venue.hasVenues;

/**
 * Which onboarding steps (1-4) have been completed.
 */
export const selectCompletedSteps = (state: RootState): number[] => state.venue.completedSteps;

/**
 * True when all 4 onboarding steps are completed.
 * When true, the venues table is shown instead of the onboarding flow.
 */
export const selectIsOnboardingComplete = (state: RootState): boolean =>
    state.venue.completedSteps.length >= 4;
