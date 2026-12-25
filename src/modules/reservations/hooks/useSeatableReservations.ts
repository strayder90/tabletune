import {useMemo} from 'react';

import {useBookingGuests} from '@/hooks/guests.hooks';
import {useReservationsByEvent, useServiceReservations} from '@/hooks/reservations.hooks';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservation-availability';
import type {Event, GuestProfile, ScheduleReservation} from '@/types/firestore';
import {getBookingArrival} from '@/utils/operations';

interface SeatableReservationsParams {
    enabled: boolean;
    organizationId: string;
    venueId: string;
    timeZone: string;
    /** Work date whose day-to-day guests are listed, or `null` to leave them out. */
    serviceDate: string | null;
    /** Event whose guests are listed, or `null` to leave them out. */
    eventId: string | null;
    event?: Event | null;
}

/** Everybody who is booked but has no table yet, for day to day and for the event together, earliest first. */
export function useSeatableReservations({
    enabled, organizationId, venueId, timeZone, serviceDate, eventId, event,
}: SeatableReservationsParams) {
    const service = useServiceReservations(enabled && serviceDate ? organizationId : null, venueId, serviceDate ?? '', serviceDate ?? '');
    const booked = useReservationsByEvent(enabled ? eventId : null, organizationId);

    const reservations = useMemo(() => {
        const all: ScheduleReservation[] = [
            ...(serviceDate ? service.data ?? [] : []).filter((item) => item.serviceDate === serviceDate),
            ...(eventId ? booked.data ?? [] : []),
        ];
        const arrival = (item: ScheduleReservation) => getBookingArrival(item, {timeZone}, event);

        return all
            .filter((item) => item.organizationId === organizationId && item.venueId === venueId && !item.tableId &&
                ACTIVE_RESERVATION_STATUSES.includes(item.status))
            .sort((a, b) => arrival(a) - arrival(b) || a.createdAt.localeCompare(b.createdAt));
    }, [service.data, booked.data, serviceDate, eventId, organizationId, venueId, timeZone, event]);

    const guests = useBookingGuests(organizationId, reservations);

    return {
        reservations,
        guestOf: (item: ScheduleReservation): GuestProfile | undefined => guests.data?.find((guest) => guest.id === item.guestId),
        /** Choosing somebody fills in their name, so nobody can be chosen before the names are here. */
        guestsSettled: guests.isError || (guests.data !== undefined && !guests.isPlaceholderData),
        isLoading: service.isLoading || booked.isLoading,
        isError: service.isError || booked.isError,
    };
}
