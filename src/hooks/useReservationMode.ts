import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventsByVenue} from '@/hooks/events.hooks';
import {selectActiveEvent} from '@modules/dashboard/utils/dashboardOverview';

/** An active event takes precedence over the venue's day-to-day setting. */
export function useReservationMode() {
    const venue = useActiveVenue();
    const events = useEventsByVenue(venue.id, venue.organizationId);
    const activeEvent = selectActiveEvent(events.data);
    const isResolved = venue.venuesResolved && (!venue.id || events.data !== undefined);
    const error = venue.venuesError || events.isError;

    return {
        activeEvent,
        isResolved,
        error,
        canOpenSchedule: isResolved && Boolean(activeEvent || venue.dayToDayBusiness),
        retry: () => {
            if (venue.venuesError) venue.refetchVenues();
            else void events.refetch();
        },
    };
}
