import {vi, describe, test, expect, beforeEach, afterEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

const capturedUseQueryOptions = vi.hoisted(() => [] as unknown[]);

// Wrap useQuery to capture the options object (mock capture) while preserving
// real TanStack Query behavior for every existing test in this file.
vi.mock('@tanstack/react-query', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@tanstack/react-query')>();

    return {
        ...actual,
        useQuery: vi.fn(
            <TData, TError>(options: import('@tanstack/react-query').UseQueryOptions<TData, TError>) => {
                capturedUseQueryOptions.push(options);

                return actual.useQuery<TData, TError>(options);
            }
        ),
    };
});

// Mock the service module before any imports from the hooks
vi.mock('@/services/floorMaps', () => ({
    getFloorMap: vi.fn(),
    getFloorMapsByVenue: vi.fn(),
    getActiveFloorMap: vi.fn(),
    createFloorMap: vi.fn(),
    updateFloorMap: vi.fn(),
    setActiveFloorMap: vi.fn(),
    deleteFloorMap: vi.fn(),
}));

import * as floorMapService from '@/services/floorMaps';
import {FirestoreServiceError} from '@/services/errors';
import type {FloorMap} from '@/types/firestore';

import {createWrapper, createTestContext} from './testUtils';
import {
    useFloorMap,
    useFloorMapCount,
    useFloorMapsByVenue,
    useActiveFloorMap,
    useCreateFloorMap,
    useUpdateFloorMap,
    useSetActiveFloorMap,
    useDeleteFloorMap,
} from '../floorMaps.hooks';

// ── Data fixtures ──

const mockFloorMap = {
    id: 'map-1',
    venueId: 'venue-1',
    organizationId: 'org-1',
    name: 'Main Floor',
    activeMap: true,
    canvasWidth: 1200,
    canvasHeight: 800,
    gridStep: 20,
    createdAt: '18/06/2026',
    updatedAt: '18/06/2026',
} as FloorMap;

const mockFloorMaps = [
    mockFloorMap,
    {
        ...mockFloorMap,
        id: 'map-2',
        name: 'VIP Floor',
        activeMap: false,
    },
];

// ── Tests ──

describe('useFloorMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        capturedUseQueryOptions.length = 0;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('returns floor map data when service resolves', async () => {
        vi.mocked(floorMapService.getFloorMap).mockResolvedValue(mockFloorMap);

        const {result} = renderHook(() => useFloorMap('map-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockFloorMap);
        expect(floorMapService.getFloorMap).toHaveBeenCalledWith('map-1');
    });

    test('returns null when service returns null', async () => {
        vi.mocked(floorMapService.getFloorMap).mockResolvedValue(null);

        const {result} = renderHook(() => useFloorMap('nonexistent'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
    });

    test('shows loading state initially', () => {
        vi.mocked(floorMapService.getFloorMap).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useFloorMap('map-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Not found');
        vi.mocked(floorMapService.getFloorMap).mockRejectedValue(testError);

        const {result} = renderHook(() => useFloorMap('map-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/not-found');
    });

    test('is disabled when mapId is null', () => {
        vi.mocked(floorMapService.getFloorMap).mockResolvedValue(mockFloorMap);

        const {result} = renderHook(() => useFloorMap(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(floorMapService.getFloorMap).not.toHaveBeenCalled();
    });

    test('is disabled when mapId is undefined', () => {
        vi.mocked(floorMapService.getFloorMap).mockResolvedValue(mockFloorMap);

        const {result} = renderHook(() => useFloorMap(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(floorMapService.getFloorMap).not.toHaveBeenCalled();
    });

    test('refetches when ID changes', async () => {
        vi.mocked(floorMapService.getFloorMap).mockResolvedValue(mockFloorMap);

        const {result, rerender} = renderHook(
            ({id}: {id: string}) => useFloorMap(id),
            {initialProps: {id: 'map-1'}, wrapper: createWrapper()}
        );

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(floorMapService.getFloorMap).toHaveBeenCalledTimes(1);

        vi.mocked(floorMapService.getFloorMap).mockResolvedValue({...mockFloorMap, id: 'map-2'});
        rerender({id: 'map-2'});

        await waitFor(() => {
            expect(floorMapService.getFloorMap).toHaveBeenCalledWith('map-2');
        });
    });

    test('passes refetchInterval through when options are provided', async () => {
        vi.mocked(floorMapService.getFloorMap).mockResolvedValue(mockFloorMap);

        const {result} = renderHook(
            () => useFloorMap('map-1', {refetchInterval: 30_000}),
            {wrapper: createWrapper()}
        );

        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        const options = capturedUseQueryOptions[capturedUseQueryOptions.length - 1] as {
            refetchInterval?: number;
        };
        expect(options.refetchInterval).toBe(30_000);
    });

    test('omits refetchInterval when no options are provided (backward compatible)', async () => {
        vi.mocked(floorMapService.getFloorMap).mockResolvedValue(mockFloorMap);

        const {result} = renderHook(() => useFloorMap('map-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        const options = capturedUseQueryOptions[capturedUseQueryOptions.length - 1] as {
            refetchInterval?: number;
        };
        expect(options.refetchInterval).toBeUndefined();
    });

    test('polls on interval when refetchInterval is provided', async () => {
        vi.mocked(floorMapService.getFloorMap).mockResolvedValue(mockFloorMap);
        vi.useFakeTimers();

        renderHook(() => useFloorMap('map-1', {refetchInterval: 30_000}), {wrapper: createWrapper()});

        // Flush the initial fetch so the interval's first tick hits an idle fetchStatus
        await act(async () => {});
        expect(floorMapService.getFloorMap).toHaveBeenCalledTimes(1);

        await act(async () => {
            vi.advanceTimersByTime(30_000);
        });

        expect(floorMapService.getFloorMap).toHaveBeenCalledTimes(2);
    });

    test('does not poll when disabled even with refetchInterval', async () => {
        vi.mocked(floorMapService.getFloorMap).mockResolvedValue(mockFloorMap);
        vi.useFakeTimers();

        renderHook(() => useFloorMap(null, {refetchInterval: 30_000}), {wrapper: createWrapper()});

        await act(async () => {
            vi.advanceTimersByTime(30_000);
            vi.advanceTimersByTime(30_000);
        });

        expect(floorMapService.getFloorMap).not.toHaveBeenCalled();
    });
});

describe('useFloorMapsByVenue', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns floor maps when service resolves', async () => {
        vi.mocked(floorMapService.getFloorMapsByVenue).mockResolvedValue(mockFloorMaps);

        const {result} = renderHook(() => useFloorMapsByVenue('venue-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockFloorMaps);
        expect(floorMapService.getFloorMapsByVenue).toHaveBeenCalledWith('venue-1', 'org-1');
    });

    test('returns empty array when service returns empty', async () => {
        vi.mocked(floorMapService.getFloorMapsByVenue).mockResolvedValue([]);

        const {result} = renderHook(() => useFloorMapsByVenue('venue-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(floorMapService.getFloorMapsByVenue).mockRejectedValue(testError);

        const {result} = renderHook(() => useFloorMapsByVenue('venue-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('is disabled when venueId is null', () => {
        vi.mocked(floorMapService.getFloorMapsByVenue).mockResolvedValue(mockFloorMaps);

        const {result} = renderHook(() => useFloorMapsByVenue(null, 'org-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(floorMapService.getFloorMapsByVenue).not.toHaveBeenCalled();
    });

    test('is disabled when venueId is undefined', () => {
        vi.mocked(floorMapService.getFloorMapsByVenue).mockResolvedValue(mockFloorMaps);

        const {result} = renderHook(() => useFloorMapsByVenue(undefined, 'org-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(floorMapService.getFloorMapsByVenue).not.toHaveBeenCalled();
    });

    test('is disabled when organizationId is null (rules require org scope)', () => {
        vi.mocked(floorMapService.getFloorMapsByVenue).mockResolvedValue(mockFloorMaps);

        const {result} = renderHook(() => useFloorMapsByVenue('venue-1', null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(floorMapService.getFloorMapsByVenue).not.toHaveBeenCalled();
    });
});

describe('useActiveFloorMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns active floor map when service resolves', async () => {
        vi.mocked(floorMapService.getActiveFloorMap).mockResolvedValue(mockFloorMap);

        const {result} = renderHook(() => useActiveFloorMap('venue-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockFloorMap);
        expect(floorMapService.getActiveFloorMap).toHaveBeenCalledWith('venue-1', 'org-1');
    });

    test('returns null when no active map exists', async () => {
        vi.mocked(floorMapService.getActiveFloorMap).mockResolvedValue(null);

        const {result} = renderHook(() => useActiveFloorMap('venue-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/unavailable', 'Unavailable');
        vi.mocked(floorMapService.getActiveFloorMap).mockRejectedValue(testError);

        const {result} = renderHook(() => useActiveFloorMap('venue-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('is disabled when venueId is null', () => {
        vi.mocked(floorMapService.getActiveFloorMap).mockResolvedValue(mockFloorMap);

        const {result} = renderHook(() => useActiveFloorMap(null, 'org-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(floorMapService.getActiveFloorMap).not.toHaveBeenCalled();
    });

    test('is disabled when venueId is undefined', () => {
        vi.mocked(floorMapService.getActiveFloorMap).mockResolvedValue(mockFloorMap);

        const {result} = renderHook(() => useActiveFloorMap(undefined, 'org-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(floorMapService.getActiveFloorMap).not.toHaveBeenCalled();
    });

    test('is disabled when organizationId is null (rules require org scope)', () => {
        vi.mocked(floorMapService.getActiveFloorMap).mockResolvedValue(mockFloorMap);

        const {result} = renderHook(() => useActiveFloorMap('venue-1', null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(floorMapService.getActiveFloorMap).not.toHaveBeenCalled();
    });
});

describe('useCreateFloorMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters and returns ID', async () => {
        const newId = 'new-map-1';
        vi.mocked(floorMapService.createFloorMap).mockResolvedValue(newId);

        const {result} = renderHook(() => useCreateFloorMap(), {wrapper: createWrapper()});

        const input = {
            organizationId: 'org-1',
            venueId: 'venue-1',
            name: 'New Map',
            canvasWidth: 1200,
            canvasHeight: 800,
            gridStep: 20,
        };

        await act(async () => {
            const responseId = await result.current.mutateAsync(input);
            expect(responseId).toBe(newId);
        });

        expect(floorMapService.createFloorMap).toHaveBeenCalledWith(input);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(floorMapService.createFloorMap).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateFloorMap(), {wrapper: createWrapper()});

        const input = {
            organizationId: 'org-1',
            venueId: 'venue-1',
            name: 'New Map',
            canvasWidth: 1200,
            canvasHeight: 800,
            gridStep: 20,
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
});

describe('useUpdateFloorMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters', async () => {
        vi.mocked(floorMapService.updateFloorMap).mockResolvedValue(undefined);

        const {result} = renderHook(() => useUpdateFloorMap(), {wrapper: createWrapper()});

        const params = {mapId: 'map-1', data: {name: 'Updated Map'}};

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        expect(floorMapService.updateFloorMap).toHaveBeenCalledWith('map-1', {name: 'Updated Map'});
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Not found');
        vi.mocked(floorMapService.updateFloorMap).mockRejectedValue(testError);

        const {result} = renderHook(() => useUpdateFloorMap(), {wrapper: createWrapper()});

        const params = {mapId: 'map-99', data: {name: 'Updated'}};

        await act(async () => {
            try {
                await result.current.mutateAsync(params);
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });
});

describe('useSetActiveFloorMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters', async () => {
        vi.mocked(floorMapService.setActiveFloorMap).mockResolvedValue(undefined);

        const {result} = renderHook(() => useSetActiveFloorMap(), {wrapper: createWrapper()});

        const params = {venueId: 'venue-1', mapId: 'map-1', organizationId: 'org-1'};

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        expect(floorMapService.setActiveFloorMap).toHaveBeenCalledWith('venue-1', 'map-1');
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(floorMapService.setActiveFloorMap).mockRejectedValue(testError);

        const {result} = renderHook(() => useSetActiveFloorMap(), {wrapper: createWrapper()});

        const params = {venueId: 'venue-1', mapId: 'map-1', organizationId: 'org-1'};

        await act(async () => {
            try {
                await result.current.mutateAsync(params);
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });
});

describe('useDeleteFloorMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters', async () => {
        vi.mocked(floorMapService.deleteFloorMap).mockResolvedValue(undefined);

        const {result} = renderHook(() => useDeleteFloorMap(), {wrapper: createWrapper()});

        const params = {venueId: 'venue-1', mapId: 'map-1', organizationId: 'org-1'};

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        expect(floorMapService.deleteFloorMap).toHaveBeenCalledWith('map-1');
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(floorMapService.deleteFloorMap).mockRejectedValue(testError);

        const {result} = renderHook(() => useDeleteFloorMap(), {wrapper: createWrapper()});

        const params = {venueId: 'venue-1', mapId: 'map-1', organizationId: 'org-1'};

        await act(async () => {
            try {
                await result.current.mutateAsync(params);
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('propagates the floor-map-in-use error unchanged', async () => {
        const guardError = new FirestoreServiceError(
            'floor-map-in-use',
            'This floor map cannot be deleted because it is already in use by events.'
        );
        vi.mocked(floorMapService.deleteFloorMap).mockRejectedValue(guardError);

        const {result} = renderHook(() => useDeleteFloorMap(), {wrapper: createWrapper()});

        const params = {venueId: 'venue-1', mapId: 'map-1', organizationId: 'org-1'};

        await act(async () => {
            try {
                await result.current.mutateAsync(params);
            } catch (err) {
                // Expected rejection — asserted below
                expect(err).toBe(guardError);
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBe(guardError);
        expect(result.current.error?.code).toBe('floor-map-in-use');
        expect(result.current.error?.message).toBe(
            'This floor map cannot be deleted because it is already in use by events.'
        );
    });
});

describe('mutation cache invalidation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('useCreateFloorMap invalidates floorMapKeys.all on success', async () => {
        vi.mocked(floorMapService.createFloorMap).mockResolvedValue('new-id');
        vi.mocked(floorMapService.getFloorMap).mockResolvedValue(mockFloorMap);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache with a detail query
        await queryClient.fetchQuery({
            queryKey: ['floorMaps', 'map-1'],
            queryFn: () => floorMapService.getFloorMap('map-1'),
        });

        expect(queryClient.getQueryData(['floorMaps', 'map-1'])).toEqual(mockFloorMap);

        // Run mutation
        const {result} = renderHook(() => useCreateFloorMap(), {wrapper: Wrapper});
        const input = {
            organizationId: 'org-1',
            venueId: 'venue-1',
            name: 'New Map',
            canvasWidth: 1200,
            canvasHeight: 800,
            gridStep: 20,
        };

        await act(async () => {
            await result.current.mutateAsync(input);
        });

        const queryState = queryClient.getQueryState(['floorMaps', 'map-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });

    test('useUpdateFloorMap invalidates detail and all on success', async () => {
        vi.mocked(floorMapService.updateFloorMap).mockResolvedValue(undefined);
        vi.mocked(floorMapService.getFloorMap).mockResolvedValue(mockFloorMap);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache
        await queryClient.fetchQuery({
            queryKey: ['floorMaps', 'map-1'],
            queryFn: () => floorMapService.getFloorMap('map-1'),
        });

        expect(queryClient.getQueryData(['floorMaps', 'map-1'])).toEqual(mockFloorMap);

        // Run mutation
        const {result} = renderHook(() => useUpdateFloorMap(), {wrapper: Wrapper});
        const params = {mapId: 'map-1', data: {name: 'Updated'}};

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        const queryState = queryClient.getQueryState(['floorMaps', 'map-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });

    test('useSetActiveFloorMap invalidates venue and active queries on success', async () => {
        vi.mocked(floorMapService.setActiveFloorMap).mockResolvedValue(undefined);
        vi.mocked(floorMapService.getFloorMapsByVenue).mockResolvedValue(mockFloorMaps);
        vi.mocked(floorMapService.getActiveFloorMap).mockResolvedValue(mockFloorMap);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache — org-scoped keys.
        await queryClient.fetchQuery({
            queryKey: ['floorMaps', 'venue', 'venue-1', 'org-1'],
            queryFn: () => floorMapService.getFloorMapsByVenue('venue-1', 'org-1'),
        });

        await queryClient.fetchQuery({
            queryKey: ['floorMaps', 'venue', 'venue-1', 'org-1', 'active'],
            queryFn: () => floorMapService.getActiveFloorMap('venue-1', 'org-1'),
        });

        expect(queryClient.getQueryData(['floorMaps', 'venue', 'venue-1', 'org-1'])).toEqual(mockFloorMaps);
        expect(queryClient.getQueryData(['floorMaps', 'venue', 'venue-1', 'org-1', 'active'])).toEqual(mockFloorMap);

        // Run mutation
        const {result} = renderHook(() => useSetActiveFloorMap(), {wrapper: Wrapper});
        const params = {venueId: 'venue-1', mapId: 'map-1', organizationId: 'org-1'};

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        const venueState = queryClient.getQueryState(['floorMaps', 'venue', 'venue-1', 'org-1']);
        const activeState = queryClient.getQueryState(['floorMaps', 'venue', 'venue-1', 'org-1', 'active']);
        expect(venueState?.isInvalidated).toBe(true);
        expect(activeState?.isInvalidated).toBe(true);
    });

    test('useDeleteFloorMap invalidates venue and all queries on success', async () => {
        vi.mocked(floorMapService.deleteFloorMap).mockResolvedValue(undefined);
        vi.mocked(floorMapService.getFloorMapsByVenue).mockResolvedValue(mockFloorMaps);
        vi.mocked(floorMapService.getFloorMap).mockResolvedValue(mockFloorMap);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache
        await queryClient.fetchQuery({
            queryKey: ['floorMaps', 'map-1'],
            queryFn: () => floorMapService.getFloorMap('map-1'),
        });

        await queryClient.fetchQuery({
            queryKey: ['floorMaps', 'venue', 'venue-1'],
            queryFn: () => floorMapService.getFloorMapsByVenue('venue-1'),
        });

        expect(queryClient.getQueryData(['floorMaps', 'map-1'])).toEqual(mockFloorMap);
        expect(queryClient.getQueryData(['floorMaps', 'venue', 'venue-1'])).toEqual(mockFloorMaps);

        // Run mutation
        const {result} = renderHook(() => useDeleteFloorMap(), {wrapper: Wrapper});
        const params = {venueId: 'venue-1', mapId: 'map-1', organizationId: 'org-1'};

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        const detailState = queryClient.getQueryState(['floorMaps', 'map-1']);
        const venueState = queryClient.getQueryState(['floorMaps', 'venue', 'venue-1']);
        expect(detailState?.isInvalidated).toBe(true);
        expect(venueState?.isInvalidated).toBe(true);
    });
});

describe('useFloorMapCount', () => {
    const venues = [{id: 'venue-1', organizationId: 'org-1'}, {id: 'venue-2', organizationId: 'org-1'}];

    test('adds up the floor maps of every venue', async () => {
        vi.mocked(floorMapService.getFloorMapsByVenue)
            .mockResolvedValueOnce([mockFloorMap, mockFloorMap] as FloorMap[])
            .mockResolvedValueOnce([mockFloorMap] as FloorMap[]);
        const {result} = renderHook(() => useFloorMapCount(venues), {wrapper: createWrapper()});

        expect(result.current).toBeUndefined();
        await waitFor(() => expect(result.current).toBe(3));
    });

    test('is zero without venues and unknown while the venues are', () => {
        expect(renderHook(() => useFloorMapCount([]), {wrapper: createWrapper()}).result.current).toBe(0);
        expect(renderHook(() => useFloorMapCount(undefined), {wrapper: createWrapper()}).result.current).toBeUndefined();
    });
});
