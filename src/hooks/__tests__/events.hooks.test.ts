import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

import * as eventService from '@/services/events';
import {FirestoreServiceError} from '@/services/errors';
import type {Event} from '@/types/firestore';
import {
    useEvent,
    useEventsByVenue,
    useEventsByOrganization,
    useCurrentEvents,
    useKnownEvents,
    useCreateEvent,
    useCreateEventWithSnapshot,
    useUpdateEvent,
    useDeleteEvent,
} from '@/hooks/events.hooks';

import {createWrapper, createTestContext} from './testUtils';

/** Without a listener, so that these tests are about the plain reads. */
const refusedWatch = vi.hoisted(() => (_onValue: unknown, onRefused: () => void) => {
    onRefused();

    return () => undefined;
});

vi.mock('@/services/events', () => ({
    watchEvent: () => refusedWatch,
    watchEventsByVenue: () => refusedWatch,
    watchCurrentEvents: () => refusedWatch,
    getCurrentEvents: vi.fn(),
    getEvent: vi.fn(),
    getEventsByVenue: vi.fn(),
    getEventsByOrganization: vi.fn(),
    createEvent: vi.fn(),
    createEventWithSnapshot: vi.fn(),
    updateEvent: vi.fn(),
    deleteEvent: vi.fn(),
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
    status: 'confirmed' as const,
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

describe('the current events', () => {
    const tonight = {...mockEvent, id: 'tonight'};
    const next = {...mockEvent, id: 'next-door', venueId: 'venue-2'};
    const old = {...mockEvent, id: 'old', status: 'completed'} as Event;
    const known = (ids: string[], options?: {withDrafts: boolean}) => renderHook(() => useKnownEvents('venue-1', 'org-1', ids, options), {wrapper: createWrapper()}).result;
    const names = (events: Event[] | undefined) => events?.map(({id}) => id);

    beforeEach(() => {
        vi.resetAllMocks();
        mockUseUser.mockReturnValue({data: null});
        vi.mocked(eventService.getCurrentEvents).mockResolvedValue([tonight, {...tonight, id: 'plan', status: 'draft'} as Event, next]);
    });

    test('are those of the venue without drafts, and another venue needs no new list', async () => {
        const {result, rerender} = renderHook(({venue}) => useCurrentEvents(venue, 'org-1'), {wrapper: createWrapper(), initialProps: {venue: 'venue-1'}});

        await waitFor(() => expect(names(result.current.data)).toEqual(['tonight']));
        rerender({venue: 'venue-2'});
        expect(names(result.current.data)).toEqual(['next-door']);
        expect(eventService.getCurrentEvents).toHaveBeenCalledExactlyOnceWith('org-1');
    });

    test('wait for a venue', () => {
        const {result} = renderHook(() => useCurrentEvents(null, 'org-1'), {wrapper: createWrapper()});

        expect(result.current.data).toBeUndefined();
        expect(eventService.getCurrentEvents).not.toHaveBeenCalled();
    });

    test('are joined by the older ones that somebody names, and only those are read', async () => {
        const answers: Record<string, Event | null> = {old, gone: null, plan: {...old, status: 'draft'} as Event, elsewhere: {...old, venueId: 'venue-2'} as Event,
            foreign: {...old, organizationId: 'org-2'} as Event};

        vi.mocked(eventService.getEvent).mockImplementation(async (id) => answers[id] ?? null);
        const result = known(['tonight', 'old', 'old', 'gone', 'plan', 'elsewhere', 'foreign']);

        await waitFor(() => expect(names(result.current.data)).toEqual(['tonight', 'old']));
        expect(vi.mocked(eventService.getEvent).mock.calls.flat().sort()).toEqual(['elsewhere', 'foreign', 'gone', 'old', 'plan']);
        expect(result.current).toMatchObject({isLoading: false, isError: false});
    });

    test('include a draft only for people who may see drafts', async () => {
        vi.mocked(eventService.getEvent).mockResolvedValue({...old, status: 'draft'} as Event);
        const manager = known(['old'], {withDrafts: true});

        await waitFor(() => expect(names(manager.current.data)).toEqual(['tonight', 'old']));
        mockUseUser.mockReturnValue({data: {role: 'hostess'}});
        const hostess = known(['old'], {withDrafts: true});

        await waitFor(() => expect(names(hostess.current.data)).toEqual(['tonight']));
    });

    test('are not complete before the older ones are there, and say so when one of them fails', async () => {
        let fail!: (error: Error) => void;
        vi.mocked(eventService.getEvent).mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
        const result = known(['old']);

        await waitFor(() => expect(eventService.getEvent).toHaveBeenCalled());
        expect(result.current).toMatchObject({data: undefined, isLoading: true, isError: false});
        fail(new FirestoreServiceError('unavailable', 'Offline'));
        await waitFor(() => expect(result.current).toMatchObject({data: undefined, isLoading: false, isError: true, error: {code: 'unavailable'}}));

        vi.mocked(eventService.getEvent).mockResolvedValue(old);
        act(() => result.current.refetch());
        await waitFor(() => expect(names(result.current.data)).toEqual(['tonight', 'old']));
        expect(result.current.isError).toBe(false);
    });

    test.each(['permission-denied', 'invalid-argument'])('do without one that an address names but the rules or Firestore refuse (%s)', async (code) => {
        vi.mocked(eventService.getEvent).mockImplementation((id) => id === 'old' ? Promise.resolve(old) : Promise.reject(new FirestoreServiceError(code, 'No')));
        const result = known(['theirs', 'old']);

        await waitFor(() => expect(names(result.current.data)).toEqual(['tonight', 'old']));
        expect(result.current).toMatchObject({isLoading: false, isError: false, error: null});
    });

    test('a retry repeats what failed, and not the older ones that are there', async () => {
        vi.mocked(eventService.getEvent).mockImplementation((id) => id === 'old' ? Promise.resolve(old) : Promise.reject(new FirestoreServiceError('unavailable', 'Offline')));
        const result = known(['old', 'lost']);

        await waitFor(() => expect(result.current.isError).toBe(true));
        vi.mocked(eventService.getEvent).mockReset().mockResolvedValue({...old, id: 'lost'});
        vi.mocked(eventService.getCurrentEvents).mockClear();
        act(() => result.current.refetch());
        await waitFor(() => expect(names(result.current.data)).toEqual(['tonight', 'lost', 'old']));
        expect(eventService.getEvent).toHaveBeenCalledExactlyOnceWith('lost');
        expect(eventService.getCurrentEvents).not.toHaveBeenCalled();
    });

    test('a retry asks for the current ones when those failed', async () => {
        vi.mocked(eventService.getCurrentEvents).mockRejectedValueOnce(new FirestoreServiceError('unavailable', 'Offline'));
        const result = known(['old']);

        await waitFor(() => expect(result.current).toMatchObject({data: undefined, isError: true, isLoading: false, error: {code: 'unavailable'}}));
        expect(eventService.getEvent).not.toHaveBeenCalled();
        vi.mocked(eventService.getEvent).mockResolvedValue(old);
        act(() => result.current.refetch());
        await waitFor(() => expect(names(result.current.data)).toEqual(['tonight', 'old']));
    });
});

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
        mockUseUser.mockReturnValue({data: null});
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
            queryFn: () => eventService.getEventsByVenue('venue-1', 'org-1'),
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
            queryFn: () => eventService.getEventsByVenue('venue-1', 'org-1'),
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
            queryFn: () => eventService.getEventsByVenue('venue-1', 'org-1'),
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
            queryFn: () => eventService.getEventsByVenue('venue-1', 'org-1'),
        });

        expect(queryClient.getQueryData(['events', 'venue', 'venue-1'])).toBeDefined();

        const {result} = renderHook(() => useDeleteEvent(), {wrapper: Wrapper});
        await act(async () => {
            await result.current.mutateAsync('event-1');
        });

        expect(queryClient.getQueryState(['events', 'venue', 'venue-1'])?.isInvalidated).toBe(true);
    });

    test('reads the reservations again even when the delete stopped halfway', async () => {
        vi.mocked(eventService.deleteEvent).mockRejectedValue(new FirestoreServiceError('unavailable', 'No connection'));
        const {queryClient, Wrapper} = createTestContext();

        queryClient.setQueryData(['reservations', 'event', 'event-1'], []);

        const {result} = renderHook(() => useDeleteEvent(), {wrapper: Wrapper});
        await act(async () => {
            await result.current.mutateAsync('event-1').catch(() => undefined);
        });

        expect(queryClient.getQueryState(['reservations', 'event', 'event-1'])?.isInvalidated).toBe(true);
    });
});
