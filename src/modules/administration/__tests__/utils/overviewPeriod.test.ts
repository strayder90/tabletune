import dayjs from 'dayjs';
import {describe, expect, test} from 'vitest';

import {findPeriodError, makePeriod, parsePeriod, toPeriodSearch} from '@modules/administration/utils/overviewPeriod';

/** An afternoon on the clock of this device. */
const NOW = new Date(2026, 2, 31, 15, 20);
const midnight = (year: number, month: number, day: number) => new Date(year, month - 1, day).getTime();
const parse = (search: string) => parsePeriod(new URLSearchParams(search), NOW);

describe('makePeriod', () => {
    test.each([
        ['7d', midnight(2026, 3, 25), midnight(2026, 3, 18), '7 days'],
        ['30d', midnight(2026, 3, 2), midnight(2026, 1, 31), '30 days'],
        ['90d', midnight(2026, 1, 1), midnight(2025, 10, 3), '90 days'],
        ['12m', midnight(2025, 4, 1), midnight(2024, 4, 1), '12 months'],
    ] as const)('%s ends tonight, and the period before it is as long and touches it', (key, start, previousStart, length) => {
        expect(makePeriod(key, NOW)).toMatchObject({start, previousStart, end: midnight(2026, 4, 1), lastDay: '2026-03-31', length});
    });

    test('stays the same all day, and moves on at midnight', () => {
        const morning = makePeriod('30d', new Date(2026, 2, 31, 0, 0, 1));

        expect(makePeriod('30d', new Date(2026, 2, 31, 23, 59, 59))).toEqual(morning);
        expect(makePeriod('30d', new Date(2026, 3, 1, 0, 0, 1)).start).toBe(midnight(2026, 3, 3));
    });

    test('a year that ends the day before a leap day leaves no day out', () => {
        expect(makePeriod('12m', new Date(2028, 1, 28, 9))).toMatchObject({firstDay: '2027-02-28', lastDay: '2028-02-28'});
    });
});

describe('parsePeriod', () => {
    test.each(['', '?period=', '?period=5y', '?period=custom', '?period=custom&from=2026-03-20&to=2026-03-10', '?period=custom&from=2026-03-20&to=2026-04-02', '?period=custom&from=2026-02-30&to=2026-03-10'])(
        '"%s" makes no sense, so it is the usual 30 days', (search) => {
            expect(parse(search)).toEqual(makePeriod('30d', NOW));
        }
    );

    test('takes the last chosen day as a whole, and compares with as many days before', () => {
        expect(parse('?period=custom&from=2026-03-01&to=2026-03-10')).toMatchObject({
            key: 'custom', label: 'Mar 1 – Mar 10, 2026', length: '10 days', start: midnight(2026, 3, 1), end: midnight(2026, 3, 11), previousStart: midnight(2026, 2, 19),
        });
    });

    test('names the year where it changes, and a single day once', () => {
        expect(parse('?period=custom&from=2025-12-30&to=2026-01-02').label).toBe('Dec 30, 2025 – Jan 2, 2026');
        expect(parse('?period=custom&from=2026-03-10&to=2026-03-10')).toMatchObject({label: 'Mar 10, 2026', length: '1 day'});
    });

    test.each(['', '?period=7d', '?period=90d', '?period=12m', '?period=custom&from=2026-01-05&to=2026-02-04'])('"%s" survives being written back to the address', (search) => {
        expect(toPeriodSearch(parse(search))).toBe(search);
    });
});

describe('findPeriodError', () => {
    const today = dayjs(NOW).format('YYYY-MM-DD');

    test.each([
        ['', today, 'Enter both days'],
        ['2026-03-10', '', 'Enter both days'],
        ['2026-02-30', today, 'Enter both days'],
        ['2026-03-10', '2026-03-09', 'The first day is after the last day'],
        ['0202-03-10', today, 'The first day is too long ago'],
        ['2026-03-10', '2026-04-01', 'The last day is in the future'],
        [today, today, null],
    ])('%s to %s: %s', (from, to, message) => {
        expect(findPeriodError(from, to, NOW)).toBe(message);
    });
});
