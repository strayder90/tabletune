import {useEffect, useMemo} from 'react';

import {useAppSelector, useAppDispatch} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useVenuesByOwner, useVenuesByIds} from '@/hooks/venues.hooks';
import {useUser} from '@/hooks/users.hooks';
import {selectVenue} from '@redux/venue/VenueSlice';
import {selectSelectedVenueId} from '@redux/venue/venueSelectors';
import {isStaffRole} from '@utils/roleUtils';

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

    // Org-assigned team members (manager / hostess / staff) are bound to venues
    // through their user doc `venueIds` — never through the venue `ownerId`.
    // Owners keep using the owner-scoped query. Both hooks are unconditional
    // and self-disable on empty/null inputs (Rules of Hooks).
    const {data: profile} = useUser(user?.uid);
    const isStaff = isStaffRole(profile?.role);
    const {data: owned, isLoading: ownedLoading} = useVenuesByOwner(isStaff ? null : user?.uid);
    const {data: assigned, isLoading: assignedLoading} = useVenuesByIds(isStaff ? (profile?.venueIds ?? []) : []);

    const venues = useMemo(
        () => (isStaff ? (assigned ?? []) : (owned ?? [])),
        [isStaff, assigned, owned]
    );
    const isLoading = isStaff ? assignedLoading : ownedLoading;

    // Auto-select first venue if none selected yet
    useEffect(() => {
        if (venues.length > 0 && !selectedVenueId) {
            dispatch(selectVenue(venues[0].id));
        }
    }, [venues, selectedVenueId, dispatch]);

    const selectedVenue = venues.find((v) => v.id === selectedVenueId);

    return {
        id: selectedVenueId ?? venues[0]?.id,
        name: selectedVenue?.name,
        organizationId: selectedVenue?.organizationId ?? venues[0]?.organizationId,
        isLoading,
        venues: venues.map((v) => ({id: v.id, name: v.name})),
    };
}
