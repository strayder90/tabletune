import {renderHook} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {useDayToDayHolds, useEventHolds} from '@/hooks/useTableHolds';
import {eventTimes, noonToday, openEveryDay} from '@/testing/eventTimes';
import type {Event} from '@/types/firestore';

const mocks = vi.hoisted(() => ({venue: vi.fn(), schedule: vi.fn(), byEvent: vi.fn()}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: mocks.venue}));
vi.mock('@/hooks/reservations.hooks', () => ({useScheduleReservations: mocks.schedule, useReservationsByEvent: mocks.byEvent}));

const venue = {id: 'v', organizationId: 'o', dayToDayBusiness: true, timeZone: 'UTC', serviceHours: openEveryDay('08:00', '23:00')};
const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
/** An event at noon plus the given hours. */
const party = (startsInHours: number) => ({id: 'party', organizationId: 'o', venueId: 'v', status: 'confirmed', ...eventTimes(startsInHours)}) as Event;
const dinner = (id: string, startsInHours: number, extra = {}) =>
    ({id, bookingType: 'service', tableId: id, status: 'checked_in', startsAt: inHours(startsInHours), endsAt: null, ...extra});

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

    test('an event sees the dinners that still keep a table when it starts', () => {
        mocks.schedule.mockReturnValue({data: [
            dinner('gone-by-then', 1), dinner('still-seated', 2.5), dinner('stays-longer', 0, {endsAt: inHours(5)}),
            dinner('cancelled', 2.5, {status: 'cancelled'}), dinner('no-table', 2.5, {tableId: null}),
        ]});
        const {result} = renderHook(() => useDayToDayHolds(party(4)));

        expect(result.current.map(({id}) => id)).toEqual(['still-seated', 'stays-longer']);
    });

    test('a running event gets a table back when the dinner is over', () => {
        mocks.schedule.mockReturnValue({data: [dinner('over', -2.5), dinner('seated', -1.5)]});
        const {result} = renderHook(() => useDayToDayHolds(party(-1)));

        expect(result.current.map(({id}) => id)).toEqual(['seated']);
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

        expect(renderHook(() => useEventHolds(party(2.5))).result.current.bookings).toEqual([]);
        expect(mocks.byEvent).toHaveBeenLastCalledWith(null, 'o', expect.anything());
        expect(renderHook(() => useEventHolds(party(1.5))).result.current).toEqual({bookings: [booking], startsAt: Date.parse(inHours(1.5))});
        expect(renderHook(() => useEventHolds(party(-5))).result.current.bookings).toEqual([]);
    });
});
