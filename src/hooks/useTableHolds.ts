import {useMemo} from 'react';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEvent} from '@/hooks/events.hooks';
import {useNow} from '@/hooks/useNow';
import {useReservationsByEvent, useScheduleReservations} from '@/hooks/reservations.hooks';
import {isTableTaken, keepsTable} from '@/services/reservation-availability';
import type {Event, Reservation, ScheduleReservation, ServiceReservation} from '@/types/firestore';
import {DEFAULT_STAY_MS, getEventTableEnd, getEventWindow, type VenueHours} from '@/utils/operations';
import {addLocalDays} from '@/utils/venue-time';

const DAY_MS = 24 * 3_600_000;
const NO_BOOKINGS: Reservation[] = [];

function useVenueHours(): VenueHours {
    const {dayToDayBusiness, timeZone, serviceHours} = useActiveVenue();

    return useMemo(() => ({dayToDayBusiness, timeZone, serviceHours}), [dayToDayBusiness, timeZone, serviceHours]);
}

/** The bookings of an event that still keep their table. An event that is over shows all of them, as a record. */
export function useHeldReservations(event: Event | null | undefined, reservations: Reservation[] | undefined): Reservation[] {
    const venue = useVenueHours();
    const now = useNow();
    const window = useMemo(() => event ? getEventWindow(event, venue) : null, [event, venue]);

    return useMemo(() => {
        if (!reservations) return NO_BOOKINGS;

        return !window || now >= window.end ? reservations : reservations.filter((item) => keepsTable(item, venue, now, event));
    }, [event, reservations, window, venue, now]);
}

/** Day-to-day bookings that take a table away from the guests of the event: from all of them, or from those who come at `arrival`. */
export function useDayToDayHolds(event: Event | null | undefined, arrival?: number): ServiceReservation[] {
    const {id, organizationId, dayToDayBusiness} = useActiveVenue();
    const venue = useVenueHours();
    const now = useNow();
    const window = useMemo(() => event ? getEventWindow(event, venue) : null, [event, venue]);
    const date = window ? event!.startDate.slice(0, 10) : '';
    const enabled = Boolean(window && dayToDayBusiness && event?.venueId === id && now < window.end);
    const {data} = useScheduleReservations(organizationId, id, date && addLocalDays(date, -1), date && addLocalDays(date, 1),
        {enabled, context: {kind: 'service'}});

    return useMemo(() => {
        if (!enabled || !window) return [];

        const wanted = {kind: 'event' as const, eventId: event!.id, start: Math.max(arrival ?? window.start, now), end: getEventTableEnd(event!, venue)};

        return (data ?? []).filter((item): item is ServiceReservation => item.bookingType === 'service' && isTableTaken(item, wanted, venue, now));
    }, [enabled, window, event, arrival, data, venue, now]);
}

/** Day-to-day bookings that keep a table right now, including guests who have been there since the evening before. */
export function useServiceHolds(bookings: ScheduleReservation[] | undefined): ServiceReservation[] {
    const venue = useVenueHours();
    const now = useNow();

    return useMemo(
        () => (bookings ?? []).filter((item): item is ServiceReservation => item.bookingType === 'service' && keepsTable(item, venue, now)),
        [bookings, venue, now]
    );
}

interface EventHolds {
    /** Bookings that take tables away now: from the start of the event until the venue closes, and before it as soon as a normal stay would no longer fit. */
    bookings: Reservation[];
    /** Every table booked for the event, from a day before it starts. */
    planned: Reservation[];
    /** Until these bookings are known, a table of the event would look free. */
    isLoading: boolean;
    isError: boolean;
    refetch: () => void;
}

/** Bookings of an event (see `selectTableEvent`) on tables that the day-to-day business uses too. */
export function useEventHolds(event: Event | null | undefined): EventHolds {
    const venue = useVenueHours();
    const now = useNow();
    const window = useMemo(() => event ? getEventWindow(event, venue) : null, [event, venue]);
    const enabled = Boolean(window && now > window.start - DAY_MS && now < getEventTableEnd(event!, venue)!);
    const eventId = enabled ? event?.id : null;
    const {data, isError: areBookingsRefused, refetch: refetchBookings} = useReservationsByEvent(eventId, event?.organizationId);
    // For people who don't see drafts, the bookings wait for this read. Without it they never come, and nothing else would say so.
    const {isError: isEventRefused, refetch: refetchEvent} = useEvent(eventId);
    const isError = enabled && data === undefined && (areBookingsRefused || isEventRefused);
    const holds = useMemo(() => {
        const planned = enabled ? (data ?? []).filter((item) => keepsTable(item, venue, now, event)) : NO_BOOKINGS;

        return {bookings: window && now > window.start - DEFAULT_STAY_MS ? planned : NO_BOOKINGS, planned};
    }, [enabled, data, event, window, venue, now]);

    return {
        ...holds, isError, isLoading: enabled && data === undefined && !isError,
        refetch: () => { void (isEventRefused ? refetchEvent() : refetchBookings()); },
    };
}
