import {describe, expect, it} from 'vitest';

import {bookingInterval, bookingsConflict} from '@/services/reservation-availability';
import type {Reservation, ServiceReservation} from '@/types/firestore';

const venue = {timeZone: 'UTC'};
const service: ServiceReservation = {
    id: 'b', organizationId: 'o', venueId: 'v', bookingType: 'service', guestId: 'g', tableId: 't',
    status: 'confirmed', guestsCount: 2, deposit: 0, depositCurrency: '', notes: '', tag: null,
    reservedBy: 'u', createdBy: 'u', createdAt: '', updatedAt: '', serviceDate: '2026-06-10',
    startsAt: '2026-06-10T18:00:00Z', endsAt: null,
};
const booking: Reservation = {...service, bookingType: 'event', eventId: 'e', date: '2026-06-10', time: '21:00'};
const party = {startDate: '2026-06-10T21:00:00', endDate: '2026-06-11T03:00:00', status: 'confirmed' as const};

const dinner = (startsAt: string, endsAt: string | null = null) => bookingInterval({...service, startsAt, endsAt}, venue)!;

describe('table availability', () => {
    it('gives a restaurant table back after two hours, or at the end somebody entered', () => {
        const atSix = dinner('2026-06-10T18:00:00Z');

        expect(bookingsConflict(atSix, dinner('2026-06-10T19:59:00Z'))).toBe(true);
        expect(bookingsConflict(atSix, dinner('2026-06-10T20:00:00Z'))).toBe(false);
        expect(bookingsConflict(dinner('2026-06-10T18:00:00Z', '2026-06-10T21:00:00Z'), dinner('2026-06-10T20:00:00Z'))).toBe(true);
    });

    it('holds no table for a booking that is over or has none, and rejects an end before the start', () => {
        expect(bookingInterval({...service, tableId: null}, venue)).toBeNull();
        expect(bookingInterval({...service, status: 'cancelled'}, venue)).toBeNull();
        expect(() => bookingInterval({...service, endsAt: service.startsAt}, venue)).toThrow();
    });

    it('refuses the same table for a dinner that would still run when the event starts', () => {
        const atTheParty = bookingInterval(booking, venue, party)!;

        expect(bookingsConflict(dinner('2026-06-10T18:00:00Z'), atTheParty)).toBe(false);
        expect(bookingsConflict(dinner('2026-06-10T19:30:00Z'), atTheParty)).toBe(true);
        // The table stays with the event all night, not only at the arrival time.
        expect(bookingsConflict(atTheParty, dinner('2026-06-11T02:00:00Z'))).toBe(true);
        expect(bookingsConflict(atTheParty, dinner('2026-06-11T03:00:00Z'))).toBe(false);
    });

    it('holds nothing for the restaurant once the event is cancelled, completed or deleted', () => {
        for (const event of [{...party, status: 'cancelled' as const}, {...party, status: 'completed' as const}, null]) {
            expect(bookingsConflict(bookingInterval(booking, venue, event)!, dinner('2026-06-10T21:00:00Z'))).toBe(false);
        }
    });

    it('allows one booking per table and event, and separates events by their times', () => {
        const atTheParty = bookingInterval(booking, venue, party)!;
        const nextDay = bookingInterval({...booking, eventId: 'next'}, venue, {...party, startDate: '2026-06-11T21:00:00', endDate: '2026-06-12T03:00:00'})!;
        const sameNight = bookingInterval({...booking, eventId: 'other'}, venue, party)!;

        expect(bookingsConflict(atTheParty, {...atTheParty, start: null, end: null})).toBe(true);
        expect(bookingsConflict(atTheParty, nextDay)).toBe(false);
        expect(bookingsConflict(atTheParty, sameNight)).toBe(true);
    });

    it('tells very old event bookings without an event apart by date', () => {
        const old = bookingInterval({...booking, eventId: ''}, venue)!;

        expect(bookingsConflict(old, {...old})).toBe(true);
        expect(bookingsConflict(old, {...old, eventDate: '2026-06-11'})).toBe(false);
    });
});
