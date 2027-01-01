import {describe, expect, test} from 'vitest';

import {
    bookingInterval, bookingsConflict, getFreeUntil, getNextFreeTime, getTakenTimes, isTableTaken, requestedInterval, withoutUnclaimedTable, keepsTable
} from '@/services/reservation-availability';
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
    test('gives a restaurant table back after two hours, or at the end somebody entered', () => {
        const atSix = dinner('2026-06-10T18:00:00Z');

        expect(bookingsConflict(atSix, dinner('2026-06-10T19:59:00Z'))).toBe(true);
        expect(bookingsConflict(atSix, dinner('2026-06-10T20:00:00Z'))).toBe(false);
        expect(bookingsConflict(dinner('2026-06-10T18:00:00Z', '2026-06-10T21:00:00Z'), dinner('2026-06-10T20:00:00Z'))).toBe(true);
    });

    test('holds no table for a booking that is over or has none, and rejects an end before the start', () => {
        expect(bookingInterval({...service, tableId: null}, venue)).toBeNull();
        expect(bookingInterval({...service, status: 'cancelled'}, venue)).toBeNull();
        expect(() => bookingInterval({...service, endsAt: service.startsAt}, venue)).toThrow();
    });

    test('refuses the same table for a dinner that would still run when the event starts', () => {
        const atTheParty = bookingInterval(booking, venue, party)!;

        expect(bookingsConflict(dinner('2026-06-10T18:00:00Z'), atTheParty)).toBe(false);
        expect(bookingsConflict(dinner('2026-06-10T19:30:00Z'), atTheParty)).toBe(true);
        // The table stays with the event all night, not only at the arrival time.
        expect(bookingsConflict(atTheParty, dinner('2026-06-11T02:00:00Z'))).toBe(true);
        expect(bookingsConflict(atTheParty, dinner('2026-06-11T03:00:00Z'))).toBe(false);
    });

    test('holds nothing for the restaurant once the event is cancelled, completed or deleted', () => {
        for (const event of [{...party, status: 'cancelled' as const}, {...party, status: 'completed' as const}, null]) {
            expect(bookingsConflict(bookingInterval(booking, venue, event)!, dinner('2026-06-10T21:00:00Z'))).toBe(false);
        }
    });

    test('allows one booking per table and event, and separates events by their times', () => {
        const atTheParty = bookingInterval(booking, venue, party)!;
        const nextDay = bookingInterval({...booking, eventId: 'next'}, venue, {...party, startDate: '2026-06-11T21:00:00', endDate: '2026-06-12T03:00:00'})!;
        const sameNight = bookingInterval({...booking, eventId: 'other'}, venue, party)!;

        expect(bookingsConflict(atTheParty, {...atTheParty, start: null, end: null})).toBe(true);
        expect(bookingsConflict(atTheParty, nextDay)).toBe(false);
        expect(bookingsConflict(atTheParty, sameNight)).toBe(true);
    });

    test('tells very old event bookings without an event apart by date', () => {
        const old = bookingInterval({...booking, eventId: ''}, venue)!;

        expect(bookingsConflict(old, {...old})).toBe(true);
        expect(bookingsConflict(old, {...old, eventDate: '2026-06-11'})).toBe(false);
    });
});

describe('a table that somebody else already has', () => {
    const at = (time: string) => Date.parse(`${time}:00Z`);
    const tonight = bookingInterval({...booking, id: 'new'}, venue, party)!;
    const seated = {...service, status: 'checked_in' as const, startsAt: '2026-06-10T12:00:00Z'};

    test('stays with guests who still sit there when the event has begun, until somebody frees it', () => {
        expect(isTableTaken(seated, tonight, venue, at('2026-06-10T15:00'))).toBe(false);
        expect(isTableTaken(seated, tonight, venue, at('2026-06-10T23:30'))).toBe(true);
        expect(isTableTaken({...seated, status: 'completed'}, tonight, venue, at('2026-06-10T23:30'))).toBe(false);
    });

    test('can be booked for dinner while lunch guests still sit there, but not for right now', () => {
        const now = at('2026-06-10T15:00');

        expect(isTableTaken(seated, dinner('2026-06-10T15:00:00Z'), venue, now)).toBe(true);
        expect(isTableTaken(seated, dinner('2026-06-10T16:00:00Z'), venue, now)).toBe(false);
        // Also while their own time is not over yet.
        expect(isTableTaken(seated, dinner('2026-06-10T13:30:00Z'), venue, at('2026-06-10T12:30'))).toBe(true);
        expect(isTableTaken(seated, dinner('2026-06-10T14:00:00Z'), venue, at('2026-06-10T12:30'))).toBe(false);
    });

    test('is shared by the day and the event as long as the guests of the event come after the others leave', () => {
        const early = bookingInterval({...booking, id: 'new', time: '19:30'}, venue, party)!;

        expect(isTableTaken(service, tonight, venue, at('2026-06-10T10:00'))).toBe(false);
        expect(isTableTaken(service, early, venue, at('2026-06-10T10:00'))).toBe(true);
        expect(isTableTaken({...booking, time: '20:30'}, dinner('2026-06-10T19:00:00Z', '2026-06-10T20:30:00Z'), venue, at('2026-06-10T19:00'), party)).toBe(false);
        expect(isTableTaken({...booking, time: '20:30'}, dinner('2026-06-10T19:00:00Z'), venue, at('2026-06-10T19:00'), party)).toBe(true);
    });

    test('is given up one hour after the time of day-to-day guests who never came, but never by the event', () => {
        const wanted = dinner('2026-06-10T18:30:00Z');

        expect(isTableTaken(service, wanted, venue, at('2026-06-10T18:59'))).toBe(true);
        expect(isTableTaken(service, wanted, venue, at('2026-06-10T19:00'))).toBe(false);
        expect(isTableTaken(booking, tonight, venue, at('2026-06-11T02:59'), party)).toBe(true);
        expect(isTableTaken(booking, tonight, venue, at('2026-06-11T03:00'), party)).toBe(false);
    });

    test('is taken when the other booking cannot be read', () => {
        expect(isTableTaken({...service, startsAt: 'soon'}, tonight, venue, at('2026-06-10T10:00'))).toBe(true);
    });

    test('is asked for from now on by guests who come after their time', () => {
        const late = requestedInterval({...seated, startsAt: '2026-06-10T18:00:00Z'}, venue, at('2026-06-10T20:30'))!;

        expect(bookingsConflict(late, dinner('2026-06-10T20:15:00Z'))).toBe(true);
    });
});

describe('a day-to-day booking whose guests do not come', () => {
    const seen = (extra: Partial<ServiceReservation>, time: string) => {
        const {tableId, status} = withoutUnclaimedTable({...service, ...extra}, Date.parse(`2026-06-10T${time}:00Z`));

        return [tableId, status];
    };

    test('is back on the waiting list without its table after an hour', () => {
        expect(seen({}, '18:59')).toEqual(['t', 'confirmed']);
        expect(seen({}, '19:00')).toEqual([null, 'waiting']);
        expect(seen({status: 'pending'}, '19:00')).toEqual([null, 'waiting']);
    });

    test('is left alone when the guests are there, have left, or belong to an event', () => {
        expect(seen({status: 'checked_in'}, '23:00')).toEqual(['t', 'checked_in']);
        expect(seen({status: 'cancelled'}, '23:00')).toEqual(['t', 'cancelled']);
        expect(withoutUnclaimedTable(booking, Date.parse('2026-06-12T00:00:00Z'))).toBe(booking);
    });
});

describe('the gaps between the bookings of a table', () => {
    const at = (time: string) => Date.parse(`2026-06-10T${time}:00Z`);
    const lunch = {...service, id: 'lunch', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T14:00:00Z'};
    const coffee = {...service, id: 'coffee', startsAt: '2026-06-10T14:00:00Z', endsAt: '2026-06-10T15:00:00Z'};
    const taken = getTakenTimes([coffee, {...booking, time: '20:30'}, lunch, {...service, id: 'broken', endsAt: '2026-06-10T17:00:00Z'}], venue, at('11:00'), party);

    test('start when the last guests in a row leave, and end when the next ones come', () => {
        expect(getNextFreeTime(taken, at('11:00'))).toBe(at('11:00'));
        expect(getFreeUntil(taken, at('11:00'))).toBe(at('12:00'));
        expect(getNextFreeTime(taken, at('12:30'))).toBe(at('15:00'));
        expect(getFreeUntil(taken, at('15:00'))).toBe(at('20:30'));
    });

    test('are over for the day once the guests of the event come', () => {
        expect(getNextFreeTime(taken, at('21:00'))).toBe(Date.parse('2026-06-11T03:00:00Z'));
        expect(getFreeUntil(taken, at('21:00'))).toBe(Infinity);
    });
});

describe('a very old booking that was saved without a status', () => {
    const {status: _status, ...withoutStatus} = service;
    const old = withoutStatus as ServiceReservation;

    test('waits like any other: it holds its table, and gives it up when the guests do not come', () => {
        const start = Date.parse(service.startsAt);

        expect(bookingInterval(old, venue)).toMatchObject({status: 'pending'});
        expect(keepsTable(old, venue, start)).toBe(true);
        expect(withoutUnclaimedTable(old, start)).toBe(old);
        expect(withoutUnclaimedTable(old, start + 24 * 3_600_000)).toMatchObject({tableId: null, status: 'waiting'});
    });
});
