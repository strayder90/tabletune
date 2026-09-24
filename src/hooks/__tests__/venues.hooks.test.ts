import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

// Mock the service module before any imports from the hooks
vi.mock('@/services/venues', () => ({
    getVenuesByOwner: vi.fn(),
    getVenuesByIds: vi.fn(),
    createVenue: vi.fn(),
}));

import * as venueService from '@/services/venues';
import {FirestoreServiceError} from '@/services/errors';
import type {Venue} from '@/types/firestore';

import {createWrapper, createTestContext} from './testUtils';
import {useVenuesByOwner, useVenuesByIds, useCreateVenue} from '../venues.hooks';

// ── Data fixtures ──

const mockVenues = [
    {
        id: 'v1',
        name: 'Club A',
        type: 'nightclub' as const,
        address: '123 Main St',
        ownerId: 'user-1',
        createdAt: '18/06/2026',
        updatedAt: '18/06/2026',
    },
    {
        id: 'v2',
        name: 'Restaurant B',
        type: 'restaurant' as const,
        address: '456 Oak Ave',
        ownerId: 'user-1',
        createdAt: '18/06/2026',
        updatedAt: '18/06/2026',
    },
] as Venue[];

// ── Tests ──

describe('useVenuesByOwner', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns venues when service resolves', async () => {
        vi.mocked(venueService.getVenuesByOwner).mockResolvedValue(mockVenues);

        const {result} = renderHook(() => useVenuesByOwner('user-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockVenues);
        expect(venueService.getVenuesByOwner).toHaveBeenCalledWith('user-1');
    });

    test('returns empty array when service returns empty', async () => {
        vi.mocked(venueService.getVenuesByOwner).mockResolvedValue([]);

        const {result} = renderHook(() => useVenuesByOwner('user-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows loading state initially', () => {
        vi.mocked(venueService.getVenuesByOwner).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useVenuesByOwner('user-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(venueService.getVenuesByOwner).mockRejectedValue(testError);

        const {result} = renderHook(() => useVenuesByOwner('user-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('is disabled when ownerId is null', () => {
        vi.mocked(venueService.getVenuesByOwner).mockResolvedValue(mockVenues);

        const {result} = renderHook(() => useVenuesByOwner(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(venueService.getVenuesByOwner).not.toHaveBeenCalled();
    });

    test('is disabled when ownerId is undefined', () => {
        vi.mocked(venueService.getVenuesByOwner).mockResolvedValue(mockVenues);

        const {result} = renderHook(() => useVenuesByOwner(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(venueService.getVenuesByOwner).not.toHaveBeenCalled();
    });
});

describe('useVenuesByIds', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns assigned venues when service resolves', async () => {
        vi.mocked(venueService.getVenuesByIds).mockResolvedValue(mockVenues);

        const {result} = renderHook(() => useVenuesByIds(['v1', 'v2']), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockVenues);
        expect(venueService.getVenuesByIds).toHaveBeenCalledWith(['v1', 'v2']);
    });

    test('returns empty array when service returns empty', async () => {
        vi.mocked(venueService.getVenuesByIds).mockResolvedValue([]);

        const {result} = renderHook(() => useVenuesByIds(['v1']), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows loading state initially', () => {
        vi.mocked(venueService.getVenuesByIds).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useVenuesByIds(['v1']), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(venueService.getVenuesByIds).mockRejectedValue(testError);

        const {result} = renderHook(() => useVenuesByIds(['v1']), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('is disabled when venueIds is empty', () => {
        vi.mocked(venueService.getVenuesByIds).mockResolvedValue(mockVenues);

        const {result} = renderHook(() => useVenuesByIds([]), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(venueService.getVenuesByIds).not.toHaveBeenCalled();
    });

    test('is disabled when venueIds is null', () => {
        vi.mocked(venueService.getVenuesByIds).mockResolvedValue(mockVenues);

        const {result} = renderHook(() => useVenuesByIds(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(venueService.getVenuesByIds).not.toHaveBeenCalled();
    });
});

describe('useCreateVenue', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters and returns ID', async () => {
        const newId = 'new-venue-1';
        vi.mocked(venueService.createVenue).mockResolvedValue(newId);

        const {result} = renderHook(() => useCreateVenue(), {wrapper: createWrapper()});

        const input = {
            name: 'New Venue',
            type: 'nightclub' as const,
            organizationId: 'org-1',
            active: false,
            address: '123 Main St',
            ownerId: 'user-1',
        };

        await act(async () => {
            const responseId = await result.current.mutateAsync(input);
            expect(responseId).toBe(newId);
        });

        expect(venueService.createVenue).toHaveBeenCalledWith(input);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(venueService.createVenue).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateVenue(), {wrapper: createWrapper()});

        const input = {
            name: 'New Venue',
            type: 'nightclub' as const,
            organizationId: 'org-1',
            active: false,
            address: '123 Main St',
            ownerId: 'user-1',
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

    test('invalidates venue queries on success', async () => {
        vi.mocked(venueService.createVenue).mockResolvedValue('new-id');
        vi.mocked(venueService.getVenuesByOwner).mockResolvedValue(mockVenues);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache with a venues query
        await queryClient.fetchQuery({
            queryKey: ['venues', 'owner', 'user-1'],
            queryFn: () => venueService.getVenuesByOwner('user-1'),
        });

        expect(queryClient.getQueryData(['venues', 'owner', 'user-1'])).toEqual(mockVenues);

        // Run mutation
        const {result} = renderHook(() => useCreateVenue(), {wrapper: Wrapper});
        const input = {
            name: 'New Venue',
            type: 'nightclub' as const,
            organizationId: 'org-1',
            active: false,
            address: '123 Main St',
            ownerId: 'user-1',
        };

        await act(async () => {
            await result.current.mutateAsync(input);
        });

        const queryState = queryClient.getQueryState(['venues', 'owner', 'user-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });
});
