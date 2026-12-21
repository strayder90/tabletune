import {describe, expect, it} from 'vitest';

import {bookingInterval, bookingsConflict, type TableBookingInterval} from '@/services/reservation-availability';
import type {Reservation, ServiceReservation} from '@/types/firestore';

const service: ServiceReservation = {
    id: 'b', organizationId: 'o', venueId: 'v', bookingType: 'service', guestId: 'g', tableId: 't',
    status: 'confirmed', guestsCount: 2, deposit: 0, depositCurrency: '', notes: '', tag: null,
    reservedBy: 'u', createdBy: 'u', createdAt: '', updatedAt: '', serviceDate: '2026-06-10',
    startsAt: '2026-06-10T09:00:00Z', endsAt: '2026-06-10T10:00:00Z',
};
const event: Reservation = {...service, bookingType: 'event', eventId: 'e', date: '2026-06-10', time: '12:00'};

describe('table availability', () => {
    it('blocks every booking on the same service date regardless of arrival or end time', () => {
        const interval = bookingInterval(service, {timeZone: 'UTC'})!;
        expect(bookingsConflict(interval, {...interval, start: interval.end! - 1})).toBe(true);
        expect(bookingsConflict(interval, {...interval, start: interval.end!, end: interval.end! + 60_000})).toBe(true);
        expect(bookingsConflict(interval, {...interval, serviceDate: '2026-06-11'})).toBe(false);
        expect(bookingsConflict({...interval, serviceDate: '2026-06-11'}, {...interval, status: 'checked_in'})).toBe(false);
        expect(bookingsConflict(interval, {...interval, status: 'checked_in'})).toBe(true);
        expect(bookingInterval({...service, endsAt: null}, {})).toMatchObject({end: null, serviceDate: '2026-06-10'});
        expect(bookingInterval({...service, tableId: null}, {})).toBeNull();
        expect(bookingInterval({...service, status: 'cancelled'}, {})).toBeNull();
        expect(() => bookingInterval({...service, endsAt: service.startsAt}, {})).toThrow();
    });

    it('isolates event and restaurant bookings while blocking the same event', () => {
        const legacy = bookingInterval(event, {timeZone: 'UTC'})!;
        expect(legacy).toMatchObject({kind: 'event', start: Date.parse('2026-06-10T00:00:00Z'), end: Date.parse('2026-06-11T00:00:00Z')});
        expect(bookingsConflict(legacy, bookingInterval(service, {timeZone: 'UTC'})!)).toBe(false);
        expect(bookingsConflict(legacy, {...legacy, eventId: 'other'})).toBe(false);
        expect(bookingsConflict(legacy, {...legacy, eventDate: '2026-06-11'})).toBe(true);
        expect(bookingsConflict(legacy, {...legacy, eventId: 'other', eventDate: '2026-06-11'})).toBe(false);
        const unknown: TableBookingInterval = {...legacy, start: null, end: null};
        expect(bookingsConflict(unknown, legacy)).toBe(true);
        expect(bookingInterval(event, {})!.start!).toBeLessThan(legacy.start!);
        expect(bookingInterval({...event, date: 'invalid'}, {})!.start).toBeNull();
    });
});
