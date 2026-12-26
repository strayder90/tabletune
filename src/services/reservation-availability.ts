import type {Event, EventStatus, ReservationStatus, ScheduleReservation} from '@/types/firestore';
import {
    DEFAULT_STAY_MS, getBookingArrival, getEventTableEnd, getServiceBookingEnd, getServiceHoldEnd, getTableRelease, isGuestPresent, type VenueHours,
} from '@/utils/operations';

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

/** Events in these states no longer keep any table. */
const CLOSED_EVENT_STATUSES: EventStatus[] = ['cancelled', 'completed'];

type BookedEvent = Pick<Event, 'startDate' | 'endDate' | 'status'>;

/**
 * The time a booking is planned to keep its table: a day-to-day booking until its end or for the normal stay,
 * an event booking from the arrival of its guests until the venue closes. `event` is only needed for event bookings.
 */
export function bookingInterval(
    reservation: ScheduleReservation,
    venue: VenueHours,
    event?: BookedEvent | null
): TableBookingInterval | null {
    if (!reservation.tableId || !ACTIVE_RESERVATION_STATUSES.includes(reservation.status ?? 'pending')) return null;

    const status = reservation.status ?? 'pending';

    if (reservation.bookingType === 'service') {
        const start = Date.parse(reservation.startsAt);
        const end = getServiceBookingEnd(reservation);

        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new RangeError('Invalid booking interval');

        return {kind: 'service', eventId: null, start, end, serviceDate: reservation.serviceDate, status};
    }

    const eventDate = reservation.date?.slice(0, 10);
    const end = event && !CLOSED_EVENT_STATUSES.includes(event.status) ? getEventTableEnd(event, venue) : null;

    return {
        kind: 'event', eventId: reservation.eventId || null, start: end === null ? null : getBookingArrival(reservation, venue, event), end,
        ...(eventDate ? {eventDate} : {}), status,
    };
}

/** One venue has one set of tables, so two bookings conflict whenever their times overlap. */
export function bookingsConflict(a: TableBookingInterval, b: TableBookingInterval): boolean {
    if (a.kind === 'event' && b.kind === 'event') {
        if (a.eventId && a.eventId === b.eventId) return true;

        // Very old bookings name no event; only their date can tell them apart.
        if (!a.eventId || !b.eventId) return !a.eventDate || !b.eventDate || a.eventDate === b.eventDate;
    }

    // Without times (a cancelled or deleted event) a booking holds nothing for others.
    if (a.start === null || a.end === null || b.start === null || b.end === null) return false;

    return a.start < b.end && b.start < a.end;
}

/** Whether a booking still keeps its table: nobody freed it, and it was not given up because the guests did not come. */
export function keepsTable(reservation: ScheduleReservation, venue: VenueHours, now: number, event?: BookedEvent | null): boolean {
    return Boolean(reservation.tableId) && ACTIVE_RESERVATION_STATUSES.includes(reservation.status ?? 'pending') &&
        now < getTableRelease(reservation, venue, event);
}

/**
 * A day-to-day booking as everybody should see it. Nothing runs on a server that could write it down when guests do not come,
 * so whoever reads such a booking after its hour sees it back on the waiting list, without its table.
 */
export function withoutUnclaimedTable<T extends ScheduleReservation>(booking: T, now: number): T {
    if (booking.bookingType !== 'service' || !booking.tableId || isGuestPresent(booking) || keepsTable(booking, {}, now) ||
        !ACTIVE_RESERVATION_STATUSES.includes(booking.status ?? 'pending')) return booking;

    return {...booking, tableId: null, status: 'waiting'};
}

/** The time a booking asks for. Guests who sit down after their planned time need the table from now on. */
export function requestedInterval(
    reservation: ScheduleReservation, venue: VenueHours, now: number, event?: BookedEvent | null
): TableBookingInterval | null {
    const interval = bookingInterval(reservation, venue, event);

    if (interval?.kind !== 'service' || !isGuestPresent(reservation) || interval.end! > now) return interval;

    return {...interval, end: now + DEFAULT_STAY_MS};
}

/** Whether a booking that is already there takes the table away from the wanted one. An unreadable one always does. */
export function isTableTaken(
    existing: ScheduleReservation, wanted: TableBookingInterval, venue: VenueHours, now: number, event?: BookedEvent | null
): boolean {
    try {
        const interval = bookingInterval(existing, venue, event);

        if (!interval || !keepsTable(existing, venue, now, event)) return false;

        return bookingsConflict(wanted, existing.bookingType === 'service'
            ? {...interval, end: getServiceHoldEnd(existing, now)} : interval);
    } catch {
        return true;
    }
}

export interface TimeSpan {
    start: number;
    end: number;
}

/** When one table is taken by the given bookings. One with unreadable times is left out here; saving still refuses its table. */
export function getTakenTimes(bookings: ScheduleReservation[], venue: VenueHours, now: number, event?: BookedEvent | null): TimeSpan[] {
    return bookings.flatMap((booking) => {
        try {
            const interval = keepsTable(booking, venue, now, event) ? bookingInterval(booking, venue, event) : null;

            if (!interval || interval.start === null || interval.end === null) return [];

            return [{start: interval.start, end: booking.bookingType === 'service' ? getServiceHoldEnd(booking, now) : interval.end}];
        } catch {
            return [];
        }
    });
}

/** The first moment from the given one on at which the table is free. */
export function getNextFreeTime(taken: TimeSpan[], from: number): number {
    return [...taken].sort((a, b) => a.start - b.start).reduce((free, {start, end}) => start <= free && free < end ? end : free, from);
}

/** When the next guests need a table that is free at the given moment. `Infinity` without any. */
export function getFreeUntil(taken: TimeSpan[], from: number): number {
    return Math.min(...taken.filter(({start}) => start > from).map(({start}) => start), Infinity);
}

/** Whether a changed booking still keeps its table for exactly the same time as before. */
export function holdsSameTime(before: TableBookingInterval, after: TableBookingInterval): boolean {
    return before.kind === after.kind && before.eventId === after.eventId && before.start === after.start && before.end === after.end &&
        (Boolean(after.eventId) || before.eventDate === after.eventDate);
}
