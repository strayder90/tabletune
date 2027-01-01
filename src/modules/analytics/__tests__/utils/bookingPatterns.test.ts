import {describe, expect, test} from 'vitest';

import {buildBookingPatterns} from '@modules/analytics/utils/bookingPatterns';
import type {ReportBooking} from '@/types/firestore';

const booking = (date: string, time: string, tag: ReportBooking['tag'] = null): ReportBooking => ({
    id: `${date}-${time}`, eventId: 'gala', guestId: 'g', reservedBy: 'olga', createdAt: '', updatedAt: '', date, time, tag,
});
const busy = (data: {label: string; count: number}[]) => data.filter(({count}) => count > 0).map(({label, count}) => `${label} ${count}`);

describe('what guests are booked for', () => {
    test('one night stays together in the hours, and every hour of the day is there', () => {
        const {byHour} = buildBookingPatterns([
            booking('2026-11-20', '23:45'), booking('2026-11-20', '00:30'), booking('2026-11-20', '23:00'), booking('2026-11-20', '06:00'), booking('2026-11-20', '05:59'),
        ]);

        expect(byHour).toHaveLength(24);
        expect(busy(byHour)).toEqual(['06:00 1', '23:00 2', '00:00 1', '05:00 1']);
    });

    test('a week runs from Monday to Sunday, on the day in the calendar of the venue', () => {
        // 2026-11-16 is a Monday. Older bookings hold a whole instant, of which only the day counts.
        const {byWeekday} = buildBookingPatterns([
            booking('2026-11-16', '20:00'), booking('2026-11-20T00:00:00.000Z', '20:00'), booking('2026-11-20', '01:00'), booking('2026-11-22', '20:00'),
        ]);

        expect(byWeekday.map(({label}) => label)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
        expect(busy(byWeekday)).toEqual(['Mon 1', 'Fri 2', 'Sun 1']);
    });

    test('only the walk-in tag makes a walk-in, every other booking was planned', () => {
        expect(buildBookingPatterns([
            booking('2026-11-20', '20:00', 'Walk-in'), booking('2026-11-20', '20:00', 'VIP'), booking('2026-11-20', '20:00'),
        ]).bookingTypes).toMatchObject([{key: 'planned', count: 2, share: 66.7}, {key: 'walkIn', count: 1, share: 33.3}]);
    });

    test('an old booking without a usable day or time counts as planned, and under no hour or day', () => {
        const {date: _date, time: _time, tag: _tag, ...old} = booking('', '');
        const patterns = buildBookingPatterns([old as ReportBooking, booking('soon', 'late'), booking('2026-11-20', '25:00')]);

        expect(busy(patterns.byHour)).toEqual([]);
        expect(busy(patterns.byWeekday)).toEqual(['Fri 1']);
        expect(patterns.bookingTypes[0]).toMatchObject({count: 3, share: 100});
    });

    test('no bookings are no walk-ins and no division by zero', () => {
        expect(buildBookingPatterns([]).bookingTypes.map(({count, share}) => [count, share])).toEqual([[0, 0], [0, 0]]);
    });
});
