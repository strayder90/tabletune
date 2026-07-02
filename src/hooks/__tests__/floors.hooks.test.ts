import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

// Mock the service module before any imports from the hooks
vi.mock('@/services/floors', () => ({
    getFloorMapsByOwner: vi.fn(),
    createFloorMap: vi.fn(),
}));

import * as floorService from '@/services/floors';
import {FirestoreServiceError} from '@/services/errors';

import {createWrapper, createTestContext} from './testUtils';
import {useCreateFloorMap} from '../floors.hooks';

// ── Data fixtures ──

const mockFloorMaps = [
    {
        id: 'f1',
        name: 'Main Floor',
        ownerId: 'user-1',
        venueId: null,
        createdAt: '18/06/2026',
        updatedAt: '18/06/2026',
        hasBeenUpdated: false,
        createdBy: 'user-1',
        updatedBy: 'user-1',
    },
    {
        id: 'f2',
        name: 'VIP Lounge',
        ownerId: 'user-1',
        venueId: null,
        createdAt: '18/06/2026',
        updatedAt: '18/06/2026',
        hasBeenUpdated: false,
        createdBy: 'user-1',
        updatedBy: 'user-1',
    },
];

// ── Tests ──

describe('useCreateFloorMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters and returns ID', async () => {
        const newId = 'new-floor-1';
        vi.mocked(floorService.createFloorMap).mockResolvedValue(newId);

        const {result} = renderHook(() => useCreateFloorMap(), {wrapper: createWrapper()});

        const input = {
            name: 'Main Floor',
            ownerId: 'user-1',
            venueId: null,
            createdBy: 'user-1',
            updatedBy: 'user-1',
        };

        await act(async () => {
            const responseId = await result.current.mutateAsync(input);
            expect(responseId).toBe(newId);
        });

        expect(floorService.createFloorMap).toHaveBeenCalledWith(input);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(floorService.createFloorMap).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateFloorMap(), {wrapper: createWrapper()});

        const input = {
            name: 'Main Floor',
            ownerId: 'user-1',
            venueId: null,
            createdBy: 'user-1',
            updatedBy: 'user-1',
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

    test('invalidates floor map queries on success', async () => {
        vi.mocked(floorService.createFloorMap).mockResolvedValue('new-id');
        vi.mocked(floorService.getFloorMapsByOwner).mockResolvedValue(mockFloorMaps);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache with a floor maps query
        await queryClient.fetchQuery({
            queryKey: ['floorMaps', 'owner', 'user-1'],
            queryFn: () => floorService.getFloorMapsByOwner('user-1'),
        });

        expect(queryClient.getQueryData(['floorMaps', 'owner', 'user-1'])).toEqual(mockFloorMaps);

        // Run mutation
        const {result} = renderHook(() => useCreateFloorMap(), {wrapper: Wrapper});
        const input = {
            name: 'Main Floor',
            ownerId: 'user-1',
            venueId: null,
            createdBy: 'user-1',
            updatedBy: 'user-1',
        };

        await act(async () => {
            await result.current.mutateAsync(input);
        });

        const queryState = queryClient.getQueryState(['floorMaps', 'owner', 'user-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });
});
