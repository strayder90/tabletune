import {useEffect, useEffectEvent} from 'react';
import {hashKey, useQuery, useQueryClient} from '@tanstack/react-query';
import type {QueryClient, QueryKey, UseQueryOptions, UseQueryResult} from '@tanstack/react-query';

import type {FirestoreServiceError} from '@/services/errors';
import type {Watch} from '@/services/liveReads';

/** Going back and forth between two pages must not load everything again each time. */
export const LISTEN_ON_MS = 60_000;
/** How long after a refusal, such as an index that is still being built, to listen again. */
export const LISTEN_AGAIN_MS = 30_000;

export interface LiveSource<T> {
    /** Names everything that `read` and `watch` depend on. */
    queryKey: QueryKey;
    read: () => Promise<T>;
    watch: Watch<T>;
    enabled: boolean;
}

interface Listener {
    viewers: number;
    /** What the database reported last. Missing until the first answer, and after a refusal. */
    latest?: {value: unknown};
    closing?: ReturnType<typeof setTimeout>;
    stop: () => void;
}

const listenersOf = new WeakMap<QueryClient, Map<string, Listener>>();

function getListeners(client: QueryClient): Map<string, Listener> {
    const listeners = listenersOf.get(client) ?? new Map<string, Listener>();

    listenersOf.set(client, listeners);

    return listeners;
}

function listen<T>(client: QueryClient, {queryKey, watch}: LiveSource<T>): Listener {
    const listener: Listener = {viewers: 0, stop: () => undefined};
    let retry: ReturnType<typeof setTimeout>;

    function start() {
        const stop = watch((value) => {
            listener.latest = {value};
            client.setQueryData(queryKey, value);
        }, () => {
            // The plain read now decides what the page shows: it knows a way around a missing index, or reports the error.
            listener.latest = undefined;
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
    const listeners = getListeners(client);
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

/** Stops listening at once, for when somebody else signs in on this device. */
export function closeLiveQueries(client: QueryClient): void {
    const listeners = getListeners(client);

    for (const {stop, closing} of listeners.values()) {
        clearTimeout(closing);
        stop();
    }

    listeners.clear();
}

/** Reads once, unless the listener already knows. A slow read never replaces something newer that arrived meanwhile. */
function readOrLatest<T>(client: QueryClient, {queryKey, read}: LiveSource<T>): () => Promise<T> {
    const latest = () => getListeners(client).get(hashKey(queryKey))?.latest as {value: T} | undefined;

    return async () => {
        const known = latest();

        if (known) return known.value;

        const answer = await read();

        return (latest() ?? {value: answer}).value;
    };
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

    return sources.map((source) => ({queryKey: source.queryKey, queryFn: readOrLatest(client, source), enabled: source.enabled}));
}

type LiveQueryOptions<T> = LiveSource<T> & Pick<UseQueryOptions<T, FirestoreServiceError>, 'select' | 'placeholderData' | 'meta'>;

/** `useQuery` for data that has to follow the changes of others at once. */
export function useLiveQuery<T>({select, placeholderData, meta, ...source}: LiveQueryOptions<T>): UseQueryResult<T, FirestoreServiceError> {
    const [options] = useLiveSources([source]);

    return useQuery<T, FirestoreServiceError>({...options, select, placeholderData, meta});
}
