import {describe, expect, test} from 'vitest';

import {openEveryDay} from '@/testing/eventTimes';
import type {Event, Reservation, ServiceReservation} from '@/types/firestore';
import {
    describeDayToDayHold, describeEventHours, describeService, findEventHoursProblem, getBookingArrival, getEventPhase, getEventWindow, getServicePhase, getTableRelease,
    hasOpenedSince, isEventOnWorkDay, selectCancelledEvent, selectCurrentEvent, selectTableEvent, getEventNight, getEventStartDate, sortByArrival, suggestEventEndTime,
} from '@/utils/operations';

const venue = {dayToDayBusiness: true, timeZone: 'UTC', serviceHours: openEveryDay('08:00', '16:00')};
const party = {startDate: '2026-06-10T21:00:00', endDate: '2026-06-11T03:00:00'};
const at = (instant: string) => Date.parse(`${instant}:00Z`);

describe('a new event at a venue with working hours', () => {
    const closed = {...venue, serviceHours: {...venue.serviceHours, closed: true}};
    const evening = {...venue, serviceHours: openEveryDay('10:00', '00:00')};
    const club = {...venue, serviceHours: openEveryDay('18:00', '02:00')};

    test('is suggested to last until the venue closes that day', () => {
        expect(suggestEventEndTime('2026-06-10', venue)).toBe('16:00');
        expect(suggestEventEndTime('2026-06-10', {...venue, timeZone: 'America/New_York'})).toBe('16:00');
        expect(suggestEventEndTime('2026-06-10', club)).toBe('02:00');
        expect(suggestEventEndTime('2026-06-10', closed)).toBe('');
        expect(suggestEventEndTime('2026-06-10', {...venue, dayToDayBusiness: false})).toBe('06:00');
    });

    test.each([
        ['the evening until closing at midnight', evening, '20:00', '00:00', null],
        ['the whole opening time', evening, '10:00', '00:00', null],
        ['after midnight while still open', club, '01:00', '02:00', null],
        ['a start before opening', evening, '09:59', '23:00', {field: 'startTime', message: 'The venue opens at 10:00.'}],
        ['an end after closing', evening, '20:00', '00:30', {field: 'endTime', message: 'The venue closes at 00:00.'}],
        ['a start at closing', club, '02:00', '04:00', {field: 'startTime', message: 'The venue closes at 02:00.'}],
        ['any time on a closed day', closed, '12:00', '13:00', {field: 'startDate', message: 'The venue is closed on this day.'}],
        ['any time without working hours', {...evening, dayToDayBusiness: false}, '03:00', '09:00', null],
    ])('takes place while the venue is open: %s', (_, hours, startTime, endTime, problem) => {
        expect(findEventHoursProblem({night: '2026-06-10', startTime, endTime}, hours)).toEqual(problem);
    });

    test('says when that is', () => {
        expect(describeEventHours('2026-06-10', club)).toBe('Open from 18:00 to 02:00.');
        expect(describeEventHours('2026-06-10', closed)).toBe('The venue is closed on this day.');
        expect(describeEventHours('2026-06-10', {...club, dayToDayBusiness: false})).toBeNull();
    });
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

    test('counts as tonight when it is called off', () => {
        const event = {id: 'late', status: 'cancelled', ...startOf('2026-06-11T01:00:00', '2026-06-11T06:00:00')} as Event;

        expect(selectCancelledEvent([event], late, at('2026-06-10T20:00'))?.id).toBe('late');
    });
});

describe('how long a booking keeps its table', () => {
    const lunch = (extra: Partial<ServiceReservation>) => ({bookingType: 'service', serviceDate: '2026-06-10',
        startsAt: '2026-06-10T12:00:00Z', endsAt: null, status: 'confirmed', ...extra}) as ServiceReservation;
    const guest = (time: string, status: Reservation['status'] = 'confirmed') => ({eventId: 'e', date: '2026-06-10', time, status}) as Reservation;

    test('without a check-in one hour from its time, or from when it was written down, but never past its end', () => {
        expect(getTableRelease(lunch({}), venue)).toBe(at('2026-06-10T13:00'));
        expect(getTableRelease(lunch({endsAt: '2026-06-10T16:00:00Z'}), venue)).toBe(at('2026-06-10T13:00'));
        expect(getTableRelease(lunch({endsAt: '2026-06-10T12:30:00Z'}), venue)).toBe(at('2026-06-10T12:30'));
        expect(getTableRelease(lunch({createdAt: '2026-06-09T09:00:00Z'}), venue)).toBe(at('2026-06-10T13:00'));
        expect(getTableRelease(lunch({createdAt: '2026-06-10T12:40:00Z'}), venue)).toBe(at('2026-06-10T13:40'));
    });

    test('with a check-in until the venue opens the next day', () => {
        expect(getTableRelease(lunch({status: 'checked_in'}), venue)).toBe(at('2026-06-11T08:00'));
        expect(getTableRelease(lunch({status: 'arrived'}), venue)).toBe(at('2026-06-11T08:00'));
        expect(getTableRelease(lunch({status: 'checked_in'}), {...venue, serviceHours: {...venue.serviceHours, thursday: []}})).toBe(at('2026-06-11T06:00'));
    });

    test('at an event until the venue closes, whether the guests came or not', () => {
        const evening = {...venue, serviceHours: openEveryDay('10:00', '00:00')};
        const early = {startDate: '2026-06-10T20:00:00', endDate: '2026-06-10T22:00:00'};

        expect(getTableRelease(guest('20:30'), evening, early)).toBe(at('2026-06-11T00:00'));
        expect(getTableRelease(guest('20:30', 'checked_in'), evening, early)).toBe(at('2026-06-11T00:00'));
        // An event that runs longer than the working hours keeps its tables to its own end.
        expect(getTableRelease(guest('22:30'), venue, party)).toBe(at('2026-06-11T03:00'));
    });

    test.each([
        ['20:30', '2026-06-10T20:30'],
        ['22:30', '2026-06-10T22:30'],
        // One in the morning belongs to the same night, although it is written down with the date of the event.
        ['00:30', '2026-06-11T00:30'],
        ['12:00', '2026-06-10T21:00'],
    ])('and at an event from the arrival of its guests at %s', (time, arrival) => {
        expect(getBookingArrival(guest(time), venue, party)).toBe(at(arrival));
    });

    test('or from its start when the event was moved to another day after the booking', () => {
        const moved = {startDate: '2026-07-20T21:00:00', endDate: '2026-07-21T03:00:00'};

        expect(getBookingArrival(guest('22:30'), venue, moved)).toBe(at('2026-07-20T21:00'));
    });
});

test('guests who come at the same time stand in the order they booked, and a booking without a time goes last', () => {
    const booking = (id: string, startsAt: string, createdAt: string) => ({id, startsAt, createdAt, bookingType: 'service'}) as ServiceReservation;
    const sorted = sortByArrival([
        booking('no time', '', '2026-06-01T08:00:00Z'),
        booking('booked second', '2026-06-10T19:00:00Z', '2026-06-02T08:00:00Z'),
        booking('booked first', '2026-06-10T19:00:00Z', '2026-06-01T08:00:00Z'),
        booking('earlier', '2026-06-10T18:00:00Z', '2026-06-03T08:00:00Z'),
    ], venue);

    expect(sorted.map(({id}) => id)).toEqual(['earlier', 'booked first', 'booked second', 'no time']);
});

describe('the end of an event', () => {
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

describe('an event of the working day', () => {
    const club = {...venue, serviceHours: openEveryDay('18:00', '04:00')};
    const afterMidnight = {startDate: '2026-06-11T00:30:00', endDate: '2026-06-11T03:00:00'};

    test.each([
        ['later the same day', party, venue, '2026-06-10T12:00', true],
        ['the day before', party, venue, '2026-06-09T22:00', false],
        ['in the early hours, while the evening before still goes on', party, club, '2026-06-10T02:00', false],
        ['in the early hours, once the evening before is over', party, club, '2026-06-10T04:30', true],
        ['still running the next morning', {...party, endDate: '2026-06-11T10:00:00'}, venue, '2026-06-11T09:00', true],
        ['over', party, venue, '2026-06-11T12:00', false],
        ['after midnight, seen from the evening before', afterMidnight, venue, '2026-06-10T20:00', true],
        ['after midnight, seen just before it starts', afterMidnight, venue, '2026-06-11T00:10', true],
    ])('%s', (_, event, hours, now, expected) => {
        expect(isEventOnWorkDay(event, hours, at(now))).toBe(expected);
    });
});

describe('the event whose guests have the tables', () => {
    const evening = {...venue, serviceHours: openEveryDay('10:00', '00:00')};
    const event = (id: string, startDate: string, endDate: string) => ({id, startDate, endDate, status: 'confirmed'}) as Event;
    const early = event('early', '2026-06-10T18:00:00', '2026-06-10T20:00:00');
    const late = event('late', '2026-06-10T22:00:00', '2026-06-11T00:00:00');
    const tomorrow = event('tomorrow', '2026-06-11T18:00:00', '2026-06-11T20:00:00');
    const found = (events: Event[], now: string) => selectTableEvent(events, evening, at(now))?.id ?? null;

    test('stays the one that has ended until the venue closes', () => {
        expect(found([early, tomorrow], '2026-06-10T19:00')).toBe('early');
        expect(found([early, tomorrow], '2026-06-10T23:59')).toBe('early');
        expect(found([early, tomorrow], '2026-06-11T00:00')).toBe('tomorrow');
    });

    test('is the later one when two have ended, whatever their order', () => {
        const noon = {...early, id: 'noon', startDate: '2026-06-10T11:00:00', endDate: '2026-06-10T13:00:00'} as Event;

        expect(found([noon, early], '2026-06-10T21:00')).toBe('early');
        expect(found([early, noon], '2026-06-10T21:00')).toBe('early');
    });

    test('is the next one of the same evening once the first is over', () => {
        expect(found([early, late], '2026-06-10T21:00')).toBe('late');
    });
});

test('switches from the day to day to the event in the same minute', () => {
    const until2015 = {...venue, serviceHours: openEveryDay('08:00', '20:15')};
    const event = {id: 'party', status: 'confirmed', startDate: '2026-06-10T20:15:00', endDate: '2026-06-11T08:00:00'} as Event;
    const state = (now: number) => [getServicePhase(until2015, now), selectCurrentEvent([event], until2015, now).isLive];

    expect(state(at('2026-06-10T20:15') - 1)).toEqual(['open', false]);
    expect(state(at('2026-06-10T20:15'))).toEqual(['over', true]);
});

describe('a venue whose saved hours cannot be read', () => {
    const broken = {...venue, serviceHours: openEveryDay('late', 'later')};

    test('still runs its events by their own times and refuses none of them', () => {
        expect(getEventWindow(party, broken)).toEqual({start: at('2026-06-10T21:00'), end: at('2026-06-11T03:00')});
        expect(getEventPhase(party, broken, at('2026-06-10T22:00'))).toBe('live');
        expect(findEventHoursProblem({night: '2026-06-10', startTime: '21:00', endTime: '03:00'} as never, broken)).toBeNull();
    });

    test('is not reported as closed, and says nothing about its hours', () => {
        expect(getServicePhase(broken, at('2026-06-10T12:00'))).toBe('open');
        expect(describeService(broken, at('2026-06-10T12:00'))).toBe('');
        expect(hasOpenedSince(party, broken, at('2026-06-11T12:00'))).toBe(false);
    });
});

describe('dates and times that are still being typed or were stored wrongly', () => {
    test('an event without a usable date keeps the evening it names and is never live', () => {
        expect(getEventStartDate('2026-06', '01:00', venue)).toBe('2026-06');
        expect(getEventNight({startDate: 'not-a-date 01:00', endDate: ''}, venue)).toBe('not-a-date');
        expect(getEventPhase({startDate: undefined as unknown as string, endDate: ''}, venue, at('2026-06-10T12:00'))).toBe('past');
    });
});

test('says whether guests from day to day are at the table, or when they are expected', () => {
    const booking = {startsAt: '2026-06-10T18:30:00Z'};

    expect(describeDayToDayHold('7', {...booking, status: 'checked_in'}, venue)).toContain('Table 7 is occupied');
    expect(describeDayToDayHold('7', {...booking, status: 'confirmed'}, {...venue, timeZone: 'Europe/Paris'})).toContain('for 20:30');
});

describe('data that is damaged or not finished', () => {
    const broken = {startDate: 'soon', endDate: 'later'};
    const nowhere = {...venue, timeZone: 'Nowhere/Land'};
    const booking = (changes: object) => ({date: '2026-06-10', time: '21:00', status: 'confirmed', ...changes}) as Reservation;

    test('an event without an opening in the day after it ends at six in the morning', () => {
        const weekend = {...venue, serviceHours: {...openEveryDay('08:00', '16:00'), wednesday: [], thursday: []}};

        expect(getEventWindow({...party, endDate: '2026-06-10T23:59:00'}, weekend)!.end).toBe(at('2026-06-11T06:00'));
    });

    test('guests keep their table while nobody can tell when they have to leave', () => {
        expect(getTableRelease(booking({}), venue, null)).toBe(Infinity);
        expect(getTableRelease(booking({}), venue, broken)).toBe(Infinity);
        expect(getTableRelease({bookingType: 'service', serviceDate: 'someday', startsAt: '2026-06-10T12:00:00Z', endsAt: null, status: 'checked_in', createdAt: ''} as unknown as ServiceReservation, venue))
            .toBe(Infinity);
    });

    test('a booking whose time cannot be read counts from the start of its event, and goes last without one', () => {
        expect(getBookingArrival(booking({time: 'late'}), venue, party)).toBe(at('2026-06-10T21:00'));
        expect(getBookingArrival(booking({time: 'late'}), venue)).toBe(Infinity);
    });

    test('an event that cannot be read was not followed by a new working day', () => {
        expect(hasOpenedSince(broken, venue, at('2026-06-11T09:00'))).toBe(false);
        expect(hasOpenedSince(party, nowhere, at('2026-06-11T09:00'))).toBe(true);
    });

    test('a day without working hours reads as closed', () => {
        const wednesdayOff = {...venue, serviceHours: {...openEveryDay('08:00', '16:00'), wednesday: []}};

        expect(describeService(wednesdayOff, at('2026-06-10T12:00'))).toBe('Closed');
    });
});
