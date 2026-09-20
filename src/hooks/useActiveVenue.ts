import {useEffect} from 'react';

import {useAppSelector, useAppDispatch} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useVenuesByOwner} from '@/hooks/venues.hooks';
import {selectVenue} from '@redux/venue/VenueSlice';
import {selectSelectedVenueId} from '@redux/venue/venueSelectors';

export interface ActiveVenue {
    id: string | undefined;
    name: string | undefined;
    organizationId: string | undefined;
    isLoading: boolean;
    venues: {id: string; name: string}[];
}

export function useActiveVenue(): ActiveVenue {
    const user = useAppSelector(selectUser);
    const dispatch = useAppDispatch();
    const selectedVenueId = useAppSelector(selectSelectedVenueId);
    const {data: venues, isLoading} = useVenuesByOwner(user?.uid);

    // Auto-select first venue if none selected yet
    useEffect(() => {
        if (venues && venues.length > 0 && !selectedVenueId) {
            dispatch(selectVenue(venues[0].id));
        }
    }, [venues, selectedVenueId, dispatch]);

    const selectedVenue = venues?.find((v) => v.id === selectedVenueId);

    return {
        id: selectedVenueId ?? venues?.[0]?.id,
        name: selectedVenue?.name,
        organizationId: selectedVenue?.organizationId ?? venues?.[0]?.organizationId,
        isLoading,
        venues: venues?.map((v) => ({id: v.id, name: v.name})) ?? [],
    };
}
