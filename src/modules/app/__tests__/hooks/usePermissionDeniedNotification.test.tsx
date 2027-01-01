import React from 'react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {act, renderHook} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {QueryClient as QueryClientType} from '@tanstack/react-query';

import {FirestoreServiceError, isPermissionDeniedError} from '@/services/errors';
import {PAGE_FIRST_MS, usePermissionDeniedNotification} from '@modules/app/hooks/usePermissionDeniedNotification';

function createClient(): QueryClientType {
    // retry:false — prevent backoff delays from slowing the error transitions.
    return new QueryClient({defaultOptions: {queries: {retry: false}}});
}

function createWrapper(client: QueryClientType) {
    return function Wrapper({children}: {children: React.ReactNode}): React.JSX.Element {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
}

async function failQuery(client: QueryClientType, queryKey: string[], code: string): Promise<void> {
    await act(async () => {
        await client.fetchQuery({
            queryKey,
            queryFn: () => Promise.reject(new FirestoreServiceError(code, 'No permission.')),
        }).catch(() => undefined);
    });
    act(() => { vi.advanceTimersByTime(PAGE_FIRST_MS); });
}

describe('usePermissionDeniedNotification', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    test('the next person on this device does not hear of the last one', async () => {
        const client = createClient();
        const {result, rerender} = renderHook(({uid}) => usePermissionDeniedNotification(uid), {wrapper: createWrapper(client), initialProps: {uid: 'ada'}});

        await failQuery(client, ['events', 'foreign-1'], 'permission-denied');
        expect(result.current.error).not.toBeNull();

        rerender({uid: 'tom'});
        expect(result.current.error).toBeNull();
        rerender({uid: 'ada'});
        rerender({uid: 'tom'});
        await failQuery(client, ['events', 'foreign-2'], 'permission-denied');
        expect(result.current.error).not.toBeNull();
    });

    test('a query that shows its refusal itself is left out', async () => {
        const client = createClient();
        const {result} = renderHook(() => usePermissionDeniedNotification(), {wrapper: createWrapper(client)});

        await act(async () => {
            await client.fetchQuery({
                queryKey: ['names'], meta: {showsRefusalItself: true}, queryFn: () => Promise.reject(new FirestoreServiceError('permission-denied', 'x')),
            }).catch(() => undefined);
        });
        act(() => { vi.advanceTimersByTime(PAGE_FIRST_MS); });
        expect(result.current.error).toBeNull();
    });

    test('starts with no error surfaced', () => {
        const client = createClient();
        const {result} = renderHook(() => usePermissionDeniedNotification(), {
            wrapper: createWrapper(client),
        });

        expect(result.current.error).toBeNull();
    });

    test('surfaces a permission-denied error with the raw SDK code', async () => {
        const client = createClient();
        const {result} = renderHook(() => usePermissionDeniedNotification(), {
            wrapper: createWrapper(client),
        });

        await failQuery(client, ['events', 'foreign-1'], 'permission-denied');

        expect(isPermissionDeniedError(result.current.error)).toBe(true);
        expect(result.current.error?.code).toBe('permission-denied');
    });

    test('surfaces a permission-denied error with the prefixed code', async () => {
        const client = createClient();
        const {result} = renderHook(() => usePermissionDeniedNotification(), {
            wrapper: createWrapper(client),
        });

        await failQuery(client, ['events', 'foreign-2'], 'firestore/permission-denied');

        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('does not surface non-permission FirestoreServiceError codes', async () => {
        const client = createClient();
        const {result} = renderHook(() => usePermissionDeniedNotification(), {
            wrapper: createWrapper(client),
        });

        await failQuery(client, ['events', 'missing'], 'firestore/not-found');

        expect(result.current.error).toBeNull();
    });

    test('does not surface generic non-service errors', async () => {
        const client = createClient();
        const {result} = renderHook(() => usePermissionDeniedNotification(), {
            wrapper: createWrapper(client),
        });

        await act(async () => {
            await client.fetchQuery({
                queryKey: ['events', 'boom'],
                queryFn: () => Promise.reject(new Error('Network failure.')),
            }).catch(() => undefined);
        });

        expect(result.current.error).toBeNull();
    });

    test('does not surface successful query updates', async () => {
        const client = createClient();
        const {result} = renderHook(() => usePermissionDeniedNotification(), {
            wrapper: createWrapper(client),
        });

        await act(async () => {
            await client.fetchQuery({
                queryKey: ['events', 'own-1'],
                queryFn: () => Promise.resolve({id: 'own-1'}),
            });
        });

        expect(result.current.error).toBeNull();
    });

    test('dismiss clears the surfaced error', async () => {
        const client = createClient();
        const {result} = renderHook(() => usePermissionDeniedNotification(), {
            wrapper: createWrapper(client),
        });

        await failQuery(client, ['events', 'foreign-3'], 'permission-denied');
        expect(result.current.error).not.toBeNull();

        act(() => result.current.dismiss());
        expect(result.current.error).toBeNull();
    });

    test('dedupes repeated failures of the same query until dismissed, then re-surfaces', async () => {
        const client = createClient();
        const {result} = renderHook(() => usePermissionDeniedNotification(), {
            wrapper: createWrapper(client),
        });

        await failQuery(client, ['events', 'same'], 'permission-denied');
        expect(result.current.error).not.toBeNull();

        // Same query errors again (e.g. refetch/retry) while surfaced: remains surfaced, no churn.
        await failQuery(client, ['events', 'same'], 'permission-denied');
        expect(result.current.error).not.toBeNull();

        act(() => result.current.dismiss());
        expect(result.current.error).toBeNull();

        // A fresh failure of the same query after dismissal surfaces again.
        await failQuery(client, ['events', 'same'], 'permission-denied');
        expect(result.current.error).not.toBeNull();
    });

    test('ignores cache events after unmount without crashing', async () => {
        const client = createClient();
        const {unmount} = renderHook(() => usePermissionDeniedNotification(), {
            wrapper: createWrapper(client),
        });

        unmount();

        await act(async () => {
            await client.fetchQuery({
                queryKey: ['events', 'after-unmount'],
                queryFn: () =>
                    Promise.reject(
                        new FirestoreServiceError('permission-denied', 'No permission.')
                    ),
            }).catch(() => undefined);
        });
    });
});