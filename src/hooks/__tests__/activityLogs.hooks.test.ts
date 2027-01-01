import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

import * as activityLogService from '@/services/activityLogs';
import {useEventVisibility} from '@/hooks/useEventVisibility';
import {FirestoreServiceError} from '@/services/errors';
import type {ActivityLog} from '@/types/firestore';

import {createWrapper, createTestContext} from './testUtils';
import {
    useActivityLog,
    useActivityLogsByVenue,
    useActivityLogsByOrganization,
    useCreateActivityLog,
    useDeleteActivityLog,
} from '../activityLogs.hooks';

vi.mock('@/services/activityLogs', () => ({
    getActivityLog: vi.fn(),
    getActivityLogsByVenue: vi.fn(),
    getActivityLogsByOrganization: vi.fn(),
    createActivityLog: vi.fn(),
    deleteActivityLog: vi.fn(),
}));

const events = vi.hoisted(() => ({
    one: {data: {id: 'event-1', status: 'confirmed'} as object | null | undefined, isLoading: false, isSuccess: true},
    all: {data: [{id: 'event-1', status: 'confirmed'}] as object[] | undefined, isLoading: false, isSuccess: true},
}));

vi.mock('@/hooks/events.hooks', () => ({
    useEvent: () => events.one,
    useEventsByVenue: () => events.all,
    useEventsByOrganization: () => events.all,
}));

vi.mock('@/hooks/useEventVisibility', () => ({
    useEventVisibility: vi.fn(() => ({hidesDrafts: false, isResolved: true})),
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({organizationId: 'org-1'}),
}));

// ── Data fixtures ──

const mockLogs = [
    {
        id: 'log-1',
        organizationId: 'org-1',
        venueId: 'venue-1',
        userId: 'user-1',
        entityType: 'event' as const,
        entityId: 'event-1',
        action: 'event.created',
        diff: null,
        createdAt: '18/06/2026',
    },
    {
        id: 'log-2',
        organizationId: 'org-1',
        venueId: 'venue-1',
        userId: 'user-1',
        entityType: 'reservation' as const,
        entityId: 'res-1',
        action: 'reservation.created',
        diff: null,
        createdAt: '19/06/2026',
    },
] as ActivityLog[];

test.each(['venue', 'organization'] as const)('filters hidden event logs by %s for staff', async (scope) => {
    vi.mocked(useEventVisibility).mockReturnValue({hidesDrafts: true, isResolved: true});
    const hidden = {...mockLogs[0], id: 'hidden', entityId: 'draft-event'};

    vi.mocked(activityLogService.getActivityLogsByVenue).mockResolvedValue([...mockLogs, hidden]);
    vi.mocked(activityLogService.getActivityLogsByOrganization).mockResolvedValue([...mockLogs, hidden]);
    try {
        const {result} = renderHook(() => scope === 'venue'
            ? useActivityLogsByVenue('venue-1') : useActivityLogsByOrganization('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockLogs);
    } finally {
        vi.mocked(useEventVisibility).mockReturnValue({hidesDrafts: false, isResolved: true});
    }
});

// ── useActivityLog ──

describe('useActivityLog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns log entry when service resolves', async () => {
        vi.mocked(activityLogService.getActivityLog).mockResolvedValue(mockLogs[0]);

        const {result} = renderHook(() => useActivityLog('log-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockLogs[0]);
        expect(activityLogService.getActivityLog).toHaveBeenCalledWith('log-1');
    });

    test('returns null when service returns null', async () => {
        vi.mocked(activityLogService.getActivityLog).mockResolvedValue(null);

        const {result} = renderHook(() => useActivityLog('log-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
    });

    test('shows loading state initially', () => {
        vi.mocked(activityLogService.getActivityLog).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useActivityLog('log-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Not found');
        vi.mocked(activityLogService.getActivityLog).mockRejectedValue(testError);

        const {result} = renderHook(() => useActivityLog('log-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/not-found');
    });

    test('is disabled when logId is null', () => {
        vi.mocked(activityLogService.getActivityLog).mockResolvedValue(mockLogs[0]);

        const {result} = renderHook(() => useActivityLog(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(activityLogService.getActivityLog).not.toHaveBeenCalled();
    });

    test('is disabled when logId is undefined', () => {
        vi.mocked(activityLogService.getActivityLog).mockResolvedValue(mockLogs[0]);

        const {result} = renderHook(() => useActivityLog(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(activityLogService.getActivityLog).not.toHaveBeenCalled();
    });
});

// ── useActivityLogsByVenue ──

describe('useActivityLogsByVenue', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns logs when service resolves', async () => {
        vi.mocked(activityLogService.getActivityLogsByVenue).mockResolvedValue(mockLogs);

        const {result} = renderHook(() => useActivityLogsByVenue('venue-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockLogs);
        expect(activityLogService.getActivityLogsByVenue).toHaveBeenCalledWith('venue-1');
    });

    test('returns empty array when service returns empty', async () => {
        vi.mocked(activityLogService.getActivityLogsByVenue).mockResolvedValue([]);

        const {result} = renderHook(() => useActivityLogsByVenue('venue-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows loading state initially', () => {
        vi.mocked(activityLogService.getActivityLogsByVenue).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useActivityLogsByVenue('venue-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(activityLogService.getActivityLogsByVenue).mockRejectedValue(testError);

        const {result} = renderHook(() => useActivityLogsByVenue('venue-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('is disabled when venueId is null', () => {
        vi.mocked(activityLogService.getActivityLogsByVenue).mockResolvedValue(mockLogs);

        const {result} = renderHook(() => useActivityLogsByVenue(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(activityLogService.getActivityLogsByVenue).not.toHaveBeenCalled();
    });

    test('is disabled when venueId is undefined', () => {
        vi.mocked(activityLogService.getActivityLogsByVenue).mockResolvedValue(mockLogs);

        const {result} = renderHook(() => useActivityLogsByVenue(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(activityLogService.getActivityLogsByVenue).not.toHaveBeenCalled();
    });
});

// ── useActivityLogsByOrganization ──

describe('useActivityLogsByOrganization', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns logs when service resolves', async () => {
        vi.mocked(activityLogService.getActivityLogsByOrganization).mockResolvedValue(mockLogs);

        const {result} = renderHook(() => useActivityLogsByOrganization('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockLogs);
        expect(activityLogService.getActivityLogsByOrganization).toHaveBeenCalledWith('org-1');
    });

    test('returns empty array when service returns empty', async () => {
        vi.mocked(activityLogService.getActivityLogsByOrganization).mockResolvedValue([]);

        const {result} = renderHook(() => useActivityLogsByOrganization('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows loading state initially', () => {
        vi.mocked(activityLogService.getActivityLogsByOrganization).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useActivityLogsByOrganization('org-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(activityLogService.getActivityLogsByOrganization).mockRejectedValue(testError);

        const {result} = renderHook(() => useActivityLogsByOrganization('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('is disabled when orgId is null', () => {
        vi.mocked(activityLogService.getActivityLogsByOrganization).mockResolvedValue(mockLogs);

        const {result} = renderHook(() => useActivityLogsByOrganization(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(activityLogService.getActivityLogsByOrganization).not.toHaveBeenCalled();
    });

    test('is disabled when orgId is undefined', () => {
        vi.mocked(activityLogService.getActivityLogsByOrganization).mockResolvedValue(mockLogs);

        const {result} = renderHook(() => useActivityLogsByOrganization(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(activityLogService.getActivityLogsByOrganization).not.toHaveBeenCalled();
    });
});

// ── useCreateActivityLog ──

describe('useCreateActivityLog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters and returns ID', async () => {
        const newId = 'new-log-1';
        vi.mocked(activityLogService.createActivityLog).mockResolvedValue(newId);

        const {result} = renderHook(() => useCreateActivityLog(), {wrapper: createWrapper()});

        const input = {
            organizationId: 'org-1',
            venueId: 'venue-1',
            userId: 'user-1',
            entityType: 'event' as const,
            entityId: 'event-1',
            action: 'event.created',
            diff: null,
        };

        await act(async () => {
            const responseId = await result.current.mutateAsync(input);
            expect(responseId).toBe(newId);
        });

        expect(activityLogService.createActivityLog).toHaveBeenCalledWith(input);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(activityLogService.createActivityLog).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateActivityLog(), {wrapper: createWrapper()});

        const input = {
            organizationId: 'org-1',
            venueId: null,
            userId: 'user-1',
            entityType: 'guest' as const,
            entityId: 'guest-1',
            action: 'guest.created',
        };

        await act(async () => {
            try {
                await result.current.mutateAsync(input);
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('invalidates activity log queries on success', async () => {
        vi.mocked(activityLogService.createActivityLog).mockResolvedValue('new-id');
        vi.mocked(activityLogService.getActivityLogsByVenue).mockResolvedValue(mockLogs);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache with an activity logs query
        await queryClient.fetchQuery({
            queryKey: ['activity_logs', 'venue', 'venue-1'],
            queryFn: () => activityLogService.getActivityLogsByVenue('venue-1'),
        });

        expect(queryClient.getQueryData(['activity_logs', 'venue', 'venue-1'])).toEqual(mockLogs);

        // Run mutation
        const {result} = renderHook(() => useCreateActivityLog(), {wrapper: Wrapper});
        const input = {
            organizationId: 'org-1',
            venueId: 'venue-1',
            userId: 'user-1',
            entityType: 'event' as const,
            entityId: 'event-1',
            action: 'event.created',
        };

        await act(async () => {
            await result.current.mutateAsync(input);
        });

        const queryState = queryClient.getQueryState(['activity_logs', 'venue', 'venue-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });
});

// ── useDeleteActivityLog ──

describe('useDeleteActivityLog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with log ID and removes cache', async () => {
        vi.mocked(activityLogService.deleteActivityLog).mockResolvedValue(undefined);

        const {result} = renderHook(() => useDeleteActivityLog(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync('log-1');
        });

        expect(activityLogService.deleteActivityLog).toHaveBeenCalledWith('log-1');
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(activityLogService.deleteActivityLog).mockRejectedValue(testError);

        const {result} = renderHook(() => useDeleteActivityLog(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync('log-1');
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('invalidates activity log queries on success', async () => {
        vi.mocked(activityLogService.deleteActivityLog).mockResolvedValue(undefined);
        vi.mocked(activityLogService.getActivityLogsByVenue).mockResolvedValue(mockLogs);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache with an activity logs query
        await queryClient.fetchQuery({
            queryKey: ['activity_logs', 'venue', 'venue-1'],
            queryFn: () => activityLogService.getActivityLogsByVenue('venue-1'),
        });

        expect(queryClient.getQueryData(['activity_logs', 'venue', 'venue-1'])).toEqual(mockLogs);

        const {result} = renderHook(() => useDeleteActivityLog(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync('log-1');
        });

        const queryState = queryClient.getQueryState(['activity_logs', 'venue', 'venue-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });
});

describe('the history of events that somebody may not see', () => {
    const entry = mockLogs[0]!;
    const original = {...events};

    beforeEach(() => {
        Object.assign(events, original);
        vi.mocked(useEventVisibility).mockReturnValue({hidesDrafts: true, isResolved: true});
        vi.mocked(activityLogService.getActivityLog).mockResolvedValue(entry);
        vi.mocked(activityLogService.getActivityLogsByVenue).mockResolvedValue(mockLogs);
    });

    test.each([
        ['is hidden while the event is still loading', undefined, false, null],
        ['is hidden for a draft', null, true, null],
        ['shows for an event they may see', {id: 'event-1'}, true, entry],
    ])('one entry %s', async (_, data, isSuccess, shown) => {
        events.one = {...original.one, data, isSuccess};
        const {result} = renderHook(() => useActivityLog('log-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(shown);
    });

    test('a list shows nothing until it is known which events are drafts', async () => {
        events.all = {...original.all, data: undefined, isSuccess: false};
        const {result, rerender} = renderHook(() => useActivityLogsByVenue('venue-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
        events.all = original.all;
        rerender();
        expect(result.current.data?.map(({id}) => id)).toEqual(['log-1', 'log-2']);
    });
});
