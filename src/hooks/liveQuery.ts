import {useEffect, useEffectEvent} from 'react';
import {hashKey, useQuery, useQueryClient} from '@tanstack/react-query';
import type {QueryClient, QueryKey, UseQueryOptions, UseQueryResult} from '@tanstack/react-query';

import {endSession, getSession, readSinceSaves, withSaves} from '@/hooks/liveSaves';
import type {Listener} from '@/hooks/liveSaves';
import type {BookingScope} from '@/hooks/savedBookings';
import type {FirestoreServiceError} from '@/services/errors';
import type {Watch} from '@/services/liveReads';
import {staleReads} from '@/utils/react-query/staleReads';

/** Going back and forth between two pages must not load everything again each time. */
export const LISTEN_ON_MS = 60_000;
/** How long a page waits for the listener before it also asks with a plain read. */
export const LISTENER_SILENT_MS = 5_000;
/** How long after a refusal, such as an index that is still being built, to listen again. */
export const LISTEN_AGAIN_MS = 30_000;

export interface LiveSource<T> {
    /** Names everything that `read` and `watch` depend on. */
    queryKey: QueryKey;
    read: () => Promise<T>;
    watch: Watch<T>;
    enabled: boolean;
    /** Named by everything that shows bookings, so that one saved on this device is there before the listener reports it. */
    bookings?: BookingScope;
}

function listen<T>(client: QueryClient, {queryKey, watch, bookings}: LiveSource<T>): Listener {
    const session = getSession(client);
    let settleFirst!: (latest?: {value: unknown}) => void;
    const listener: Listener = {
        queryKey, bookings, viewers: 0, stop: () => undefined, first: new Promise((resolve) => { settleFirst = resolve; }),
        // Two listeners can ask the same question. A new one then starts with what the other was told, which can be from before a save.
        saves: new Map(bookings && [...session.listeners.values()].flatMap(({saves}) => [...saves])), heard: [],
    };
    let retry: ReturnType<typeof setTimeout>;

    function start() {
        const stop = watch((reported) => {
            if (session.running) listener.heard.push(reported);

            listener.latest = {reported, value: withSaves(listener, reported, listener.latest?.reported)};
            settleFirst(listener.latest);
            client.setQueryData(queryKey, listener.latest.value);
            staleReads.reported(queryKey);
        }, () => {
            // The plain read now decides what the page shows: it knows a way around a missing index, or reports the error.
            listener.latest = undefined;
            listener.saves.clear();
            settleFirst();
            listener.first = Promise.resolve(undefined);
            void client.invalidateQueries({queryKey, exact: true}, {cancelRefetch: false});
            retry = setTimeout(start, LISTEN_AGAIN_MS);
        });

        listener.stop = () => {
            clearTimeout(retry);
            stop();
        };
    }

    start();

    return listener;
}

/** Shares one listener between everybody who shows the same data. Returns how to leave it. */
function join<T>(client: QueryClient, source: LiveSource<T>): () => void {
    const {listeners} = getSession(client);
    const hash = hashKey(source.queryKey);
    const listener = listeners.get(hash) ?? listen(client, source);

    listeners.set(hash, listener);
    listener.viewers += 1;
    clearTimeout(listener.closing);

    return () => {
        listener.viewers -= 1;

        if (listener.viewers > 0) return;

        listener.closing = setTimeout(() => {
            listener.stop();

            if (listeners.get(hash) === listener) listeners.delete(hash);
        }, LISTEN_ON_MS);
    };
}

/**
 * Listens before the page that needs it is on screen, and answers with the first report. Nothing comes of a refusal: the
 * page then asks by itself. Without a page it ends after a minute, like any other listener that nobody watches.
 */
export async function openLiveQuery<T>(client: QueryClient, source: Omit<LiveSource<T>, 'enabled'>): Promise<T | undefined> {
    join(client, {...source, enabled: true})();
    const first = await getSession(client).listeners.get(hashKey(source.queryKey))?.first;

    return (first as {value: T} | undefined)?.value;
}

/** Stops listening at once, for when somebody else signs in on this device. */
export function closeLiveQueries(client: QueryClient): void {
    for (const {stop, closing} of getSession(client).listeners.values()) {
        clearTimeout(closing);
        stop();
    }

    endSession(client);
}

/**
 * Takes the answer of the listener, so that a list is not worked through twice. The plain read is for a listener that is
 * refused or says nothing, and whichever of the two answers first then counts. A slow read never replaces something newer.
 */
function latestOrRead<T>(client: QueryClient, {queryKey, read: readOnce, bookings}: LiveSource<T>): () => Promise<T> {
    return async () => {
        const read = () => readSinceSaves(client, readOnce, bookings);
        const listener = getSession(client).listeners.get(hashKey(queryKey));
        const known = () => listener?.latest as {value: T} | undefined;

        if (listener && !known()) await settleWithin(listener.first, LISTENER_SILENT_MS);

        if (known()) return known()!.value;

        const readNow = read();
        const answer = listener ? await Promise.race([readNow, listener.first.then((report) => report ? report.value as T : readNow)]) : await readNow;

        return (known() ?? {value: answer}).value;
    };
}

async function settleWithin(promise: Promise<unknown>, milliseconds: number): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;

    await Promise.race([promise, new Promise((resolve) => { timer = setTimeout(resolve, milliseconds); })]);
    clearTimeout(timer);
}

/**
 * Listens to the enabled sources while the component is on screen, and returns the options that let `useQuery` or
 * `useQueries` show them. A change by anybody lands in the query cache, so every page with the same key shows it.
 */
export function useLiveSources<T>(sources: readonly LiveSource<T>[]) {
    const client = useQueryClient();
    const enabledKeys = sources.filter(({enabled}) => enabled).map(({queryKey}) => hashKey(queryKey)).join('\n');
    const joinEnabled = useEffectEvent(() => sources.filter(({enabled}) => enabled).map((source) => join(client, source)));

    useEffect(() => {
        const leaves = joinEnabled();

        return () => { for (const leave of leaves) leave(); };
    }, [client, enabledKeys]);

    return sources.map((source) => ({
        queryKey: source.queryKey, queryFn: latestOrRead(client, source), enabled: source.enabled, meta: {bookings: source.bookings},
    }));
}

type LiveQueryOptions<T> = LiveSource<T> & Pick<UseQueryOptions<T, FirestoreServiceError>, 'select' | 'placeholderData' | 'meta'>;

/** `useQuery` for data that has to follow the changes of others at once. */
export function useLiveQuery<T>({select, placeholderData, meta, ...source}: LiveQueryOptions<T>): UseQueryResult<T, FirestoreServiceError> {
    const [options] = useLiveSources([source]);

    return useQuery<T, FirestoreServiceError>({...options, select, placeholderData, meta: {...meta, ...options.meta}});
}
