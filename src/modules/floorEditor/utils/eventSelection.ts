import type {Event} from '@/types/firestore';

/** Accepts only real calendar dates, not shape-only values like 2026-02-30. */
function isValidDateKey(key: string): boolean {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(key);

    if (!match) return false;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(year, month - 1, day);

    return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
}

/**
 * Display-only formatter for a validated `YYYY-MM-DD` prefix (any time suffix
 * is ignored). Non-string, malformed, and impossible calendar values yield ''.
 * Never coerces or slices an unknown value.
 */
export function formatEventStartDate(startDate: unknown): string {
    if (typeof startDate !== 'string' || !isValidDateKey(startDate)) return '';

    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(startDate);

    if (!match) return '';

    const [, year, month, day] = match;

    return `${day}-${month}-${year}`;
}

/** Option label: `Name — DD-MM-YYYY` when the date is usable, otherwise `Name`. */
export function formatEventOptionLabel(event: Event): string {
    const date = formatEventStartDate(event.startDate);

    return date ? `${event.name} — ${date}` : event.name;
}

/**
 * Default event for the wait-list form: earliest validated date-only key on or
 * after local `now`, else earliest valid key overall, ties by query order.
 * Never mutates `events`; an empty string means "no valid candidate".
 */
export function selectDefaultEventId(events: Event[], now: Date = new Date()): string {
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const candidates = events
        .map((event, index) => ({id: event.id, key: String(event.startDate).slice(0, 10), index}))
        .filter(({key}) => isValidDateKey(key))
        .sort((a, b) => a.key.localeCompare(b.key) || a.index - b.index);
    const upcoming = candidates.find(({key}) => key >= todayKey);

    return (upcoming ?? candidates[0])?.id ?? '';
}
