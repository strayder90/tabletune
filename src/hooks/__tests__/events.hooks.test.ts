import {vi, describe, test, expect, beforeEach, afterEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

const capturedUseQueryOptions = vi.hoisted(() => [] as unknown[]);

// Wrap useQuery to capture the options object (mock capture) while preserving
// real TanStack Query behavior for every existing test in this file.
vi.mock('@tanstack/react-query', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@tanstack/react-query')>();

    return {
        ...actual,
        useQuery: vi.fn(
            <TData, TError>(options: import('@tanstack/react-query').UseQueryOptions<TData, TError>) => {
                capturedUseQueryOptions.push(options);

                return actual.useQuery<TData, TError>(options);
            }
        ),
    };
});

// Mock the service module before any imports from the hooks
vi.mock('@/services/events', () => ({
    getEvent: vi.fn(),
    getEventsByVenue: vi.fn(),
    getEventsByOrganization: vi.fn(),
    createEvent: vi.fn(),
    createEventWithSnapshot: vi.fn(),
    updateEvent: vi.fn(),
    deleteEvent: vi.fn(),
    setActiveEvent: vi.fn(),
}));

const mockUseUser = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/users.hooks', () => ({
    useUser: mockUseUser,
}));

vi.mock('@redux/hooks', () => ({
    useAppSelector: vi.fn((selector: (state: unknown) => unknown) => {
        if (selector.name === 'selectUser') return {uid: 'auth-user'};
        return undefined;
    }),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: () => ({uid: 'auth-user'}),
}));

vi.mock('@/hooks/useEventVisibility', () => ({
    useEventVisibility: () => {
        const profile = mockUseUser();
        return {
            hidesDrafts: ['staff', 'hostess'].includes(profile.data?.role),
            isResolved: true,
        };
    },
}));

import * as eventService from '@/services/events';
import {FirestoreServiceError} from '@/services/errors';
import type {Event} from '@/types/firestore';
import {
    useEvent,
    useEventsByVenue,
    useEventsByOrganization,
    useCreateEvent,
    useCreateEventWithSnapshot,
    useUpdateEvent,
    useDeleteEvent,
    useSetActiveEvent,
} from '@/hooks/events.hooks';

import {createWrapper, createTestContext} from './testUtils';

// ── Data fixtures ──

const mockEvent = {
    id: 'event-1',
    organizationId: 'org-1',
    venueId: 'venue-1',
    name: 'Friday Night',
    description: 'Big party',
    startDate: '18/06/2026',
    endDate: '19/06/2026',
    floorMapSnapshotId: 'snap-1',
    status: 'published' as const,
    createdAt: '18/06/2026',
    updatedAt: '18/06/2026',
} as Event;

const mockEvents = [
    mockEvent,
    {
        ...mockEvent,
        id: 'event-2',
        name: 'Saturday Night',
        status: 'draft' as const,
    } as Event,
];

// ── Query Hooks ──

describe('useEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseUser.mockReturnValue({data: null});
    });

    test('returns event when service resolves', async () => {
        vi.mocked(eventService.getEvent).mockResolvedValue(mockEvent);

        const {result} = renderHook(() => useEvent('event-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockEvent);
        expect(eventService.getEvent).toHaveBeenCalledWith('event-1');
    });

    test('returns null when event not found', async () => {
        vi.mocked(eventService.getEvent).mockResolvedValue(null);

        const {result} = renderHook(() => useEvent('event-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
    });

    test('shows loading state initially', () => {
        vi.mocked(eventService.getEvent).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useEvent('event-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(eventService.getEvent).mockRejectedValue(testError);

        const {result} = renderHook(() => useEvent('event-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test.each(['staff', 'hostess'] as const)(
        'returns null for a draft event when the role is %s',
        async (role) => {
            mockUseUser.mockReturnValue({data: {role}});
            vi.mocked(eventService.getEvent).mockResolvedValue({
                ...mockEvent,
                status: 'draft',
            });

            const {result} = renderHook(() => useEvent('event-1'), {wrapper: createWrapper()});

            await waitFor(() => expect(result.current.isSuccess).toBe(true));
            expect(result.current.data).toBeNull();
        }
    );

    test.each(['manager', 'venue_owner', 'super_admin'] as const)(
        'returns null for a draft event outside Upcoming when the role is %s',
        async (role) => {
            mockUseUser.mockReturnValue({data: {role}});
            vi.mocked(eventService.getEvent).mockResolvedValue({
                ...mockEvent,
                status: 'draft',
            });

            const {result} = renderHook(() => useEvent('event-1'), {wrapper: createWrapper()});

            await waitFor(() => expect(result.current.isSuccess).toBe(true));
            expect(result.current.data).toBeNull();
        }
    );

    test('is disabled when eventId is null', () => {
        vi.mocked(eventService.getEvent).mockResolvedValue(mockEvent);

        const {result} = renderHook(() => useEvent(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(eventService.getEvent).not.toHaveBeenCalled();
    });

    test('is disabled when eventId is undefined', () => {
        vi.mocked(eventService.getEvent).mockResolvedValue(mockEvent);

        const {result} = renderHook(() => useEvent(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(eventService.getEvent).not.toHaveBeenCalled();
    });
});

describe('useEventsByVenue', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        capturedUseQueryOptions.length = 0;
        mockUseUser.mockReturnValue({data: null});
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('returns events when service resolves', async () => {
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);

        const {result} = renderHook(() => useEventsByVenue('venue-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([mockEvent]);
        expect(eventService.getEventsByVenue).toHaveBeenCalledWith('venue-1', 'org-1');
    });

    test.each(['staff', 'hostess'] as const)(
        'filters draft events from venue lists when the role is %s',
        async (role) => {
            mockUseUser.mockReturnValue({data: {role}});
            vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);

            const {result} = renderHook(() => useEventsByVenue('venue-1', 'org-1'), {wrapper: createWrapper()});

            await waitFor(() => expect(result.current.isSuccess).toBe(true));
            expect(result.current.data).toEqual([mockEvent]);
        }
    );

    test.each(['manager', 'venue_owner', 'super_admin'] as const)(
        'filters drafts from ordinary venue lists when the role is %s',
        async (role) => {
            mockUseUser.mockReturnValue({data: {role}});
            vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);

            const {result} = renderHook(() => useEventsByVenue('venue-1', 'org-1'), {wrapper: createWrapper()});

            await waitFor(() => expect(result.current.isSuccess).toBe(true));
            expect(result.current.data).toEqual([mockEvent]);
        }
    );

    test.each(['manager', 'venue_owner', 'super_admin'] as const)(
        'includes drafts only for the Events Upcoming surface when the role is %s',
        async (role) => {
            mockUseUser.mockReturnValue({data: {role}});
            vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);

            const {result} = renderHook(
                () => useEventsByVenue('venue-1', 'org-1', {includeDraftEvents: true}),
                {wrapper: createWrapper()}
            );

            await waitFor(() => expect(result.current.isSuccess).toBe(true));
            expect(result.current.data).toEqual(mockEvents);
        }
    );

    test('returns empty array when no events', async () => {
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue([]);

        const {result} = renderHook(() => useEventsByVenue('venue-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows error state on rejection', async () => {
        vi.mocked(eventService.getEventsByVenue).mockRejectedValue(
            new FirestoreServiceError('firestore/unavailable', 'Unavailable')
        );

        const {result} = renderHook(() => useEventsByVenue('venue-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('is disabled when venueId is null', () => {
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);

        const {result} = renderHook(() => useEventsByVenue(null, 'org-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(eventService.getEventsByVenue).not.toHaveBeenCalled();
    });

    test('is disabled when organizationId is null (rules require org scope)', () => {
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);

        const {result} = renderHook(() => useEventsByVenue('venue-1', null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(eventService.getEventsByVenue).not.toHaveBeenCalled();
    });

    test('passes refetchInterval through when options are provided', async () => {
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);

        const {result} = renderHook(
            () => useEventsByVenue('venue-1', 'org-1', {refetchInterval: 30_000}),
            {wrapper: createWrapper()}
        );

        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        const options = capturedUseQueryOptions[capturedUseQueryOptions.length - 1] as {
            refetchInterval?: number;
        };
        expect(options.refetchInterval).toBe(30_000);
    });

    test('omits refetchInterval when no options are provided (backward compatible)', async () => {
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);

        const {result} = renderHook(() => useEventsByVenue('venue-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        const options = capturedUseQueryOptions[capturedUseQueryOptions.length - 1] as {
            refetchInterval?: number;
        };
        expect(options.refetchInterval).toBeUndefined();
    });

    test('polls on interval when refetchInterval is provided', async () => {
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);
        vi.useFakeTimers();

        renderHook(() => useEventsByVenue('venue-1', 'org-1', {refetchInterval: 30_000}), {
            wrapper: createWrapper(),
        });

        // Flush the initial fetch so the interval's first tick hits an idle fetchStatus
        await act(async () => {});
        expect(eventService.getEventsByVenue).toHaveBeenCalledTimes(1);

        await act(async () => {
            vi.advanceTimersByTime(30_000);
        });

        expect(eventService.getEventsByVenue).toHaveBeenCalledTimes(2);
    });

    test('does not poll when disabled even with refetchInterval', async () => {
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);
        vi.useFakeTimers();

        renderHook(() => useEventsByVenue(null, 'org-1', {refetchInterval: 30_000}), {wrapper: createWrapper()});

        await act(async () => {
            vi.advanceTimersByTime(30_000);
            vi.advanceTimersByTime(30_000);
        });

        expect(eventService.getEventsByVenue).not.toHaveBeenCalled();
    });
});

describe('useEventsByOrganization', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns events when service resolves', async () => {
        vi.mocked(eventService.getEventsByOrganization).mockResolvedValue(mockEvents);

        const {result} = renderHook(() => useEventsByOrganization('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([mockEvent]);
        expect(eventService.getEventsByOrganization).toHaveBeenCalledWith('org-1');
    });

    test('returns empty array when no events', async () => {
        vi.mocked(eventService.getEventsByOrganization).mockResolvedValue([]);

        const {result} = renderHook(() => useEventsByOrganization('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows error state on rejection', async () => {
        vi.mocked(eventService.getEventsByOrganization).mockRejectedValue(
            new FirestoreServiceError('firestore/unavailable', 'Unavailable')
        );

        const {result} = renderHook(() => useEventsByOrganization('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('is disabled when orgId is null', () => {
        vi.mocked(eventService.getEventsByOrganization).mockResolvedValue(mockEvents);

        const {result} = renderHook(() => useEventsByOrganization(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(eventService.getEventsByOrganization).not.toHaveBeenCalled();
    });
});

// ── Mutation Hooks ──

describe('useCreateEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters and returns ID', async () => {
        const newId = 'new-event-1';
        vi.mocked(eventService.createEvent).mockResolvedValue(newId);

        const {result} = renderHook(() => useCreateEvent(), {wrapper: createWrapper()});

        const input = {
            organizationId: 'org-1',
            venueId: 'venue-1',
            name: 'New Event',
            startDate: '20.06.2026',
            endDate: '20.06.2026',
        };

        await act(async () => {
            const responseId = await result.current.mutateAsync(input);
            expect(responseId).toBe(newId);
        });

        expect(eventService.createEvent).toHaveBeenCalledWith(input);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(eventService.createEvent).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateEvent(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync({
                    organizationId: 'org-1',
                    venueId: 'venue-1',
                    name: 'Test',
                    startDate: '20.06.2026',
                    endDate: '20.06.2026',
                });
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('invalidates event queries on success', async () => {
        vi.mocked(eventService.createEvent).mockResolvedValue('new-id');
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);

        const {queryClient, Wrapper} = createTestContext();

        await queryClient.fetchQuery({
            queryKey: ['events', 'venue', 'venue-1'],
            queryFn: () => eventService.getEventsByVenue('venue-1'),
        });

        expect(queryClient.getQueryData(['events', 'venue', 'venue-1'])).toEqual(mockEvents);

        const {result} = renderHook(() => useCreateEvent(), {wrapper: Wrapper});
        await act(async () => {
            await result.current.mutateAsync({
                organizationId: 'org-1',
                venueId: 'venue-1',
                name: 'New Event',
                startDate: '20.06.2026',
                endDate: '20.06.2026',
            });
        });

        const queryState = queryClient.getQueryState(['events', 'venue', 'venue-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });
});

describe('useCreateEventWithSnapshot', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters', async () => {
        const newId = 'event-with-snap-1';
        vi.mocked(eventService.createEventWithSnapshot).mockResolvedValue(newId);

        const {result} = renderHook(() => useCreateEventWithSnapshot(), {wrapper: createWrapper()});

        const payload = {
            eventData: {
                organizationId: 'org-1',
                venueId: 'venue-1',
                name: 'Event with Snapshot',
                startDate: '20.06.2026',
                endDate: '20.06.2026',
            },
            floorMapId: 'floor-map-1',
        };

        await act(async () => {
            const responseId = await result.current.mutateAsync(payload);
            expect(responseId).toBe(newId);
        });

        expect(eventService.createEventWithSnapshot).toHaveBeenCalledWith(payload.eventData, payload.floorMapId);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Floor map not found');
        vi.mocked(eventService.createEventWithSnapshot).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateEventWithSnapshot(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync({
                    eventData: {
                        organizationId: 'org-1',
                        venueId: 'venue-1',
                        name: 'Test',
                        startDate: '20.06.2026',
                        endDate: '20.06.2026',
                    },
                    floorMapId: 'floor-map-1',
                });
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('invalidates both event and event floor map queries on success', async () => {
        vi.mocked(eventService.createEventWithSnapshot).mockResolvedValue('new-id');
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);

        const {queryClient, Wrapper} = createTestContext();

        // Prime event cache
        await queryClient.fetchQuery({
            queryKey: ['events'],
            queryFn: () => eventService.getEventsByVenue('venue-1'),
        });

        // Prime event floor map cache
        await queryClient.fetchQuery({
            queryKey: ['eventFloorMaps'],
            queryFn: () => Promise.resolve([]),
        });

        expect(queryClient.getQueryData(['events'])).toBeDefined();
        expect(queryClient.getQueryData(['eventFloorMaps'])).toBeDefined();

        const {result} = renderHook(() => useCreateEventWithSnapshot(), {wrapper: Wrapper});
        await act(async () => {
            await result.current.mutateAsync({
                eventData: {
                    organizationId: 'org-1',
                    venueId: 'venue-1',
                    name: 'Event with Snapshot',
                    startDate: '20.06.2026',
                    endDate: '20.06.2026',
                },
                floorMapId: 'floor-map-1',
            });
        });

        expect(queryClient.getQueryState(['events'])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['eventFloorMaps'])?.isInvalidated).toBe(true);
    });
});

describe('useUpdateEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters', async () => {
        vi.mocked(eventService.updateEvent).mockResolvedValue(undefined);

        const {result} = renderHook(() => useUpdateEvent(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync({eventId: 'event-1', data: {name: 'Updated'}});
        });

        expect(eventService.updateEvent).toHaveBeenCalledWith('event-1', {name: 'Updated'});
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Not found');
        vi.mocked(eventService.updateEvent).mockRejectedValue(testError);

        const {result} = renderHook(() => useUpdateEvent(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync({eventId: 'event-1', data: {name: 'Test'}});
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('reports success only after the list was read again', async () => {
        vi.mocked(eventService.updateEvent).mockResolvedValue(undefined);
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue([mockEvent]);
        const {Wrapper} = createTestContext();
        const {result} = renderHook(
            () => ({list: useEventsByVenue('venue-1', 'org-1'), update: useUpdateEvent()}), {wrapper: Wrapper}
        );
        await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

        let finishRead = (_events: Event[]) => {};
        vi.mocked(eventService.getEventsByVenue).mockReturnValue(new Promise((resolve) => { finishRead = resolve; }));
        const onSuccess = vi.fn();
        act(() => result.current.update.mutate({eventId: 'event-1', data: {category: 'Wedding'}}, {onSuccess}));

        await waitFor(() => expect(eventService.getEventsByVenue).toHaveBeenCalledTimes(2));
        expect(onSuccess).not.toHaveBeenCalled();

        finishRead([{...mockEvent, category: 'Wedding'}]);
        await waitFor(() => expect(onSuccess).toHaveBeenCalled());
        expect(result.current.list.data?.[0].category).toBe('Wedding');
    });

    test('invalidates specific event detail and all events on success', async () => {
        vi.mocked(eventService.updateEvent).mockResolvedValue(undefined);
        vi.mocked(eventService.getEvent).mockResolvedValue(mockEvent);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the detail cache
        await queryClient.fetchQuery({
            queryKey: ['events', 'event-1'],
            queryFn: () => eventService.getEvent('event-1'),
        });

        // Prime the list cache
        await queryClient.fetchQuery({
            queryKey: ['events', 'venue', 'venue-1'],
            queryFn: () => eventService.getEventsByVenue('venue-1'),
        });

        expect(queryClient.getQueryData(['events', 'event-1'])).toBeDefined();
        expect(queryClient.getQueryData(['events', 'venue', 'venue-1'])).toBeDefined();

        const {result} = renderHook(() => useUpdateEvent(), {wrapper: Wrapper});
        await act(async () => {
            await result.current.mutateAsync({eventId: 'event-1', data: {name: 'Updated'}});
        });

        expect(queryClient.getQueryState(['events', 'event-1'])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['events', 'venue', 'venue-1'])?.isInvalidated).toBe(true);
    });
});

describe('useDeleteEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with event ID', async () => {
        vi.mocked(eventService.deleteEvent).mockResolvedValue(undefined);

        const {result} = renderHook(() => useDeleteEvent(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync('event-1');
        });

        expect(eventService.deleteEvent).toHaveBeenCalledWith('event-1');
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(eventService.deleteEvent).mockRejectedValue(testError);

        const {result} = renderHook(() => useDeleteEvent(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync('event-1');
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('invalidates all event queries on success', async () => {
        vi.mocked(eventService.deleteEvent).mockResolvedValue(undefined);
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);

        const {queryClient, Wrapper} = createTestContext();

        await queryClient.fetchQuery({
            queryKey: ['events', 'venue', 'venue-1'],
            queryFn: () => eventService.getEventsByVenue('venue-1'),
        });

        expect(queryClient.getQueryData(['events', 'venue', 'venue-1'])).toBeDefined();

        const {result} = renderHook(() => useDeleteEvent(), {wrapper: Wrapper});
        await act(async () => {
            await result.current.mutateAsync('event-1');
        });

        expect(queryClient.getQueryState(['events', 'venue', 'venue-1'])?.isInvalidated).toBe(true);
    });
});

describe('useSetActiveEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with venueId and eventId', async () => {
        vi.mocked(eventService.setActiveEvent).mockResolvedValue(undefined);

        const {result} = renderHook(() => useSetActiveEvent(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync({venueId: 'venue-1', eventId: 'event-1'});
        });

        expect(eventService.setActiveEvent).toHaveBeenCalledWith('venue-1', 'event-1');
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Event not found');
        vi.mocked(eventService.setActiveEvent).mockRejectedValue(testError);

        const {result} = renderHook(() => useSetActiveEvent(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync({venueId: 'venue-1', eventId: 'event-1'});
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('invalidates venue events and active query on success', async () => {
        vi.mocked(eventService.setActiveEvent).mockResolvedValue(undefined);
        vi.mocked(eventService.getEventsByVenue).mockResolvedValue(mockEvents);

        const {queryClient, Wrapper} = createTestContext();

        // Prime venue event cache
        await queryClient.fetchQuery({
            queryKey: ['events', 'venue', 'venue-1'],
            queryFn: () => eventService.getEventsByVenue('venue-1'),
        });

        expect(queryClient.getQueryData(['events', 'venue', 'venue-1'])).toBeDefined();

        const {result} = renderHook(() => useSetActiveEvent(), {wrapper: Wrapper});
        await act(async () => {
            await result.current.mutateAsync({venueId: 'venue-1', eventId: 'event-1'});
        });

        expect(queryClient.getQueryState(['events', 'venue', 'venue-1'])?.isInvalidated).toBe(true);
    });
});
