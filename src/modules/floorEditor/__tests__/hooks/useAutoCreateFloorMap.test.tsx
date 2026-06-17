import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {renderHook} from '@testing-library/react';

// Mock config venue
vi.mock('@/config/venue', () => ({
    getVenueId: () => 'dev-venue-001',
}));

// We must import after mocking
import {useAutoCreateFloorMap} from '@modules/floorEditor/hooks/useAutoCreateFloorMap';

describe('useAutoCreateFloorMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    function buildQueryResult(
        overrides: Record<string, unknown> = {}
    ): Parameters<typeof useAutoCreateFloorMap>[1] {
        return {
            data: null,
            isLoading: false,
            isError: false,
            ...overrides,
        } as Parameters<typeof useAutoCreateFloorMap>[1];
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

    test('returns undefined floorMapId when data is null and auto-create is disabled', () => {
        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({data: null}))
        );

        // Auto-create is disabled, so floorMapId should be undefined
        expect(result.current.floorMapId).toBeUndefined();
        expect(result.current.isCreating).toBe(false);
        expect(result.current.isCreateError).toBe(false);
    });

    test('does NOT auto-create when loading', () => {
        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({isLoading: true}))
        );

        expect(result.current.floorMapId).toBeUndefined();
        expect(result.current.isCreating).toBe(false);
        expect(result.current.isCreateError).toBe(false);
    });

    test('does NOT auto-create when query has error', () => {
        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({isError: true}))
        );

        expect(result.current.floorMapId).toBeUndefined();
        expect(result.current.isCreating).toBe(false);
        expect(result.current.isCreateError).toBe(false);
    });

    test('does NOT auto-create when data is still undefined (initializing)', () => {
        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({data: undefined}))
        );

        expect(result.current.floorMapId).toBeUndefined();
        expect(result.current.isCreating).toBe(false);
        expect(result.current.isCreateError).toBe(false);
    });

    test('does NOT auto-create when eventId is undefined', () => {
        const {result} = renderHook(() =>
            useAutoCreateFloorMap(undefined, buildQueryResult({data: null}))
        );

        expect(result.current.floorMapId).toBeUndefined();
        expect(result.current.isCreating).toBe(false);
        expect(result.current.isCreateError).toBe(false);
    });

    test('returns isCreating=false always since auto-create is disabled', () => {
        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({data: null}))
        );

        expect(result.current.isCreating).toBe(false);
        expect(result.current.isCreateError).toBe(false);
    });

    test('returns isCreateError=false always since auto-create is disabled', () => {
        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({data: null}))
        );

        expect(result.current.isCreateError).toBe(false);
    });

    test('uses query data ID when auto-create not triggered', () => {
        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({
                data: {id: 'existing-001'},
            }))
        );

        expect(result.current.floorMapId).toBe('existing-001');
    });

    test('returns undefined when no data and no auto-creation', () => {
        const {result} = renderHook(() =>
            useAutoCreateFloorMap('event-1', buildQueryResult({data: null}))
        );

        expect(result.current.floorMapId).toBeUndefined();
    });
});
