import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook} from '@testing-library/react';

const mockSelectUser = vi.fn();
const mockUseVenuesByOwner = vi.fn();
const mockUseVenuesByIds = vi.fn();
const mockUseUser = vi.fn();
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
    useVenuesByIds: (...args: unknown[]) => mockUseVenuesByIds(...args),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUser: (...args: unknown[]) => mockUseUser(...args),
}));

import {useActiveVenue} from '@/hooks/useActiveVenue';

describe('useActiveVenue', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockSelectSelectedVenueId.mockReturnValue(null);
        // Default: resolved non-staff profile → owner venue path (unchanged behavior).
        mockUseUser.mockReturnValue({data: null});
        mockUseVenuesByIds.mockReturnValue({data: undefined, isLoading: false});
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

    // ── Org-assigned staff (manager / hostess / staff) ──

    test('staff member resolves venues from assigned venueIds, not ownerId', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'manager', venueIds: ['venue-a', 'venue-b']},
        });
        mockUseVenuesByIds.mockReturnValue({
            data: [
                {id: 'venue-a', name: 'Venue A', organizationId: 'org-1'},
                {id: 'venue-b', name: 'Venue B', organizationId: 'org-1'},
            ],
            isLoading: false,
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(mockUseVenuesByOwner).toHaveBeenCalledWith(null);
        expect(mockUseVenuesByIds).toHaveBeenCalledWith(['venue-a', 'venue-b']);
        expect(result.current.id).toBe('venue-a');
        expect(result.current.organizationId).toBe('org-1');
        expect(result.current.venues).toHaveLength(2);
    });

    test('staff member auto-selects first assigned venue when none selected', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'hostess', venueIds: ['venue-a']},
        });
        mockUseVenuesByIds.mockReturnValue({
            data: [{id: 'venue-a', name: 'Venue A'}],
            isLoading: false,
        });

        renderHook(() => useActiveVenue());

        expect(mockDispatch).toHaveBeenCalledWith({
            type: 'venue/selectVenue',
            payload: 'venue-a',
        });
    });

    test('staff member returns the selected assigned venue without auto-selecting', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue('venue-b');
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'manager', venueIds: ['venue-a', 'venue-b']},
        });
        mockUseVenuesByIds.mockReturnValue({
            data: [
                {id: 'venue-a', name: 'Venue A', organizationId: 'org-1'},
                {id: 'venue-b', name: 'Venue B', organizationId: 'org-1'},
            ],
            isLoading: false,
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.id).toBe('venue-b');
        expect(result.current.name).toBe('Venue B');
        expect(result.current.organizationId).toBe('org-1');
        expect(mockDispatch).not.toHaveBeenCalled();
    });

    test('staff member with no assigned venues returns undefined id', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'staff', venueIds: []},
        });
        mockUseVenuesByIds.mockReturnValue({data: [], isLoading: false});

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.id).toBeUndefined();
        expect(result.current.name).toBeUndefined();
        expect(result.current.venues).toEqual([]);
        expect(mockDispatch).not.toHaveBeenCalled();
    });

    test('staff member reflects assigned-venue loading state', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'manager', venueIds: ['venue-a']},
        });
        mockUseVenuesByIds.mockReturnValue({data: undefined, isLoading: true});

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.isLoading).toBe(true);
        expect(result.current.id).toBeUndefined();
    });
});
