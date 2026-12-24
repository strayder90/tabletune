import type {Event, ServiceReservation, Venue} from '@/types/firestore';
import {
    addLocalDays, getServiceDayWindow, getServicePeriods, getVenueServiceDate, getVenueToday, instantToVenueParts, resolveVenueTimeZone,
    venueLocalToInstant,
} from '@/utils/venue-time';

/** How long a day-to-day booking keeps its table when nobody entered an end time. */
export const DEFAULT_STAY_MS = 2 * 3_600_000;

const DAY_MS = 24 * 3_600_000;
/** Ends an event when the venue has no day-to-day opening time that could end it. */
const FALLBACK_EVENT_END = '06:00';
/** Starts a new event on a day without a closing time to start from. */
const FALLBACK_EVENT_START = '20:00';

export type VenueHours = Partial<Pick<Venue, 'dayToDayBusiness' | 'timeZone' | 'serviceHours'>>;
type EventTimes = Pick<Event, 'startDate' | 'endDate'>;

export interface EventWindow {
    start: number;
    end: number;
}

export type EventPhase = 'upcoming' | 'live' | 'past';
/** Where the clock is in today's working hours. A day without working hours counts as over. */
export type ServicePhase = 'before' | 'open' | 'over';

function withTimeZone<T extends VenueHours>(venue: T): T & {timeZone: string} {
    return {...venue, timeZone: resolveVenueTimeZone(venue.timeZone).timeZone};
}

function localToMs(date: string, time: string, timeZone: string): number {
    try {
        return Date.parse(venueLocalToInstant(date, time, timeZone, 'earlier'));
    } catch {
        // When summer time starts the clock skips an hour: an event until 02:30 then ends at 03:30.
        const [hours, minutes] = time.split(':');

        return Date.parse(venueLocalToInstant(date, `${String(Number(hours) + 1).padStart(2, '0')}:${minutes}`, timeZone, 'earlier'));
    }
}

function serviceStarts(venue: VenueHours & {timeZone: string}, date: string): number[] {
    try {
        return getServicePeriods(venue, date).map((period) => Date.parse(period.start));
    } catch {
        return [];
    }
}

/** An event runs until the venue opens again for its day-to-day business. */
function defaultEventEnd(date: string, start: number, venue: VenueHours & {timeZone: string}): number {
    const nextDate = addLocalDays(date, 1);

    if (venue.dayToDayBusiness) {
        const opening = [...serviceStarts(venue, date), ...serviceStarts(venue, nextDate)]
            .filter((opens) => opens > start && opens <= start + DAY_MS);

        if (opening.length) return Math.min(...opening);
    }

    const sameDay = localToMs(date, FALLBACK_EVENT_END, venue.timeZone);

    return sameDay > start ? sameDay : localToMs(nextDate, FALLBACK_EVENT_END, venue.timeZone);
}

/** The start time to suggest for a new event, as `HH:mm`: the moment the day-to-day business closes that day. */
export function suggestEventStartTime(date: string, venue: VenueHours): string {
    if (!venue.dayToDayBusiness) return FALLBACK_EVENT_START;

    try {
        const zoned = withTimeZone(venue);
        const lastPeriod = getServicePeriods(zoned, date).at(-1);
        const closes = lastPeriod && instantToVenueParts(lastPeriod.end, zoned.timeZone);

        // Hours past midnight close on the next date, which is no start time for this one.
        return closes?.date === date ? closes.time : FALLBACK_EVENT_START;
    } catch {
        return FALLBACK_EVENT_START;
    }
}

/** The end time to suggest while someone fills in an event, as `HH:mm`. */
export function suggestEventEndTime(date: string, time: string, venue: VenueHours): string {
    try {
        const zoned = withTimeZone(venue);
        const end = defaultEventEnd(date, localToMs(date, time, zoned.timeZone), zoned);

        return instantToVenueParts(new Date(end).toISOString(), zoned.timeZone).time;
    } catch {
        return FALLBACK_EVENT_END;
    }
}

/** When an event really starts and ends, or `null` when its stored date is unusable. */
export function getEventWindow(event: EventTimes, venue: VenueHours): EventWindow | null {
    try {
        const zoned = withTimeZone(venue);
        const date = event.startDate.slice(0, 10);
        const start = localToMs(date, event.startDate.slice(11, 16) || '00:00', zoned.timeZone);

        // Before events had an end time, every one of them was saved with exactly 23:59:00.
        if (event.endDate && event.endDate !== `${date}T23:59:00`) {
            const end = localToMs(event.endDate.slice(0, 10), event.endDate.slice(11, 16) || '00:00', zoned.timeZone);

            // An older event that was moved to another day still carries the end of its first day.
            if (end > start && end <= start + DAY_MS) return {start, end};
        }

        return {start, end: defaultEventEnd(date, start, zoned)};
    } catch {
        return null;
    }
}

export function getEventPhase(event: EventTimes, venue: VenueHours, now: number): EventPhase {
    const {timeZone} = withTimeZone(venue);
    const today = getVenueToday(timeZone, new Date(now));
    const date = event.startDate?.slice(0, 10) ?? '';

    // Very old events can have a date like 24/08/2025, which would otherwise count as far in the future.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'past';

    // An event lasts a day at most, so only the days around today need the exact clock.
    if (date < addLocalDays(today, -2)) return 'past';

    if (date > addLocalDays(today, 1)) return 'upcoming';

    const window = getEventWindow(event, venue);

    if (!window || now >= window.end) return 'past';

    return now < window.start ? 'upcoming' : 'live';
}

/** The confirmed event that is running now, otherwise the next one. */
export function selectCurrentEvent(events: Event[] | undefined, venue: VenueHours, now: number): {event: Event | null; isLive: boolean} {
    const confirmed = (events ?? [])
        .filter((event) => event.status === 'confirmed' && event.startDate)
        .sort((a, b) => a.startDate.localeCompare(b.startDate))
        .map((event) => ({event, phase: getEventPhase(event, venue, now)}));
    const live = confirmed.filter(({phase}) => phase === 'live').at(-1);

    if (live) return {event: live.event, isLive: true};

    return {event: confirmed.find(({phase}) => phase === 'upcoming')?.event ?? null, isLive: false};
}

/** Tonight's event when it was called off and no other event takes its place. */
export function selectCancelledEvent(events: Event[] | undefined, venue: VenueHours, now: number): Event | null {
    const today = getVenueToday(withTimeZone(venue).timeZone, new Date(now));
    const tonight = (events ?? []).filter((event) => {
        const phase = getEventPhase(event, venue, now);

        return phase === 'live' || (phase === 'upcoming' && event.startDate.slice(0, 10) === today);
    });

    if (tonight.some(({status}) => status === 'confirmed')) return null;

    return tonight.find(({status}) => status === 'cancelled') ?? null;
}

export function getServicePhase(venue: VenueHours, now: number): ServicePhase {
    const zoned = withTimeZone(venue);

    try {
        const periods = getServicePeriods(zoned, getVenueServiceDate(zoned, new Date(now)));

        if (!periods.length || periods.every((period) => now >= Date.parse(period.end))) return 'over';

        return now < Date.parse(periods[0]!.start) ? 'before' : 'open';
    } catch {
        return 'open';
    }
}

/** When a day-to-day booking gives its table back. */
export function getServiceBookingEnd(booking: Pick<ServiceReservation, 'startsAt' | 'endsAt'>): number {
    return booking.endsAt ? Date.parse(booking.endsAt) : Date.parse(booking.startsAt) + DEFAULT_STAY_MS;
}

/** Clock time of an instant at the venue, such as `21:00`. */
export function formatVenueTime(instant: number, venue: VenueHours): string {
    return instantToVenueParts(new Date(instant).toISOString(), withTimeZone(venue).timeZone).time;
}

/** When an event takes place, as short as possible: `Live now`, `21:00` today, or `Fri, Dec 26 · 21:00`. */
export function describeEventTime(event: EventTimes, venue: VenueHours, now: number): string {
    if (getEventPhase(event, venue, now) === 'live') return 'Live now';

    const date = event.startDate.slice(0, 10);
    const time = event.startDate.slice(11, 16);

    if (date === getVenueToday(withTimeZone(venue).timeZone, new Date(now))) return time;

    const day = new Intl.DateTimeFormat('en-US', {weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC'}).format(new Date(`${date}T00:00:00Z`));

    return time ? `${day} · ${time}` : day;
}

/** Today's working hours in a few words: `Opens 08:00`, `Open until 16:00` or `Closed`. */
export function describeService(venue: VenueHours, now: number): string {
    const phase = getServicePhase(venue, now);

    if (phase === 'over') return 'Closed';

    try {
        const zoned = withTimeZone(venue);
        const day = getServiceDayWindow(zoned, getVenueServiceDate(zoned, new Date(now)));

        if (!day) return 'Closed';

        return phase === 'before' ? `Opens ${formatVenueTime(Date.parse(day.start), venue)}` : `Open until ${formatVenueTime(Date.parse(day.end), venue)}`;
    } catch {
        return '';
    }
}

export function describeDayToDayHold(tableLabel: string, booking: Pick<ServiceReservation, 'startsAt' | 'endsAt'>, venue: VenueHours): string {
    return `Table ${tableLabel} is booked in day to day until ${formatVenueTime(getServiceBookingEnd(booking), venue)}.`;
}

/** A new booking for an event starts out on the day and at the time of the event. */
export function eventBookingDefaults(event: Partial<Pick<Event, 'startDate'>> | null | undefined): {initialDate?: string; initialTime?: string} {
    return {initialDate: event?.startDate?.slice(0, 10) || undefined, initialTime: event?.startDate?.slice(11, 16) || undefined};
}
