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
