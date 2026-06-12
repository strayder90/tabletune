import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {renderHook, waitFor} from '@testing-library/react';

// Mock floorMaps.hooks before any imports
const mockUseCreateFloorMap = vi.fn();

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useCreateFloorMap: (...args: unknown[]) => mockUseCreateFloorMap(...args),
}));

// We must import after mocking
import {useAutoCreateFloorMap} from '@modules/floorEditor/hooks/useAutoCreateFloorMap';

// Local type for the query result shape we need
interface QueryResultShape {
    data: {id?: string; name?: string; gridStep?: number} | null | undefined;
    isLoading: boolean;
    isError: boolean;
}

describe('useAutoCreateFloorMap', () => {
    const mockMutate = vi.fn();

    beforeEach(() => {
        mockMutate.mockClear();
        mockUseCreateFloorMap.mockReturnValue({
            mutate: mockMutate,
            isPending: false,
            isError: false,
        });
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    function buildQueryResult(
        overrides: Partial<QueryResultShape> = {}
    ): QueryResultShape {
        return {
            data: null,
            isLoading: false,
            isError: false,
            ...overrides,
        };
    }

    test('returns floorMapId from queryResult.data when map exists', () => {
        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({
                data: {id: 'existing-map-id', name: 'Existing'},
            }))
        );

        expect(result.current.floorMapId).toBe('existing-map-id');
        expect(result.current.isCreating).toBe(false);
        expect(result.current.isCreateError).toBe(false);
    });

    test('auto-creates floor map when data is null and eventId provided', async () => {
        mockUseCreateFloorMap.mockReturnValue({
            mutate: mockMutate,
            isPending: false,
            isError: false,
        });

        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({data: null}))
        );

        // Should trigger creation
        expect(mockMutate).toHaveBeenCalledTimes(1);
        expect(mockMutate).toHaveBeenCalledWith(
            {
                venueId: 'dev-venue-001',
                organizationId: 'dev-org-001',
                name: 'Default Floor',
                activeMap: true,
                canvasWidth: 8000,
                canvasHeight: 8000,
                gridStep: 24,
            },
            expect.objectContaining({
                onSuccess: expect.any(Function),
            })
        );

        // floorMapId should be undefined until creation succeeds
        expect(result.current.floorMapId).toBeUndefined();
    });

    test('does NOT auto-create when loading', () => {
        renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({isLoading: true}))
        );

        expect(mockMutate).not.toHaveBeenCalled();
    });

    test('does NOT auto-create when query has error', () => {
        renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({isError: true}))
        );

        expect(mockMutate).not.toHaveBeenCalled();
    });

    test('does NOT auto-create when data is still undefined (initializing)', () => {
        renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({data: undefined}))
        );

        expect(mockMutate).not.toHaveBeenCalled();
    });

    test('does NOT auto-create when eventId is undefined', () => {
        renderHook(() =>
            useAutoCreateFloorMap(undefined, buildQueryResult({data: null}))
        );

        expect(mockMutate).not.toHaveBeenCalled();
    });

    test('returns created map ID after onSuccess callback', async () => {
        // Simulate onSuccess being called with a new map ID
        mockMutate.mockImplementation((_data, {onSuccess}) => {
            onSuccess('newly-created-map-id');
        });

        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({data: null}))
        );

        await waitFor(() => {
            expect(result.current.floorMapId).toBe('newly-created-map-id');
        });
    });

    test('returns isCreating=true while mutation is pending', () => {
        mockUseCreateFloorMap.mockReturnValue({
            mutate: mockMutate,
            isPending: true,
            isError: false,
        });

        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({data: null}))
        );

        expect(result.current.isCreating).toBe(true);
    });

    test('returns isCreateError=true when mutation fails', () => {
        mockUseCreateFloorMap.mockReturnValue({
            mutate: mockMutate,
            isPending: false,
            isError: true,
        });

        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({data: null}))
        );

        expect(result.current.isCreateError).toBe(true);
    });

    test('uses ref to prevent double-fire in StrictMode', () => {
        // Even if we render multiple times, create should only fire once
        const {rerender} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({data: null}))
        );

        // Second render with same args
        rerender();

        expect(mockMutate).toHaveBeenCalledTimes(1);
    });

    test('prefers auto-created map ID over query data', async () => {
        mockMutate.mockImplementation((_data, {onSuccess}) => {
            onSuccess('newly-created-map-id');
        });

        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({data: null}))
        );

        await waitFor(() => {
            expect(result.current.floorMapId).toBe('newly-created-map-id');
        });
    });

    test('uses query data ID when auto-create not triggered', () => {
        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({
                data: {id: 'existing-001'},
            }))
        );

        expect(result.current.floorMapId).toBe('existing-001');
    });
});
