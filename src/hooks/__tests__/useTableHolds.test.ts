import {renderHook} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {useDayToDayHolds, useEventHolds, useHeldReservations, useServiceHolds} from '@/hooks/useTableHolds';
import {eventTimes, noonToday, openEveryDay} from '@/testing/eventTimes';
import type {Event} from '@/types/firestore';

const mocks = vi.hoisted(() => ({venue: vi.fn(), schedule: vi.fn(), byEvent: vi.fn()}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: mocks.venue}));
vi.mock('@/hooks/reservations.hooks', () => ({useScheduleReservations: mocks.schedule, useReservationsByEvent: mocks.byEvent}));

const venue = {id: 'v', organizationId: 'o', dayToDayBusiness: true, timeZone: 'UTC', serviceHours: openEveryDay('08:00', '23:00')};
const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const onDay = (days: number) => inHours(days * 24).slice(0, 10);
/** An event at noon plus the given hours. */
const party = (startsInHours: number) => ({id: 'party', organizationId: 'o', venueId: 'v', status: 'confirmed', ...eventTimes(startsInHours)}) as Event;
const dinner = (id: string, startsInHours: number, extra = {}) =>
    ({id, bookingType: 'service', tableId: id, status: 'checked_in', serviceDate: onDay(0), startsAt: inHours(startsInHours), endsAt: null, ...extra});

describe('tables shared by the restaurant and the event', () => {
    beforeEach(() => {
        vi.setSystemTime(noonToday());
        mocks.venue.mockReturnValue(venue);
        mocks.schedule.mockReset().mockReturnValue({data: []});
        mocks.byEvent.mockReset().mockReturnValue({data: []});
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('tonight event sees every table that is reserved or occupied in day to day', () => {
        mocks.schedule.mockReturnValue({data: [
            dinner('seated', -3), dinner('expected', 1, {status: 'confirmed'}), dinner('never-came', -2.5, {status: 'confirmed'}),
            dinner('cancelled', 1, {status: 'cancelled'}), dinner('no-table', 1, {tableId: null}),
            dinner('tomorrow', 24, {status: 'confirmed', serviceDate: onDay(1)}),
        ]});
        const {result} = renderHook(() => useDayToDayHolds(party(4)));

        expect(result.current.map(({id}) => id)).toEqual(['seated', 'expected']);
    });

    test('a running event leaves seated guests their table, but not those of the day before', () => {
        mocks.schedule.mockReturnValue({data: [dinner('seated', -4), dinner('yesterday', -15, {serviceDate: onDay(-1)})]});
        const {result} = renderHook(() => useDayToDayHolds(party(-1)));

        expect(result.current.map(({id}) => id)).toEqual(['seated']);
    });

    test('the restaurant starts the day with clean tables, but not before it opens', () => {
        const bookings = [dinner('seated', -16, {serviceDate: onDay(-1)}), dinner('never-came', -16, {serviceDate: onDay(-1), status: 'confirmed'})] as never[];

        vi.setSystemTime(noonToday() - 5 * 3_600_000);
        expect(renderHook(() => useServiceHolds(bookings)).result.current.map(({id}) => id)).toEqual(['seated']);
        vi.setSystemTime(noonToday() - 4 * 3_600_000);
        expect(renderHook(() => useServiceHolds(bookings)).result.current).toEqual([]);
    });

    test('an event gives up the tables of guests who never came, and shows all of them again as a record afterwards', () => {
        const bookings = [{id: 'seated', eventId: 'party', tableId: 't1', status: 'checked_in'}, {id: 'never-came', eventId: 'party', tableId: 't2', status: 'confirmed'}] as never[];
        const running = renderHook(() => useHeldReservations(party(-3), bookings));
        const over = renderHook(() => useHeldReservations(party(-5), bookings));

        expect(running.result.current.map(({id}) => id)).toEqual(['seated']);
        expect(over.result.current).toHaveLength(2);
    });

    test('a club without a day-to-day business reads no restaurant bookings', () => {
        mocks.venue.mockReturnValue({...venue, dayToDayBusiness: false});
        mocks.schedule.mockReturnValue({data: [dinner('seated', -1)]});
        const {result} = renderHook(() => useDayToDayHolds(party(-1)));

        expect(result.current).toEqual([]);
        expect(mocks.schedule.mock.lastCall?.[4]).toMatchObject({enabled: false});
    });

    test('the restaurant loses the event tables once a normal stay no longer fits before the event', () => {
        const booking = {id: 'b', eventId: 'party', tableId: 't', status: 'confirmed'};
        mocks.byEvent.mockReturnValue({data: [booking]});

        expect(renderHook(() => useEventHolds(party(30))).result.current.planned).toEqual([]);
        expect(mocks.byEvent).toHaveBeenLastCalledWith(null, 'o', expect.anything());
        expect(renderHook(() => useEventHolds(party(2.5))).result.current).toMatchObject({bookings: [], planned: [booking]});
        expect(renderHook(() => useEventHolds(party(1.5))).result.current).toMatchObject({bookings: [booking], startsAt: Date.parse(inHours(1.5))});
        expect(renderHook(() => useEventHolds(party(-5))).result.current.bookings).toEqual([]);
    });
});
