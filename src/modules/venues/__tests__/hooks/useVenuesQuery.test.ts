import {renderHook} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {Venue, AppUser} from '@/types/firestore';
import {useVenuesQuery} from '@modules/venues/hooks/useVenuesQuery';

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseAppDispatch = vi.hoisted(() => vi.fn(() => vi.fn()));
const mockDispatch = vi.hoisted(() => vi.fn());
const mockUseUser = vi.hoisted(() => vi.fn());
const mockUseVenuesByOwner = vi.hoisted(() => vi.fn());
const mockUseVenuesByIds = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
    useAppDispatch: mockUseAppDispatch,
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: vi.fn(),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUser: mockUseUser,
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenuesByOwner: mockUseVenuesByOwner,
    useVenuesByIds: mockUseVenuesByIds,
}));

const OWNED_VENUE: Venue = {
    id: 'v1',
    name: 'Club A',
    type: 'nightclub',
    address: '123 Main St',
    ownerId: 'user-1',
    organizationId: 'user-1',
    active: true,
    createdAt: '2026-06-18T10:00:00Z',
    updatedAt: '2026-06-18T10:00:00Z',
};

const ASSIGNED_VENUE: Venue = {
    id: 'v2',
    name: 'Club B',
    type: 'bar',
    address: '456 Side St',
    ownerId: 'owner-9',
    organizationId: 'owner-9',
    active: true,
    createdAt: '2026-06-18T10:00:00Z',
    updatedAt: '2026-06-18T10:00:00Z',
};

function makeQueryResult(overrides: Partial<Record<string, unknown>> = {}) {
    return {
        data: undefined,
        isLoading: false,
        isFetching: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
        ...overrides,
    };
}

function setProfile(role: AppUser['role'] | undefined, venueIds?: string[]) {
    mockUseUser.mockReturnValue({data: role ? {role, venueIds} : undefined});
}

describe('useVenuesQuery', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseAppDispatch.mockReturnValue(mockDispatch);
        mockUseUser.mockReturnValue({data: undefined});
        mockUseVenuesByOwner.mockReturnValue(makeQueryResult());
        mockUseVenuesByIds.mockReturnValue(makeQueryResult());
    });

    describe('owner branch', () => {
        test('given an owner profile, when the hook runs, then owner venues are returned and the ids query stays self-disabled', () => {
            const refetchOwned = vi.fn();

            mockUseAppSelector.mockReturnValue({uid: 'user-1', name: 'Test'});
            setProfile('venue_owner');
            mockUseVenuesByOwner.mockReturnValue(makeQueryResult({data: [OWNED_VENUE], refetch: refetchOwned}));

            const {result} = renderHook(() => useVenuesQuery());

            expect(mockUseVenuesByOwner).toHaveBeenCalledWith('user-1');
            expect(mockUseVenuesByIds).toHaveBeenCalledWith([]);
            expect(result.current.venues).toEqual([OWNED_VENUE]);
            expect(result.current.isLoading).toBe(false);
            expect(result.current.isFetching).toBe(false);
            expect(result.current.isError).toBe(false);
            expect(result.current.error).toBeNull();
            expect(result.current.refetch).toBe(refetchOwned);
        });

        test('given no profile yet (profile query pending), when the hook runs, then the owner query is used and both queries stay mounted', () => {
            mockUseAppSelector.mockReturnValue({uid: 'user-1'});
            mockUseUser.mockReturnValue({data: undefined});

            renderHook(() => useVenuesQuery());

            expect(mockUseVenuesByOwner).toHaveBeenCalledWith('user-1');
            expect(mockUseVenuesByIds).toHaveBeenCalledWith([]);
        });

        test('given no signed-in user, when the hook runs, then both queries self-disable', () => {
            mockUseAppSelector.mockReturnValue(null);

            const {result} = renderHook(() => useVenuesQuery());

            expect(mockUseVenuesByOwner).toHaveBeenCalledWith(undefined);
            expect(mockUseVenuesByIds).toHaveBeenCalledWith([]);
            expect(result.current.venues).toBeUndefined();
            expect(result.current.isError).toBe(false);
            expect(result.current.error).toBeNull();
        });

        test('given the owner query fails, when the hook runs, then the error is surfaced', () => {
            const mockError = new Error('Failed to fetch');

            mockUseAppSelector.mockReturnValue({uid: 'user-1'});
            setProfile('venue_owner');
            mockUseVenuesByOwner.mockReturnValue(makeQueryResult({isError: true, error: mockError}));

            const {result} = renderHook(() => useVenuesQuery());

            expect(result.current.error).toEqual(mockError);
            expect(result.current.isError).toBe(true);
            expect(result.current.venues).toBeUndefined();
        });

        test('given the owner query has no error flag, when the hook runs, then a stale error object is not surfaced', () => {
            mockUseAppSelector.mockReturnValue({uid: 'user-1'});
            setProfile('venue_owner');
            mockUseVenuesByOwner.mockReturnValue(makeQueryResult({error: new Error('stale')}));

            const {result} = renderHook(() => useVenuesQuery());

            expect(result.current.isError).toBe(false);
            expect(result.current.error).toBeNull();
        });

        test('given the owner query is loading, when the hook runs, then loading and fetching are forwarded', () => {
            mockUseAppSelector.mockReturnValue({uid: 'user-1'});
            setProfile('venue_owner');
            mockUseVenuesByOwner.mockReturnValue(makeQueryResult({isLoading: true, isFetching: true}));

            const {result} = renderHook(() => useVenuesQuery());

            expect(result.current.isLoading).toBe(true);
            expect(result.current.isFetching).toBe(true);
        });
    });

    describe('staff branch', () => {
        test.each([
            ['manager', ['v2']],
            ['hostess', ['v2', 'v3']],
            ['staff', []],
        ] as const)('given a %s profile, when the hook runs, then venues are resolved through the assigned ids', (role, venueIds) => {
            const refetchAssigned = vi.fn();

            mockUseAppSelector.mockReturnValue({uid: 'user-1'});
            setProfile(role, [...venueIds]);
            mockUseVenuesByIds.mockReturnValue(makeQueryResult({data: [ASSIGNED_VENUE], refetch: refetchAssigned}));

            const {result} = renderHook(() => useVenuesQuery());

            expect(mockUseVenuesByIds).toHaveBeenCalledWith([...venueIds]);
            expect(mockUseVenuesByOwner).toHaveBeenCalledWith(null);
            expect(result.current.venues).toEqual([ASSIGNED_VENUE]);
            expect(result.current.refetch).toBe(refetchAssigned);
        });

        test('given a staff profile with no venueIds yet, when the hook runs, then the ids query self-disables instead of erroring', () => {
            mockUseAppSelector.mockReturnValue({uid: 'user-1'});
            setProfile('manager', undefined);

            const {result} = renderHook(() => useVenuesQuery());

            expect(mockUseVenuesByIds).toHaveBeenCalledWith([]);
            expect(result.current.venues).toBeUndefined();
            expect(result.current.isError).toBe(false);
        });

        test('given the assigned ids query fails, when the hook runs, then the assigned error is surfaced and the owner error is ignored', () => {
            const mockError = new Error('Assigned venues failed');

            mockUseAppSelector.mockReturnValue({uid: 'user-1'});
            setProfile('staff', ['v2']);
            mockUseVenuesByOwner.mockReturnValue(makeQueryResult({isError: true, error: new Error('owner boom')}));
            mockUseVenuesByIds.mockReturnValue(makeQueryResult({isError: true, error: mockError}));

            const {result} = renderHook(() => useVenuesQuery());

            expect(result.current.isError).toBe(true);
            expect(result.current.error).toEqual(mockError);
        });

        test('given a staff profile whose assigned query is loading, when the hook runs, then the assigned loading flags win', () => {
            mockUseAppSelector.mockReturnValue({uid: 'user-1'});
            setProfile('hostess', ['v2']);
            mockUseVenuesByOwner.mockReturnValue(makeQueryResult({isLoading: true, isFetching: true}));
            mockUseVenuesByIds.mockReturnValue(makeQueryResult({isLoading: true, isFetching: true}));

            const {result} = renderHook(() => useVenuesQuery());

            expect(result.current.isLoading).toBe(true);
            expect(result.current.isFetching).toBe(true);
        });
    });

    describe('setHasVenues persistence', () => {
        test('given resolved venues, when the hook runs, then the non-empty existence flag is dispatched', () => {
            mockUseAppSelector.mockReturnValue({uid: 'user-1'});
            setProfile('venue_owner');
            mockUseVenuesByOwner.mockReturnValue(makeQueryResult({data: [OWNED_VENUE]}));

            renderHook(() => useVenuesQuery());

            expect(mockDispatch).toHaveBeenCalledWith({type: expect.stringContaining('venue'), payload: true});
        });

        test('given an empty venue list, when the hook runs, then the false existence flag is dispatched', () => {
            mockUseAppSelector.mockReturnValue({uid: 'user-1'});
            setProfile('venue_owner');
            mockUseVenuesByOwner.mockReturnValue(makeQueryResult({data: []}));

            renderHook(() => useVenuesQuery());

            expect(mockDispatch).toHaveBeenCalledWith({type: expect.stringContaining('venue'), payload: false});
        });

        test('given unresolved venues, when the hook runs, then no existence flag is dispatched', () => {
            mockUseAppSelector.mockReturnValue({uid: 'user-1'});
            setProfile('venue_owner');
            mockUseVenuesByOwner.mockReturnValue(makeQueryResult({data: undefined}));

            renderHook(() => useVenuesQuery());

            expect(mockDispatch).not.toHaveBeenCalled();
        });
    });
});