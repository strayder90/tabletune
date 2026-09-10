import {renderHook} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {Venue} from '@/types/firestore';
import {useVenuesQuery} from '@modules/venues/hooks/useVenuesQuery';

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseVenuesByOwner = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
    useAppDispatch: vi.fn(() => vi.fn()),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: vi.fn(),
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenuesByOwner: mockUseVenuesByOwner,
}));

describe('useVenuesQuery', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns venues when user exists', () => {
        const mockVenues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            },
        ];

        mockUseAppSelector.mockReturnValue({uid: 'user-1', name: 'Test'});
        mockUseVenuesByOwner.mockReturnValue({
            data: mockVenues,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        const {result} = renderHook(() => useVenuesQuery());

        expect(result.current.venues).toEqual(mockVenues);
        expect(result.current.isLoading).toBe(false);
        expect(result.current.isError).toBe(false);
        expect(result.current.error).toBeNull();
    });

    test('disabled when user is null', () => {
        mockUseAppSelector.mockReturnValue(null);
        mockUseVenuesByOwner.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        const {result} = renderHook(() => useVenuesQuery());

        expect(mockUseVenuesByOwner).toHaveBeenCalledWith(undefined);
        expect(result.current.venues).toBeUndefined();
        expect(result.current.isError).toBe(false);
    });

    test('returns error when query fails', () => {
        const mockError = new Error('Failed to fetch');

        mockUseAppSelector.mockReturnValue({uid: 'user-1'});
        mockUseVenuesByOwner.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: mockError,
            refetch: vi.fn(),
        });

        const {result} = renderHook(() => useVenuesQuery());

        expect(result.current.error).toEqual(mockError);
        expect(result.current.isError).toBe(true);
        expect(result.current.venues).toBeUndefined();
    });
});
