import type {RootState} from '@redux/store';

/**
 * Simple selector for selected venue ID.
 */
export const selectSelectedVenueId = (state: RootState): string | null => state.venue.selectedVenueId;
