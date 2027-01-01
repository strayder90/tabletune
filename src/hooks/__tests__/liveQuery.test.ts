import {act, renderHook} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {closeLiveQueries, LISTEN_AGAIN_MS, LISTEN_ON_MS, LISTENER_SILENT_MS, openLiveQuery, useLiveQuery} from '@/hooks/liveQuery';
import {FirestoreServiceError} from '@/services/errors';

import {createTestContext} from './testUtils';

const queryKey = ['bookings', 'tonight'];
const read = vi.fn<() => Promise<string[]>>();
const stop = vi.fn();
let report: (value: string[]) => void;
let refuse: (error: FirestoreServiceError) => void;
const watch = vi.fn((onValue: typeof report, onError: typeof refuse) => {
    report = onValue;
    refuse = onError;

    return stop;
});

describe('a live query', () => {
    let context: ReturnType<typeof createTestContext>;
    const show = (enabled = true) => renderHook(() => useLiveQuery({queryKey, read, watch, enabled}), {wrapper: context.Wrapper});
    const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
    const push = (value: string[]) => {
        report(value);

        return settle();
    };

    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
        read.mockResolvedValue(['Ada']);
        context = createTestContext();
    });

    afterEach(() => vi.useRealTimers());

    test('shows what a colleague changes on every page that uses the data, without reading again', async () => {
        const list = show();
        const floor = show();

        await push(['Ada']);
        expect(list.result.current.data).toEqual(['Ada']);

        await push(['Ada', 'Bob']);
        expect(list.result.current.data).toEqual(['Ada', 'Bob']);
        expect(floor.result.current.data).toEqual(['Ada', 'Bob']);
        expect(watch).toHaveBeenCalledTimes(1);

        // A save on this device asks for fresh data. The listener has it already.
        await act(() => context.queryClient.invalidateQueries({queryKey}));
        expect(list.result.current.data).toEqual(['Ada', 'Bob']);
        expect(read).not.toHaveBeenCalled();
    });

    test('a page takes over the listener that was opened for it, and without a page that one ends', async () => {
        const opened = openLiveQuery(context.queryClient, {queryKey, read, watch});

        await push(['Ada']);
        await expect(opened).resolves.toEqual(['Ada']);
        const {result, unmount} = show();

        expect(result.current.data).toEqual(['Ada']);
        await act(() => vi.advanceTimersByTimeAsync(LISTEN_ON_MS + 1));
        expect(watch).toHaveBeenCalledOnce();
        expect(read).not.toHaveBeenCalled();
        expect(stop).not.toHaveBeenCalled();

        unmount();
        void openLiveQuery(context.queryClient, {queryKey: ['nobody', 'comes'], read, watch});
        await act(() => vi.advanceTimersByTimeAsync(LISTEN_ON_MS));
        expect(stop).toHaveBeenCalledTimes(2);
    });

    test('nothing comes of a listener that is refused before its page is there: the page asks by itself', async () => {
        const opened = openLiveQuery(context.queryClient, {queryKey, read, watch});

        refuse(new FirestoreServiceError('permission-denied', 'No'));
        await expect(opened).resolves.toBeUndefined();
        const {result} = show();

        await settle();
        expect(result.current.data).toEqual(['Ada']);
        expect(read).toHaveBeenCalledOnce();
    });

    test('reads by itself when the listener says nothing, and takes whichever answers first', async () => {
        read.mockReturnValue(new Promise(() => undefined));
        const {result} = show();

        await act(() => vi.advanceTimersByTimeAsync(LISTENER_SILENT_MS - 1));
        expect(read).not.toHaveBeenCalled();
        await act(() => vi.advanceTimersByTimeAsync(1));
        expect(read).toHaveBeenCalledTimes(1);

        await push(['Bob']);
        expect(result.current.data).toEqual(['Bob']);
        expect(result.current.isFetching).toBe(false);
    });

    test('shows what the plain read found while the listener stays silent', async () => {
        const {result} = show();

        await act(() => vi.advanceTimersByTimeAsync(LISTENER_SILENT_MS + 1));
        expect(result.current.data).toEqual(['Ada']);
    });

    test('a slow first read does not replace a change that arrived in the meantime', async () => {
        let finish!: (value: string[]) => void;
        read.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
        const {result} = show();

        await act(() => vi.advanceTimersByTimeAsync(LISTENER_SILENT_MS));
        await push(['Ada', 'Bob']);
        await act(async () => finish(['Ada']));
        await settle();
        expect(result.current.data).toEqual(['Ada', 'Bob']);
    });

    test('keeps listening for a minute after the last page closed, then stops', async () => {
        const first = show();

        await settle();
        first.unmount();
        await vi.advanceTimersByTimeAsync(LISTEN_ON_MS - 1);

        const second = show();

        await act(() => vi.advanceTimersByTimeAsync(LISTEN_ON_MS));
        expect(watch).toHaveBeenCalledTimes(1);
        expect(stop).not.toHaveBeenCalled();

        second.unmount();
        await vi.advanceTimersByTimeAsync(LISTEN_ON_MS);
        expect(stop).toHaveBeenCalledTimes(1);
    });

    test('falls back to a plain read when listening is refused, and listens again later', async () => {
        const {result} = show();

        await settle();
        await push(['Ada', 'Bob']);
        read.mockResolvedValue(['Ada', 'Bob', 'Cleo']);
        await act(async () => refuse(new FirestoreServiceError('failed-precondition', 'The index is being built.')));
        await settle();
        expect(result.current.data).toEqual(['Ada', 'Bob', 'Cleo']);

        await act(() => vi.advanceTimersByTimeAsync(LISTEN_AGAIN_MS));
        expect(watch).toHaveBeenCalledTimes(2);
        await push(['Dan']);
        expect(result.current.data).toEqual(['Dan']);
    });

    test('shows the error when access was taken away', async () => {
        const {result} = show();

        await settle();
        read.mockRejectedValue(new FirestoreServiceError('permission-denied', 'No access.'));
        await act(async () => refuse(new FirestoreServiceError('permission-denied', 'No access.')));
        await settle();
        expect(result.current.isError).toBe(true);
    });

    test('does not listen before it is known what to listen to', async () => {
        show(false);
        await settle();
        expect(watch).not.toHaveBeenCalled();
        expect(read).not.toHaveBeenCalled();
    });

    test('a page that comes back within the minute keeps the same listener', async () => {
        const first = show();

        await push(['Ada']);
        first.unmount();
        await act(() => vi.advanceTimersByTimeAsync(LISTEN_ON_MS / 2));
        show();
        await act(() => vi.advanceTimersByTimeAsync(LISTEN_ON_MS));
        expect(watch).toHaveBeenCalledOnce();
        expect(stop).not.toHaveBeenCalled();
    });

    test('signing out ends every listener at once, also one that was about to try again', async () => {
        show();
        await settle();
        refuse(new FirestoreServiceError('permission-denied', 'No access'));
        closeLiveQueries(context.queryClient);
        await act(() => vi.advanceTimersByTimeAsync(LISTEN_AGAIN_MS + 1));
        expect(stop).toHaveBeenCalledOnce();
        expect(watch).toHaveBeenCalledOnce();
    });

    test('leaving an old page does not end the listener of whoever signed in since then', async () => {
        const old = show();

        await push(['Ada']);
        closeLiveQueries(context.queryClient);
        stop.mockClear();
        void openLiveQuery(context.queryClient, {queryKey, read, watch});
        show();
        old.unmount();
        await act(() => vi.advanceTimersByTimeAsync(LISTEN_ON_MS / 2));
        await push(['Bob']);
        expect(context.queryClient.getQueryData(queryKey)).toEqual(['Bob']);
    });

    test('a page that is still open after its listener ended reads by itself', async () => {
        const {result} = show();

        await push(['Ada', 'Bob']);
        closeLiveQueries(context.queryClient);
        await act(() => context.queryClient.invalidateQueries({queryKey}));
        await settle();
        expect(read).toHaveBeenCalledOnce();
        expect(result.current.data).toEqual(['Ada']);
    });
});
