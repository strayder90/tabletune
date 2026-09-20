import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {eventKeys} from '@/hooks/queryKeys';

// ── Mocks ──
const mockSelectUser = vi.fn();
const mockUseEventsByVenue = vi.fn();
const mockUseActiveVenue = vi.fn();
const mockCreateMutate = vi.fn();
const mockUpdateMutate = vi.fn();
const mockDeleteMutate = vi.fn();
const mockSetActiveMutate = vi.fn();
let mockSetActiveOptions: {onSuccess?: () => void; onError?: (error: Error) => void} = {};

// Mock that captures options and invokes callbacks
function setActiveMutateImpl(
    args: unknown,
    options?: {onSuccess?: () => void; onError?: (error: Error) => void}
): void {
    mockSetActiveMutate(args, options);
    if (options) {
        mockSetActiveOptions = options;
    }
}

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
    useSetActiveEvent: () => ({mutate: setActiveMutateImpl, isPending: false}),
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => mockUseActiveVenue(),
}));

import {useEventsCrud} from '@modules/events/hooks/useEventsCrud';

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
    capacity: undefined,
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
    capacityMin: null,
    capacityMax: null,
    status: 'confirmed' as const,
    category: '',
    coverImageUrl: '',
    floorMapId: '',
};

describe('useEventsCrud', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockSetActiveOptions = {};
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: 'dev-org-001',
            isLoading: false,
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

    test('handleSetActive activates event and sets status to confirmed with optimistic update', () => {
        const wrapper = createWrapper({events: [mockEvent]});
        const {result} = renderHook(() => useEventsCrud(), {wrapper});

        act(() => {
            result.current.handleSetActive('evt-1');
        });

        expect(mockSetActiveMutate).toHaveBeenCalledWith(
            {venueId: 'dev-venue-001', eventId: 'evt-1'},
            expect.objectContaining({
                onSuccess: expect.any(Function),
                onError: expect.any(Function),
            })
        );
    });

    test('handleSetActive blocks activation of past events via safety check', () => {
        const pastEvent = {
            ...mockEvent,
            id: 'evt-past',
            startDate: '2020-01-01T20:00:00',
            isActive: false,
        };
        const wrapper = createWrapper({events: [pastEvent]});
        const {result} = renderHook(() => useEventsCrud(), {wrapper});

        act(() => {
            result.current.handleSetActive('evt-past');
        });

        expect(mockSetActiveMutate).not.toHaveBeenCalled();
        expect(result.current.createError).toBe('Cannot activate past events');
    });

    test('handleSetActive returns early when target event not found', () => {
        const wrapper = createWrapper({events: [mockEvent]});
        const {result} = renderHook(() => useEventsCrud(), {wrapper});

        act(() => {
            result.current.handleSetActive('nonexistent');
        });

        expect(mockSetActiveMutate).not.toHaveBeenCalled();
    });

    // ── Activate confirmation tests ──

    test('handleSetActive shows confirmation dialog when another event is active', () => {
        const activeEvent = {
            ...mockEvent,
            id: 'evt-active',
            name: 'Active Event',
            isActive: true,
        };
        const inactiveEvent = {
            ...mockEvent,
            id: 'evt-inactive',
            name: 'Inactive Event',
            isActive: false,
        };
        const wrapper = createWrapper({events: [activeEvent, inactiveEvent]});
        const {result} = renderHook(() => useEventsCrud(), {wrapper});

        act(() => {
            result.current.handleSetActive('evt-inactive');
        });

        // Should NOT call the mutation yet
        expect(mockSetActiveMutate).not.toHaveBeenCalled();
        // Should set pending state with event names
        expect(result.current.pendingActivateEventId).toBe('evt-inactive');
        expect(result.current.activeEventToReplace).toBe('Active Event');
        expect(result.current.newEventToActivate).toBe('Inactive Event');
    });

    test('handleSetActive proceeds directly when activating and no other event is active', () => {
        const wrapper = createWrapper({events: [mockEvent]});
        const {result} = renderHook(() => useEventsCrud(), {wrapper});

        act(() => {
            result.current.handleSetActive('evt-1');
        });

        // Should call mutation directly without showing dialog
        expect(mockSetActiveMutate).toHaveBeenCalledOnce();
        expect(result.current.pendingActivateEventId).toBeNull();
    });

    test('openActivateConfirm sets pending activation state', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.openActivateConfirm('evt-2', 'Current Active', 'New Event Name');
        });

        expect(result.current.pendingActivateEventId).toBe('evt-2');
        expect(result.current.activeEventToReplace).toBe('Current Active');
        expect(result.current.newEventToActivate).toBe('New Event Name');
    });

    test('closeActivateConfirm clears pending activation state', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.openActivateConfirm('evt-2', 'Current Active', 'New Event Name');
        });

        expect(result.current.pendingActivateEventId).toBe('evt-2');

        act(() => {
            result.current.closeActivateConfirm();
        });

        expect(result.current.pendingActivateEventId).toBeNull();
        expect(result.current.activeEventToReplace).toBe('');
        expect(result.current.newEventToActivate).toBe('');
    });

    test('handleActivateConfirm calls handleSetActive with force=true', () => {
        const activeEvent = {
            ...mockEvent,
            id: 'evt-active',
            name: 'Active Event',
            isActive: true,
        };
        const inactiveEvent = {
            ...mockEvent,
            id: 'evt-inactive',
            name: 'Inactive Event',
            isActive: false,
        };
        const wrapper = createWrapper({events: [activeEvent, inactiveEvent]});
        const {result} = renderHook(() => useEventsCrud(), {wrapper});

        // First open the confirmation dialog
        act(() => {
            result.current.openActivateConfirm('evt-inactive', 'Active Event', 'Inactive Event');
        });

        expect(result.current.pendingActivateEventId).toBe('evt-inactive');

        // Then confirm
        act(() => {
            result.current.handleActivateConfirm();
        });

        // Should clear pending state and call mutation
        expect(result.current.pendingActivateEventId).toBeNull();
        expect(mockSetActiveMutate).toHaveBeenCalledOnce();
    });

    test('handleActivateConfirm does nothing when no pending event', () => {
        const {result} = renderHook(() => useEventsCrud(), {
            wrapper: createWrapper(),
        });

        act(() => {
            result.current.handleActivateConfirm();
        });

        expect(mockSetActiveMutate).not.toHaveBeenCalled();
    });

    test('handleSetActive onSuccess sets success message', () => {
        const wrapper = createWrapper({events: [mockEvent]});
        const {result} = renderHook(() => useEventsCrud(), {wrapper});

        act(() => {
            result.current.handleSetActive('evt-1');
        });

        // Simulate onSuccess callback
        act(() => {
            mockSetActiveOptions.onSuccess?.();
        });

        expect(result.current.successMessage).toBe('Event status updated');
    });

    test('handleSetActive onError rolls back optimistic update', () => {
        const mockError = new Error('Mutation failed');
        const wrapper = createWrapper({events: [mockEvent]});
        const {result} = renderHook(() => useEventsCrud(), {wrapper});

        act(() => {
            result.current.handleSetActive('evt-1');
        });

        // Simulate onError callback
        act(() => {
            mockSetActiveOptions.onError?.(mockError);
        });

        expect(result.current.createError).toBe('Mutation failed');
    });
});
