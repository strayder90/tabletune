import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useVenuesByOwner} from '@/hooks/venues.hooks';

import type {UseVenuesQueryReturn} from '../types';

/**
 * Fetches venues owned by the currently authenticated user.
 * Automatically disabled if user is null.
 */
export function useVenuesQuery(): UseVenuesQueryReturn {
    const user = useAppSelector(selectUser);
    const {data, isLoading, isFetching, isError, error, refetch} = useVenuesByOwner(user?.uid);

    return {
        venues: data,
        isLoading,
        isFetching,
        error: isError ? error : null,
        refetch,
    };
}
