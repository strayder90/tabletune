import {notifyManager} from '@tanstack/react-query';
import type {QueryClient} from '@tanstack/react-query';

import {getSession, withSaves} from '@/hooks/liveSaves';
import type {Session} from '@/hooks/liveSaves';
import {isKnown, isOutdated, withSavedBooking} from '@/hooks/savedBookings';
import type {BookingScope, SavedBooking} from '@/hooks/savedBookings';
import {isPermissionDeniedError} from '@/services/errors';
import {observeSavedReservations} from '@/services/reservation-transactions';
import {getReservation} from '@/services/reservations';

/** How long after a save the listeners may take to report it. Then the booking itself is read, twice as late each further time. */
export const REPORT_LATE_MS = 5_000;
const MOST_CHECKS = 4;
/** Later than any time of the server: every version of a booking that was deleted is outdated. */
const GONE = '~';

const justBefore = (time: string) => new Date(Date.parse(time) - 1).toISOString();

function showSave(client: QueryClient, {listeners, reads}: Session, save: SavedBooking): void {
    for (const read of reads) read.push(save);

    for (const listener of listeners.values()) {
        const earlier = listener.saves.get(save.id);

        if (!listener.bookings || (save.isChecked && !earlier)) continue;

        if (!save.isChecked && listener.heard.some((reported) => isKnown(save, reported))) {
            listener.saves.delete(save.id);
            continue;
        }

        listener.saves.set(save.id, {...save, isAwaited: Boolean(earlier)});

        if (!listener.latest) continue;

        listener.latest.value = withSaves(listener, listener.latest.reported);

        if (client.getQueryState(listener.queryKey)) client.setQueryData(listener.queryKey, listener.latest.value);
    }

    // What was loaded before and has no listener now. It counts as old, but a page shows it until the new answer is there.
    for (const query of client.getQueryCache().getAll()) {
        const {queryKey, queryHash, meta, state} = query;
        const scope = meta?.bookings as BookingScope | undefined;

        if (!scope || state.status !== 'success' || listeners.get(queryHash)?.latest) continue;

        client.setQueryData(queryKey, withSavedBooking(save, scope, state.data), {updatedAt: state.dataUpdatedAt});

        // New data would count as fresh, but only this one booking is.
        if (state.isInvalidated) query.invalidate();
    }
}

/**
 * Listeners report a save within a moment. If one does not, another change may have come right after it, so that the saved
 * version was never reported: then the booking itself says what is true now. That costs one read, and only in this case.
 */
function checkLater(client: QueryClient, session: Session, save: SavedBooking, checks: number = 0): void {
    const {id} = save;
    const waiting = () => [...session.listeners.values()].filter(({saves}) => saves.has(id));

    clearTimeout(session.checks.get(id));
    const check = setTimeout(async () => {
        const isOver = () => session.checks.get(id) !== check;

        if (waiting().length && checks < MOST_CHECKS) {
            let isRefused = false;
            // A listener that still waits for its first answer shows nothing yet that could be wrong.
            const booking = !waiting().some(({latest}) => latest) ? undefined : await getReservation(id).catch((error: unknown) => {
                isRefused = isPermissionDeniedError(error);

                return isRefused ? null : undefined;
            });

            if (isOver()) return;

            // Without a connection the answer can be missing, or older than the save.
            const isNews = booking !== undefined && (!booking || !isOutdated(booking, save));
            const current = isNews ? {id, booking, replaced: booking ? justBefore(booking.updatedAt) : GONE, isChecked: true} : save;

            if (isNews) notifyManager.batch(() => showSave(client, session, current));

            // Whoever may not read it does not see it, until the listener says otherwise.
            if (waiting().length && !isRefused) {
                checkLater(client, session, current, checks + 1);

                return;
            }
        }

        session.checks.delete(id);

        // What was read last stays until the listener says something else.
        for (const {latest, saves} of waiting()) {
            if (latest) latest.reported = latest.value;

            saves.delete(id);
        }
    }, REPORT_LATE_MS * 2 ** checks);

    session.checks.set(id, check);
}

/**
 * Every change of a booking goes through here: as soon as the database has accepted it, all pages that hold the booking show
 * it. A page that waited for its listener instead would draw the table as free for as long as the report takes. After somebody
 * else has signed in, it shows nothing.
 */
export async function showingSaved<T>(client: QueryClient, save: () => Promise<T>): Promise<T> {
    const session = getSession(client);
    const stop = observeSavedReservations(({id, before, after}) => {
        const replaced = before && (before.updatedAt ?? '');
        const newest = session.newest.get(id);

        // Two quick saves can be answered in the wrong order. The one that replaced the newer version is the last one.
        if (getSession(client) !== session || (newest !== undefined && newest >= (replaced ?? ''))) return;

        const saved = {id, booking: after, replaced};

        session.newest.set(id, replaced ?? '');
        // One drawing for all of them: a table that is left and the one that is taken change together.
        notifyManager.batch(() => showSave(client, session, saved));
        checkLater(client, session, saved);
    });

    session.running += 1;

    try {
        return await save();
    } finally {
        stop();
        session.running -= 1;

        if (!session.running) for (const listener of session.listeners.values()) listener.heard = [];
    }
}
