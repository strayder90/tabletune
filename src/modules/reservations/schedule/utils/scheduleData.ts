import type {GuestProfile, ScheduleReservation, Venue} from '@/types/firestore';
import {DEFAULT_STAY_MS} from '@/utils/operations';
import {addLocalDays, getServiceDayWindow, venueLocalToInstant} from '@/utils/venue-time';
import type {ScheduleBooking, ScheduleTable} from '@modules/reservations/schedule/types';

export function reservationDate(reservation: ScheduleReservation): string {
    return reservation.bookingType === 'service' ? reservation.serviceDate : reservation.date.slice(0, 10);
}

export function isCancelled(reservation: ScheduleReservation): boolean {
    return reservation.status === 'cancelled' || reservation.status === 'no_show';
}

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

/** The hours the grid shows: those of the event when there is one, otherwise the working hours, widened to fit every booking. */
export function getScheduleWindow(
    venue: Venue, date: string, reservations: ScheduleReservation[], timeZone: string, event: {start: number; end: number} | null = null
) {
    const hours = getServiceDayWindowOrNull(venue, date);
    let start = event?.start ?? Date.parse(hours?.start ?? venueLocalToInstant(date, '00:00', timeZone, 'earlier'));
    let end = event?.end ?? Date.parse(hours?.end ?? venueLocalToInstant(addLocalDays(date, 1), '00:00', timeZone, 'later'));

    for (const booking of getScheduleBookings(reservations.filter((item) => reservationDate(item) === date), [], false, timeZone)) {
        const from = booking.startsAt;
        const through = booking.endsAt;

        if (Number.isFinite(from) && Number.isFinite(through) && through > from) {
            start = Math.min(start, from);
            end = Math.max(end, through);
        }
    }

    return {start, end};
}

export function guestDisplayName(guest: GuestProfile | undefined): string {
    return guest ? `${guest.firstName} ${guest.lastName}`.trim() || 'Guest' : 'Guest';
}

export function getGuestSearchMatches(reservations: ScheduleReservation[], guests: GuestProfile[], query: string): Set<string> {
    const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();
    const search = normalize(query);

    if (!search) return new Set();
    const names = new Map(guests.map((guest) => [guest.id, normalize(guestDisplayName(guest))]));

    return new Set(reservations.filter((item) => names.get(item.guestId)?.includes(search)).map((item) => item.id));
}

export function getScheduleBookings(
    reservations: ScheduleReservation[], guests: GuestProfile[], editable: boolean, timeZone: string = 'UTC'
): ScheduleBooking[] {
    const names = new Map(guests.map((guest) => [guest.id, guestDisplayName(guest)]));

    return reservations.filter(isScheduleVisible).flatMap((reservation) => {
        let start: number;

        try {
            start = reservation.bookingType === 'service' ? Date.parse(reservation.startsAt)
                : Date.parse(venueLocalToInstant(reservation.date.slice(0, 10), reservation.time, timeZone));
        } catch {
            return [];
        }

        const end = reservation.bookingType === 'service' && reservation.endsAt ? Date.parse(reservation.endsAt) : null;
        const arrivalOnly = end === null;

        return [{
            id: reservation.id,
            guestName: names.get(reservation.guestId) ?? 'Guest',
            guestsCount: reservation.guestsCount,
            tableId: reservation.tableId,
            startsAt: start,
            // Without an end a table is kept for the normal stay. An event booking keeps it for the whole
            // event, so there only a marker shows when the guests arrive.
            endsAt: end ?? start + (reservation.bookingType === 'service' ? DEFAULT_STAY_MS : 30 * 60_000),
            arrivalOnly,
            status: reservation.status,
            tag: reservation.tag,
            editable: editable && reservation.status !== 'completed',
        }];
    })
        .filter((booking) => Number.isFinite(booking.startsAt) && booking.endsAt > booking.startsAt);
}

export function getScheduleMetrics(reservations: ScheduleReservation[], tables: ScheduleTable[]) {
    const valid = reservations.filter(isScheduleVisible);
    const tableIds = new Set(tables.map((table) => table.id));
    const seated = new Set(valid.filter((reservation) => reservation.status === 'checked_in' && reservation.tableId && tableIds.has(reservation.tableId))
        .map((reservation) => reservation.tableId));

    return {
        reservations: valid.length,
        guests: valid.reduce((total, reservation) => total + reservation.guestsCount, 0),
        seatedTables: seated.size,
        totalTables: tables.length,
        occupancy: tables.length ? Math.round(seated.size / tables.length * 100) : 0,
    };
}
