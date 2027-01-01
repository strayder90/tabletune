import {act, renderHook, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import type {Reservation, ServiceReservation} from '@/types/firestore';
import {reservationKeys} from '@/hooks/queryKeys';
import {useReservationsByEvents, useScheduleReservations, useServiceReservations, useUpdateServiceReservation} from '@/hooks/reservations.hooks';

import {createTestContext, createWrapper} from './testUtils';

const mocks = vi.hoisted(() => ({
    byEvent: vi.fn(), service: vi.fn(), schedule: vi.fn(), update: vi.fn(),
    visibility: {hidesDrafts: false}, knownEvents: vi.fn(),
}));

/** Without a listener, so that these tests are about the plain reads. */
const refusedWatch = vi.hoisted(() => (_onValue: unknown, onRefused: () => void) => {
    onRefused();

    return () => undefined;
});

vi.mock('@/services/reservations', () => ({
    getReservationsByEvent: mocks.byEvent, getServiceReservations: mocks.service,
    getScheduleReservations: mocks.schedule, updateServiceReservation: mocks.update,
    watchReservationsByEvent: () => refusedWatch, watchServiceReservations: () => refusedWatch,
    watchScheduleReservations: () => refusedWatch,
}));
vi.mock('@/hooks/events.hooks', () => ({
    useKnownEvents: (...args: unknown[]) => mocks.knownEvents(...args),
}));
vi.mock('@/hooks/useEventVisibility', () => ({useEventVisibility: () => mocks.visibility}));

const days = ['2026-06-10', '2026-06-11'] as const;
const lunch = {id: 'lunch', bookingType: 'service', venueId: 'venue', serviceDate: days[0]} as ServiceReservation;
const party = {id: 'party', venueId: 'venue', eventId: 'event', date: days[0], time: '21:00'} as Reservation;

const unknownEvents = {data: undefined, isLoading: true, isError: false, refetch: vi.fn()};
const onlyParty = {...unknownEvents, data: [{id: 'event'}], isLoading: false};

describe('the restaurant schedule', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.visibility = {hidesDrafts: false};
        mocks.knownEvents.mockReturnValue(unknownEvents);
        mocks.schedule.mockResolvedValue([lunch, party]);
        mocks.service.mockResolvedValue([lunch]);
    });

    const schedule = (options?: Parameters<typeof useScheduleReservations>[4]) =>
        renderHook(() => useScheduleReservations('org', 'venue', days[0], days[1], options), {wrapper: createWrapper()}).result;

    test('shows restaurant and event bookings together, or those of the restaurant alone', async () => {
        const both = schedule();
        const restaurant = schedule({context: {kind: 'service'}});

        await waitFor(() => expect(both.current.data).toEqual([lunch, party]));
        await waitFor(() => expect(restaurant.current.data).toEqual([lunch]));
        expect(mocks.service).toHaveBeenCalledExactlyOnceWith('org', 'venue', ...days);
    });

    test('shows the bookings of one event on the days asked for, at this venue', async () => {
        mocks.byEvent.mockResolvedValue([party, {...party, id: 'before', date: '2026-06-09'},
            {...party, id: 'after', date: '2026-06-12'}, {...party, id: 'elsewhere', venueId: 'other'}]);
        const result = schedule({context: {kind: 'event', eventId: 'event'}});

        await waitFor(() => expect(result.current.data).toEqual([party]));
        expect(mocks.byEvent).toHaveBeenCalledWith('event', 'org');
    });

    test('hides bookings of draft events from staff, also while the events are still loading', async () => {
        mocks.visibility = {hidesDrafts: true};
        mocks.schedule.mockResolvedValue([lunch, party, {...party, id: 'draft', eventId: 'draft'}]);
        const loading = schedule();

        await waitFor(() => expect(loading.current.data).toEqual([lunch]));
        // A table of the party would look free, so the list counts as loading.
        expect(loading.current.isLoading).toBe(true);
        // Only the events that these bookings name are looked up.
        expect(mocks.knownEvents).toHaveBeenLastCalledWith('venue', 'org', ['event', 'draft']);
        mocks.knownEvents.mockReturnValue(onlyParty);
        const loaded = schedule();

        await waitFor(() => expect(loaded.current).toMatchObject({data: [lunch, party], isLoading: false}));
    });

    test('tells staff when the events of the bookings are missing, and asks again for them', async () => {
        const refetch = vi.fn();

        mocks.visibility = {hidesDrafts: true};
        mocks.knownEvents.mockReturnValue({...unknownEvents, isLoading: false, isError: true, refetch});
        const result = schedule();

        await waitFor(() => expect(result.current).toMatchObject({data: [lunch], isError: true}));
        await act(async () => { await result.current.refetch(); });
        expect(refetch).toHaveBeenCalledOnce();
        expect(mocks.schedule).toHaveBeenCalledTimes(2);
    });

    test('shows staff the bookings of the restaurant without any event', async () => {
        mocks.visibility = {hidesDrafts: true};
        const restaurant = schedule({context: {kind: 'service'}});

        await waitFor(() => expect(restaurant.current).toMatchObject({data: [lunch], isLoading: false}));
        expect(mocks.knownEvents).toHaveBeenLastCalledWith(null, 'org', []);
    });

    test('shows staff the bookings of tonight', async () => {
        mocks.visibility = {hidesDrafts: true};
        mocks.knownEvents.mockReturnValue(onlyParty);
        mocks.byEvent.mockResolvedValue([party]);
        const tonight = schedule({context: {kind: 'event', eventId: 'event'}});

        await waitFor(() => expect(tonight.current.data).toEqual([party]));
    });

    test('asks for nothing before the venue is known or when it is switched off', () => {
        schedule({enabled: false});
        renderHook(() => useScheduleReservations('org', undefined, days[0], days[1]), {wrapper: createWrapper()});
        renderHook(() => useServiceReservations(null, 'venue', days[0], days[1]), {wrapper: createWrapper()});
        expect(mocks.schedule).not.toHaveBeenCalled();
        expect(mocks.service).not.toHaveBeenCalled();
    });

    test('keeps the previous day in view while the list loads another one', async () => {
        let finish!: (bookings: ServiceReservation[]) => void;
        const {result, rerender} = renderHook(({day}) => useServiceReservations('org', 'venue', day, day, {keepPrevious: true}),
            {wrapper: createWrapper(), initialProps: {day: '2026-06-10'}});

        await waitFor(() => expect(result.current.data).toEqual([lunch]));
        mocks.service.mockReturnValue(new Promise((resolve) => {finish = resolve;}));
        rerender({day: '2026-06-11'});
        expect(result.current).toMatchObject({data: [lunch], isPlaceholderData: true});
        await act(async () => finish([]));
        await waitFor(() => expect(result.current).toMatchObject({data: [], isPlaceholderData: false}));
    });

    test('reloads the reservation lists after a restaurant booking changes', async () => {
        const {queryClient, Wrapper} = createTestContext();
        const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
        const {result} = renderHook(() => useUpdateServiceReservation(), {wrapper: Wrapper});
        const scope = {organizationId: 'org', venueId: 'venue'};

        await act(() => result.current.mutateAsync({reservationId: 'lunch', data: {tableId: 't'}, assignScheduled: scope}));
        expect(mocks.update).toHaveBeenCalledWith('lunch', {tableId: 't'}, scope, undefined, undefined);
        expect(invalidate).toHaveBeenCalledWith({queryKey: reservationKeys.all});
    });

    test('joins the bookings of several events as far as they are loaded', async () => {
        mocks.byEvent.mockImplementation(async (eventId: string) => {
            if (eventId === 'broken') throw new FirestoreServiceError('unavailable', 'Offline');

            return [{...party, id: 'of-' + eventId}];
        });
        const {result} = renderHook(() => useReservationsByEvents(['one', 'broken', 'two'], 'org'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.map(({id}) => id)).toEqual(['of-one', 'of-two']));
    });
});
