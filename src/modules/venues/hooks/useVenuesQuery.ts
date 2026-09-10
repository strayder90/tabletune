import {useEffect} from 'react';

import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {setHasVenues} from '@redux/venue/VenueSlice';
import {useVenuesByOwner} from '@/hooks/venues.hooks';
import type {UseVenuesQueryReturn} from '@modules/venues/types';

/**
 * Fetches venues owned by the currently authenticated user.
 * Automatically disabled if user is null.
 * Persists venue-existence flag to Redux for correct loading skeleton on page refresh.
 */
export function useVenuesQuery(): UseVenuesQueryReturn {
    const user = useAppSelector(selectUser);
    const dispatch = useAppDispatch();
    const {data, isLoading, isFetching, isError, error, refetch} = useVenuesByOwner(user?.uid);

    // Persist venue-existence flag so skeleton choice survives page refresh
    useEffect(() => {
        if (data !== undefined) {
            dispatch(setHasVenues(data.length > 0));
        }
    }, [data, dispatch]);

    return {
        venues: data,
        isLoading,
        isFetching,
        isError,
        error: isError ? error : null,
        refetch,
    };
}
