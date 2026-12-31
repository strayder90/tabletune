import {act, renderHook, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import type {Reservation, ServiceReservation} from '@/types/firestore';
import {reservationKeys} from '@/hooks/queryKeys';
import {useReservationsByEvents, useScheduleReservations, useServiceReservations, useUpdateServiceReservation} from '@/hooks/reservations.hooks';

import {createTestContext, createWrapper} from './testUtils';

const mocks = vi.hoisted(() => ({
    byEvent: vi.fn(), service: vi.fn(), schedule: vi.fn(), update: vi.fn(),
    visibility: {hidesDrafts: false}, events: {data: undefined as {id: string}[] | undefined, isSuccess: false},
    currentEvents: {data: undefined as {id: string}[] | undefined, isSuccess: false},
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
    useEventsByVenue: (venueId: unknown) => venueId ? mocks.events : {data: undefined, isSuccess: false}, useOperationalEvents: () => mocks.currentEvents,
}));
vi.mock('@/hooks/useEventVisibility', () => ({useEventVisibility: () => mocks.visibility}));

const days = ['2026-06-10', '2026-06-11'] as const;
const lunch = {id: 'lunch', bookingType: 'service', venueId: 'venue', serviceDate: days[0]} as ServiceReservation;
const party = {id: 'party', venueId: 'venue', eventId: 'event', date: days[0], time: '21:00'} as Reservation;

describe('the restaurant schedule', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.visibility = {hidesDrafts: false};
        mocks.events = {data: undefined, isSuccess: false};
        mocks.currentEvents = {data: undefined, isSuccess: false};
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
        mocks.events = {data: [{id: 'event'}], isSuccess: true};
        const loaded = schedule();

        await waitFor(() => expect(loaded.current.data).toEqual([lunch, party]));
    });

    test('shows staff the bookings of the restaurant and of tonight without waiting for all events', async () => {
        mocks.visibility = {hidesDrafts: true};
        mocks.currentEvents = {data: [{id: 'event'}], isSuccess: true};
        mocks.byEvent.mockResolvedValue([party]);
        const restaurant = schedule({context: {kind: 'service'}});
        const tonight = schedule({context: {kind: 'event', eventId: 'event'}});

        await waitFor(() => expect(restaurant.current.data).toEqual([lunch]));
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
        expect(mocks.update).toHaveBeenCalledWith('lunch', {tableId: 't'}, scope, undefined);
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
