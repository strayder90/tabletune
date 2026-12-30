import {useEffect, useLayoutEffect, useRef} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import type {QueryClient} from '@tanstack/react-query';
import {useLocation} from 'react-router-dom';

import {isSpeedReported, reportSpeed} from '@/services/speedReports';

declare module '@tanstack/react-query' {
    interface Register {
        /** `speedName` is what the time of this change is called in Firebase Performance Monitoring. Without one it is not reported. */
        mutationMeta: {speedName?: string};
    }
}

/** Somebody who waited this long has waited too long, whatever comes after it. */
const LONGEST_WAIT_MS = 60_000;
/** A bar with a value shows a plan or a number of guests, not that something is loading. */
const LOADER = '[role="progressbar"]:not([aria-valuenow])';

function isLoading(client: QueryClient): boolean {
    return client.isFetching({predicate: ({state}) => state.status === 'pending'}) > 0 || document.querySelector(LOADER) !== null;
}

/** Tells when the page is on the screen with its data. Returns how to stop waiting for it. */
function whenShown(client: QueryClient, start: number, onShown: (at: number) => void): () => void {
    let wasReady = false;
    let frame = requestAnimationFrame(function look() {
        const isReady = !isLoading(client);
        const now = performance.now();

        // Twice in a row, because the answer to one question often leads to the next, and so that the page is painted.
        if ((isReady && wasReady) || now - start > LONGEST_WAIT_MS) {
            onShown(now);

            return;
        }
        wasReady = isReady;
        frame = requestAnimationFrame(look);
    });

    return () => cancelAnimationFrame(frame);
}

/** Remembers when a tap or the Back button happened, for as long as the browser is busy with it. */
function rememberPress(pressedAt: {current?: number}): () => void {
    const remember = ({timeStamp}: Event) => {
        pressedAt.current = timeStamp;
        setTimeout(() => { pressedAt.current = undefined; });
    };

    for (const type of ['click', 'popstate']) window.addEventListener(type, remember, true);

    return () => { for (const type of ['click', 'popstate']) window.removeEventListener(type, remember, true); };
}

/**
 * Reports how long people wait for a page and for a change to be saved.
 *
 * @param findPage the pattern of the page at an address, such as `/venues/:venueId/edit`. Nothing for an address that only leads on.
 */
export function useSpeedReports(findPage: (pathname: string) => string | undefined): void {
    const client = useQueryClient();
    const {pathname} = useLocation();
    const page = findPage(pathname);
    const isStart = useRef(true);
    const pressedAt = useRef<number>(undefined);

    useEffect(() => isSpeedReported() ? rememberPress(pressedAt) : undefined, []);

    useLayoutEffect(() => {
        if (!page || !isSpeedReported()) return;

        // The first page begins where the browser began to load the app.
        const start = isStart.current ? 0 : pressedAt.current ?? performance.now();
        const stopWaiting = whenShown(client, start, (at) => {
            void reportSpeed(`${isStart.current ? 'Start' : 'Open'} ${page}`, start, at - start);
            isStart.current = false;
            stop();
        });
        // A page in the background is not drawn, so its time would be about the person and not about the app.
        const giveUp = () => {
            if (!document.hidden) return;
            isStart.current = false;
            stop();
        };
        const stop = () => {
            stopWaiting();
            document.removeEventListener('visibilitychange', giveUp);
        };

        document.addEventListener('visibilitychange', giveUp);
        giveUp();

        return stop;
    }, [client, page, pathname]);

    useEffect(() => {
        if (!isSpeedReported()) return;

        return client.getMutationCache().subscribe((event) => {
            if (event.type !== 'updated' || (event.action.type !== 'success' && event.action.type !== 'error')) return;
            const {meta, state: {submittedAt}} = event.mutation;
            const milliseconds = Date.now() - submittedAt;

            if (meta?.speedName) void reportSpeed(meta.speedName, performance.now() - milliseconds, milliseconds, {result: event.action.type === 'success' ? 'saved' : 'failed'});
        });
    }, [client]);
}
