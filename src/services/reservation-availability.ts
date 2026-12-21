import type {ReservationStatus, ScheduleReservation, Venue} from '@/types/firestore';
import {addLocalDays, venueLocalToInstant} from '@/utils/venue-time';

export const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = ['pending', 'confirmed', 'arrived', 'checked_in', 'waiting'];

export interface TableBookingInterval {
    kind: 'event' | 'service';
    eventId: string | null;
    start: number | null;
    end: number | null;
    eventDate?: string;
    serviceDate?: string;
    status?: ReservationStatus;
}

export function refreshBookingInterval(interval: TableBookingInterval, venue: Pick<Venue, 'timeZone'>): TableBookingInterval {
    if (interval.kind !== 'event' || !interval.eventDate) return interval;

    return {...legacyInterval(interval.eventId, interval.eventDate, venue), status: interval.status};
}

function legacyInterval(eventId: string | null, date: string | undefined, venue: Pick<Venue, 'timeZone'>): TableBookingInterval {
    const unknown: TableBookingInterval = {kind: 'event', eventId, start: null, end: null};

    if (!date) return unknown;

    try {
        const next = addLocalDays(date, 1);
        const start = venue.timeZone
            ? Date.parse(venueLocalToInstant(date, '00:00', venue.timeZone, 'earlier'))
            : Date.parse(date + 'T00:00:00Z') - 14 * 3_600_000;
        const end = venue.timeZone
            ? Date.parse(venueLocalToInstant(next, '00:00', venue.timeZone, 'later'))
            : Date.parse(next + 'T00:00:00Z') + 14 * 3_600_000;

        return {...unknown, eventDate: date, start, end};
    } catch {
        return unknown;
    }
}

/** Bookings reserve their table for the service date or event, regardless of arrival time. */
export function bookingInterval(
    reservation: ScheduleReservation,
    venue: Pick<Venue, 'timeZone'>
): TableBookingInterval | null {
    if (!reservation.tableId || !ACTIVE_RESERVATION_STATUSES.includes(reservation.status ?? 'pending')) return null;

    if (reservation.bookingType === 'service') {
        const start = Date.parse(reservation.startsAt);
        const end = reservation.endsAt ? Date.parse(reservation.endsAt) : null;

        if (!Number.isFinite(start) || (end !== null && (!Number.isFinite(end) || end <= start))) throw new RangeError('Invalid booking interval');

        return {kind: 'service', eventId: null, start, end, serviceDate: reservation.serviceDate, status: reservation.status ?? 'pending'};
    }

    return {...legacyInterval(reservation.eventId || null, reservation.date?.slice(0, 10), venue), status: reservation.status ?? 'pending'};
}

export function bookingsConflict(a: TableBookingInterval, b: TableBookingInterval): boolean {
    // Restaurant service and each event have independent reservation lists.
    if (a.kind !== b.kind) return false;

    if (a.kind === 'event' && a.eventId && b.eventId && a.eventId !== b.eventId) return false;

    if (a.kind === 'event' && b.kind === 'event' && a.eventId && a.eventId === b.eventId) return true;

    const dateA = a.kind === 'service' ? a.serviceDate : a.eventDate;
    const dateB = b.kind === 'service' ? b.serviceDate : b.eventDate;

    return !dateA || !dateB || dateA === dateB;
}
