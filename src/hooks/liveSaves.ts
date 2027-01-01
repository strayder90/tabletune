import type {QueryClient, QueryKey} from '@tanstack/react-query';

import {isReported, withSavedBooking} from '@/hooks/savedBookings';
import type {BookingScope, SavedBooking} from '@/hooks/savedBookings';

export interface Listener {
    queryKey: QueryKey;
    bookings?: BookingScope;
    viewers: number;
    /** What the database reported last, and what the pages show: the same with `saves` in it. Missing until the first answer, and after a refusal. */
    latest?: {reported: unknown; value: unknown};
    /** Bookings that this device saved and this listener has not reported yet, by their id. */
    saves: Map<string, SavedBooking>;
    /** What was reported while a save was under way: the report of a save, and what others did next, can overtake its answer. */
    heard: unknown[];
    /** Settles with the first report. Holds nothing once listening is refused, so that nobody waits for it. */
    first: Promise<{value: unknown} | undefined>;
    closing?: ReturnType<typeof setTimeout>;
    stop: () => void;
}

/** Everything that is open for the person who is signed in. */
export interface Session {
    listeners: Map<string, Listener>;
    /** For every plain read under way, the bookings that were saved since it was asked. */
    reads: Set<SavedBooking[]>;
    checks: Map<string, ReturnType<typeof setTimeout>>;
    /** How many saves are under way. */
    running: number;
    /** For every booking that was saved, the newest version that a save replaced. */
    newest: Map<string, string>;
}

const sessions = new WeakMap<QueryClient, Session>();

export function getSession(client: QueryClient): Session {
    const session = sessions.get(client) ?? {listeners: new Map(), reads: new Set(), checks: new Map(), running: 0, newest: new Map()};

    sessions.set(client, session);

    return session;
}

/** Forgets everything. A save that is still under way belongs to whoever has just left, and shows nothing any more. */
export function endSession(client: QueryClient): void {
    const checks = getSession(client).checks;

    for (const check of checks.values()) clearTimeout(check);

    checks.clear();
    sessions.delete(client);
}

/** Puts the saves into a report that does not know of them yet, and forgets those it does know of. */
export function withSaves({bookings, saves}: Listener, reported: unknown, before?: unknown): unknown {
    let value = reported;

    if (!bookings) return value;

    for (const [id, save] of saves) {
        if (isReported(save, bookings, reported, before)) saves.delete(id);
        else value = withSavedBooking(save, bookings, value);
    }

    return value;
}

/** An answer from before a save does not know of it, but a second one does. */
export async function readSinceSaves<T>(client: QueryClient, read: () => Promise<T>, bookings?: BookingScope): Promise<T> {
    const {reads} = getSession(client);
    const saves: SavedBooking[] = [];

    reads.add(saves);

    try {
        const answer = await read();

        if (!bookings || saves.every((save) => isReported(save, bookings, answer))) return answer;

        const known = saves.length;
        const second = await read();

        // Asking again and again would leave the page empty while others are busy.
        return saves.slice(known).reduce<unknown>(
            (value, save) => isReported(save, bookings, second) ? value : withSavedBooking(save, bookings, value), second
        ) as T;
    } finally {
        reads.delete(saves);
    }
}
