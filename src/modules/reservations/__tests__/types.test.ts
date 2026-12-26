import {describe, expect, test} from 'vitest';

import type {GuestProfile, Reservation} from '@/types/firestore';
import {formatDateMedium} from '@utils/date-utils';
import {buildReservationDisplayData, reservationStatusStyle} from '@modules/reservations/types';

function createMockReservation(overrides: Partial<Reservation> = {}): Reservation {
    return {
        id: 'res-001',
        organizationId: 'org-1',
        venueId: 'venue-1',
        eventId: 'event-1',
        guestId: 'guest-1',
        tableId: 'table-abc123',
        status: 'confirmed',
        guestsCount: 4,
        deposit: 0,
        depositCurrency: 'GBP',
        notes: '',
        date: '2026-06-15',
        time: '19:30',
        tag: null,
        createdAt: '2026-06-15T20:30:00.000Z',
        updatedAt: '2026-06-15T20:30:00.000Z',
        createdBy: 'user-1',
        reservedBy: '',
        ...overrides,
    };
}

function createGuestProfile(overrides: Partial<GuestProfile> = {}): GuestProfile {
    return {
        id: 'guest-1',
        organizationId: 'org-1',
        firstName: 'John',
        lastName: 'Doe',
        phoneNumber: '+447700900000',
        email: 'john@example.com',
        notes: '',
        tags: [],
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        ...overrides,
    };
}

describe('buildReservationDisplayData', () => {
    test('returns correct guest name from lookup', () => {
        const reservation = createMockReservation({guestId: 'guest-1'});
        const guest = createGuestProfile({firstName: 'Jane', lastName: 'Smith'});
        const guestLookup = new Map<string, GuestProfile>([['guest-1', guest]]);
        const userLookup = new Map<string, string>([['user-1', 'Alice']]);

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.guestName).toBe('Jane Smith');
    });

    test('derives guestPhone from the canonical phoneNumber field', () => {
        const reservation = createMockReservation({guestId: 'guest-1'});
        const guest = createGuestProfile({phoneNumber: '+447700900000'});
        const guestLookup = new Map<string, GuestProfile>([['guest-1', guest]]);

        const result = buildReservationDisplayData(reservation, guestLookup, new Map());

        expect(result.guestPhone).toBe('+447700900000');
    });

    test('derives an em dash when the guest phone number is null', () => {
        const reservation = createMockReservation({guestId: 'guest-1'});
        const guest = createGuestProfile({phoneNumber: null});
        const guestLookup = new Map<string, GuestProfile>([['guest-1', guest]]);

        const result = buildReservationDisplayData(reservation, guestLookup, new Map());

        expect(result.guestPhone).toBe('—');
    });

    test('returns "Unknown" when guest not in lookup', () => {
        const reservation = createMockReservation({guestId: 'guest-999'});
        const guestLookup = new Map<string, GuestProfile>();
        const userLookup = new Map<string, string>();

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.guestName).toBe('Unknown');
    });

    test('uses reservation.time directly', () => {
        const reservation = createMockReservation({time: '21:00'});
        const guestLookup = new Map<string, GuestProfile>();
        const userLookup = new Map<string, string>();

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.time).toBe('21:00');
    });

    test('falls back to "—" when reservation.time is empty string', () => {
        const reservation = createMockReservation({time: ''});
        const guestLookup = new Map<string, GuestProfile>();
        const userLookup = new Map<string, string>();

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.time).toBe('—');
    });

    test('returns reservation tag when set', () => {
        const reservation = createMockReservation({tag: 'VIP'});
        const guestLookup = new Map<string, GuestProfile>();
        const userLookup = new Map<string, string>();

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.tag).toBe('VIP');
    });

    test('returns null tag when reservation has no tag', () => {
        const reservation = createMockReservation({tag: null});
        const guestLookup = new Map<string, GuestProfile>();
        const userLookup = new Map<string, string>();

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.tag).toBeNull();
    });

    test('credits the selected Reserved by user instead of the account that entered the booking', () => {
        const reservation = createMockReservation({createdBy: 'user-1', reservedBy: 'user-2'});
        const users = new Map([['user-1', 'Alice Johnson'], ['user-2', 'Sam Smith']]);

        expect(buildReservationDisplayData(reservation, new Map(), users).creatorName).toBe('Sam Smith');
    });

    test('returns creatorName from userLookup for bookings without Reserved by', () => {
        const reservation = createMockReservation({createdBy: 'user-1'});
        const guestLookup = new Map<string, GuestProfile>();
        const userLookup = new Map<string, string>([['user-1', 'Alice Johnson']]);

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.creatorName).toBe('Alice Johnson');
    });

    test('returns "—" when createdBy is empty string', () => {
        const reservation = createMockReservation({createdBy: ''});
        const guestLookup = new Map<string, GuestProfile>();
        const userLookup = new Map<string, string>();

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.creatorName).toBe('—');
    });

    test('returns "—" when createdBy user not in userLookup', () => {
        const reservation = createMockReservation({createdBy: 'unknown-user'});
        const guestLookup = new Map<string, GuestProfile>();
        const userLookup = new Map<string, string>([['user-1', 'Alice']]);

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.creatorName).toBe('—');
    });

    test('returns "—" tableLabel when tableId is null', () => {
        const reservation = createMockReservation({tableId: null});
        const guestLookup = new Map<string, GuestProfile>();
        const userLookup = new Map<string, string>();

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.tableLabel).toBe('—');
    });

    test('handles empty guest tags', () => {
        const reservation = createMockReservation({notes: ''});
        const guest = createGuestProfile({tags: []});
        const guestLookup = new Map<string, GuestProfile>([['guest-1', guest]]);
        const userLookup = new Map<string, string>();

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.guestTags).toEqual([]);
    });

    test('formats ISO date-only reservation date via shared formatter', () => {
        const reservation = createMockReservation({date: '2026-06-18'});
        const guestLookup = new Map<string, GuestProfile>();
        const userLookup = new Map<string, string>();

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.date).toBe(formatDateMedium('2026-06-18'));
        expect(result.date).toBe('Jun 18, 2026');
    });

    test('returns "—" when reservation date is empty string', () => {
        const reservation = createMockReservation({date: ''});
        const guestLookup = new Map<string, GuestProfile>();
        const userLookup = new Map<string, string>();

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.date).toBe('—');
    });

    test('passes through unparseable reservation date unchanged', () => {
        const reservation = createMockReservation({date: 'not-a-date'});
        const guestLookup = new Map<string, GuestProfile>();
        const userLookup = new Map<string, string>();

        const result = buildReservationDisplayData(reservation, guestLookup, userLookup);

        expect(result.date).toBe('not-a-date');
    });
});

describe('reservationStatusStyle', () => {
    test.each(['service', 'event'] as const)('calls a waiting %s booking Waiting, as the list does', (bookingType) => {
        expect(reservationStatusStyle('waiting', bookingType)).toEqual(reservationStatusStyle('waiting'));
        expect(reservationStatusStyle('waiting', bookingType).label).toBe('Waiting');
    });

    test.each(['pending', 'confirmed', 'arrived'])('calls a %s restaurant booking Reserved', (status) => {
        expect(reservationStatusStyle(status, 'service').label).toBe('Reserved');
    });
});
