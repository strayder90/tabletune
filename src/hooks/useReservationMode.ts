import {useMemo} from 'react';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useCurrentEvents} from '@/hooks/events.hooks';
import {useNow} from '@/hooks/useNow';
import {useStableCallback} from '@/hooks/useStableCallback';
import {getServicePhase, hasOpenedSince, selectCancelledEvent, selectCurrentEvent, selectTableEvent, type VenueHours} from '@/utils/operations';

/**
 * What the active venue is doing by the clock: its day-to-day service and its current event.
 * `activeEvent` is the confirmed event that is running, or else the next one. Nobody switches it on.
 */
export function useReservationMode() {
    const venue = useActiveVenue();
    const events = useCurrentEvents(venue.id, venue.organizationId);
    const now = useNow();
    const {dayToDayBusiness, timeZone, serviceHours} = venue;
    const hours = useMemo<VenueHours>(() => ({dayToDayBusiness, timeZone, serviceHours}), [dayToDayBusiness, timeZone, serviceHours]);
    const {event: activeEvent, isLive: isEventLive} = useMemo(() => selectCurrentEvent(events.data, hours, now), [events.data, hours, now]);
    const cancelledEvent = useMemo(() => selectCancelledEvent(events.data, hours, now), [events.data, hours, now]);
    const tableEvent = useMemo(() => selectTableEvent(events.data, hours, now), [events.data, hours, now]);
    const servicePhase = useMemo(() => getServicePhase(hours, now), [hours, now]);
    const hasOpenedSinceEvent = useMemo(() => isEventLive && activeEvent !== null && hasOpenedSince(activeEvent, hours, now), [isEventLive, activeEvent, hours, now]);
    const isVenueKnown = venue.venuesResolved;
    const isResolved = isVenueKnown && (!venue.id || events.data !== undefined);
    const error = venue.venuesError || events.isError;
    const failure: unknown = venue.venuesFailure ?? events.error;

    const retry = useStableCallback(() => {
        if (venue.venuesError) venue.refetchVenues();
        else void events.refetch();
    });
    const venueId = venue.id;

    return useMemo(() => ({
        venueId,
        hours,
        hasDayToDay: dayToDayBusiness === true,
        activeEvent,
        /** The event whose guests have tables on the floor, until the venue closes. */
        tableEvent,
        /** Tonight's event if it was cancelled: the day-to-day service then simply goes on. */
        cancelledEvent,
        isEventLive,
        servicePhase,
        /** Last night's event still runs, but the venue is open for a new working day. */
        hasOpenedSinceEvent,
        now,
        isResolved,
        error,
        /** What went wrong then. */
        failure,
        // A venue that opens every day has a schedule with or without an event, so nobody waits for the events to know that.
        canOpenSchedule: isVenueKnown && Boolean(dayToDayBusiness || activeEvent),
        retry,
    }), [venueId, hours, dayToDayBusiness, activeEvent, tableEvent, cancelledEvent, isEventLive, servicePhase, hasOpenedSinceEvent, now, isVenueKnown, isResolved, error, failure, retry]);
}

export type ReservationMode = ReturnType<typeof useReservationMode>;
