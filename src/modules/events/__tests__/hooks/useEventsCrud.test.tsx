import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {eventKeys} from '@/hooks/queryKeys';
import {useEventsCrud} from '@modules/events/hooks/useEventsCrud';

// ── Mocks ──
const mockSelectUser = vi.fn();
const mockUseEventsByVenue = vi.fn();
const mockUseActiveVenue = vi.fn();
const mockCreateMutate = vi.fn();
const mockUpdateMutate = vi.fn();
const mockDeleteMutate = vi.fn();

vi.mock('@redux/hooks', () => ({
    useAppSelector: (selector: unknown) => mockSelectUser(selector),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: (state: unknown) => state,
}));

vi.mock('@/hooks/events.hooks', () => ({
    useEventsByVenue: (...args: unknown[]) => mockUseEventsByVenue(...args),
    useCreateEvent: () => ({mutate: mockCreateMutate, isPending: false}),
    useUpdateEvent: () => ({mutate: mockUpdateMutate, isPending: false}),
    useDeleteEvent: () => ({mutate: mockDeleteMutate, isPending: false}),
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => mockUseActiveVenue(),
}));

let sharedQueryClient: QueryClient;

function createWrapper(seedData?: {events: Record<string, unknown>[]}): ({children}: {children: React.ReactNode}) => React.JSX.Element {
    sharedQueryClient = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: Infinity}},
    });

    if (seedData?.events) {
        const venueId = 'dev-venue-001';
        sharedQueryClient.setQueryData(eventKeys.byVenue(venueId, 'dev-org-001'), seedData.events);
    }

    return function Wrapper({children}: {children: React.ReactNode}): React.JSX.Element {
        return (
            <QueryClientProvider client={sharedQueryClient}>
                {children}
            </QueryClientProvider>
        );
    };
}

const mockEvent = {
    id: 'evt-1',
    organizationId: 'org-1',
    venueId: 'venue-1',
    name: 'Test Event',
    description: '',
    startDate: '2099-06-15T20:00:00',
    endDate: '2099-06-16T02:00:00',
    floorMapSnapshotId: null,
    status: 'confirmed' as const,
    category: 'Special Event',
    visibility: 'public' as const,
    contactEmail: '',
    contactPhone: '',
    externalUrl: '',
    tags: [],
    coverImageUrl: '',
    isActive: false,
    previousStatus: null,
    createdAt: '2026-01-01T00:00:00',
    updatedAt: '2026-01-01T00:00:00',
};

const baseFormValues = {
    name: 'New Event',
    description: '',
    startDate: '2026-07-01',
    startTime: '20:00',
    endTime: '06:00',
    entryPrice: '0',
    status: 'confirmed' as const,
    category: '',
    coverImageUrl: '',
    floorMapId: '',
};

describe('useEventsCrud', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: 'dev-org-001',
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            venues: [{id: 'dev-venue-001', name: 'Dev Venue'}],
        });
        mockSelectUser.mockReturnValue({uid: 'dev-org-001'});
        mockUseEventsByVenue.mockReturnValue({
            data: [mockEvent],
            isLoading: false,
            isError: false,
            error: null,
        });
    });

    test('returns events from query', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        expect(result.current.eventsQuery.data).toEqual([mockEvent]);
    });

    test('starts with all dialogs closed', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        expect(result.current.isFormOpen).toBe(false);
        expect(result.current.editingEvent).toBeNull();
        expect(result.current.deleteTarget).toBeNull();
        expect(result.current.successMessage).toBeNull();
    });

    test('openCreateForm opens form dialog', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.openCreateForm();
        });

        expect(result.current.isFormOpen).toBe(true);
        expect(result.current.editingEvent).toBeNull();
    });

    test('openEditForm opens form with event', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.openEditForm(mockEvent);
        });

        expect(result.current.isFormOpen).toBe(true);
        expect(result.current.editingEvent).toEqual(mockEvent);
    });

    test('closeForm closes form and clears editing event', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.openCreateForm();
        });

        expect(result.current.isFormOpen).toBe(true);

        act(() => {
            result.current.closeForm();
        });

        expect(result.current.isFormOpen).toBe(false);
        expect(result.current.editingEvent).toBeNull();
    });

    test('openDeleteDialog sets delete target', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.openDeleteDialog(mockEvent);
        });

        expect(result.current.deleteTarget).toEqual(mockEvent);
    });

    test('closeDeleteDialog clears delete target', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.openDeleteDialog(mockEvent);
        });

        expect(result.current.deleteTarget).toEqual(mockEvent);

        act(() => {
            result.current.closeDeleteDialog();
        });

        expect(result.current.deleteTarget).toBeNull();
    });

    test('clearSuccessMessage clears success message', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.clearSuccessMessage();
        });

        expect(result.current.successMessage).toBeNull();
    });

    test('handleSubmit calls create mutation when no editing event and no floorMapId', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.handleSubmit(baseFormValues);
        });

        expect(mockCreateMutate).toHaveBeenCalledOnce();
    });

    test('handleSubmit uses eventOverride param instead of internal editingEvent', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        // Pass null override (create mode) even if hook has no internal editingEvent
        act(() => {
            result.current.handleSubmit(baseFormValues, null);
        });

        expect(mockCreateMutate).toHaveBeenCalledOnce();
        expect(mockUpdateMutate).not.toHaveBeenCalled();
    });

    test('handleSubmit uses eventOverride to enter update mode', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        // Pass event override to force update mode — no openEditForm call needed
        act(() => {
            result.current.handleSubmit(baseFormValues, mockEvent);
        });

        expect(mockUpdateMutate).toHaveBeenCalledTimes(1);
        expect(mockCreateMutate).not.toHaveBeenCalled();
    });

    test('handleSubmit calls create mutation with floorMapSnapshotId when floorMapId is set', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        const valuesWithFloorMap = {...baseFormValues, floorMapId: 'fm-1'};

        act(() => {
            result.current.handleSubmit(valuesWithFloorMap);
        });

        expect(mockCreateMutate).toHaveBeenCalledWith(
            expect.objectContaining({floorMapSnapshotId: 'fm-1'}),
            expect.anything()
        );
    });

    test('handleSubmit calls update mutation when editing event', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.openEditForm(mockEvent);
        });

        act(() => {
            result.current.handleSubmit(baseFormValues);
        });

        expect(mockUpdateMutate).toHaveBeenCalledTimes(1);
    });

    test('handleSubmit invokes onSuccess callback after successful update', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });
        const onSuccess = vi.fn();

        act(() => {
            result.current.handleSubmit(baseFormValues, mockEvent, onSuccess);
        });

        const options = mockUpdateMutate.mock.calls.at(-1)?.[1] as {onSuccess?: () => void};
        act(() => {
            options.onSuccess?.();
        });

        expect(onSuccess).toHaveBeenCalledOnce();
    });

    test('handleSubmit invokes onSuccess callback after successful create', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });
        const onSuccess = vi.fn();

        act(() => {
            result.current.handleSubmit(baseFormValues, null, onSuccess);
        });

        const options = mockCreateMutate.mock.calls.at(-1)?.[1] as {onSuccess?: () => void};
        act(() => {
            options.onSuccess?.();
        });

        expect(onSuccess).toHaveBeenCalledOnce();
    });

    test('handleDeleteConfirm calls delete mutation', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.openDeleteDialog(mockEvent);
        });

        act(() => {
            result.current.handleDeleteConfirm();
        });

        expect(mockDeleteMutate).toHaveBeenCalledTimes(1);
    });

    test('handleDeleteConfirm does nothing when no delete target', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.handleDeleteConfirm();
        });

        expect(mockDeleteMutate).not.toHaveBeenCalled();
    });

    // ── Activate confirmation tests ──

    // ── ORG SCOPE (ISSUE-1 regression) ──
    //
    // The rules gate the event read on `resource.data.organizationId`, and the
    // organization is the ACTIVE VENUE's owner uid. For an org-assigned team
    // member (manager / hostess / staff) that owner uid is NOT `user.uid`, so
    // falling back to the operator's own uid issued a cross-tenant org-scoped
    // query on a cold load (hard refresh on `/operations/events/add`), before
    // `useActiveVenue()` had resolved — and Firestore DENIED it. Client-side
    // navigation only appeared to work because the query was already cached.
    //
    // These rows pin the two halves of the fix, mirroring the floor-maps suite:
    //   1. the org comes from `useActiveVenue()` ALONE — never a user-uid
    //      fallback — so the query waits instead of querying the wrong tenant;
    //   2. the org-resolution window reports `isLoading === true` (a loader),
    //      not TanStack v5's false-isLoading-on-a-disabled-query (which rendered
    //      as the EMPTY state), while a FAILED venue read stays settled so the
    //      page can surface an error instead of spinning forever.

    /**
     * The org actually handed to the org-scoped query on its last invocation.
     *
     * Reading the arg (rather than the query's return value) is the assertion
     * that matters: it is the value Firestore would have been asked to filter
     * on, and the cross-tenant bug lived exactly there.
     */
    function lastQueryOrg(): unknown {
        const args = mockUseEventsByVenue.mock.calls.at(-1) as [unknown, unknown] | undefined;

        return args?.[1];
    }

    /** A disabled-query result — what TanStack v5 reports for `enabled: false`. */
    function disabledEventsQuery(overrides: Record<string, unknown> = {}) {
        return {
            data: undefined,
            isLoading: false,
            isError: false,
            error: null,
            ...overrides,
        };
    }

    test('given an org-assigned team member on a cold load, when the org is unresolved, then the org-scoped query is NOT run against the signed-in user uid', () => {
        // The operator is a MANAGER / HOSTESS / STAFF member: their uid is NOT
        // the organization (the venue owner's uid).
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: undefined,
            isLoading: true,
            venuesError: false,
            // Not yet settled: the profile/venue reads are still in flight.
            venuesResolved: false,
            venues: [],
        });

        renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        // The org is `undefined` — which is what makes the real hook's
        // `enabled: !!venueId && !!organizationId` disable itself — and
        // crucially it is NEVER the signed-in user's uid.
        expect(mockUseEventsByVenue).toHaveBeenCalledWith('dev-venue-001', undefined, {includeDraftEvents: true});
        expect(lastQueryOrg()).toBeUndefined();
        expect(mockUseEventsByVenue).not.toHaveBeenCalledWith('dev-venue-001', 'team-member-uid', {includeDraftEvents: true});
        expect(mockUseEventsByVenue).not.toHaveBeenCalledWith(
            'dev-venue-001',
            expect.any(String),
            {includeDraftEvents: true}
        );
    });

    test('given an org-assigned team member on a cold load, when the org is unresolved, then the hook reports a loader rather than an error or the empty state', () => {
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: undefined,
            isLoading: true,
            venuesError: false,
            // Not yet settled: the profile/venue reads are still in flight.
            venuesResolved: false,
            venues: [],
        });
        // TanStack v5 reports isLoading === false for a DISABLED query.
        mockUseEventsByVenue.mockReturnValue(disabledEventsQuery());

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        expect(result.current.eventsQuery.isLoading).toBe(true);
        expect(result.current.eventsQuery.isError).toBe(false);
        expect(result.current.eventsQuery.error).toBeNull();
        // No data yet, so a page that gated on data would show the EMPTY state.
        expect(result.current.eventsQuery.data).toBeUndefined();
    });

    test('given an org-assigned team member, when the org resolves, then the query runs with exactly that org', () => {
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: 'owner-uid',
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            venues: [{id: 'dev-venue-001', name: 'Dev Venue'}],
        });

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        expect(mockUseEventsByVenue).toHaveBeenCalledWith('dev-venue-001', 'owner-uid', {includeDraftEvents: true});
        // Not the operator's own uid — the org is the VENUE's owner uid.
        expect(mockUseEventsByVenue).not.toHaveBeenCalledWith('dev-venue-001', 'team-member-uid', {includeDraftEvents: true});
        expect(result.current.eventsQuery.isLoading).toBe(false);
    });

    test('given the org resolves after a cold load, when the hook re-renders, then the query switches to the resolved org and clears the loader', () => {
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: undefined,
            isLoading: true,
            venuesError: false,
            // Not yet settled: the profile/venue reads are still in flight.
            venuesResolved: false,
            venues: [],
        });

        const {result, rerender} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        expect(lastQueryOrg()).toBeUndefined();
        expect(result.current.eventsQuery.isLoading).toBe(true);

        // The venue read settles.
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: 'owner-uid',
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            venues: [{id: 'dev-venue-001', name: 'Dev Venue'}],
        });
        rerender();

        expect(lastQueryOrg()).toBe('owner-uid');
        expect(result.current.eventsQuery.isLoading).toBe(false);
    });

    test('given an OWNER whose venue resolves the org, then the query behaves identically — no special-casing by role', () => {
        // For an owner `user.uid` HAPPENS to equal the org. The fix must not
        // read that coincidence as permission to skip the resolution window.
        mockSelectUser.mockReturnValue({uid: 'owner-uid'});
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: 'owner-uid',
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            venues: [{id: 'dev-venue-001', name: 'Dev Venue'}],
        });

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        expect(mockUseEventsByVenue).toHaveBeenCalledWith('dev-venue-001', 'owner-uid', {includeDraftEvents: true});
        expect(result.current.eventsQuery.isLoading).toBe(false);
    });

    test('given an OWNER on a cold load, when the org is unresolved, then the query still waits instead of substituting the owner uid', () => {
        mockSelectUser.mockReturnValue({uid: 'owner-uid'});
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: undefined,
            isLoading: true,
            venuesError: false,
            // Not yet settled: the profile/venue reads are still in flight.
            venuesResolved: false,
            venues: [],
        });

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        expect(lastQueryOrg()).toBeUndefined();
        expect(result.current.eventsQuery.isLoading).toBe(true);
    });

    test('given the venue read FAILED and no org resolved, then the hook is NOT an endless pending loader', () => {
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue({
            id: undefined,
            name: undefined,
            organizationId: undefined,
            isLoading: false,
            venuesError: true,
            venuesResolved: false,
            venues: [],
        });
        mockUseEventsByVenue.mockReturnValue(disabledEventsQuery());

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        // A FAILED read is SETTLED: the page must be free to surface its error
        // rather than spin forever.
        expect(result.current.eventsQuery.isLoading).toBe(false);
        expect(result.current.eventsQuery.isError).toBe(false);
        expect(result.current.eventsQuery.error).toBeNull();
        // ...and the failure is REPORTED, so the page can tell "could not read"
        // from "resolved, nothing here" and render a retry instead of "No events
        // found" with its Add Event CTA.
        expect(result.current.venuesError).toBe(true);
    });

    test('given the venue read FAILED and no org resolved, then a stale query error is surfaced instead of being masked as loading', () => {
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue({
            id: undefined,
            name: undefined,
            organizationId: undefined,
            isLoading: false,
            venuesError: true,
            venuesResolved: false,
            venues: [],
        });
        const staleError = new Error('previous request failed');
        mockUseEventsByVenue.mockReturnValue(
            disabledEventsQuery({isError: true, error: staleError})
        );

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        expect(result.current.eventsQuery.isLoading).toBe(false);
        expect(result.current.eventsQuery.isError).toBe(true);
        expect(result.current.eventsQuery.error).toBe(staleError);
    });

    test('given the venue list RESOLVED but is legitimately EMPTY, then the hook is settled — not an endless loader', () => {
        // A staff member whose `venueIds` is `[]`/missing: `useVenuesByIds` is
        // DISABLED (`enabled: venueIds.length > 0`), and a disabled v5 query
        // reports `data === undefined`, `isError === false` AND
        // `isLoading === false`. Gating the loader on `venuesError` therefore
        // matched "no error" and left this user on `<LoadingSpinner/>` forever,
        // with no error, no retry and no escape. Resolved-and-empty is SETTLED.
        mockUseActiveVenue.mockReturnValue({
            id: undefined,
            name: undefined,
            organizationId: undefined,
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            venues: [],
        });
        mockUseEventsByVenue.mockReturnValue(disabledEventsQuery());

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        expect(result.current.eventsQuery.isLoading).toBe(false);
        expect(result.current.eventsQuery.isError).toBe(false);
        expect(result.current.eventsQuery.error).toBeNull();
        // Not a venue-read failure either — the page may render its empty state.
        expect(result.current.venuesError).toBe(false);
    });

    test('given an unresolved org, when create is attempted, then the write fails closed rather than scoping to an empty org', () => {
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: undefined,
            isLoading: true,
            venuesError: false,
            venuesResolved: false,
            venues: [],
        });

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleSubmit(baseFormValues, null);
        });

        expect(mockCreateMutate).not.toHaveBeenCalled();
        expect(mockUpdateMutate).not.toHaveBeenCalled();
    });

    test('given no active venue at all, when create is attempted, then the write still fails closed', () => {
        mockUseActiveVenue.mockReturnValue({
            id: undefined,
            name: undefined,
            organizationId: undefined,
            isLoading: false,
            venuesError: false,
            // Settled with an empty list — the legitimate "no venues" answer.
            venuesResolved: true,
            venues: [],
        });

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleSubmit(baseFormValues, null);
        });

        expect(mockCreateMutate).not.toHaveBeenCalled();
    });

    test('given a resolved org, when create is attempted, then the mutation carries that org', () => {
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: 'owner-uid',
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            venues: [{id: 'dev-venue-001', name: 'Dev Venue'}],
        });

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleSubmit(baseFormValues, null);
        });

        expect(mockCreateMutate).toHaveBeenCalledWith(
            expect.objectContaining({organizationId: 'owner-uid', venueId: 'dev-venue-001'}),
            expect.anything()
        );
    });

    test('given an unresolved org, when update is attempted, then the update path still works — the org gates CREATION only', () => {
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: undefined,
            isLoading: true,
            venuesError: false,
            // Not yet settled: the profile/venue reads are still in flight.
            venuesResolved: false,
            venues: [],
        });

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleSubmit(baseFormValues, mockEvent);
        });

        expect(mockUpdateMutate).toHaveBeenCalledOnce();
        expect(mockCreateMutate).not.toHaveBeenCalled();
    });

    test('given the VENUE read failed, when retry is requested, then the venue list is refetched — not the disabled event query', () => {
        // The event query is disabled while the org is unknown, so retrying it
        // would be a no-op that left the operator stuck on the error state.
        const refetchVenues = vi.fn();
        const eventRefetch = vi.fn();
        mockUseActiveVenue.mockReturnValue({
            id: undefined,
            name: undefined,
            organizationId: undefined,
            isLoading: false,
            venuesError: true,
            venuesResolved: false,
            refetchVenues,
            venues: [],
        });
        mockUseEventsByVenue.mockReturnValue(
            disabledEventsQuery({refetch: eventRefetch})
        );

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleRetry();
        });

        expect(refetchVenues).toHaveBeenCalledOnce();
        expect(eventRefetch).not.toHaveBeenCalled();
    });

    test('given only the EVENT read failed, when retry is requested, then the event query is refetched', () => {
        const eventRefetch = vi.fn();
        mockUseEventsByVenue.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: new Error('events read denied'),
            refetch: eventRefetch,
        });

        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleRetry();
        });

        expect(eventRefetch).toHaveBeenCalledOnce();
    });

    // ── Remaining CRUD surface ──
    //
    // The ORG SCOPE rows above are the regression-critical part of this hook;
    // these cover the rest of the returned surface so the hook as a whole is
    // exercised rather than one branch of it.

    test('handleSubmit on create success reports the floor-map-aware message when a snapshot was taken', () => {
        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleSubmit({...baseFormValues, floorMapId: 'fm-1'}, null);
        });
        act(() => {
            const options = mockCreateMutate.mock.calls.at(-1)?.[1] as {onSuccess?: () => void};
            options.onSuccess?.();
        });

        expect(result.current.successMessage).toBe('Event created with floor map');
    });

    test('handleSubmit on update success clears the editing event and closes the form', () => {
        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        // Separate acts: `handleSubmit` closes over the PREVIOUS render's
        // `editingEvent`, so the edit target has to land before submitting.
        act(() => {
            result.current.openEditForm(mockEvent);
        });
        act(() => {
            result.current.handleSubmit(baseFormValues);
        });
        act(() => {
            const options = mockUpdateMutate.mock.calls.at(-1)?.[1] as {onSuccess?: () => void};
            options.onSuccess?.();
        });

        expect(result.current.isFormOpen).toBe(false);
        expect(result.current.editingEvent).toBeNull();
        expect(result.current.successMessage).toBe('Event updated successfully');
    });

    test('handleSubmit on update error surfaces the message and keeps the form open', () => {
        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        act(() => {
            result.current.openEditForm(mockEvent);
        });
        act(() => {
            result.current.handleSubmit(baseFormValues);
        });
        act(() => {
            const options = mockUpdateMutate.mock.calls.at(-1)?.[1] as {
                onError?: (error: Error) => void;
            };
            options.onError?.(new Error('Update failed'));
        });

        expect(result.current.createError).toMatchObject({title: 'The event wasn’t saved'});
        expect(result.current.isFormOpen).toBe(true);
    });

    test('handleCategoryChange writes only the category and surfaces a failure', () => {
        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        act(() => result.current.handleCategoryChange('evt-1', 'Wedding'));
        const [payload, options] = mockUpdateMutate.mock.calls.at(-1) as [unknown, {onError: (error: Error) => void}];
        expect(payload).toEqual({eventId: 'evt-1', data: {category: 'Wedding'}});

        act(() => options.onError(new Error('Update failed')));
        expect(result.current.createError).toMatchObject({title: 'The event wasn’t saved'});
    });

    test('handleSubmit on create error surfaces the message', () => {
        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleSubmit(baseFormValues, null);
        });
        act(() => {
            const options = mockCreateMutate.mock.calls.at(-1)?.[1] as {
                onError?: (error: Error) => void;
            };
            options.onError?.(new Error('Create failed'));
        });

        expect(result.current.createError).toMatchObject({title: 'The event wasn’t created'});
    });

    test('handleDeleteConfirm on success clears the target and reports success', () => {
        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        act(() => {
            result.current.openDeleteDialog(mockEvent);
        });
        act(() => {
            result.current.handleDeleteConfirm();
        });
        act(() => {
            const options = mockDeleteMutate.mock.calls.at(-1)?.[1] as {onSuccess?: () => void};
            options.onSuccess?.();
        });

        expect(result.current.deleteTarget).toBeNull();
        expect(result.current.successMessage).toBe('Event deleted successfully');
    });

    test('handleDeleteConfirm on error surfaces the message and keeps the target', () => {
        const {result} = renderHook(() => useEventsCrud(), {wrapper: createWrapper()});

        act(() => {
            result.current.openDeleteDialog(mockEvent);
        });
        act(() => {
            result.current.handleDeleteConfirm();
        });
        act(() => {
            const options = mockDeleteMutate.mock.calls.at(-1)?.[1] as {
                onError?: (error: Error) => void;
            };
            options.onError?.(new Error('Delete failed'));
        });

        expect(result.current.deleteError).toMatchObject({title: 'The event wasn’t deleted'});
        expect(result.current.deleteTarget).toEqual(mockEvent);
    });

});
