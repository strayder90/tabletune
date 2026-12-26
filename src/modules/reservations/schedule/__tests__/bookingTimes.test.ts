import {describe, expect, test} from 'vitest';

import {fitStayAtTable, getClosingTime, moveServiceBooking} from '@modules/reservations/schedule/utils/bookingTimes';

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

describe('a booking that is moved to another time', () => {
    test('keeps its length up to closing time', () => {
        expect(moveServiceBooking(booking, '2026-06-10', '20:00', venue)).toMatchObject({startsAt: at('20:00'), endsAt: at('22:00')});
        expect(moveServiceBooking(booking, '2026-06-10', '22:00', venue)).toMatchObject({startsAt: at('22:00'), endsAt: at('23:00')});
    });

    test('cannot start once the venue is closed', () => {
        expect(() => moveServiceBooking(booking, '2026-06-10', '23:00', venue)).toThrow('The venue closes at 23:00.');
    });
});
