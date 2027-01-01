import type {ServiceWeekday, Venue, VenueServiceHours} from '@/types/firestore';
import {InvalidInputError} from '@/services/errors';

export type TimeDisambiguation = 'reject' | 'earlier' | 'later';

/** Legacy venues may not have a timezone yet. Use the device zone until one is configured. */
export function resolveVenueTimeZone(configured?: string): {timeZone: string; isFallback: boolean} {
    if (configured) {
        try {
            clockOf(configured);

            return {timeZone: configured, isFallback: false};
        } catch { /* Treat invalid legacy values like an unset timezone. */ }
    }

    return {timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', isFallback: true};
}

function dateParts(date: string): [number, number, number] {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

    if (!match) throw new RangeError('Expected a date in YYYY-MM-DD format');
    const [, year, month, day] = match;
    const values: [number, number, number] = [Number(year), Number(month), Number(day)];
    const check = new Date(Date.UTC(...[values[0], values[1] - 1, values[2]] as [number, number, number]));

    if (check.getUTCFullYear() !== values[0] || check.getUTCMonth() + 1 !== values[1] || check.getUTCDate() !== values[2]) {
        throw new RangeError('Invalid local date');
    }

    return values;
}

const clocks = new Map<string, Intl.DateTimeFormat>();

/** One for each time zone. Building one takes far longer than using it, and a single page asks for the local time hundreds of times. */
function clockOf(timeZone: string): Intl.DateTimeFormat {
    const clock = clocks.get(timeZone) ?? new Intl.DateTimeFormat('en-CA', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });

    clocks.set(timeZone, clock);

    return clock;
}

function localParts(instant: Date, timeZone: string): {date: string; time: string} {
    if (!Number.isFinite(instant.getTime())) throw new RangeError('Invalid instant');
    const parts = clockOf(timeZone).formatToParts(instant);
    const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;

    return {date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}`};
}

export function instantToVenueParts(instant: string, timeZone: string): {date: string; time: string} {
    return localParts(new Date(instant), timeZone);
}

/** Both clocks when the venue's differs from the one on this device, otherwise `null`. */
export function getVenueTimeGap(configured: string | undefined, now: number): {timeZone: string; venueTime: string; deviceTime: string} | null {
    const {timeZone} = resolveVenueTimeZone(configured);
    const venue = localParts(new Date(now), timeZone);
    const device = localParts(new Date(now), resolveVenueTimeZone().timeZone);

    if (venue.date === device.date && venue.time === device.time) return null;

    return {timeZone, venueTime: venue.time, deviceTime: device.time};
}

export function getVenueToday(timeZone: string, now: Date = new Date()): string {
    return localParts(now, timeZone).date;
}

export function addLocalDays(date: string, days: number): string {
    const [year, month, day] = dateParts(date);

    if (!Number.isInteger(days)) throw new RangeError('Expected a whole number of days');
    const result = new Date(Date.UTC(year, month - 1, day + days));

    return result.toISOString().slice(0, 10);
}

/** Far more than a venue asks for in an evening, so that a tab that stays open for weeks does not collect them forever. */
const MOST_INSTANTS = 1000;
const instants = new Map<string, string>();

/**
 * Resolve a wall-clock minute, rejecting nonexistent times and ambiguous times by default.
 * The answer never changes and takes long to work out, and a list asks for the same opening hours again for every booking.
 */
export function venueLocalToInstant(
    date: string,
    time: string,
    timeZone: string,
    disambiguation: TimeDisambiguation = 'reject'
): string {
    const key = `${date} ${time} ${timeZone} ${disambiguation}`;
    const known = instants.get(key);

    if (known) return known;
    const instant = findInstant(date, time, timeZone, disambiguation);

    if (instants.size >= MOST_INSTANTS) instants.clear();
    instants.set(key, instant);

    return instant;
}

/** The moment a day begins. Some countries set their clocks forward at midnight, so that day starts at one o'clock. */
export function getStartOfDay(date: string, timeZone: string): string {
    try {
        return venueLocalToInstant(date, '00:00', timeZone, 'earlier');
    } catch {
        return venueLocalToInstant(date, '01:00', timeZone, 'earlier');
    }
}

/** A long period in calendar months; the first and the last one can be shorter. */
export function splitIntoMonths<T extends {start: string; end: string}>(days: T): T[] {
    const months: T[] = [];

    for (let start = days.start; start <= days.end;) {
        const [year, month] = dateParts(start);
        const next = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);

        months.push({...days, start, end: next > days.end ? days.end : addLocalDays(next, -1)});
        start = next;
    }

    return months;
}

function findInstant(
    date: string,
    time: string,
    timeZone: string,
    disambiguation: TimeDisambiguation
): string {
    const [year, month, day] = dateParts(date);
    const match = /^(\d{2}):(\d{2})$/.exec(time);

    if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) throw new RangeError('Invalid local time');
    const wall = Date.UTC(year, month - 1, day, Number(match[1]), Number(match[2]));
    const offsets = new Set<number>();

    // Sample both sides of a transition, including zones with non-hour offsets.
    for (let hours = -36; hours <= 36; hours += 6) {
        const sample = wall + hours * 3_600_000;
        const local = localParts(new Date(sample), timeZone);
        const [y, m, d] = dateParts(local.date);
        const [h, min] = local.time.split(':').map(Number);
        offsets.add(Date.UTC(y, m - 1, d, h, min) - sample);
    }
    const candidates = [...offsets].map((offset) => wall - offset)
        .filter((candidate) => {
            const local = localParts(new Date(candidate), timeZone);

            return local.date === date && local.time === time;
        }).sort((a, b) => a - b);

    if (!candidates.length) throw new InvalidInputError('This time does not exist on that day, because the clocks change. Choose another time.');

    if (candidates.length > 1 && disambiguation === 'reject') throw new InvalidInputError('This time comes twice on that day, because the clocks change. Choose another time.');

    return new Date(disambiguation === 'later' ? candidates[candidates.length - 1]! : candidates[0]!).toISOString();
}


const WEEKDAYS: ServiceWeekday[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** Return fresh periods so editing one day never changes another. */
export function defaultServiceHours(): VenueServiceHours {
    const period = () => [{opens: '08:00', closes: '23:00'}];

    return {
        monday: period(), tuesday: period(), wednesday: period(), thursday: period(),
        friday: period(), saturday: period(), sunday: period(),
    };
}

/** Individual opening periods, including overnight periods and date overrides. */
export function getServicePeriods(venue: Pick<Venue, 'timeZone' | 'serviceHours'>, date: string): {start: string; end: string}[] {
    const [year, month, day] = dateParts(date);
    const hours = venue.serviceHours ?? defaultServiceHours();

    if (!venue.timeZone || !hours || hours.closed) return [];
    const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]!;
    const periods = hours.dateOverrides?.[date] ?? hours[weekday] ?? [];

    return periods.map(({opens, closes}) => ({
        start: venueLocalToInstant(date, opens, venue.timeZone!, 'earlier'),
        end: venueLocalToInstant(closes <= opens ? addLocalDays(date, 1) : date, closes, venue.timeZone!, 'later'),
    })).sort((a, b) => a.start.localeCompare(b.start));
}

export function getServiceDayWindow(venue: Pick<Venue, 'timeZone' | 'serviceHours'>, serviceDate: string): {start: string; end: string} | null {
    const periods = getServicePeriods(venue, serviceDate);

    if (!periods.length) return null;

    return {start: periods[0]!.start, end: periods.reduce((latest, period) => period.end > latest ? period.end : latest, periods[0]!.end)};
}

/** An overnight service remains on its opening date until its last period closes. */
export function getVenueServiceDate(venue: Pick<Venue, 'timeZone' | 'serviceHours'>, now: Date): string {
    if (!venue.timeZone) throw new RangeError('Venue timezone is required');
    const today = getVenueToday(venue.timeZone, now);
    const previous = addLocalDays(today, -1);

    try {
        const overnight = getServicePeriods(venue, previous).some(
            (period) => Date.parse(period.start) <= now.getTime() && now.getTime() < Date.parse(period.end)
        );

        return overnight ? previous : today;
    } catch {
        return today;
    }
}

/** The working day a venue is in now, for pages that open on "today". Until its hours are known that is the calendar date. */
export function getCurrentWorkDate(venue: Partial<Pick<Venue, 'timeZone' | 'serviceHours'>> | null | undefined, now: number): string {
    const {timeZone} = resolveVenueTimeZone(venue?.timeZone);

    return venue ? getVenueServiceDate({...venue, timeZone}, new Date(now)) : getVenueToday(timeZone, new Date(now));
}

export function getVenueOperatingStatus(
    venue: Pick<Venue, 'timeZone' | 'serviceHours' | 'active'>,
    instant: string | Date
): 'open' | 'closing_soon' | 'closed' | 'unknown' {
    if (!venue.active || venue.serviceHours?.closed) return 'closed';

    if (!venue.timeZone) return 'unknown';
    const now = new Date(instant).getTime();

    if (!Number.isFinite(now)) return 'unknown';

    try {
        const today = getVenueToday(venue.timeZone, new Date(now));
        const periods = [addLocalDays(today, -1), today].flatMap((date) => getServicePeriods(venue, date));
        const current = periods.find((period) => Date.parse(period.start) <= now && now < Date.parse(period.end));

        if (!current) return 'closed';

        return Date.parse(current.end) - now <= 30 * 60_000 ? 'closing_soon' : 'open';
    } catch {
        return 'unknown';
    }
}
