import {shiftScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';
import {instantToVenueParts, venueLocalToInstant} from '@/utils/venue-time';
import type {ServiceReservation, UpdateServiceReservationInput} from '@/types/firestore';

/** Venue-local `YYYY-MM-DDTHH:mm` of an instant, as the form's time fields use it. */
export function localInput(instant: string, timeZone: string): string {
    const {date, time} = instantToVenueParts(instant, timeZone);

    return `${date}T${time}`;
}

/** Exact instants behind the shown times; they settle hours that occur twice when the clocks change. */
export type KnownInstants = {start: string | null; end: string | null};

export function resolveInputInstant(input: string, timeZone: string, known: string | null): string {
    if (known && localInput(known, timeZone) === input) return new Date(known).toISOString();
    const [date, time] = input.split('T');

    return venueLocalToInstant(date, time, timeZone);
}

export function validBookingTimes(date: string, start: string, end: string, timeZone: string, known: KnownInstants): boolean {
    try {
        if (!date || !start) return false;
        const [startDate] = start.split('T');

        if (startDate !== date && startDate !== shiftScheduleDate(date, 1)) return false;
        const from = resolveInputInstant(start, timeZone, known.start);

        if (!end) return Number.isFinite(Date.parse(from));
        const through = resolveInputInstant(end, timeZone, known.end);

        return Date.parse(through) > Date.parse(from);
    } catch {
        return false;
    }
}

export function sameBookingInstant(input: string, timeZone: string, known: string | null, initial: string): boolean {
    try {
        const minute = (instant: string) => Math.floor(Date.parse(instant) / 60_000);

        return minute(resolveInputInstant(input, timeZone, known)) === minute(initial);
    } catch {
        return false;
    }
}

/** New times for a booking after a form changed only its day or start: the length of the stay remains. */
export function moveServiceBooking(
    booking: Pick<ServiceReservation, 'serviceDate' | 'startsAt' | 'endsAt'>, date: string, time: string, timeZone: string
): Pick<UpdateServiceReservationInput, 'serviceDate' | 'startsAt' | 'endsAt'> {
    const shown = instantToVenueParts(booking.startsAt, timeZone);

    if (shown.date === date && shown.time === time) return {};

    const startsAt = venueLocalToInstant(date, time, timeZone);
    const days = Math.round((Date.parse(date) - Date.parse(shown.date)) / 86_400_000);
    const moved = Date.parse(startsAt) - Date.parse(booking.startsAt);

    return {
        serviceDate: shiftScheduleDate(booking.serviceDate, days),
        startsAt,
        endsAt: booking.endsAt ? new Date(Date.parse(booking.endsAt) + moved).toISOString() : null,
    };
}

/**
 * Where a new booking starts by default: now once the venue opened that day, otherwise at opening time.
 * `nextDayBefore` is set for a service that crosses midnight: a start before it belongs to the following day.
 */
export function defaultBookingStart(
    window: {start: string; end: string} | null, date: string, timeZone: string, now: number
): {time: string; nextDayBefore?: string} | null {
    if (!window) return null;

    const isOpen = Date.parse(window.start) <= now &&
        (now < Date.parse(window.end) || instantToVenueParts(new Date(now).toISOString(), timeZone).date === date);
    // Five-minute steps, rounded down so a guest who sits down now is never booked for later.
    const start = isOpen ? new Date(Math.floor(now / 300_000) * 300_000).toISOString() : window.start;
    const closes = instantToVenueParts(window.end, timeZone);

    return {time: instantToVenueParts(start, timeZone).time, ...(closes.date > date && closes.time !== '00:00' ? {nextDayBefore: closes.time} : {})};
}
