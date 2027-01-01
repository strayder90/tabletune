import {getServiceDayWindowOrNull} from '@modules/reservations/schedule/utils/scheduleData';
import {shiftScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';
import {instantToVenueParts, venueLocalToInstant} from '@/utils/venue-time';
import {getFreeUntil, getNextFreeTime, type TimeSpan} from '@/services/reservation-availability';
import type {ServiceReservation, UpdateServiceReservationInput, Venue} from '@/types/firestore';
import {getServiceBookingEnd, isGuestPresent} from '@/utils/operations';
import {InvalidInputError} from '@/services/errors';

const DAY_MS = 24 * 3_600_000;

/** Venue-local `YYYY-MM-DDTHH:mm` of an instant, as the form's time fields use it. */
export function localInput(instant: string, timeZone: string): string {
    const {date, time} = instantToVenueParts(instant, timeZone);

    return `${date}T${time}`;
}

/** When the venue closes on a work date; no booking starts or ends after it. */
export interface ClosingTime {
    at: number;
    /** The same moment as the time fields write it. */
    local: string;
}

/** `null` when the venue has no hours on that date. */
export function getClosingTime(venue: Pick<Venue, 'timeZone' | 'serviceHours'> & {timeZone: string}, date: string): ClosingTime | null {
    const hours = getServiceDayWindowOrNull(venue, date);

    return hours && {at: Date.parse(hours.end), local: localInput(hours.end, venue.timeZone)};
}

export function describeClosingTime(closes: ClosingTime): string {
    return `The venue closes at ${closes.local.slice(11)}.`;
}

/** Venue-local start of a booking: a time before a closing after midnight belongs to the following day. */
export function toStartInput(date: string, time: string, closes: ClosingTime | null): string {
    const [closingDate, closingTime] = closes?.local.split('T') ?? [];

    return `${closingDate && closingTime && closingDate > date && time < closingTime ? shiftScheduleDate(date, 1) : date}T${time}`;
}

/** Venue-local end of a booking: a time at or before the start belongs to the following day. */
export function toEndInput(start: string, time: string): string {
    const [startDate, startTime] = start.split('T') as [string, string];

    return `${time <= startTime ? shiftScheduleDate(startDate, 1) : startDate}T${time}`;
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

/** New times for a booking after a form changed only its day or start: the length of the stay remains, up to closing time. */
export function moveServiceBooking(
    booking: Pick<ServiceReservation, 'serviceDate' | 'startsAt' | 'endsAt'>, date: string, time: string,
    venue: Pick<Venue, 'timeZone' | 'serviceHours'> & {timeZone: string}
): Pick<UpdateServiceReservationInput, 'serviceDate' | 'startsAt' | 'endsAt'> {
    const {timeZone} = venue;
    const shown = instantToVenueParts(booking.startsAt, timeZone);

    if (shown.date === date && shown.time === time) return {};

    const startsAt = venueLocalToInstant(date, time, timeZone);
    const days = Math.round((Date.parse(date) - Date.parse(shown.date)) / 86_400_000);
    const moved = Date.parse(startsAt) - Date.parse(booking.startsAt);
    const serviceDate = shiftScheduleDate(booking.serviceDate, days);
    const closes = getClosingTime(venue, serviceDate);

    if (closes && Date.parse(startsAt) >= closes.at) throw new InvalidInputError(describeClosingTime(closes));

    return {
        serviceDate,
        startsAt,
        endsAt: booking.endsAt ? new Date(Math.min(Date.parse(booking.endsAt) + moved, closes?.at ?? Infinity)).toISOString() : null,
    };
}

/** When guests who are given a table sit down: now if they are late today. A booking of an earlier day keeps its own times. */
export function getSeatingTime(booking: Pick<ServiceReservation, 'startsAt' | 'status'>, now: number): number {
    const planned = Date.parse(booking.startsAt);
    const isLate = !isGuestPresent(booking) && now > planned && now < planned + DAY_MS;

    return isLate ? Math.max(planned, Math.floor(now / 60_000) * 60_000) : planned;
}

/**
 * The times of a booking that is given a table: from now on when its own time has begun, and only until the next guests need
 * the table or the venue closes. `until` is when those guests come, if that is the same day. `null` when somebody has the table
 * at that moment.
 */
export function fitStayAtTable(
    booking: Pick<ServiceReservation, 'startsAt' | 'endsAt' | 'status'>, taken: TimeSpan[], now: number, closes: ClosingTime | null
): {changes: Pick<UpdateServiceReservationInput, 'startsAt' | 'endsAt'>; until: number | null} | null {
    const planned = Date.parse(booking.startsAt);
    const plannedEnd = getServiceBookingEnd(booking);
    const start = getSeatingTime(booking, now);

    if (getNextFreeTime(taken, start) !== start) return null;

    const nextGuests = getFreeUntil(taken, start);
    // Guests who are seated after closing time keep the length of their stay: there is nothing left to cut it to.
    const closing = closes && closes.at > start ? closes.at : Infinity;
    const end = Math.min(start + plannedEnd - planned, nextGuests, closing);

    return {
        changes: {
            ...(start === planned ? {} : {startsAt: new Date(start).toISOString()}),
            ...(end === plannedEnd ? {} : {endsAt: new Date(end).toISOString()}),
        },
        // Without opening hours nobody knows where the day ends, so only guests who cut the stay short count.
        until: end === nextGuests || (closing !== Infinity && nextGuests < closing) ? nextGuests : null,
    };
}

/** Where a new booking starts by default: now once the venue opened that day, otherwise at opening time. */
export function defaultBookingStart(
    window: {start: string; end: string} | null, date: string, timeZone: string, now: number
): string | null {
    if (!window) return null;

    const isOpen = Date.parse(window.start) <= now &&
        (now < Date.parse(window.end) || instantToVenueParts(new Date(now).toISOString(), timeZone).date === date);
    // Five-minute steps, rounded down so a guest who sits down now is never booked for later.
    const start = isOpen ? new Date(Math.floor(now / 300_000) * 300_000).toISOString() : window.start;

    return instantToVenueParts(start, timeZone).time;
}
