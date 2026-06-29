import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook} from '@testing-library/react';

const mockSelectUser = vi.fn();
const mockUseVenuesByOwner = vi.fn();
const mockDispatch = vi.fn();
const mockSelectSelectedVenueId = vi.fn();

vi.mock('@redux/hooks', () => ({
    useAppSelector: (selector: unknown) => {
        // Route to the correct mock based on which selector is called
        if (selector.name === 'selectUser') {
            return mockSelectUser(selector);
        }
        if (selector.name === 'selectSelectedVenueId') {
            return mockSelectSelectedVenueId(selector);
        }
        return undefined;
    },
    useAppDispatch: () => mockDispatch,
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: (state: unknown) => state,
}));

vi.mock('@redux/venue/venueSelectors', () => ({
    selectSelectedVenueId: (state: unknown) => state,
}));

vi.mock('@redux/venue/VenueSlice', () => ({
    selectVenue: (id: string) => ({type: 'venue/selectVenue', payload: id}),
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenuesByOwner: (...args: unknown[]) => mockUseVenuesByOwner(...args),
}));

import {useActiveVenue} from '@/hooks/useActiveVenue';

describe('useActiveVenue', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockSelectSelectedVenueId.mockReturnValue(null);
    });

    test('returns venue id and name from selected venue', () => {
        mockSelectUser.mockReturnValue({uid: 'user-123'});
        mockSelectSelectedVenueId.mockReturnValue('venue-1');
        mockUseVenuesByOwner.mockReturnValue({
            data: [{id: 'venue-1', name: 'Venue One'}, {id: 'venue-2', name: 'Venue Two'}],
            isLoading: false,
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.id).toBe('venue-1');
        expect(result.current.name).toBe('Venue One');
        expect(result.current.isLoading).toBe(false);
        expect(result.current.venues).toHaveLength(2);
        expect(result.current.venues[1].name).toBe('Venue Two');
    });

    test('auto-selects first venue when none selected', () => {
        mockSelectUser.mockReturnValue({uid: 'user-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseVenuesByOwner.mockReturnValue({
            data: [{id: 'venue-1', name: 'Venue One'}],
            isLoading: false,
        });

        renderHook(() => useActiveVenue());

        expect(mockDispatch).toHaveBeenCalledWith({
            type: 'venue/selectVenue',
            payload: 'venue-1',
        });
    });

    test('does not auto-select when venue already selected', () => {
        mockSelectUser.mockReturnValue({uid: 'user-123'});
        mockSelectSelectedVenueId.mockReturnValue('venue-2');
        mockUseVenuesByOwner.mockReturnValue({
            data: [{id: 'venue-1', name: 'Venue One'}, {id: 'venue-2', name: 'Venue Two'}],
            isLoading: false,
        });

        renderHook(() => useActiveVenue());

        expect(mockDispatch).not.toHaveBeenCalled();
    });

    test('returns undefined when no venues', () => {
        mockSelectUser.mockReturnValue({uid: 'user-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseVenuesByOwner.mockReturnValue({
            data: [],
            isLoading: false,
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.id).toBeUndefined();
        expect(result.current.name).toBeUndefined();
        expect(result.current.isLoading).toBe(false);
        expect(result.current.venues).toEqual([]);
    });

    test('returns undefined when user is null', () => {
        mockSelectUser.mockReturnValue(null);
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseVenuesByOwner.mockReturnValue({
            data: undefined,
            isLoading: false,
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.id).toBeUndefined();
        expect(result.current.name).toBeUndefined();
    });

    test('reflects loading state', () => {
        mockSelectUser.mockReturnValue({uid: 'user-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseVenuesByOwner.mockReturnValue({
            data: undefined,
            isLoading: true,
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.isLoading).toBe(true);
        expect(result.current.id).toBeUndefined();
    });
});
