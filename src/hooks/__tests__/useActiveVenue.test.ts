import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';

import {useActiveVenue} from '@/hooks/useActiveVenue';

const mockSelectUser = vi.fn();
const mockUseVenuesByOwner = vi.fn();
const mockUseVenuesByIds = vi.fn();
const mockUseUser = vi.fn();
const mockDispatch = vi.fn();
const mockSelectSelectedVenueId = vi.fn();

vi.mock('@redux/hooks', () => ({
    useAppSelector: (selector: {name: string}) => {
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
    clearVenue: () => ({type: 'venue/clearVenue'}),
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenuesByOwner: (...args: unknown[]) => mockUseVenuesByOwner(...args),
    useVenuesByIds: (...args: unknown[]) => mockUseVenuesByIds(...args),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUser: (...args: unknown[]) => mockUseUser(...args),
}));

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

    test('reads the day-to-day setting from the selected venue and defaults legacy venues to false', () => {
        mockSelectUser.mockReturnValue({uid: 'user-123'});
        mockSelectSelectedVenueId.mockReturnValue('venue-2');
        mockUseVenuesByOwner.mockReturnValue({data: [
            {id: 'venue-1', name: 'Legacy'},
            {id: 'venue-2', name: 'Restaurant', dayToDayBusiness: true},
        ], isLoading: false});
        const {result, rerender} = renderHook(() => useActiveVenue());
        expect(result.current.dayToDayBusiness).toBe(true);
        mockSelectSelectedVenueId.mockReturnValue('venue-1');
        rerender();
        expect(result.current.dayToDayBusiness).toBe(false);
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

    test('staff member whose profile has no venueIds field still resolves safely', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        // Legacy/partial user doc — `venueIds` never written.
        mockUseUser.mockReturnValue({data: {id: 'staff-123', role: 'staff'}});
        mockUseVenuesByIds.mockReturnValue({data: undefined, isLoading: false});

        const {result} = renderHook(() => useActiveVenue());

        // The missing field degrades to an empty id list, not a crash.
        expect(mockUseVenuesByIds).toHaveBeenCalledWith([]);
        expect(result.current.venues).toEqual([]);
        expect(result.current.organizationId).toBeUndefined();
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

    // ── organizationId resolution (AC-5 contract for the consuming pages) ──

    test('owner resolves the organization from the owned venue document', () => {
        mockSelectUser.mockReturnValue({uid: 'owner-uid'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseVenuesByOwner.mockReturnValue({
            data: [{id: 'venue-1', name: 'Venue One', organizationId: 'owner-uid'}],
            isLoading: false,
        });

        const {result} = renderHook(() => useActiveVenue());

        // Venue creation stamps organizationId = owner uid, so an owner's
        // resolved org is their own uid — this is what keeps every
        // org-scoped consumer query behaving exactly as before.
        expect(result.current.organizationId).toBe('owner-uid');
        expect(result.current.id).toBe('venue-1');
    });

    test('owner with no venues resolves an undefined organization', () => {
        mockSelectUser.mockReturnValue({uid: 'owner-uid'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseVenuesByOwner.mockReturnValue({data: [], isLoading: false});

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.organizationId).toBeUndefined();
    });

    // ── venuesError: the ACTIVE branch's read failure, as a BOOLEAN ──
    //
    // Callers (e.g. StaffPage → CreateStaffDialog) only need "did this read
    // fail", so the field is a boolean rather than the error object.

    test('owner branch: venuesError is false when the owned-venue read succeeds', () => {
        mockSelectUser.mockReturnValue({uid: 'owner-uid'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseVenuesByOwner.mockReturnValue({
            data: [{id: 'venue-1', name: 'Venue One', organizationId: 'owner-uid'}],
            isLoading: false,
            isError: false,
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.venuesError).toBe(false);
    });

    test('owner branch: venuesError is true when the owned-venue read fails', () => {
        mockSelectUser.mockReturnValue({uid: 'owner-uid'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseVenuesByOwner.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.venuesError).toBe(true);
        expect(result.current.isLoading).toBe(false);
        expect(result.current.venues).toEqual([]);
    });

    test('assigned branch: venuesError is false when the assigned-venue read succeeds', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'manager', venueIds: ['venue-a']},
        });
        mockUseVenuesByIds.mockReturnValue({
            data: [{id: 'venue-a', name: 'Venue A', organizationId: 'org-1'}],
            isLoading: false,
            isError: false,
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.venuesError).toBe(false);
    });

    test('assigned branch: venuesError is true when the assigned-venue read fails', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'hostess', venueIds: ['venue-a']},
        });
        mockUseVenuesByIds.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.venuesError).toBe(true);
        expect(result.current.venues).toEqual([]);
        expect(result.current.organizationId).toBeUndefined();
    });

    test('assigned branch: an error on the INACTIVE owner-scoped read does not leak into venuesError', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'staff', venueIds: ['venue-a']},
        });
        // Owner-scoped query is disabled for a staff member, but if it did fail
        // its error must not be surfaced — only the active branch counts. It
        // still carries a `refetch`, which `refetchVenues` must never call.
        const inactiveRefetch = vi.fn();
        mockUseVenuesByOwner.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: true,
            refetch: inactiveRefetch,
        });
        mockUseVenuesByIds.mockReturnValue({
            data: [{id: 'venue-a', name: 'Venue A', organizationId: 'org-1'}],
            isLoading: false,
            isError: false,
            refetch: vi.fn(),
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.venuesError).toBe(false);
        expect(result.current.isLoading).toBe(false);
        expect(result.current.venues).toHaveLength(1);

        // The retry must re-run the ACTIVE read only.
        act(() => {
            result.current.refetchVenues();
        });
        expect(inactiveRefetch).not.toHaveBeenCalled();
    });

    // ── `venuesResolved` — the SETTLED sentinel (HIGH-1) ──
    //
    // `venuesError` is the FAILED sentinel, not the settled one. A staff member
    // with no `venueIds` leaves `useVenuesByIds` DISABLED, and a disabled v5
    // query reports `isError === false` AND `isLoading === false` — so any
    // caller gating a loader on "no org yet and no error" hung forever on that
    // user. `venuesResolved` separates resolved-and-empty from unresolved.

    test('assigned branch: a zero-venue staff profile is RESOLVED, not pending', () => {
        // The exact HIGH-1 shape: `venueIds: []` → `useVenuesByIds([])` disabled
        // → `data === undefined`, `isLoading === false`, `isError === false`.
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'staff', venueIds: []},
        });
        mockUseVenuesByOwner.mockReturnValue({data: undefined, isLoading: false, isError: false});
        mockUseVenuesByIds.mockReturnValue({data: undefined, isLoading: false, isError: false});

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.venuesResolved).toBe(true);
        expect(result.current.venuesError).toBe(false);
        expect(result.current.isLoading).toBe(false);
        expect(result.current.organizationId).toBeUndefined();
        expect(result.current.venues).toEqual([]);
    });

    test('assigned branch: an in-flight venue list is NOT resolved', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'manager', venueIds: ['venue-a']},
        });
        mockUseVenuesByOwner.mockReturnValue({data: undefined, isLoading: false, isError: false});
        mockUseVenuesByIds.mockReturnValue({data: undefined, isLoading: true, isError: false});

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.venuesResolved).toBe(false);
    });

    test('assigned branch: a FAILED venue read is NOT resolved', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'hostess', venueIds: ['venue-a']},
        });
        mockUseVenuesByOwner.mockReturnValue({data: undefined, isLoading: false, isError: false});
        mockUseVenuesByIds.mockReturnValue({data: undefined, isLoading: false, isError: true});

        const {result} = renderHook(() => useActiveVenue());

        // Failed, not resolved: `venuesError` carries that distinction, and a
        // failed profile read also sends the hook down the WRONG branch.
        expect(result.current.venuesResolved).toBe(false);
        expect(result.current.venuesError).toBe(true);
    });

    test('assigned branch: refetchVenues re-runs the ASSIGNED read', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        const assignedRefetch = vi.fn();
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'manager', venueIds: ['venue-a']},
        });
        mockUseVenuesByOwner.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: false,
            refetch: vi.fn(),
        });
        mockUseVenuesByIds.mockReturnValue({
            data: [{id: 'venue-a', name: 'Venue A', organizationId: 'org-1'}],
            isLoading: false,
            isError: false,
            refetch: assignedRefetch,
        });

        const {result} = renderHook(() => useActiveVenue());

        act(() => {
            result.current.refetchVenues();
        });

        expect(assignedRefetch).toHaveBeenCalledOnce();
    });

    test('owner branch: refetchVenues re-runs the OWNER read', () => {
        mockSelectUser.mockReturnValue({uid: 'owner-uid'});
        mockSelectSelectedVenueId.mockReturnValue(null);
        const ownerRefetch = vi.fn();
        const assignedRefetch = vi.fn();
        mockUseUser.mockReturnValue({data: null});
        mockUseVenuesByOwner.mockReturnValue({
            data: [{id: 'venue-1', name: 'Venue One', organizationId: 'owner-uid'}],
            isLoading: false,
            isError: false,
            refetch: ownerRefetch,
        });
        mockUseVenuesByIds.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: false,
            refetch: assignedRefetch,
        });

        const {result} = renderHook(() => useActiveVenue());

        act(() => {
            result.current.refetchVenues();
        });

        expect(ownerRefetch).toHaveBeenCalledOnce();
        expect(assignedRefetch).not.toHaveBeenCalled();
    });

    // ── Stale persisted selection (H4) ──
    //
    // `selectedVenueId` lives in redux-persist and is cleared only on logout, so
    // it survives the user being unassigned from the venue it names. Pairing that
    // stale id with `venues[0]`'s organizationId produced a CROSS-TENANT pair:
    // {id: 'venue-z', organizationId: 'org-a'} — which errors
    // useReservationsByVenue and can write a user doc into the wrong org.

    describe('stale persisted selection', () => {
        test('a persisted id missing from the assigned list is never paired with another venue org', () => {
            mockSelectUser.mockReturnValue({uid: 'staff-123'});
            // Unassigned from venue-z since the last session.
            mockSelectSelectedVenueId.mockReturnValue('venue-z');
            mockUseUser.mockReturnValue({
                data: {id: 'staff-123', role: 'manager', venueIds: ['venue-a', 'venue-b']},
            });
            mockUseVenuesByIds.mockReturnValue({
                data: [
                    {id: 'venue-a', name: 'Venue A', organizationId: 'org-1'},
                    {id: 'venue-b', name: 'Venue B', organizationId: 'org-2'},
                ],
                isLoading: false,
                isError: false,
            });
            mockUseVenuesByOwner.mockReturnValue({data: undefined, isLoading: false, isError: false});

            const {result} = renderHook(() => useActiveVenue());

            // The returned pair must come from ONE venue — never venue-z + org-1.
            expect(result.current.id).not.toBe('venue-z');
            expect(result.current.id).toBe('venue-a');
            expect(result.current.organizationId).toBe('org-1');
            expect(result.current.name).toBe('Venue A');

            const pairedVenue = result.current.venues.find((v) => v.id === result.current.id);

            expect(pairedVenue).toBeDefined();
        });

        test('a stale persisted id is replaced by dispatching selectVenue(venues[0])', () => {
            mockSelectUser.mockReturnValue({uid: 'staff-123'});
            mockSelectSelectedVenueId.mockReturnValue('venue-z');
            mockUseUser.mockReturnValue({
                data: {id: 'staff-123', role: 'hostess', venueIds: ['venue-a']},
            });
            mockUseVenuesByIds.mockReturnValue({
                data: [{id: 'venue-a', name: 'Venue A', organizationId: 'org-1'}],
                isLoading: false,
                isError: false,
            });
            mockUseVenuesByOwner.mockReturnValue({data: undefined, isLoading: false, isError: false});

            renderHook(() => useActiveVenue());

            expect(mockDispatch).toHaveBeenCalledWith({
                type: 'venue/selectVenue',
                payload: 'venue-a',
            });
        });

        test('a stale owner-scoped id is treated as unset too', () => {
            mockSelectUser.mockReturnValue({uid: 'owner-uid'});
            mockSelectSelectedVenueId.mockReturnValue('venue-old');
            mockUseUser.mockReturnValue({data: null});
            mockUseVenuesByOwner.mockReturnValue({
                data: [{id: 'venue-1', name: 'Venue One', organizationId: 'owner-uid'}],
                isLoading: false,
                isError: false,
            });

            const {result} = renderHook(() => useActiveVenue());

            expect(result.current.id).toBe('venue-1');
            expect(result.current.organizationId).toBe('owner-uid');
            expect(mockDispatch).toHaveBeenCalledWith({
                type: 'venue/selectVenue',
                payload: 'venue-1',
            });
        });

        // Empty list + persisted id: the id cannot be honoured, so it is cleared
        // rather than left dangling for the next session.
        test('an empty venue list clears the persisted id instead of returning it', () => {
            mockSelectUser.mockReturnValue({uid: 'staff-123'});
            mockSelectSelectedVenueId.mockReturnValue('venue-z');
            mockUseUser.mockReturnValue({
                data: {id: 'staff-123', role: 'staff', venueIds: []},
            });
            mockUseVenuesByOwner.mockReturnValue({data: undefined, isLoading: false, isError: false});
            mockUseVenuesByIds.mockReturnValue({data: [], isLoading: false, isError: false});

            const {result} = renderHook(() => useActiveVenue());

            expect(result.current.id).toBeUndefined();
            expect(result.current.name).toBeUndefined();
            expect(result.current.organizationId).toBeUndefined();
            expect(result.current.venues).toEqual([]);
            expect(mockDispatch).toHaveBeenCalledWith({type: 'venue/clearVenue'});
        });

        // The list cannot be judged stale while it is still loading: `venues` is
        // legitimately empty mid-flight, and clearing then would wipe a valid
        // selection on every cold start.
        test('an in-flight venue list does not clear or replace the persisted id', () => {
            mockSelectUser.mockReturnValue({uid: 'staff-123'});
            mockSelectSelectedVenueId.mockReturnValue('venue-a');
            mockUseUser.mockReturnValue({
                data: {id: 'staff-123', role: 'manager', venueIds: ['venue-a']},
            });
            mockUseVenuesByOwner.mockReturnValue({data: undefined, isLoading: false, isError: false});
            mockUseVenuesByIds.mockReturnValue({data: undefined, isLoading: true, isError: false});

            renderHook(() => useActiveVenue());

            expect(mockDispatch).not.toHaveBeenCalled();
        });

        // A staff member's venueIds live on the profile, so the list is not
        // resolvable until THAT read settles either.
        test('an unresolved profile does not clear the persisted id', () => {
            mockSelectUser.mockReturnValue({uid: 'staff-123'});
            mockSelectSelectedVenueId.mockReturnValue('venue-a');
            mockUseUser.mockReturnValue({data: undefined, isPending: true, isSuccess: false, isError: false});
            mockUseVenuesByOwner.mockReturnValue({data: undefined, isLoading: false, isError: false});
            mockUseVenuesByIds.mockReturnValue({data: [], isLoading: false, isError: false});

            renderHook(() => useActiveVenue());

            expect(mockDispatch).not.toHaveBeenCalled();
        });

        // A FAILED read is settled, but it is not proof the actor has no venues —
        test('surfaces and retries a failed profile read', () => {
            const refetch = vi.fn();
            mockSelectUser.mockReturnValue({uid: 'staff-123'});
            mockUseUser.mockReturnValue({data: undefined, isError: true, refetch});
            mockUseVenuesByOwner.mockReturnValue({data: undefined, isLoading: false, isError: false});
            const {result} = renderHook(() => useActiveVenue());
            expect(result.current.venuesError).toBe(true);
            expect(result.current.venuesResolved).toBe(false);
            act(() => result.current.refetchVenues());
            expect(refetch).toHaveBeenCalledOnce();
        });

        // the caller gets `venuesError` and renders a retry — so the persisted id
        // is left alone instead of being cleared on a transient failure.
        test.each([
            ['profile', {data: undefined, isPending: false, isSuccess: false, isError: true}, false],
            ['venue list', {data: {id: 'staff-123', role: 'manager', venueIds: ['venue-a']}, isSuccess: true}, true],
        ] as const)('a failed %s read does not clear the persisted id', (_label, profileResult, listErrors) => {
            mockSelectUser.mockReturnValue({uid: 'staff-123'});
            mockSelectSelectedVenueId.mockReturnValue('venue-a');
            mockUseUser.mockReturnValue(profileResult);
            mockUseVenuesByOwner.mockReturnValue({data: undefined, isLoading: false, isError: false});
            mockUseVenuesByIds.mockReturnValue({data: [], isLoading: false, isError: listErrors});

            const {result} = renderHook(() => useActiveVenue());

            expect(result.current.id).toBeUndefined();
            expect(mockDispatch).not.toHaveBeenCalled();
        });
    });

    // ── ownerId passthrough (venue owner roster for analytics) ──

    test('owner branch exposes the active venue ownerId from the venue document', () => {
        mockSelectUser.mockReturnValue({uid: 'viewer'});
        mockSelectSelectedVenueId.mockReturnValue('venue-1');
        mockUseVenuesByOwner.mockReturnValue({
            data: [{id: 'venue-1', name: 'Venue One', organizationId: 'org-1', ownerId: 'owner-42'}],
            isLoading: false,
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.ownerId).toBe('owner-42');
    });

    test('assigned branch exposes the ownerId of the selected assigned venue', () => {
        mockSelectUser.mockReturnValue({uid: 'staff-123'});
        mockSelectSelectedVenueId.mockReturnValue('venue-b');
        mockUseUser.mockReturnValue({
            data: {id: 'staff-123', role: 'manager', venueIds: ['venue-a', 'venue-b']},
        });
        mockUseVenuesByIds.mockReturnValue({
            data: [
                {id: 'venue-a', name: 'Venue A', organizationId: 'org-1', ownerId: 'owner-a'},
                {id: 'venue-b', name: 'Venue B', organizationId: 'org-1', ownerId: 'owner-b'},
            ],
            isLoading: false,
        });

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.ownerId).toBe('owner-b');
    });

    test('no active venue exposes an undefined ownerId', () => {
        mockSelectUser.mockReturnValue({uid: 'owner-uid'});
        mockUseVenuesByOwner.mockReturnValue({data: [], isLoading: false});

        const {result} = renderHook(() => useActiveVenue());

        expect(result.current.ownerId).toBeUndefined();
    });

    // ── role-aware venue descriptors for the analytics scope picker ──

    test('owner branch exposes every owned venue with its organizationId and ownerId', () => {
        // GIVEN an owner with two owned venues
        mockSelectUser.mockReturnValue({uid: 'owner-uid'});
        mockSelectSelectedVenueId.mockReturnValue('venue-1');
        mockUseVenuesByOwner.mockReturnValue({
            data: [
                {id: 'venue-1', name: 'Main Room', organizationId: 'org-1', ownerId: 'owner-uid'},
                {id: 'venue-2', name: 'Rooftop', organizationId: 'org-1', ownerId: 'owner-uid'},
            ],
            isLoading: false,
        });

        // WHEN the active-venue hook resolves its role-aware venue list
        const {result} = renderHook(() => useActiveVenue());

        // THEN each descriptor carries the full scope (no extra owner query)
        expect(mockUseVenuesByOwner).toHaveBeenCalledWith('owner-uid');
        expect(mockUseVenuesByIds).toHaveBeenCalledWith([]);
        expect(result.current.venues).toEqual([
            {id: 'venue-1', name: 'Main Room', organizationId: 'org-1', ownerId: 'owner-uid'},
            {id: 'venue-2', name: 'Rooftop', organizationId: 'org-1', ownerId: 'owner-uid'},
        ]);
    });

    test('assigned branch exposes only assigned venues with their organizationId and ownerId', () => {
        // GIVEN a manager assigned to one of the organization's venues
        mockSelectUser.mockReturnValue({uid: 'manager-uid'});
        mockSelectSelectedVenueId.mockReturnValue('venue-b');
        mockUseUser.mockReturnValue({
            data: {id: 'manager-uid', role: 'manager', venueIds: ['venue-b', 'venue-c']},
        });
        mockUseVenuesByIds.mockReturnValue({
            data: [
                {id: 'venue-b', name: 'Rooftop', organizationId: 'org-1', ownerId: 'owner-b'},
                {id: 'venue-c', name: 'Cellar', organizationId: 'org-1', ownerId: 'owner-c'},
            ],
            isLoading: false,
        });

        // WHEN the active-venue hook resolves its role-aware venue list
        const {result} = renderHook(() => useActiveVenue());

        // THEN every assigned descriptor keeps the full scope; no owner-owned venue leaks in
        expect(mockUseVenuesByOwner).toHaveBeenCalledWith(null);
        expect(mockUseVenuesByIds).toHaveBeenCalledWith(['venue-b', 'venue-c']);
        expect(result.current.venues).toEqual([
            {id: 'venue-b', name: 'Rooftop', organizationId: 'org-1', ownerId: 'owner-b'},
            {id: 'venue-c', name: 'Cellar', organizationId: 'org-1', ownerId: 'owner-c'},
        ]);
    });
});
