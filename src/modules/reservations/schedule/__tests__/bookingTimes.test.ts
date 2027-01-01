import {describe, expect, test} from 'vitest';

import {defaultBookingStart, fitStayAtTable, getClosingTime, moveServiceBooking, toStartInput, validBookingTimes} from '@modules/reservations/schedule/utils/bookingTimes';

// Without hours of its own a venue is open from 08:00 to 23:00.
const venue = {timeZone: 'UTC'};
const at = (time: string) => `2026-06-10T${time}:00.000Z`;
const booking = {serviceDate: '2026-06-10', startsAt: at('19:00'), endsAt: at('21:00'), status: 'confirmed' as const};

describe('guests who are seated late', () => {
    const closes = getClosingTime(venue, '2026-06-10');

    test('stay until closing time at the latest, which is not taken for other guests', () => {
        expect(fitStayAtTable(booking, [], Date.parse(at('22:15')), closes)).toEqual({changes: {startsAt: at('22:15'), endsAt: at('23:00')}, until: null});
    });

    test('leave before closing time when others need the table', () => {
        const next = {start: Date.parse(at('22:30')), end: Date.parse(at('23:00'))};

        expect(fitStayAtTable(booking, [next], Date.parse(at('22:15')), closes)).toEqual({
            changes: {startsAt: at('22:15'), endsAt: at('22:30')}, until: next.start,
        });
    });
});

test.each([
    ['names the next guests of the day, although the stay ends before they come', '2026-06-10T22:00:00.000Z', true],
    ['says nothing about the guests of the next day', '2026-06-11T12:00:00.000Z', false],
])('a table for guests who are on time %s', (_, startsAt, isNamed) => {
    const next = {start: Date.parse(startsAt), end: Date.parse(startsAt) + 3_600_000};

    expect(fitStayAtTable(booking, [next], Date.parse(at('18:00')), getClosingTime(venue, '2026-06-10')))
        .toEqual({changes: {}, until: isNamed ? next.start : null});
});

describe('a booking that is moved to another time', () => {
    test('keeps its length up to closing time', () => {
        expect(moveServiceBooking(booking, '2026-06-10', '20:00', venue)).toMatchObject({startsAt: at('20:00'), endsAt: at('22:00')});
        expect(moveServiceBooking(booking, '2026-06-10', '22:00', venue)).toMatchObject({startsAt: at('22:00'), endsAt: at('23:00')});
    });

    test('cannot start once the venue is closed', () => {
        expect(() => moveServiceBooking(booking, '2026-06-10', '23:00', venue)).toThrow('The venue closes at 23:00.');
    });
});

describe('a booking whose day or start did not change', () => {
    test('keeps its exact times', () => {
        expect(moveServiceBooking(booking, '2026-06-10', '19:00', venue)).toEqual({});
    });
});

test('a booking without an end stays open when it moves', () => {
    expect(moveServiceBooking({...booking, endsAt: null}, '2026-06-11', '20:00', venue)).toEqual({
        serviceDate: '2026-06-11', startsAt: '2026-06-11T20:00:00.000Z', endsAt: null,
    });
});

describe('a venue that is closed on that day', () => {
    const closed = {timeZone: 'UTC', serviceHours: {monday: [], tuesday: [], wednesday: [], thursday: [], friday: [], saturday: [], sunday: []}};

    test('has no closing time, so a stay is never cut', () => {
        expect(getClosingTime(closed, '2026-06-10')).toBeNull();
        expect(moveServiceBooking(booking, '2026-06-10', '23:30', closed)).toMatchObject({startsAt: at('23:30'), endsAt: '2026-06-11T01:30:00.000Z'});
        expect(fitStayAtTable(booking, [], Date.parse(at('22:15')), null)).toEqual({changes: {startsAt: at('22:15'), endsAt: '2026-06-11T00:15:00.000Z'}, until: null});
    });

    test('takes an early hour for the same day, and suggests no time', () => {
        expect(toStartInput('2026-06-10', '01:00', null)).toBe('2026-06-10T01:00');
        expect(defaultBookingStart(null, '2026-06-10', 'UTC', Date.parse(at('12:00')))).toBeNull();
    });
});

test('guests who are seated after closing time keep the length of their stay', () => {
    expect(fitStayAtTable(booking, [], Date.parse(at('23:30')), getClosingTime(venue, '2026-06-10'))).toEqual({
        changes: {startsAt: at('23:30'), endsAt: '2026-06-11T01:30:00.000Z'}, until: null,
    });
});

test.each([
    ['on its work date', '2026-06-10T22:00', '2026-06-10T23:00', true],
    ['after midnight of its work date', '2026-06-11T01:00', '2026-06-11T02:00', true],
    ['two days later', '2026-06-12T01:00', '2026-06-12T02:00', false],
    ['the day before', '2026-06-09T22:00', '2026-06-09T23:00', false],
    ['without an end', '2026-06-10T22:00', '', true],
    ['with an end before the start', '2026-06-10T22:00', '2026-06-10T21:00', false],
    ['at a time that does not exist', '2026-06-10T99:00', '', false],
])('the times of a booking %s are checked (%s – %s, allowed: %s)', (_, start, end, isValid) => {
    expect(validBookingTimes('2026-06-10', start, end, 'UTC', {start: null, end: null})).toBe(isValid);
});
