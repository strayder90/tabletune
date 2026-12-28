import {renderHook, waitFor} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import {createWrapper} from '@/hooks/__tests__/testUtils';
import {useNewSupportCounts, useSupportMessages} from '@/hooks/support.hooks';
import {usePermissionDeniedNotification} from '@modules/app/hooks/usePermissionDeniedNotification';
import {FirestoreServiceError} from '@/services/errors';

vi.mock('@/services/supportMessages', () => ({
    getSupportMessages: () => Promise.reject(new FirestoreServiceError('permission-denied', 'no')),
    getLatestSupportMessageId: () => Promise.reject(new FirestoreServiceError('permission-denied', 'no')),
    countNewSupportMessages: vi.fn(),
    watchSupportMessages: () => () => () => undefined,
    watchLatestSupportMessageId: () => () => undefined,
}));

// The page of the admin also has requests and customers, which would be out of reach behind that window.
test('refused messages are an error of their own tab and open no "Access denied" window over the page', async () => {
    const {result} = renderHook(() => ({messages: useSupportMessages('problem', 21), counts: useNewSupportCounts(), window: usePermissionDeniedNotification()}), {wrapper: createWrapper()});

    await waitFor(() => expect(result.current.messages.isError).toBe(true), {timeout: 5000});
    expect(result.current.window.error).toBeNull();
});
