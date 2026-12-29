import {bookingInterval, keepsTable} from '@/services/reservation-availability';
import type {BookingGuest, Event, GuestName, Reservation, ScheduleReservation, ServiceReservation, Venue} from '@/types/firestore';
import {DEFAULT_STAY_MS, getServiceHoldEnd, isGuestPresent, type EventWindow, type VenueHours} from '@/utils/operations';
import {normalizeSearchText} from '@/utils/search';
import {addLocalDays, getServiceDayWindow, venueLocalToInstant} from '@/utils/venue-time';
import type {ScheduleBooking, ScheduleTable} from '@modules/reservations/schedule/types';

/**
 * The day a booking is planned on. An event lasts through the night, so its guests can have the date before or after it:
 * with `event` those count for the date of the event.
 */
export function reservationDate(reservation: ScheduleReservation, event?: Pick<Event, 'id' | 'startDate'> | null): string {
    if (reservation.bookingType === 'service') return reservation.serviceDate;

    const date = reservation.date.slice(0, 10);

    if (event?.id !== reservation.eventId) return date;

    const eventDate = event.startDate.slice(0, 10);

    return [addLocalDays(eventDate, -1), addLocalDays(eventDate, 1)].includes(date) ? eventDate : date;
}

export function isCancelled(reservation: ScheduleReservation): boolean {
    return reservation.status === 'cancelled' || reservation.status === 'no_show';
}

const HOUR_MS = 3_600_000;

export function isScheduleVisible(reservation: ScheduleReservation): boolean {
    return !isCancelled(reservation) && !(reservation.bookingType === 'service' && reservation.status === 'completed');
}

/** Working hours of a day; a daylight-saving transition can make a configured wall time invalid. */
export function getServiceDayWindowOrNull(venue: Pick<Venue, 'timeZone' | 'serviceHours'>, date: string) {
    try {
        return getServiceDayWindow(venue, date);
    } catch {
        return null;
    }
}

/**
 * The hours the grid shows: those of the event when there is one, otherwise the working hours, widened to fit every booking of the day.
 * Tables booked for an event that starts after closing time show for its first hour.
 */
export function getScheduleWindow(
    venue: Venue, date: string, reservations: ScheduleReservation[], timeZone: string, event: {start: number; end: number} | null = null,
    otherBookings: ScheduleBooking[] = []
) {
    const hours = getServiceDayWindowOrNull(venue, date);
    let start = event?.start ?? Date.parse(hours?.start ?? venueLocalToInstant(date, '00:00', timeZone, 'earlier'));
    let end = event?.end ?? Date.parse(hours?.end ?? venueLocalToInstant(addLocalDays(date, 1), '00:00', timeZone, 'later'));

    for (const booking of getScheduleBookings(reservations, [], false, timeZone)) {
        const from = booking.startsAt;
        const through = booking.endsAt;

        if (Number.isFinite(from) && Number.isFinite(through) && through > from) {
            start = Math.min(start, from);
            end = Math.max(end, through);
        }
    }

    for (const booking of otherBookings) end = Math.max(end, booking.startsAt + HOUR_MS);

    return {start, end};
}

export function guestDisplayName(guest: GuestName | undefined): string {
    return guest ? `${guest.firstName} ${guest.lastName}`.trim() || 'Guest' : 'Guest';
}

export function getGuestSearchMatches(reservations: ScheduleReservation[], guests: BookingGuest[], query: string): Set<string> {
    const search = normalizeSearchText(query);

    if (!search) return new Set();
    const names = new Map(guests.map((guest) => [guest.id, normalizeSearchText(guestDisplayName(guest))]));

    return new Set(reservations.filter((item) => names.get(item.guestId)?.includes(search)).map((item) => item.id));
}

function guestNames(guests: BookingGuest[]): Map<string, string> {
    return new Map(guests.map((guest) => [guest.id, guestDisplayName(guest)]));
}

/** With `live`, guests who stay longer than planned are drawn until now. */
export function getScheduleBookings(
    reservations: ScheduleReservation[], guests: BookingGuest[], editable: boolean, timeZone: string = 'UTC', live?: {venue: VenueHours; now: number}
): ScheduleBooking[] {
    const names = guestNames(guests);

    return reservations.filter(isScheduleVisible).flatMap((reservation) => {
        let start: number;

        try {
            start = reservation.bookingType === 'service' ? Date.parse(reservation.startsAt)
                : Date.parse(venueLocalToInstant(reservation.date.slice(0, 10), reservation.time, timeZone));
        } catch {
            return [];
        }

        const end = reservation.bookingType === 'service' && reservation.endsAt ? Date.parse(reservation.endsAt) : null;
        const plannedEnd = end ?? start + (reservation.bookingType === 'service' ? DEFAULT_STAY_MS : 30 * 60_000);
        const staysLonger = Boolean(live && reservation.bookingType === 'service' && isGuestPresent(reservation) && live.now > plannedEnd &&
            keepsTable(reservation, live.venue, live.now));

        return [{
            id: reservation.id,
            guestName: names.get(reservation.guestId) ?? 'Guest',
            guestsCount: reservation.guestsCount,
            tableId: reservation.tableId,
            startsAt: start,
            // Without an end a table is kept for the normal stay. An event booking keeps it for the whole
            // event, so there only a marker shows when the guests arrive.
            endsAt: staysLonger ? live!.now : plannedEnd,
            arrivalOnly: end === null || staysLonger,
            status: reservation.status,
            tag: reservation.tag,
            editable: editable && reservation.status !== 'completed',
        }];
    })
        .filter((booking) => Number.isFinite(booking.startsAt) && booking.endsAt > booking.startsAt);
}

/** Tables booked for an event, as the day-to-day plan shows them: taken from the arrival of the guests until closing time. */
export function getEventBlocks(
    reservations: Reservation[], events: Event[], guests: BookingGuest[], venue: VenueHours, now: number
): ScheduleBooking[] {
    const names = guestNames(guests);

    return reservations.flatMap((reservation) => {
        const event = events.find(({id}) => id === reservation.eventId);
        const interval = event && keepsTable(reservation, venue, now, event) ? bookingInterval(reservation, venue, event) : null;

        return interval?.start && interval.end
            ? [otherBooking(reservation, names, {start: interval.start, end: interval.end}, event!.name)] : [];
    });
}

/** Tables that day-to-day guests still have when an event begins. */
export function getDayToDayBlocks(reservations: ServiceReservation[], guests: BookingGuest[], now: number, editable: boolean): ScheduleBooking[] {
    const names = guestNames(guests);

    return reservations.map((reservation) => ({
        ...otherBooking(reservation, names, {start: Date.parse(reservation.startsAt), end: getServiceHoldEnd(reservation, now)}, 'Day to day'), editable, arrivalOnly: true,
    }));
}

function otherBooking(reservation: ScheduleReservation, names: Map<string, string>, time: EventWindow, bookedFor: string): ScheduleBooking {
    return {
        id: reservation.id, guestName: names.get(reservation.guestId) ?? 'Guest', guestsCount: reservation.guestsCount,
        tableId: reservation.tableId ?? null, startsAt: time.start, endsAt: time.end, status: reservation.status, editable: false, bookedFor,
    };
}

export function getScheduleMetrics(reservations: ScheduleReservation[], tables: ScheduleTable[], otherBookings: ScheduleBooking[] = []) {
    const valid = reservations.filter(isScheduleVisible);
    const tableIds = new Set(tables.map((table) => table.id));
    const seated = new Set([...valid, ...otherBookings].filter((reservation) => reservation.status === 'checked_in' && reservation.tableId && tableIds.has(reservation.tableId))
        .map((reservation) => reservation.tableId));

    return {
        reservations: valid.length,
        guests: valid.reduce((total, reservation) => total + reservation.guestsCount, 0),
        seatedTables: seated.size,
        totalTables: tables.length,
        occupancy: tables.length ? Math.round(seated.size / tables.length * 100) : 0,
    };
}
