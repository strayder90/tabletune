import type {BookingGuest, ScheduleReservation} from '@/types/firestore';
import {createRowCache} from '@/utils/createRowCache';
import {NO_SHOW_MS} from '@/utils/operations';
import {reservationStatusStyle} from '@modules/reservations/types';
import type {ScheduleTable} from '@modules/reservations/schedule/types';
import {getScheduleBookings, guestDisplayName} from '@modules/reservations/schedule/utils/scheduleData';
import {formatScheduleTime} from '@modules/reservations/schedule/utils/scheduleLayout';

export interface ScheduleRow {
    reservation: ScheduleReservation;
    guestName: string;
    /** Missing without a usable time. */
    startsAt?: number;
    time: string;
    /** Missing while the reservation has no table. */
    tableLabel?: string;
    status: string;
}

const sameWhileUnchanged = createRowCache<ScheduleReservation, ScheduleRow>();

const statusLabel = ({status, bookingType}: ScheduleReservation) => reservationStatusStyle(status, bookingType).label;

/** The day's reservations in the order the guests arrive. */
export function buildScheduleRows(reservations: ScheduleReservation[], guests: BookingGuest[], tables: ScheduleTable[], timeZone: string): ScheduleRow[] {
    // The grid normally labels each booking. Here names are resolved below, including guests without a valid arrival.
    const arrivals = new Map(getScheduleBookings(reservations, [], false, timeZone).map((booking) => [booking.id, booking.startsAt]));
    const names = new Map(guests.map((guest) => [guest.id, guestDisplayName(guest)]));
    const labels = new Map(tables.map((table) => [table.id, table.label]));
    // A booking without a usable time goes last.
    const arrival = (reservation: ScheduleReservation) => arrivals.get(reservation.id) ?? Number.MAX_SAFE_INTEGER;

    return [...reservations].sort((a, b) => arrival(a) - arrival(b)).map((reservation) => {
        const startsAt = arrivals.get(reservation.id);
        const guestName = names.get(reservation.guestId) ?? 'Guest';
        const tableLabel = reservation.tableId ? labels.get(reservation.tableId) ?? 'Other floor map' : undefined;

        return sameWhileUnchanged(reservation, [guestName, tableLabel, startsAt, timeZone], () => ({
            reservation,
            guestName,
            startsAt,
            time: startsAt === undefined ? '—' : formatScheduleTime(startsAt, timeZone),
            tableLabel,
            status: statusLabel(reservation),
        }));
    });
}

/** Whether the guests are still to come: later today, or late but their table still waits for them. Without one they count as late for an hour. */
export function isStillExpected({reservation, startsAt}: ScheduleRow, now: number): boolean {
    if (startsAt === undefined || !(startsAt <= now)) return true;

    return ['pending', 'waiting', 'confirmed', 'arrived'].includes(reservation.status) &&
        (Boolean(reservation.tableId) || now < startsAt + NO_SHOW_MS);
}
