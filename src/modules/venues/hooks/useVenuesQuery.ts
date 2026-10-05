import {useEffect} from 'react';

import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {setHasVenues} from '@redux/venue/VenueSlice';
import {useUser} from '@/hooks/users.hooks';
import {useVenuesByIds, useVenuesByOwner} from '@/hooks/venues.hooks';
import {isStaffRole} from '@utils/roleUtils';
import type {UseVenuesQueryReturn} from '@modules/venues/types';

/**
 * Fetches the venues the signed-in user may READ.
 *
 * Role-aware, because "my venues" has two distinct meanings:
 * - an org-assigned team member (manager / hostess / staff) is bound to venues
 *   through the user document's `venueIds` and NEVER owns one, so the
 *   owner-scoped query returned nothing for them and the venue list rendered
 *   permanently empty;
 * - an owner keeps using the owner-scoped query.
 *
 * Both queries are mounted unconditionally and self-disable on an empty/null
 * input (`useVenuesByOwner(null)` / `useVenuesByIds([])`), so the hook order is
 * stable across the profile read settling.
 *
 * Persists venue-existence flag to Redux for correct loading skeleton on page refresh.
 */
export function useVenuesQuery(): UseVenuesQueryReturn {
    const user = useAppSelector(selectUser);
    const dispatch = useAppDispatch();
    const {data: profile} = useUser(user?.uid);
    const isStaff = isStaffRole(profile?.role);

    const {data: owned, isLoading: ownedLoading, isFetching: ownedFetching, isError: ownedError, error: ownedErrorObject, refetch: refetchOwned}
        = useVenuesByOwner(isStaff ? null : user?.uid);
    const {data: assigned, isLoading: assignedLoading, isFetching: assignedFetching, isError: assignedError, error: assignedErrorObject, refetch: refetchAssigned}
        = useVenuesByIds(isStaff ? (profile?.venueIds ?? []) : []);

    const data = isStaff ? assigned : owned;
    const isLoading = isStaff ? assignedLoading : ownedLoading;
    const isFetching = isStaff ? assignedFetching : ownedFetching;
    const isError = isStaff ? assignedError : ownedError;
    const error = isStaff ? assignedErrorObject : ownedErrorObject;
    const refetch = isStaff ? refetchAssigned : refetchOwned;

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
