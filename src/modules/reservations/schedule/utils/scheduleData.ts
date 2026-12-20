import type {GuestProfile, ScheduleReservation, ServiceReservation, Venue} from '@/types/firestore';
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

export function getScheduleWindow(venue: Venue, date: string, reservations: ScheduleReservation[], timeZone: string) {
    let hours: {start: string; end: string} | null = null;

    try {
        hours = getServiceDayWindow(venue, date);
    } catch {
        // A daylight-saving transition can make a configured wall time invalid.
    }
    let start = Date.parse(hours?.start ?? venueLocalToInstant(date, '00:00', timeZone, 'earlier'));
    let end = Date.parse(hours?.end ?? venueLocalToInstant(addLocalDays(date, 1), '00:00', timeZone, 'later'));

    for (const reservation of reservations) {
        if (reservation.bookingType !== 'service' || reservation.serviceDate !== date || !isScheduleVisible(reservation)) continue;
        const from = Date.parse(reservation.startsAt);
        const through = Date.parse(reservation.endsAt);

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
    reservations: ScheduleReservation[], guests: GuestProfile[], editable: boolean
): ScheduleBooking[] {
    const names = new Map(guests.map((guest) => [guest.id, guestDisplayName(guest)]));

    return reservations.filter((reservation): reservation is ServiceReservation => reservation.bookingType === 'service')
        .filter(isScheduleVisible)
        .map((reservation) => ({
            id: reservation.id,
            guestName: names.get(reservation.guestId) ?? 'Guest',
            guestsCount: reservation.guestsCount,
            tableId: reservation.tableId,
            startsAt: Date.parse(reservation.startsAt),
            endsAt: Date.parse(reservation.endsAt),
            status: reservation.status,
            tag: reservation.tag,
            editable: editable && reservation.status !== 'completed',
        }))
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
