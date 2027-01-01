import {CHANGED_MEANWHILE_CODE, ChangedMeanwhileError, RefusedError} from '@/services/errors';
import type {GuestName, GuestProfile, Reservation, ReservationStatus, ServiceReservation} from '@/types/firestore';
import {instantToVenueParts} from '@/utils/venue-time';
import {formatScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';

/** How the form calls things that a booking only knows by their id. */
interface Names {
    timeZone: string;
    table: (id: string) => string | undefined;
    person: (id: string) => string | undefined;
}

const STATUS_CHANGES: Record<ReservationStatus, string> = {
    pending: 'set the table to reserved',
    confirmed: 'set the table to reserved',
    arrived: 'checked the guests in',
    checked_in: 'checked the guests in',
    waiting: 'moved the guests to the waiting list',
    completed: 'set the table to free',
    cancelled: 'cancelled the reservation',
    no_show: 'marked the guests as not arrived',
};

/** Long enough to recognise a note. All of it is in the list behind the form. */
const MAX_NOTE = 80;

const shorten = (text: string) => text.length > MAX_NOTE ? `${text.slice(0, MAX_NOTE)}…` : text;

function describeTime({startsAt, date, time}: {startsAt?: string; date?: string; time?: string}, timeZone: string): string {
    const start = startsAt ? instantToVenueParts(startsAt, timeZone) : {date: date?.slice(0, 10), time};

    return start.date ? `moved the reservation to ${formatScheduleDate(start.date, {day: 'numeric', month: 'long'})}, ${start.time}` : 'changed the time';
}

function describeChanges(current: ChangedMeanwhileError['current'], {timeZone, table, person}: Names): string[] {
    const {guestName, guestsCount, notes, tag, reservedBy, status, tableId, startsAt, date, time} = current as Partial<Omit<Reservation, 'bookingType'> & Omit<ServiceReservation, keyof Reservation>>;
    const {firstName, lastName, phoneNumber, email} = {...current, ...guestName} as Partial<GuestProfile & GuestName>;
    const has = (key: string) => key in current;
    const tableName = tableId ? table(tableId) : undefined;

    return [
        has('guestName') || has('firstName') ? `changed the name to ${firstName ?? ''} ${lastName ?? ''}`.trimEnd() : '',
        has('phoneNumber') ? phoneNumber ? `changed the phone number to ${phoneNumber}` : 'removed the phone number' : '',
        has('email') ? email ? `changed the email to ${email}` : 'removed the email' : '',
        has('guestsCount') ? `changed the number of guests to ${guestsCount}` : '',
        has('startsAt') || has('date') ? describeTime({startsAt, date, time}, timeZone) : '',
        status ? STATUS_CHANGES[status] : '',
        // Without a table the new status says it already.
        has('tableId') && (tableId || !status) ? tableId ? `moved the guests to ${tableName ? `table ${tableName}` : 'another table'}` : 'took the guests off the table' : '',
        has('tag') ? tag ? `set the tag to ${tag}` : 'removed the tag' : '',
        has('notes') ? notes ? `changed the notes to “${shorten(notes)}”` : 'removed the notes' : '',
        has('reservedBy') ? `changed “Reserved by” to ${(reservedBy && person(reservedBy)) || 'somebody else'}` : '',
    ].filter(Boolean);
}

/** Says what a colleague entered where the form has something else. Every other error is returned as it is. */
export function explainColleagueChange(cause: unknown, names: Names): unknown {
    if (!(cause instanceof ChangedMeanwhileError)) return cause;

    const changes = describeChanges(cause.current, names);
    const list = changes.length > 1 ? `${changes.slice(0, -1).join(', ')} and ${changes.at(-1)}` : changes[0];

    return new RefusedError(CHANGED_MEANWHILE_CODE, `A colleague ${list}. Save again to use your version instead.`);
}
