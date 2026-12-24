import {describe, expect, test} from 'vitest';

import {openEveryDay} from '@/testing/eventTimes';
import type {Event, Reservation, ServiceReservation} from '@/types/firestore';
import {
    describeService, getEventPhase, getEventWindow, getServicePhase, getTableRelease, hasOpenedSince, selectCancelledEvent, selectCurrentEvent,
    getEventNight, getEventStartDate, suggestEventEndTime, suggestEventStartTime,
} from '@/utils/operations';

const venue = {dayToDayBusiness: true, timeZone: 'UTC', serviceHours: openEveryDay('08:00', '16:00')};
const party = {startDate: '2026-06-10T21:00:00', endDate: '2026-06-11T03:00:00'};
const at = (instant: string) => Date.parse(`${instant}:00Z`);

test('a new event starts when the venue closes that day, or in the evening when nothing closes', () => {
    expect(suggestEventStartTime('2026-06-10', venue)).toBe('16:00');
    expect(suggestEventStartTime('2026-06-10', {...venue, timeZone: 'America/New_York'})).toBe('16:00');
    expect(suggestEventStartTime('2026-06-10', {...venue, serviceHours: openEveryDay('18:00', '02:00')})).toBe('02:00');
    expect(suggestEventStartTime('2026-06-10', {...venue, serviceHours: openEveryDay('08:00', '07:00')})).toBe('20:00');
    expect(suggestEventStartTime('2026-06-10', {...venue, serviceHours: {...venue.serviceHours, closed: true}})).toBe('20:00');
    expect(suggestEventStartTime('2026-06-10', {...venue, dayToDayBusiness: false})).toBe('20:00');
});

describe('an event that starts after midnight', () => {
    const late = {...venue, serviceHours: openEveryDay('08:00', '01:00')};
    const startOf = (startDate: string, endDate: string = '') => ({startDate, endDate});

    test.each([
        ['01:00', '2026-06-11'],
        ['05:59', '2026-06-11'],
        ['06:00', '2026-06-10'],
        ['23:30', '2026-06-10'],
    ])('at %s on the evening of June 10 it is on %s by the calendar, and back', (time, date) => {
        expect(getEventStartDate('2026-06-10', time, late)).toBe(date);
        expect(getEventNight(startOf(`${date}T${time}:00`), late)).toBe('2026-06-10');
    });

    test('belongs to the morning once the venue has opened', () => {
        const early = {...venue, serviceHours: openEveryDay('04:00', '16:00')};

        expect(getEventStartDate('2026-06-10', '04:30', early)).toBe('2026-06-10');
        expect(getEventStartDate('2026-06-10', '03:30', early)).toBe('2026-06-11');
    });

    test('keeps its calendar date without a day-to-day business, and when it was saved without a real start', () => {
        expect(getEventStartDate('2026-06-10', '01:00', {...late, dayToDayBusiness: false})).toBe('2026-06-10');
        expect(getEventNight(startOf('2026-06-10T00:00:00', '2026-06-10T23:59:00'), late)).toBe('2026-06-10');
    });

    test('runs until the venue opens after that night', () => {
        const sleepsIn = {...late, serviceHours: {...late.serviceHours, thursday: [{opens: '10:00', closes: '23:00'}]}};

        expect(suggestEventEndTime('2026-06-10', '01:00', sleepsIn)).toBe('10:00');
    });

    test('counts as tonight when it is called off', () => {
        const event = {id: 'late', status: 'cancelled', ...startOf('2026-06-11T01:00:00', '2026-06-11T06:00:00')} as Event;

        expect(selectCancelledEvent([event], late, at('2026-06-10T20:00'))?.id).toBe('late');
    });
});

describe('how long a booking keeps its table', () => {
    const lunch = (extra: Partial<ServiceReservation>) => ({bookingType: 'service', serviceDate: '2026-06-10',
        startsAt: '2026-06-10T12:00:00Z', endsAt: null, status: 'confirmed', ...extra}) as ServiceReservation;
    const guest = (time: string, status: Reservation['status'] = 'confirmed') => ({eventId: 'e', date: '2026-06-10', time, status}) as Reservation;

    test('without a check-in two hours at most, however long it was planned', () => {
        expect(getTableRelease(lunch({}), venue)).toBe(at('2026-06-10T14:00'));
        expect(getTableRelease(lunch({endsAt: '2026-06-10T16:00:00Z'}), venue)).toBe(at('2026-06-10T14:00'));
        expect(getTableRelease(lunch({endsAt: '2026-06-10T13:00:00Z'}), venue)).toBe(at('2026-06-10T13:00'));
    });

    test('with a check-in until the venue opens the next day', () => {
        expect(getTableRelease(lunch({status: 'checked_in'}), venue)).toBe(at('2026-06-11T08:00'));
        expect(getTableRelease(lunch({status: 'arrived'}), venue)).toBe(at('2026-06-11T08:00'));
        expect(getTableRelease(lunch({status: 'checked_in'}), {...venue, serviceHours: {...venue.serviceHours, thursday: []}})).toBe(at('2026-06-11T06:00'));
    });

    test('at an event until two hours after the arrival time, or to the end with a check-in', () => {
        expect(getTableRelease(guest('19:00'), venue, party)).toBe(at('2026-06-10T23:00'));
        expect(getTableRelease(guest('22:30'), venue, party)).toBe(at('2026-06-11T00:30'));
        // One in the morning belongs to the same night, although it is written down with the date of the event.
        expect(getTableRelease(guest('00:30'), venue, party)).toBe(at('2026-06-11T02:30'));
        expect(getTableRelease(guest('21:00', 'checked_in'), venue, party)).toBe(at('2026-06-11T03:00'));
    });
});

describe('the end of an event', () => {
    test('is suggested when the venue opens again, in the venue own time', () => {
        expect(suggestEventEndTime('2026-06-10', '21:00', venue)).toBe('08:00');
        expect(suggestEventEndTime('2026-06-10', '05:00', venue)).toBe('08:00');
        expect(suggestEventEndTime('2026-06-10', '21:00', {...venue, timeZone: 'America/New_York'})).toBe('08:00');
    });

    test('is six in the morning for a venue without a day-to-day business or closed the next day', () => {
        expect(suggestEventEndTime('2026-06-10', '21:00', {...venue, dayToDayBusiness: false})).toBe('06:00');
        expect(suggestEventEndTime('2026-06-10', '21:00', {...venue, serviceHours: {...venue.serviceHours, closed: true}})).toBe('06:00');
    });

    test('replaces the 23:59 every older event was saved with, and an end left behind by a move', () => {
        const end = (event: {startDate: string; endDate: string}) => new Date(getEventWindow(event, venue)!.end).toISOString();

        expect(end(party)).toBe('2026-06-11T03:00:00.000Z');
        expect(end({...party, endDate: '2026-06-10T23:59:00'})).toBe('2026-06-11T08:00:00.000Z');
        expect(end({...party, endDate: '2026-06-01T23:59:00'})).toBe('2026-06-11T08:00:00.000Z');
    });
});

test.each([
    ['2026-06-10T20:59', 'upcoming'],
    ['2026-06-10T21:00', 'live'],
    ['2026-06-11T02:59', 'live'],
    ['2026-06-11T03:00', 'past'],
])('at %s the event is %s', (now, phase) => {
    expect(getEventPhase(party, venue, at(now))).toBe(phase);
});

test.each([
    ['2026-06-10T07:59', 'before', 'Opens 08:00'],
    ['2026-06-10T08:00', 'open', 'Open until 16:00'],
    ['2026-06-10T16:00', 'over', 'Closed'],
])('at %s the working day is %s', (now, phase, text) => {
    expect(getServicePhase(venue, at(now))).toBe(phase);
    expect(describeService(venue, at(now))).toBe(text);
});

test('an event that ends in the hour summer time skips still runs', () => {
    const vienna = {...venue, timeZone: 'Europe/Vienna'};
    const spring = {startDate: '2027-03-27T21:00:00', endDate: '2027-03-28T02:30:00'};

    expect(getEventPhase(spring, vienna, at('2027-03-28T00:30'))).toBe('live');
    expect(getEventPhase(spring, vienna, at('2027-03-28T01:30'))).toBe('past');
});

test('a very old event with an unreadable date is over', () => {
    expect(getEventPhase({startDate: '24/08/2025', endDate: ''}, venue, at('2026-06-10T12:00'))).toBe('past');
});

test('working hours past midnight keep the day open until they end', () => {
    const late = {...venue, serviceHours: openEveryDay('18:00', '02:00')};

    expect(getServicePhase(late, at('2026-06-11T01:00'))).toBe('open');
    expect(getServicePhase(late, at('2026-06-11T02:00'))).toBe('before');
});

test.each([
    ['before it opens the next morning', '08:00', '23:00', '2026-06-11T07:59', false],
    ['from the moment it opens the next morning', '08:00', '23:00', '2026-06-11T08:00', true],
    ['when the event began during working hours', '08:00', '23:00', '2026-06-10T22:00', false],
    ['after midnight of the same working day', '08:00', '02:00', '2026-06-11T01:00', false],
    ['at midnight in a venue that never closes', '00:00', '00:00', '2026-06-11T01:00', false],
])('tells whether the venue opened since the event began: %s', (_when, opens, closes, now, expected) => {
    const breakfast = {...party, endDate: '2026-06-11T10:00:00'};

    expect(hasOpenedSince(breakfast, {...venue, serviceHours: openEveryDay(opens, closes)}, at(now))).toBe(expected);
});

describe('the current event', () => {
    const event = (id: string, startDate: string, endDate: string, status = 'confirmed') => ({id, startDate, endDate, status}) as Event;
    const tonight = event('tonight', party.startDate, party.endDate);
    const tomorrow = event('tomorrow', '2026-06-11T21:00:00', '2026-06-12T03:00:00');
    const current = (events: Event[], now: string) => {
        const {event: found, isLive} = selectCurrentEvent(events, venue, at(now));

        return [found?.id ?? null, isLive];
    };

    test('is the next one until it starts, then the running one, then the one after', () => {
        const events = [tomorrow, tonight];

        expect(current(events, '2026-06-10T12:00')).toEqual(['tonight', false]);
        expect(current(events, '2026-06-10T23:00')).toEqual(['tonight', true]);
        expect(current(events, '2026-06-11T04:00')).toEqual(['tomorrow', false]);
        expect(current(events, '2026-06-13T12:00')).toEqual([null, false]);
    });

    test.each(['draft', 'cancelled', 'completed'])('is never a %s event', (status) => {
        expect(current([{...tonight, status: status as Event['status']}, tomorrow], '2026-06-10T22:00')).toEqual(['tomorrow', false]);
    });

    test('counts as called off tonight only, and not when another event takes its place', () => {
        const cancelled = {...tonight, status: 'cancelled' as const};
        const calledOff = (events: Event[], now: string) => selectCancelledEvent(events, venue, at(now))?.id ?? null;

        expect(calledOff([cancelled, tomorrow], '2026-06-09T12:00')).toBeNull();
        expect(calledOff([cancelled, tomorrow], '2026-06-10T12:00')).toBe('tonight');
        expect(calledOff([cancelled], '2026-06-11T02:00')).toBe('tonight');
        expect(calledOff([cancelled], '2026-06-11T04:00')).toBeNull();
        expect(calledOff([cancelled, {...tonight, id: 'other'}], '2026-06-10T12:00')).toBeNull();
        expect(calledOff([tonight], '2026-06-10T12:00')).toBeNull();
    });
});

test('switches from the day to day to the event in the same minute', () => {
    const until2015 = {...venue, serviceHours: openEveryDay('08:00', '20:15')};
    const event = {id: 'party', status: 'confirmed', startDate: '2026-06-10T20:15:00', endDate: '2026-06-11T08:00:00'} as Event;
    const state = (now: number) => [getServicePhase(until2015, now), selectCurrentEvent([event], until2015, now).isLive];

    expect(state(at('2026-06-10T20:15') - 1)).toEqual(['open', false]);
    expect(state(at('2026-06-10T20:15'))).toEqual(['over', true]);
});
