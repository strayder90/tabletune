import {selectHasVenues} from '@redux/venue/venueSelectors';
import {useAppSelector} from '@redux/hooks';
import {useVenuesQuery} from '@modules/venues/hooks/useVenuesQuery';
import type {UseOnboardingGateReturn} from '@modules/authorization/types';

/**
 * Gates routing decisions on venue existence.
 *
 * Composes `useVenuesQuery()` so its post-paint effect dispatches
 * `setHasVenues` → VenueSlice migration auto-completes steps for
 * existing owners. Reads `selectHasVenues` directly from Redux to
 * reflect the persisted flag (null until resolved).
 *
 * Does NOT read auth state (stay at call sites). Does NOT navigate.
 */
export function useOnboardingGate(): UseOnboardingGateReturn {
    const hasVenues: boolean | null = useAppSelector(selectHasVenues);

    // Mount the query — its effect handles the setHasVenues dispatch.
    // useVenuesQuery auto-disables when user.uid is undefined (logged out).
    const query = useVenuesQuery();

    return {
        venues: query.venues,
        hasVenues,
        isLoading: query.isLoading,
        isError: query.isError,
        error: query.error,
        refetch: query.refetch,
    };
}
