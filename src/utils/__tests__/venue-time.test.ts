import {describe, expect, test} from 'vitest';

import type {Venue} from '@/types/firestore';
import {addLocalDays, defaultServiceHours, getServiceDayWindow, getServicePeriods, getVenueOperatingStatus, getVenueServiceDate, getStartOfDay, getVenueTimeGap, getVenueToday, instantToVenueParts, resolveVenueTimeZone, splitIntoMonths, venueLocalToInstant} from '@/utils/venue-time';

const venue: Venue = {
    id: 'v', organizationId: 'o', name: 'Restaurant', type: 'restaurant', address: '', ownerId: 'u',
    active: true, timeZone: 'Europe/Paris', createdAt: '', updatedAt: '',
    serviceHours: {monday: [], tuesday: [], wednesday: [{opens: '18:00', closes: '02:00'}],
        thursday: [], friday: [], saturday: [], sunday: []},
};

describe('venue time', () => {
    test('a day begins at one o\'clock where the clocks go forward at midnight', () => {
        expect(getStartOfDay('2026-04-24', 'Africa/Cairo')).toBe('2026-04-23T22:00:00.000Z');
        expect(getStartOfDay('2026-04-25', 'Africa/Cairo')).toBe('2026-04-24T21:00:00.000Z');
    });

    test('a period in months leaves no day out and has none twice', () => {
        expect(splitIntoMonths({start: '2027-12-30', end: '2028-03-01'})).toEqual([
            {start: '2027-12-30', end: '2027-12-31'}, {start: '2028-01-01', end: '2028-01-31'},
            {start: '2028-02-01', end: '2028-02-29'}, {start: '2028-03-01', end: '2028-03-01'},
        ]);
        expect(splitIntoMonths({start: '2028-02-03', end: '2028-02-29'})).toEqual([{start: '2028-02-03', end: '2028-02-29'}]);
    });

    test('uses 08:00–23:00 every day when hours are missing and preserves custom closures', () => {
        const hours = defaultServiceHours();
        expect(Object.values(hours)).toHaveLength(7);
        for (const periods of Object.values(hours)) expect(periods).toEqual([{opens: '08:00', closes: '23:00'}]);
        const legacy = {...venue, serviceHours: undefined};
        expect(getServiceDayWindow(legacy, '2026-06-10')).toEqual({
            start: '2026-06-10T06:00:00.000Z', end: '2026-06-10T21:00:00.000Z',
        });
        expect(getVenueOperatingStatus(legacy, '2026-06-10T12:00:00Z')).toBe('open');
        expect(getServicePeriods({...legacy, serviceHours: {...hours, wednesday: []}}, '2026-06-10')).toEqual([]);
        hours.monday[0]!.opens = '09:00';
        expect(hours.tuesday[0]!.opens).toBe('08:00');
    });

    test('uses the device zone for missing or invalid timezone values', () => {
        expect(resolveVenueTimeZone('Europe/Paris')).toEqual({timeZone: 'Europe/Paris', isFallback: false});
        expect(resolveVenueTimeZone('invalid-zone').isFallback).toBe(true);
        expect(resolveVenueTimeZone().timeZone).toBeTruthy();
    });
    test('converts wall times and calendar dates in the venue zone', () => {
        expect(venueLocalToInstant('2026-06-10', '18:00', 'Europe/Paris')).toBe('2026-06-10T16:00:00.000Z');
        expect(instantToVenueParts('2026-06-10T16:00:00Z', 'Europe/Paris')).toEqual({date: '2026-06-10', time: '18:00'});
        expect(getVenueToday('America/New_York', new Date('2026-06-10T01:00:00Z'))).toBe('2026-06-09');
        expect(addLocalDays('2024-02-28', 2)).toBe('2024-03-01');
        expect(() => addLocalDays('2026-02-30', 1)).toThrow();
        expect(() => venueLocalToInstant('2026-06-10', '25:00', 'UTC')).toThrow();
    });

    test('rejects nonexistent and ambiguous daylight-saving times by default', () => {
        expect(() => venueLocalToInstant('2026-03-29', '02:30', 'Europe/Paris')).toThrow();
        expect(() => venueLocalToInstant('2026-10-25', '02:30', 'Europe/Paris')).toThrow();
        expect(venueLocalToInstant('2026-10-25', '02:30', 'Europe/Paris', 'earlier')).toBe('2026-10-25T00:30:00.000Z');
        expect(venueLocalToInstant('2026-10-25', '02:30', 'Europe/Paris', 'later')).toBe('2026-10-25T01:30:00.000Z');
    });

    test('supports overnight hours, overrides and operating status', () => {
        expect(getVenueServiceDate(venue, new Date('2026-06-10T23:45:00Z'))).toBe('2026-06-10');
        expect(getVenueServiceDate(venue, new Date('2026-06-11T03:00:00Z'))).toBe('2026-06-11');
        expect(getServiceDayWindow(venue, '2026-06-10')).toEqual({
            start: '2026-06-10T16:00:00.000Z', end: '2026-06-11T00:00:00.000Z',
        });
        expect(getVenueOperatingStatus(venue, '2026-06-10T23:45:00Z')).toBe('closing_soon');
        expect(getVenueOperatingStatus(venue, '2026-06-10T20:00:00Z')).toBe('open');
        expect(getVenueOperatingStatus(venue, '2026-06-11T03:00:00Z')).toBe('closed');
        expect(getVenueOperatingStatus({...venue, timeZone: undefined}, new Date())).toBe('unknown');
        expect(getServicePeriods({...venue, serviceHours: {...venue.serviceHours!, dateOverrides: {'2026-06-10': []}}}, '2026-06-10')).toEqual([]);
        expect(getServicePeriods({...venue, serviceHours: {...venue.serviceHours!, closed: true}}, '2026-06-10')).toEqual([]);
    });
});

describe('venue clock against the device clock', () => {
    const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const now = Date.parse('2026-06-10T19:20:00Z');

    test('is silent when both show the same time or the venue has no timezone of its own', () => {
        expect(getVenueTimeGap(device, now)).toBeNull();
        expect(getVenueTimeGap(undefined, now)).toBeNull();
    });

    test('gives both times when the venue is in another zone', () => {
        const zone = device === 'Asia/Tokyo' ? 'America/New_York' : 'Asia/Tokyo';
        const gap = getVenueTimeGap(zone, now);

        expect(gap).toEqual({
            timeZone: zone,
            venueTime: instantToVenueParts(new Date(now).toISOString(), zone).time,
            deviceTime: instantToVenueParts(new Date(now).toISOString(), device).time,
        });
    });
});

describe('a day with lunch and dinner', () => {
    const twice: Venue = {...venue, timeZone: 'UTC', serviceHours: {...venue.serviceHours!, wednesday: [{opens: '18:00', closes: '23:00'}, {opens: '11:00', closes: '15:00'}]}};

    test('runs from the first opening to the last closing, in whatever order the hours were entered', () => {
        expect(getServicePeriods(twice, '2026-06-10').map(({start}) => start)).toEqual(['2026-06-10T11:00:00.000Z', '2026-06-10T18:00:00.000Z']);
        expect(getServiceDayWindow(twice, '2026-06-10')).toEqual({start: '2026-06-10T11:00:00.000Z', end: '2026-06-10T23:00:00.000Z'});
    });

    test('is closed between the two', () => {
        expect(['12:00', '14:45', '16:00', '19:00'].map((time) => getVenueOperatingStatus(twice, `2026-06-10T${time}:00Z`)))
            .toEqual(['open', 'closing_soon', 'closed', 'open']);
    });
});

describe('a venue whose state cannot be told', () => {
    const noon = '2026-06-10T12:00:00Z';
    const unreadable: Venue = {...venue, serviceHours: {...venue.serviceHours!, tuesday: [{opens: 'late', closes: 'later'}], wednesday: []}};

    test('switched off or marked closed is closed, whatever its hours say', () => {
        expect(getVenueOperatingStatus({...venue, active: false}, noon)).toBe('closed');
        expect(getVenueOperatingStatus({...venue, serviceHours: {...venue.serviceHours!, closed: true}}, noon)).toBe('closed');
    });

    test('is unknown, never open, without a time zone, a usable moment or readable hours', () => {
        expect(getVenueOperatingStatus({...venue, timeZone: undefined}, noon)).toBe('unknown');
        expect(getVenueOperatingStatus(venue, 'soon')).toBe('unknown');
        expect(getVenueOperatingStatus(unreadable, noon)).toBe('unknown');
    });

    test('works on the calendar date when last night cannot be read, and needs a time zone for that', () => {
        expect(getVenueServiceDate(unreadable, new Date(noon))).toBe('2026-06-10');
        expect(() => getVenueServiceDate({...venue, timeZone: undefined}, new Date(noon))).toThrow(RangeError);
    });
});

test('refuses a moment or a number of days that makes no sense, instead of showing a wrong date', () => {
    expect(() => instantToVenueParts('soon', 'UTC')).toThrow(RangeError);
    expect(() => addLocalDays('2026-06-10', 0.5)).toThrow(RangeError);
});
