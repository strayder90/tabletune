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
 * These fields store timestamps that should be converted to DD/MM/YYYY strings.
 */
export const DATE_FIELDS = new Set([
    'createdAt',
    'updatedAt',
    'lastLoginAt',
    'trialEndsAt',
    'startDate',
    'endDate',
    'lastVisitAt',
    'checkInTime',
] as const);

type DateFieldName = typeof DATE_FIELDS extends Set<infer U> ? U : never;

/**
 * Takes a Firestore document data object and converts all known
 * timestamp fields from Firestore Timestamp to "DD/MM/YYYY" string.
 *
 * Non-date fields pass through unchanged.
 * Null/undefined values pass through as null.
 *
 * @example
 * const raw = snapshot.data(); // {name: "X", createdAt: Timestamp}
 * const formatted = formatDocumentDates(raw);
 * // {name: "X", createdAt: "18/06/2026"}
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
