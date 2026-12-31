import {renderHook} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {useDayToDayHolds, useEventHolds, useHeldReservations, useServiceHolds} from '@/hooks/useTableHolds';
import {eventTimes, noonToday, openEveryDay} from '@/testing/eventTimes';
import type {Event} from '@/types/firestore';

const mocks = vi.hoisted(() => ({venue: vi.fn(), schedule: vi.fn(), byEvent: vi.fn(), event: vi.fn()}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: mocks.venue}));
vi.mock('@/hooks/events.hooks', () => ({useEvent: mocks.event}));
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
        mocks.event.mockReset().mockReturnValue({isError: false});
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('an event sees the day-to-day guests who are still there when it starts, or when one of its guests arrives', () => {
        mocks.schedule.mockReturnValue({data: [
            dinner('seated', -3), dinner('lunch', 1, {status: 'confirmed'}), dinner('dinner', 5, {status: 'confirmed'}),
            dinner('never-came', -1, {status: 'confirmed'}), dinner('cancelled', 5, {status: 'cancelled'}), dinner('no-table', 5, {tableId: null}),
            dinner('tomorrow', 24, {status: 'confirmed', serviceDate: onDay(1)}),
        ]});
        const ids = (arrival?: number) => renderHook(() => useDayToDayHolds(party(4), arrival)).result.current.map(({id}) => id);

        expect(ids()).toEqual(['dinner']);
        expect(ids(Date.parse(inHours(2)))).toEqual(['lunch', 'dinner']);
        expect(ids(Date.parse(inHours(-1)))).toEqual(['seated', 'lunch', 'dinner']);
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

    test('an event keeps the tables of guests who have not come, and shows all of them as a record afterwards', () => {
        const bookings = [{id: 'seated', eventId: 'party', tableId: 't1', status: 'checked_in'}, {id: 'late', eventId: 'party', tableId: 't2', status: 'confirmed'}] as never[];

        expect(renderHook(() => useHeldReservations(party(-3), bookings)).result.current).toHaveLength(2);
        expect(renderHook(() => useHeldReservations(party(-5), bookings)).result.current).toHaveLength(2);
    });

    test('says whether the tables of the event are known, and asks again for what is missing', () => {
        const again = {bookings: vi.fn(), event: vi.fn()};
        const holds = (event = party(1)) => renderHook(() => useEventHolds(event)).result.current;

        expect(holds()).toMatchObject({isLoading: false, isError: false});
        mocks.byEvent.mockReturnValue({data: undefined, isError: false, refetch: again.bookings});
        expect(holds()).toMatchObject({isLoading: true, isError: false});
        // Nobody waits for an event that is still days away.
        expect(holds(party(30))).toMatchObject({isLoading: false, isError: false});

        mocks.byEvent.mockReturnValue({data: undefined, isError: true, refetch: again.bookings});
        expect(holds()).toMatchObject({isLoading: false, isError: true});
        holds().refetch();
        expect(again.bookings).toHaveBeenCalledOnce();

        // Staff who don't see drafts: the bookings are not even asked for before the event has been read.
        mocks.byEvent.mockReturnValue({data: undefined, isError: false, refetch: again.bookings});
        mocks.event.mockReturnValue({isError: true, refetch: again.event});
        expect(holds()).toMatchObject({isLoading: false, isError: true});
        holds().refetch();
        expect(again.event).toHaveBeenCalledOnce();
    });

    test('a club without a day-to-day business reads no restaurant bookings', () => {
        mocks.venue.mockReturnValue({...venue, dayToDayBusiness: false});
        mocks.schedule.mockReturnValue({data: [dinner('seated', -1)]});
        const {result} = renderHook(() => useDayToDayHolds(party(-1)));

        expect(result.current).toEqual([]);
        expect(mocks.schedule.mock.lastCall?.[4]).toMatchObject({enabled: false});
    });

    test('the restaurant loses the event tables from shortly before the event until the venue closes', () => {
        const booking = {id: 'b', eventId: 'party', tableId: 't', status: 'confirmed'};
        mocks.byEvent.mockReturnValue({data: [booking]});

        expect(renderHook(() => useEventHolds(party(30))).result.current.planned).toEqual([]);
        expect(mocks.byEvent).toHaveBeenLastCalledWith(null, 'o');
        expect(renderHook(() => useEventHolds(party(2.5))).result.current).toMatchObject({bookings: [], planned: [booking]});
        expect(renderHook(() => useEventHolds(party(1.5))).result.current).toMatchObject({bookings: [booking]});
        // The event is over, but the venue is still open.
        expect(renderHook(() => useEventHolds(party(-5))).result.current.bookings).toEqual([booking]);
        mocks.venue.mockReturnValue({...venue, serviceHours: openEveryDay('08:00', '11:30')});
        expect(renderHook(() => useEventHolds(party(-5))).result.current.bookings).toEqual([]);
    });
});
