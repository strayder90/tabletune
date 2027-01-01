import dayjs from 'dayjs';
import type {Timestamp} from 'firebase/firestore';

/**
 * Formats a Date object to ISO 8601 string.
 * Preserves full date + time info from Firestore Timestamps.
 */
export function formatDateToISO(date: Date): string {
    return date.toISOString();
}

/**
 * Converts a Firestore Timestamp (or anything with toDate()) to ISO string.
 * Returns null if the value is null/undefined.
 */
export function timestampToDateString(value: unknown): string | null {
    if (value === null || value === undefined) return null;

    if (typeof value === 'string') return value;

    if (
        typeof value === 'object' &&
        typeof (value as {toDate?: () => Date}).toDate === 'function'
    ) {
        return formatDateToISO((value as Timestamp).toDate());
    }

    return null;
}

/**
 * Known date field names across all entities.
 * These fields store timestamps that are converted to ISO strings
 * by {@link timestampToDateString}.
 */
export const DATE_FIELDS = new Set([
    'createdAt',
    'updatedAt',
    'lastLoginAt',
    'trialStartedAt',
    'pausedAt',
    'planRequestedAt',
    'deletionRequestedAt',
    'requestedAt',
    'welcomeSentAt',
    'startDate',
    'endDate',
    'lastVisitAt',
    'checkInTime',
    'startsAt',
    'endsAt',
] as const);

type DateFieldName = typeof DATE_FIELDS extends Set<infer U> ? U : never;

/**
 * Takes a Firestore document data object and converts all known
 * timestamp fields from Firestore Timestamp to ISO string.
 *
 * Non-date fields pass through unchanged.
 * Null/undefined values pass through as null.
 *
 * @example
 * const raw = snapshot.data(); // {name: "X", createdAt: Timestamp}
 * const formatted = formatDocumentDates(raw);
 * // {name: "X", createdAt: "2026-06-18T10:00:00.000Z"}
 */
export function formatDocumentDates<T extends Record<string, unknown>>(data: T): T {
    const result: Record<string, unknown> = {...data};

    for (const key of Object.keys(result)) {
        if (DATE_FIELDS.has(key as DateFieldName)) {
            result[key] = timestampToDateString(result[key]);
        }
    }

    return result as T;
}


/**
 * Formats a date string to "MMM D, YYYY - HH:mm" display format (e.g. "Aug 19, 2026 - 14:08").
 * Returns em-dash for null/undefined, or the raw string if parsing fails.
 */
export function formatDateTime(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';

    const date = dayjs(dateStr);

    if (!date.isValid()) return dateStr;

    return date.format('MMM D, YYYY - HH:mm');
}

/**
 * Formats a date-only business field (e.g. event start dates) to "MMM D, YYYY"
 * display format (e.g. "Aug 19, 2026") without fabricating a time part.
 * Returns em-dash for null/undefined, or the raw string if parsing fails.
 */
export function formatDateMedium(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';

    const date = dayjs(dateStr);

    if (!date.isValid()) return dateStr;

    return date.format('MMM D, YYYY');
}

/**
 * Formats a date-only business field to day-month-year display format.
 * Example: 2026-07-15 -> 15-07-2026.
 */
export function formatDateDayMonthYear(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';

    const date = dayjs(dateStr);

    if (!date.isValid()) return dateStr;

    return date.format('DD-MM-YYYY');
}

/** The day of the week in full. Example: Friday. */
export function getTodaysDayName(now: Date): string {
    return new Intl.DateTimeFormat('en-US', {weekday: 'long'}).format(now);
}
