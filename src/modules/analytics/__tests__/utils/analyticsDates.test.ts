import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {createDayFinder, resolveAnalyticsDateRange} from '@modules/analytics/utils/analyticsDates';
import type {AnalyticsFilters} from '@modules/analytics/types';

function filters(overrides: Partial<AnalyticsFilters> = {}): AnalyticsFilters {
    return {
        venueId: 'venue-1',
        preset: 'thisWeek',
        eventId: 'all',
        customStart: '',
        customEnd: '',
        ...overrides,
    };
}

describe('analyticsDates', () => {
    beforeEach(() => {
        vi.stubEnv('TZ', 'UTC');
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    test('a booking counts on the day it had in the venue, whatever the zone of the device', () => {
        const dayOf = createDayFinder({start: '2026-11-20', end: '2026-11-22', dayCount: 3, timeZone: 'Asia/Tokyo'});

        expect(dayOf('2026-11-19T14:59:59.999Z')).toBe(-1);
        expect(dayOf('2026-11-19T15:00:00.000Z')).toBe(0);
        expect(dayOf('2026-11-21T14:59:59.999Z')).toBe(1);
        expect(dayOf('2026-11-22T14:59:59.999Z')).toBe(2);
        expect(dayOf('2026-11-22T15:00:00.000Z')).toBe(-1);
        expect(dayOf('not-a-date')).toBe(-1);
    });

    test.each([
        ['23 hours', '2026-03-29', '2026-03-28T23:00:00.000Z', '2026-03-29T21:59:59.999Z'],
        ['25 hours', '2026-10-25', '2026-10-24T22:00:00.000Z', '2026-10-25T22:59:59.999Z'],
    ])('a day of %s is still one day', (_, start, first, last) => {
        const dayOf = createDayFinder({start, end: start, dayCount: 1, timeZone: 'Europe/Paris'});

        expect([first, last].map(dayOf)).toEqual([0, 0]);
        expect([Date.parse(first) - 1, Date.parse(last) + 1].map((time) => dayOf(new Date(time).toISOString()))).toEqual([-1, -1]);
    });

    test('today is the day in the venue', () => {
        const now = new Date('2026-11-30T22:00:00Z');

        expect(resolveAnalyticsDateRange(filters({preset: 'thisMonth'}), now)).toMatchObject({start: '2026-11-01', end: '2026-11-30'});
        expect(resolveAnalyticsDateRange(filters({preset: 'thisMonth'}), now, 'Asia/Tokyo')).toMatchObject({start: '2026-12-01', end: '2026-12-01'});
    });

    test('given this week, when the range is resolved, then it runs from Monday to today', () => {
        // GIVEN a Saturday in the 48th ISO week
        // WHEN the preset is resolved
        const range = resolveAnalyticsDateRange(filters({preset: 'thisWeek'}), new Date('2026-11-21T12:00:00Z'));

        // THEN the week starts on Monday and ends today
        expect(range).toEqual({start: '2026-11-16', end: '2026-11-21', dayCount: 6});
    });

    test('given last week, when the range is resolved, then it uses the full previous ISO week', () => {
        // GIVEN a Saturday in the 48th ISO week
        // WHEN last week is resolved
        const range = resolveAnalyticsDateRange(filters({preset: 'lastWeek'}), new Date('2026-11-21T12:00:00Z'));

        // THEN the previous Monday–Sunday week is returned
        expect(range).toEqual({start: '2026-11-09', end: '2026-11-15', dayCount: 7});
    });

    test('given this month, when the range is resolved, then it starts on the first and ends today', () => {
        // GIVEN a mid-month date
        // WHEN this month is resolved
        const range = resolveAnalyticsDateRange(filters({preset: 'thisMonth'}), new Date('2026-11-21T12:00:00Z'));

        // THEN the first-of-month-to-today range is returned
        expect(range).toEqual({start: '2026-11-01', end: '2026-11-21', dayCount: 21});
    });

    test('given last month, when the range is resolved, then it uses the entire previous month', () => {
        // GIVEN a date in November
        // WHEN last month is resolved
        const range = resolveAnalyticsDateRange(filters({preset: 'lastMonth'}), new Date('2026-11-21T12:00:00Z'));

        // THEN the previous month is returned, including its last day
        expect(range).toEqual({start: '2026-10-01', end: '2026-10-31', dayCount: 31});
    });

    test('given a valid custom range, when resolved, then it is returned inclusively', () => {
        // GIVEN valid custom dates
        // WHEN the range is resolved
        const range = resolveAnalyticsDateRange(
            filters({preset: 'custom', customStart: '2026-11-10', customEnd: '2026-11-12'}),
            new Date('2026-11-21T12:00:00Z')
        );

        // THEN both endpoints are included
        expect(range).toEqual({start: '2026-11-10', end: '2026-11-12', dayCount: 3});
    });

    test.each([
        ['missing start', {customStart: '', customEnd: '2026-11-12'}],
        ['malformed end', {customStart: '2026-11-10', customEnd: '11/12/2026'}],
        ['impossible date', {customStart: '2026-02-30', customEnd: '2026-03-02'}],
        ['year that is still being typed', {customStart: '0202-11-10', customEnd: '2026-11-12'}],
        ['reversed range', {customStart: '2026-11-12', customEnd: '2026-11-10'}],
    ])('given an invalid custom range (%s), when resolved, then null is returned', (_label, custom) => {
        // GIVEN an incomplete or invalid custom range
        // WHEN it is resolved
        const range = resolveAnalyticsDateRange(
            filters({preset: 'custom', ...custom}),
            new Date('2026-11-21T12:00:00Z')
        );

        // THEN no range is produced
        expect(range).toBeNull();
    });
});
