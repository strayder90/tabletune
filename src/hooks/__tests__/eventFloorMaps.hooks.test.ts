import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

// Mock the service module before any imports from the hooks
vi.mock('@/services/eventFloorMaps', () => ({
    getEventFloorMap: vi.fn(),
    getEventFloorMapsByEvent: vi.fn(),
    createEventFloorMap: vi.fn(),
    deleteEventFloorMap: vi.fn(),
}));

vi.mock('@/hooks/events.hooks', () => ({
    useEvent: () => ({data: {id: 'event-1', status: 'confirmed'}, isLoading: false, isSuccess: true}),
    useEventsByVenue: () => ({data: [{id: 'event-1', status: 'confirmed'}], isLoading: false, isSuccess: true}),
}));

vi.mock('@/hooks/useEventVisibility', () => ({
    useEventVisibility: () => ({hidesDrafts: false, isResolved: true}),
}));

import * as eventFloorMapService from '@/services/eventFloorMaps';
import {FirestoreServiceError} from '@/services/errors';
import type {EventFloorMap} from '@/types/firestore';
import {
    useEventFloorMap,
    useEventFloorMapsByEvent,
    useCreateEventFloorMap,
    useDeleteEventFloorMap,
} from '@/hooks/eventFloorMaps.hooks';

import {createWrapper, createTestContext} from './testUtils';

// ── Data fixtures ──

const mockSnapshot = {
    id: 'snap-1',
    eventId: 'event-1',
    venueId: 'venue-1',
    organizationId: 'org-1',
    originalFloorMapId: 'floor-map-1',
    originalFloorMapVersion: 1,
    canvasData: '{"canvasWidth":1920,"canvasHeight":1080,"gridStep":24}',
    createdAt: '18/06/2026',
} as EventFloorMap;

const mockSnapshots = [
    mockSnapshot,
    {
        ...mockSnapshot,
        id: 'snap-2',
        canvasData: '{"canvasWidth":1600,"canvasHeight":900}',
    } as EventFloorMap,
];

// ── Query Hooks ──

describe('useEventFloorMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns snapshot when service resolves', async () => {
        vi.mocked(eventFloorMapService.getEventFloorMap).mockResolvedValue(mockSnapshot);

        const {result} = renderHook(() => useEventFloorMap('snap-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockSnapshot);
        expect(eventFloorMapService.getEventFloorMap).toHaveBeenCalledWith('snap-1');
    });

    test('returns null when not found', async () => {
        vi.mocked(eventFloorMapService.getEventFloorMap).mockResolvedValue(null);

        const {result} = renderHook(() => useEventFloorMap('snap-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
    });

    test('shows loading state initially', () => {
        vi.mocked(eventFloorMapService.getEventFloorMap).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useEventFloorMap('snap-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        vi.mocked(eventFloorMapService.getEventFloorMap).mockRejectedValue(
            new FirestoreServiceError('firestore/permission-denied', 'No permission')
        );

        const {result} = renderHook(() => useEventFloorMap('snap-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('is disabled when snapshotId is null', () => {
        vi.mocked(eventFloorMapService.getEventFloorMap).mockResolvedValue(mockSnapshot);

        const {result} = renderHook(() => useEventFloorMap(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(eventFloorMapService.getEventFloorMap).not.toHaveBeenCalled();
    });

    test('is disabled when snapshotId is undefined', () => {
        vi.mocked(eventFloorMapService.getEventFloorMap).mockResolvedValue(mockSnapshot);

        const {result} = renderHook(() => useEventFloorMap(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(eventFloorMapService.getEventFloorMap).not.toHaveBeenCalled();
    });
});

describe('useEventFloorMapsByEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns snapshots when service resolves', async () => {
        vi.mocked(eventFloorMapService.getEventFloorMapsByEvent).mockResolvedValue(mockSnapshots);

        const {result} = renderHook(() => useEventFloorMapsByEvent('event-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockSnapshots);
        expect(eventFloorMapService.getEventFloorMapsByEvent).toHaveBeenCalledWith('event-1', 'org-1');
    });

    test('returns empty array when no snapshots', async () => {
        vi.mocked(eventFloorMapService.getEventFloorMapsByEvent).mockResolvedValue([]);

        const {result} = renderHook(() => useEventFloorMapsByEvent('event-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows error state on rejection', async () => {
        vi.mocked(eventFloorMapService.getEventFloorMapsByEvent).mockRejectedValue(
            new FirestoreServiceError('firestore/unavailable', 'Unavailable')
        );

        const {result} = renderHook(() => useEventFloorMapsByEvent('event-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('is disabled when eventId is null', () => {
        vi.mocked(eventFloorMapService.getEventFloorMapsByEvent).mockResolvedValue(mockSnapshots);

        const {result} = renderHook(() => useEventFloorMapsByEvent(null, 'org-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(eventFloorMapService.getEventFloorMapsByEvent).not.toHaveBeenCalled();
    });

    test('is disabled when organizationId is null (rules require org scope)', () => {
        vi.mocked(eventFloorMapService.getEventFloorMapsByEvent).mockResolvedValue(mockSnapshots);

        const {result} = renderHook(() => useEventFloorMapsByEvent('event-1', null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(eventFloorMapService.getEventFloorMapsByEvent).not.toHaveBeenCalled();
    });
});

// ── Mutation Hooks ──

describe('useCreateEventFloorMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters and returns ID', async () => {
        const newId = 'new-snap-1';
        vi.mocked(eventFloorMapService.createEventFloorMap).mockResolvedValue(newId);

        const {result} = renderHook(() => useCreateEventFloorMap(), {wrapper: createWrapper()});

        const input = {
            eventId: 'event-1',
            venueId: 'venue-1',
            organizationId: 'org-1',
            originalFloorMapId: 'floor-map-1',
            originalFloorMapVersion: 1,
            canvasData: '{}',
        };

        await act(async () => {
            const responseId = await result.current.mutateAsync(input);
            expect(responseId).toBe(newId);
        });

        expect(eventFloorMapService.createEventFloorMap).toHaveBeenCalledWith(input);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(eventFloorMapService.createEventFloorMap).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateEventFloorMap(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync({
                    eventId: 'event-1',
                    venueId: 'venue-1',
                    organizationId: 'org-1',
                    originalFloorMapId: 'floor-map-1',
                    originalFloorMapVersion: 1,
                    canvasData: '{}',
                });
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('invalidates all and by-event queries on success', async () => {
        vi.mocked(eventFloorMapService.createEventFloorMap).mockResolvedValue('new-snap-1');
        vi.mocked(eventFloorMapService.getEventFloorMapsByEvent).mockResolvedValue(mockSnapshots);

        const {queryClient, Wrapper} = createTestContext();

        // Prime all cache
        await queryClient.fetchQuery({
            queryKey: ['eventFloorMaps'],
            queryFn: () => Promise.resolve([]),
        });

        // Prime by-event cache
        await queryClient.fetchQuery({
            queryKey: ['eventFloorMaps', 'event', 'event-1'],
            queryFn: () => eventFloorMapService.getEventFloorMapsByEvent('event-1'),
        });

        expect(queryClient.getQueryData(['eventFloorMaps', 'event', 'event-1'])).toEqual(mockSnapshots);

        const {result} = renderHook(() => useCreateEventFloorMap(), {wrapper: Wrapper});
        await act(async () => {
            await result.current.mutateAsync({
                eventId: 'event-1',
                venueId: 'venue-1',
                organizationId: 'org-1',
                originalFloorMapId: 'floor-map-1',
                originalFloorMapVersion: 1,
                canvasData: '{}',
            });
        });

        expect(queryClient.getQueryState(['eventFloorMaps'])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['eventFloorMaps', 'event', 'event-1'])?.isInvalidated).toBe(true);
    });
});

describe('useDeleteEventFloorMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with snapshot ID', async () => {
        vi.mocked(eventFloorMapService.deleteEventFloorMap).mockResolvedValue(undefined);

        const {result} = renderHook(() => useDeleteEventFloorMap(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync('snap-1');
        });

        expect(eventFloorMapService.deleteEventFloorMap).toHaveBeenCalledWith('snap-1');
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(eventFloorMapService.deleteEventFloorMap).mockRejectedValue(testError);

        const {result} = renderHook(() => useDeleteEventFloorMap(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync('snap-1');
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('invalidates all event floor map queries on success', async () => {
        vi.mocked(eventFloorMapService.deleteEventFloorMap).mockResolvedValue(undefined);
        vi.mocked(eventFloorMapService.getEventFloorMapsByEvent).mockResolvedValue(mockSnapshots);

        const {queryClient, Wrapper} = createTestContext();

        await queryClient.fetchQuery({
            queryKey: ['eventFloorMaps', 'event', 'event-1'],
            queryFn: () => eventFloorMapService.getEventFloorMapsByEvent('event-1'),
        });

        expect(queryClient.getQueryData(['eventFloorMaps', 'event', 'event-1'])).toBeDefined();

        const {result} = renderHook(() => useDeleteEventFloorMap(), {wrapper: Wrapper});
        await act(async () => {
            await result.current.mutateAsync('snap-1');
        });

        expect(queryClient.getQueryState(['eventFloorMaps', 'event', 'event-1'])?.isInvalidated).toBe(true);
    });
});
