import {createElement} from 'react';
import type {ReactNode} from 'react';
import {onlineManager, QueryClient, QueryClientProvider, useQuery} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError, READ_TIMEOUT_CODE, UNCONFIRMED_CODE} from '@/services/errors';
import {queryClient} from '@utils/react-query/queryClient';
import {staleReads} from '@utils/react-query/staleReads';

describe('queryClient', () => {
    test('is an instance of QueryClient', () => {
        expect(queryClient).toBeInstanceOf(QueryClient);
    });

    test('has default staleTime of 5 minutes', () => {
        const defaultOptions = queryClient.getDefaultOptions();
        expect(defaultOptions.queries?.staleTime).toBe(5 * 60 * 1000);
    });

    test('has default gcTime of 30 minutes', () => {
        const defaultOptions = queryClient.getDefaultOptions();
        expect(defaultOptions.queries?.gcTime).toBe(30 * 60 * 1000);
    });

    test('retries a failed read once, but not one that already waited its full time', () => {
        const retry = queryClient.getDefaultOptions().queries?.retry as (failures: number, error: Error) => boolean;
        const denied = new FirestoreServiceError('permission-denied', 'Denied');

        expect(retry(0, denied)).toBe(true);
        expect(retry(1, denied)).toBe(false);
        expect(retry(0, new FirestoreServiceError(READ_TIMEOUT_CODE, 'Too late'))).toBe(false);
    });

    describe('when a refresh fails while data is on screen', () => {
        const timeout = new FirestoreServiceError(READ_TIMEOUT_CODE, 'Too late');
        const denied = new FirestoreServiceError('permission-denied', 'Denied');

        afterEach(() => queryClient.clear());

        async function renderLoaded() {
            const read = vi.fn().mockResolvedValueOnce('loaded');
            const rendered: string[] = [];
            const {result} = renderHook(() => {
                const query = useQuery({queryKey: ['refresh'], queryFn: read, retry: false});
                rendered.push(query.status);

                return query;
            }, {wrapper: ({children}: {children: ReactNode}) => createElement(QueryClientProvider, {client: queryClient}, children)});
            await waitFor(() => expect(result.current.data).toBe('loaded'));

            return {read, result, rendered, refresh: () => act(async () => { await result.current.refetch(); })};
        }

        test.each([
            ['the answer came too late', timeout],
            ['the device is offline', new FirestoreServiceError('unavailable', 'Offline')],
        ])('keeps the page without ever rendering an error when %s', async (_, failure) => {
            const {read, result, rendered, refresh} = await renderLoaded();
            read.mockRejectedValueOnce(failure);

            await refresh();

            expect(read).toHaveBeenCalledTimes(2);
            expect(result.current).toMatchObject({status: 'success', data: 'loaded', error: null});
            expect(queryClient.getQueryState(['refresh'])?.isInvalidated).toBe(true);
            expect(rendered).not.toContain('error');
        });

        test('says that the page is out of date until an answer arrives', async () => {
            const {read, refresh} = await renderLoaded();
            const heard = vi.fn();
            const stop = staleReads.subscribe(heard);
            read.mockRejectedValueOnce(timeout).mockResolvedValueOnce('again');

            expect(staleReads.isOnScreen()).toBe(false);
            await refresh();
            expect(staleReads.isOnScreen()).toBe(true);
            expect(heard).toHaveBeenCalledOnce();

            await act(async () => { staleReads.refetch(); });
            await waitFor(() => expect(staleReads.isOnScreen()).toBe(false));
            expect(queryClient.getQueryData(['refresh'])).toBe('again');
            stop();
        });

        test('is up to date again once a listener reports the same list, and not when it reports another one', async () => {
            const {read, refresh} = await renderLoaded();

            read.mockRejectedValueOnce(timeout);
            await refresh();
            staleReads.reported(['something else']);
            expect(staleReads.isOnScreen()).toBe(true);
            staleReads.reported(['refresh']);
            expect(staleReads.isOnScreen()).toBe(false);
        });

        test('shows a refusal, and a later timeout does not hide it until a read succeeds', async () => {
            const {read, result, refresh} = await renderLoaded();
            read.mockRejectedValueOnce(denied).mockRejectedValueOnce(timeout).mockResolvedValueOnce('again').mockRejectedValueOnce(timeout);

            await refresh();
            await waitFor(() => expect(result.current.status).toBe('error'));

            await refresh();
            expect(result.current.status).toBe('error');

            await refresh();
            await refresh();
            await waitFor(() => expect(result.current).toMatchObject({status: 'success', data: 'again'}));
        });
    });

    test('reports a failed first read while the browser is offline, instead of pausing it like an empty list', async () => {
        onlineManager.setOnline(false);

        try {
            const {result} = renderHook(
                () => useQuery({queryKey: ['offline'], queryFn: () => Promise.reject(new FirestoreServiceError('unavailable', 'Offline')), retry: false}),
                {wrapper: ({children}: {children: ReactNode}) => createElement(QueryClientProvider, {client: queryClient}, children)}
            );

            await waitFor(() => expect(result.current.isError).toBe(true));
        } finally {
            onlineManager.setOnline(true);
            queryClient.clear();
        }
    });

    test.each([
        ['asks again for everything after a save without an answer', UNCONFIRMED_CODE, true],
        ['asks for nothing after a refused one, which changed nothing', 'permission-denied', false],
    ])('%s', async (_, code, isAskedAgain) => {
        queryClient.setQueryData(['list'], 'old');
        const save = queryClient.getMutationCache().build(queryClient, {mutationFn: () => Promise.reject(new FirestoreServiceError(code, 'x'))});

        await save.execute(undefined).catch(() => undefined);
        expect(queryClient.getQueryState(['list'])?.isInvalidated).toBe(isAskedAgain);
        queryClient.clear();
    });

    test('has refetchOnWindowFocus enabled', () => {
        const defaultOptions = queryClient.getDefaultOptions();
        expect(defaultOptions.queries?.refetchOnWindowFocus).toBe(true);
    });
});
