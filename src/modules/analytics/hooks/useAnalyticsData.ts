import {useCallback, useMemo} from 'react';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventsByVenue} from '@/hooks/events.hooks';
import {useBookingGuests} from '@/hooks/guests.hooks';
import {useReservationsByVenue} from '@/hooks/reservations.hooks';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import type {FirestoreServiceError} from '@/services/errors';
import {buildAnalyticsViewModel, selectReportDays} from '@modules/analytics/utils/analyticsAggregations';
import {selectTopGuestBookings} from '@modules/analytics/utils/analyticsGuestAggregations';
import type {
    AnalyticsDateRange,
    AnalyticsEventOption,
    AnalyticsFilters,
    AnalyticsVenueScope,
    AnalyticsViewModel,
} from '@modules/analytics/types';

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
 * The scope comes from the page-local venue selection, never from the globally
 * active venue; `useActiveVenue` only supplies the list/loading/error state.
 * Queries stay disabled until BOTH scope IDs and a valid date range resolve,
 * and every derived value is computed in memory by the aggregation mapper.
 */
export function useAnalyticsData(
    filters: AnalyticsFilters,
    range: AnalyticsDateRange | null,
    scope: AnalyticsVenueScope | null
): UseAnalyticsDataResult {
    const venue = useActiveVenue();
    const canLoad = Boolean(
        range
        && scope?.id
        && scope.organizationId
        && venue.venuesResolved
        && !venue.isLoading
        && !venue.venuesError
    );
    const venueId = canLoad && scope ? scope.id : null;
    const organizationId = canLoad && scope ? scope.organizationId : null;

    const reservationsQuery = useReservationsByVenue(venueId, organizationId, range);
    const eventsQuery = useEventsByVenue(venueId, organizationId);
    const usersQuery = useUsersByOrganization(organizationId);
    const selected = useMemo(
        () => reservationsQuery.data && range ? selectReportDays(reservationsQuery.data, range, filters.eventId) : undefined,
        [reservationsQuery.data, range, filters.eventId]
    );
    const topGuestBookings = useMemo(() => selected && selectTopGuestBookings(selected.map(([booking]) => booking)), [selected]);
    const guestsQuery = useBookingGuests(organizationId, topGuestBookings);

    const isLoading = venue.isLoading || (canLoad && (
        reservationsQuery.isLoading || eventsQuery.isLoading || usersQuery.isLoading || guestsQuery.isLoading
    ));
    const isError = venue.venuesError
        || reservationsQuery.isError
        || eventsQuery.isError
        || usersQuery.isError
        || guestsQuery.isError;
    const error = venue.venuesFailure
        ?? reservationsQuery.error
        ?? eventsQuery.error
        ?? usersQuery.error
        ?? guestsQuery.error
        ?? null;

    const eventOptions = useMemo<AnalyticsEventOption[]>(
        () => (eventsQuery.data ?? []).map((event) => ({id: event.id, name: event.name})),
        [eventsQuery.data]
    );

    const viewModel = useMemo(() => {
        if (!canLoad || !scope || !range || isLoading || isError) {
            return null;
        }

        return buildAnalyticsViewModel(
            {
                reservations: reservationsQuery.data ?? [],
                events: eventsQuery.data ?? [],
                users: usersQuery.data ?? [],
                guests: guestsQuery.data ?? [],
            },
            scope.id,
            range,
            filters.eventId,
            scope.ownerId,
            selected
        );
    }, [
        canLoad,
        scope,
        range,
        isLoading,
        isError,
        reservationsQuery.data,
        selected,
        eventsQuery.data,
        usersQuery.data,
        guestsQuery.data,
        filters.eventId,
    ]);

    const tenantUnresolved = venue.venuesResolved
        && !venue.isLoading
        && !venue.venuesError
        && (!scope?.id || !scope?.organizationId);

    const retry = useCallback(() => {
        venue.refetchVenues();
        void reservationsQuery.refetch();
        void eventsQuery.refetch();
        void usersQuery.refetch();
        void guestsQuery.refetch();
    }, [venue, reservationsQuery, eventsQuery, usersQuery, guestsQuery]);

    return {
        venueName: scope?.name,
        tenantUnresolved,
        isLoading,
        isError,
        error,
        retry,
        eventOptions,
        viewModel,
    };
}
