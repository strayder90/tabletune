import {act, renderHook, waitFor} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import {createWrapper} from '@/hooks/__tests__/testUtils';
import {useNewSupportCounts, useSupportMessages} from '@/hooks/support.hooks';
import {PAGE_FIRST_MS, usePermissionDeniedNotification} from '@modules/app/hooks/usePermissionDeniedNotification';
import {FirestoreServiceError} from '@/services/errors';

/** Without a listener, so that these tests are about the plain reads. */
const refusedWatch = vi.hoisted(() => (_onValue: unknown, onRefused: () => void) => {
    onRefused();

    return () => undefined;
});

vi.mock('@/services/supportMessages', () => ({
    getSupportMessages: () => Promise.reject(new FirestoreServiceError('permission-denied', 'no')),
    getLatestSupportMessageId: () => Promise.reject(new FirestoreServiceError('permission-denied', 'no')),
    countNewSupportMessages: vi.fn(),
    watchSupportMessages: () => refusedWatch,
    watchLatestSupportMessageId: refusedWatch,
}));

// The page of the admin also has requests and customers, which would be out of reach behind that window.
test('refused messages are an error of their own tab and open no window over the page', async () => {
    const {result} = renderHook(() => ({messages: useSupportMessages('problem', 21), counts: useNewSupportCounts(), window: usePermissionDeniedNotification()}), {wrapper: createWrapper()});

    await waitFor(() => expect(result.current.messages.isError).toBe(true), {timeout: 5000});
    // That window gives the page a moment to show the refusal itself.
    await act(() => new Promise((resolve) => { setTimeout(resolve, PAGE_FIRST_MS * 2); }));
    expect(result.current.window.error).toBeNull();
});
