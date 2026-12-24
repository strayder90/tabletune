import {useMemo} from 'react';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useNow} from '@/hooks/useNow';
import {useReservationsByEvent, useScheduleReservations} from '@/hooks/reservations.hooks';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservation-availability';
import type {Event, Reservation, ServiceReservation} from '@/types/firestore';
import {DEFAULT_STAY_MS, getEventWindow, getServiceBookingEnd} from '@/utils/operations';
import {addLocalDays} from '@/utils/venue-time';

const REFRESH_MS = 30_000;

/** Day-to-day bookings that still keep a table of the same floor when the event starts. */
export function useDayToDayHolds(event: Event | null | undefined): ServiceReservation[] {
    const venue = useActiveVenue();
    const now = useNow();
    const {dayToDayBusiness, timeZone, serviceHours} = venue;
    const window = useMemo(
        () => event ? getEventWindow(event, {dayToDayBusiness, timeZone, serviceHours}) : null,
        [event, dayToDayBusiness, timeZone, serviceHours]
    );
    const date = window ? event!.startDate.slice(0, 10) : '';
    const enabled = Boolean(window && dayToDayBusiness && event?.venueId === venue.id && now < window.end);
    const {data} = useScheduleReservations(venue.organizationId, venue.id, date && addLocalDays(date, -1), date && addLocalDays(date, 1),
        {refetchInterval: REFRESH_MS, enabled, context: {kind: 'service'}});

    return useMemo(() => !enabled || !window ? [] : (data ?? []).filter((item): item is ServiceReservation =>
        item.bookingType === 'service' && Boolean(item.tableId) && ACTIVE_RESERVATION_STATUSES.includes(item.status) &&
        Date.parse(item.startsAt) < window.end && getServiceBookingEnd(item) > Math.max(window.start, now)), [enabled, window, data, now]);
}

/**
 * Bookings of the current event that take tables away from the day-to-day service: while the event runs,
 * and before it as soon as a normal stay would no longer fit.
 */
export function useEventHolds(event: Event | null | undefined): {bookings: Reservation[]; startsAt: number | null} {
    const {dayToDayBusiness, timeZone, serviceHours} = useActiveVenue();
    const now = useNow();
    const window = useMemo(
        () => event ? getEventWindow(event, {dayToDayBusiness, timeZone, serviceHours}) : null,
        [event, dayToDayBusiness, timeZone, serviceHours]
    );
    const enabled = Boolean(window && now > window.start - DEFAULT_STAY_MS && now < window.end);
    const {data} = useReservationsByEvent(enabled ? event?.id : null, event?.organizationId, {refetchInterval: REFRESH_MS});

    return useMemo(() => ({
        bookings: enabled ? (data ?? []).filter((item) => Boolean(item.tableId) && ACTIVE_RESERVATION_STATUSES.includes(item.status)) : [],
        startsAt: window?.start ?? null,
    }), [enabled, data, window]);
}
