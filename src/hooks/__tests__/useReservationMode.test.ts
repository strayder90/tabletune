import {renderHook} from '@testing-library/react';
import {beforeEach, expect, test, vi} from 'vitest';

import {useReservationMode} from '@/hooks/useReservationMode';
import {openEveryDay} from '@/testing/eventTimes';

const mocks = vi.hoisted(() => ({venue: {} as Record<string, unknown>, events: {} as Record<string, unknown>}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => mocks.venue}));
vi.mock('@/hooks/events.hooks', () => ({useCurrentEvents: () => mocks.events}));

beforeEach(() => {
    mocks.venue = {id: 'bar', organizationId: 'org', venuesResolved: true, venuesError: false, refetchVenues: vi.fn(), dayToDayBusiness: true, timeZone: 'UTC',
        serviceHours: openEveryDay('00:00', '00:00')};
    mocks.events = {data: [], isError: false, refetch: vi.fn()};
});

test.each([
    ['the venues', {venuesError: true}, {}, 'refetchVenues', 'refetch'],
    ['the events', {}, {isError: true, data: undefined}, 'refetch', 'refetchVenues'],
])('another try asks again for %s when those could not be read, and for nothing else', (_name, venue, events, asked, quiet) => {
    Object.assign(mocks.venue, venue);
    Object.assign(mocks.events, events);
    const {result} = renderHook(() => useReservationMode());

    expect(result.current.error).toBe(true);
    result.current.retry();
    const calls = {...mocks.venue, ...mocks.events} as Record<string, ReturnType<typeof vi.fn>>;

    expect(calls[asked]).toHaveBeenCalledOnce();
    expect(calls[quiet]).not.toHaveBeenCalled();
});

test('a venue that opens every day has a schedule before its events are known, but nothing is settled yet', () => {
    mocks.events.data = undefined;
    const {result} = renderHook(() => useReservationMode());

    expect(result.current).toMatchObject({canOpenSchedule: true, isResolved: false, activeEvent: null, hasDayToDay: true});
});
