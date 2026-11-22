import {useCallback, useMemo} from 'react';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventsByVenue} from '@/hooks/events.hooks';
import {useGuestsByOrganization} from '@/hooks/guests.hooks';
import {useReservationsByVenue} from '@/hooks/reservations.hooks';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import type {FirestoreServiceError} from '@/services/errors';
import {buildAnalyticsViewModel} from '@modules/analytics/utils/analyticsAggregations';
import type {AnalyticsDateRange, AnalyticsEventOption, AnalyticsFilters, AnalyticsViewModel} from '@modules/analytics/types';

export interface UseAnalyticsDataResult {
    venueName: string | undefined;
    tenantUnresolved: boolean;
    isLoading: boolean;
    isError: boolean;
    error: FirestoreServiceError | null;
    retry: () => void;
    eventOptions: AnalyticsEventOption[];
    viewModel: AnalyticsViewModel | null;
}

/**
 * Composes the four existing venue/org reads into a single analytics result.
 *
 * Queries stay disabled until BOTH tenant IDs and a valid date range resolve,
 * and every derived value is computed in memory by the aggregation mapper.
 */
export function useAnalyticsData(filters: AnalyticsFilters, range: AnalyticsDateRange | null): UseAnalyticsDataResult {
    const venue = useActiveVenue();
    const canLoad = Boolean(
        range
        && venue.venuesResolved
        && !venue.isLoading
        && !venue.venuesError
        && venue.id
        && venue.organizationId
    );
    const venueId = canLoad ? venue.id : null;
    const organizationId = canLoad ? venue.organizationId : null;

    const reservationsQuery = useReservationsByVenue(venueId, organizationId);
    const eventsQuery = useEventsByVenue(venueId, organizationId);
    const usersQuery = useUsersByOrganization(organizationId);
    const guestsQuery = useGuestsByOrganization(organizationId);

    const isLoading = venue.isLoading || (canLoad && (
        reservationsQuery.isLoading || eventsQuery.isLoading || usersQuery.isLoading || guestsQuery.isLoading
    ));
    const isError = venue.venuesError
        || reservationsQuery.isError
        || eventsQuery.isError
        || usersQuery.isError
        || guestsQuery.isError;
    const error = reservationsQuery.error
        ?? eventsQuery.error
        ?? usersQuery.error
        ?? guestsQuery.error
        ?? null;

    const eventOptions = useMemo<AnalyticsEventOption[]>(
        () => (eventsQuery.data ?? []).map((event) => ({id: event.id, name: event.name})),
        [eventsQuery.data]
    );

    const viewModel = useMemo(() => {
        if (!canLoad || !range || !venue.id || isLoading || isError) {
            return null;
        }

        return buildAnalyticsViewModel(
            {
                reservations: reservationsQuery.data ?? [],
                events: eventsQuery.data ?? [],
                users: usersQuery.data ?? [],
                guests: guestsQuery.data ?? [],
            },
            venue.id,
            range,
            filters.eventId,
            venue.ownerId ?? ''
        );
    }, [
        canLoad,
        range,
        venue.id,
        isLoading,
        isError,
        reservationsQuery.data,
        eventsQuery.data,
        usersQuery.data,
        guestsQuery.data,
        filters.eventId,
        venue.ownerId,
    ]);

    const tenantUnresolved = venue.venuesResolved
        && !venue.isLoading
        && !venue.venuesError
        && (!venue.id || !venue.organizationId);

    const retry = useCallback(() => {
        venue.refetchVenues();
        void reservationsQuery.refetch();
        void eventsQuery.refetch();
        void usersQuery.refetch();
        void guestsQuery.refetch();
    }, [venue, reservationsQuery, eventsQuery, usersQuery, guestsQuery]);

    return {
        venueName: venue.name,
        tenantUnresolved,
        isLoading,
        isError,
        error,
        retry,
        eventOptions,
        viewModel,
    };
}
