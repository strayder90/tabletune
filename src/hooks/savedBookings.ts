import type {ScheduleReservation} from '@/types/firestore';

/** Which bookings a query holds, so that one saved on this device goes where the database will report it, and nowhere else. */
export interface BookingScope {
    holds: (booking: ScheduleReservation) => boolean;
    /** Sorts as text the way the database sorts the answer. */
    position: (booking: ScheduleReservation) => string;
}

/** What a save on this device left in the database. */
export interface SavedBooking {
    id: string;
    /** `null` when it was deleted. */
    booking: ScheduleReservation | null;
    /**
     * When the server had written the version that this save replaced: empty when that is not known, `null` for a new booking.
     * Nobody tells this device the time of the new version, but every report of it, or of a later one, is newer than this.
     */
    replaced: string | null;
    /** An earlier save of the same booking has not been reported either, so a list without the booking says nothing yet. */
    isAwaited?: boolean;
    /** Read from the database after the save, so a list without the booking agrees with it. */
    isChecked?: boolean;
}

/** A query holds a list, or one booking that may be missing. */
const toList = (value: unknown): ScheduleReservation[] => Array.isArray(value) ? value : value ? [value as ScheduleReservation] : [];
const findBooking = (value: unknown, id: string) => toList(value).find((item) => item.id === id);

/** Compares only times of the server. The clock of this device can be wrong. */
export function isOutdated(booking: ScheduleReservation, {replaced}: Pick<SavedBooking, 'replaced'>): boolean {
    return replaced !== null && (booking.updatedAt ?? '') <= replaced;
}

/** Whether an answer holds the saved version of the booking, or a newer one. */
export function isKnown(save: SavedBooking, reported: unknown): boolean {
    const booking = findBooking(reported, save.id);

    return booking !== undefined && !isOutdated(booking, save);
}

/**
 * Whether an answer of the database already knows of a save, or of something newer. `before` is what the same listener
 * reported last: a booking that was there as this save found it, and is gone now, was moved or deleted after the save.
 */
export function isReported(save: SavedBooking, scope: BookingScope, reported: unknown, before?: unknown): boolean {
    if (findBooking(reported, save.id)) return isKnown(save, reported);

    const last = findBooking(before, save.id);

    if (last && (last.updatedAt ?? '') >= (save.replaced ?? '')) return true;

    const isExpected = save.booking !== null && scope.holds(save.booking);

    return !isExpected && (!save.isAwaited || Boolean(save.isChecked));
}

/** The same answer with the saved booking in its place, or without it where it no longer belongs. All others stay the same objects. */
export function withSavedBooking({id, booking}: SavedBooking, {holds, position}: BookingScope, value: unknown): unknown {
    const bookings = toList(value);
    const changed = bookings.filter((item) => item.id !== id);

    if (booking && holds(booking)) {
        const next = changed.findIndex((item) => position(item) > position(booking));

        changed.splice(next === -1 ? changed.length : next, 0, booking);
    } else if (changed.length === bookings.length) {
        return value;
    }

    return Array.isArray(value) ? changed : changed[0] ?? null;
}
