import type {GuestProfile, ScheduleReservation} from '@/types/firestore';
import {getScheduleBookings, isScheduleVisible} from '@modules/reservations/schedule/utils/scheduleData';
import {formatScheduleTime} from '@modules/reservations/schedule/utils/scheduleLayout';

function countGuests(items: {guestsCount: number}[]): number {
    return items.reduce((total, item) => total + item.guestsCount, 0);
}

/** An event booking on the wait list has no place yet; a waiting restaurant booking already holds its table. */
function isOnWaitList({bookingType, status}: ScheduleReservation): boolean {
    return bookingType !== 'service' && status === 'waiting';
}

/** Figures about the guests of one day. `reservations` must already be limited to that day. */
export function getGuestOverview(reservations: ScheduleReservation[], guests: GuestProfile[], timeZone: string, now: number) {
    const visible = reservations.filter(isScheduleVisible);
    const waiting = visible.filter(isOnWaitList);
    const came = visible.filter(({status}) => status === 'checked_in' || status === 'completed');
    const toCome = visible.filter((item) => !waiting.includes(item) && !came.includes(item));
    const toComeIds = new Set(toCome.map((item) => item.id));
    const bookings = getScheduleBookings(visible, guests, false, timeZone).sort((a, b) => a.startsAt - b.startsAt);

    const waitingIds = new Set(waiting.map((item) => item.id));
    const hourCounts = new Map<string, number>();
    const tagCounts = new Map<string, number>();

    // The clock hour in the venue; only hours with arrivals are listed. The wait list has no arrival to count.
    for (const booking of bookings.filter(({id}) => !waitingIds.has(id))) {
        const hour = `${formatScheduleTime(booking.startsAt, timeZone).slice(0, 2)}:00`;
        hourCounts.set(hour, (hourCounts.get(hour) ?? 0) + booking.guestsCount);
    }

    for (const {tag} of visible) {
        if (tag) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }

    const total = countGuests(visible);
    const hours = [...hourCounts].map(([label, count]) => ({label, guests: count}));

    return {
        total,
        checkedIn: countGuests(came),
        expected: countGuests(toCome),
        waitList: countGuests(waiting),
        withoutTable: countGuests(toCome.filter((item) => !item.tableId)),
        average: visible.length ? total / visible.length : 0,
        hours,
        busiest: [...hours].sort((a, b) => b.guests - a.guests)[0],
        next: bookings.find((booking) => booking.startsAt >= now && toComeIds.has(booking.id)),
        largest: [...bookings].sort((a, b) => b.guestsCount - a.guestsCount)[0],
        tags: [...tagCounts].map(([tag, count]) => ({tag, count})).sort((a, b) => b.count - a.count),
    };
}
