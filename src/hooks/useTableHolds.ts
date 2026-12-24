import {useMemo} from 'react';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useNow} from '@/hooks/useNow';
import {useReservationsByEvent, useScheduleReservations} from '@/hooks/reservations.hooks';
import {isTableTaken, keepsTable} from '@/services/reservation-availability';
import type {Event, Reservation, ScheduleReservation, ServiceReservation} from '@/types/firestore';
import {DEFAULT_STAY_MS, getEventWindow, type VenueHours} from '@/utils/operations';
import {addLocalDays} from '@/utils/venue-time';

const REFRESH_MS = 30_000;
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

/** Day-to-day bookings of the same tables that the guests of the event have to respect. */
export function useDayToDayHolds(event: Event | null | undefined): ServiceReservation[] {
    const {id, organizationId, dayToDayBusiness} = useActiveVenue();
    const venue = useVenueHours();
    const now = useNow();
    const window = useMemo(() => event ? getEventWindow(event, venue) : null, [event, venue]);
    const date = window ? event!.startDate.slice(0, 10) : '';
    const enabled = Boolean(window && dayToDayBusiness && event?.venueId === id && now < window.end);
    const {data} = useScheduleReservations(organizationId, id, date && addLocalDays(date, -1), date && addLocalDays(date, 1),
        {refetchInterval: REFRESH_MS, enabled, context: {kind: 'service'}});

    return useMemo(() => {
        if (!enabled || !window) return [];

        const wanted = {kind: 'event' as const, eventId: event!.id, start: Math.max(window.start, now), end: window.end};

        return (data ?? []).filter((item): item is ServiceReservation => item.bookingType === 'service' && isTableTaken(item, wanted, venue, now));
    }, [enabled, window, event, data, venue, now]);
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
    /** Bookings that take tables away now: while the event runs, and before it as soon as a normal stay would no longer fit. */
    bookings: Reservation[];
    /** Every table booked for the event, from a day before it starts. */
    planned: Reservation[];
    startsAt: number | null;
}

/** Bookings of the current event on tables that the day-to-day business uses too. */
export function useEventHolds(event: Event | null | undefined): EventHolds {
    const venue = useVenueHours();
    const now = useNow();
    const window = useMemo(() => event ? getEventWindow(event, venue) : null, [event, venue]);
    const enabled = Boolean(window && now > window.start - DAY_MS && now < window.end);
    const {data} = useReservationsByEvent(enabled ? event?.id : null, event?.organizationId, {refetchInterval: REFRESH_MS});

    return useMemo(() => {
        const planned = enabled ? (data ?? []).filter((item) => keepsTable(item, venue, now, event)) : NO_BOOKINGS;

        return {bookings: window && now > window.start - DEFAULT_STAY_MS ? planned : NO_BOOKINGS, planned, startsAt: window?.start ?? null};
    }, [enabled, data, event, window, venue, now]);
}
