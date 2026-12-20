import type {ReservationStatus, ScheduleReservation, Venue} from '@/types/firestore';
import {addLocalDays, venueLocalToInstant} from '@/utils/venue-time';

export const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = ['pending', 'confirmed', 'arrived', 'checked_in', 'waiting'];

export interface TableBookingInterval {
    kind: 'event' | 'service';
    eventId: string | null;
    start: number | null;
    end: number | null;
    eventDate?: string;
}

export function refreshBookingInterval(interval: TableBookingInterval, venue: Pick<Venue, 'timeZone'>): TableBookingInterval {
    if (interval.kind !== 'event' || !interval.eventDate) return interval;

    return legacyInterval(interval.eventId, interval.eventDate, venue);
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

/** Legacy bookings have no end time. Reserve their whole local date conservatively. */
export function bookingInterval(
    reservation: ScheduleReservation,
    venue: Pick<Venue, 'timeZone'>
): TableBookingInterval | null {
    if (!reservation.tableId || !ACTIVE_RESERVATION_STATUSES.includes(reservation.status ?? 'pending')) return null;

    if (reservation.bookingType === 'service') {
        const start = Date.parse(reservation.startsAt);
        const end = Date.parse(reservation.endsAt);

        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new RangeError('Invalid booking interval');

        return {kind: 'service', eventId: null, start, end};
    }

    return legacyInterval(reservation.eventId || null, reservation.date?.slice(0, 10), venue);
}

export function bookingsConflict(a: TableBookingInterval, b: TableBookingInterval): boolean {
    // Preserve the established one-table-per-event rule for event bookings.
    if (a.kind === 'event' && b.kind === 'event' && a.eventId && a.eventId === b.eventId) return true;

    if (a.start === null || a.end === null || b.start === null || b.end === null) return true;

    return a.start < b.end && b.start < a.end;
}
