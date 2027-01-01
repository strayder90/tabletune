import {describe, expect, test} from 'vitest';

import {dayFromToday} from '@/testing/savedBookings';
import type {Reservation} from '@/types/firestore';
import {toReservationFormValues, toScheduledGuestFormValues} from '@modules/floorEditor/utils/reservationForm';

type Scheduled = Parameters<typeof toScheduledGuestFormValues>[0];

const day = dayFromToday(1);
const booking = {id: 'r', guestId: 'g', guestsCount: 3, status: 'waiting', bookingType: 'service', serviceDate: day, startsAt: `${day}T18:30:00.000Z`} as Scheduled;
const ana = {id: 'g', firstName: 'Ana', lastName: 'Kos', phoneNumber: '+38640111222', email: 'ana@example.com'} as Parameters<typeof toScheduledGuestFormValues>[2];

describe('the form for a guest who is already booked', () => {
    test('has the time at the venue and the guest', () => {
        expect(toScheduledGuestFormValues(booking, 'Europe/Ljubljana', ana)).toMatchObject({
            firstName: 'Ana', lastName: 'Kos', phoneNumber: '+38640111222', guestsCount: 3, time: expect.stringMatching(/^(19|20):30$/),
        });
    });

    test('can be saved although the profile of the guest is missing', () => {
        expect(toScheduledGuestFormValues(booking, 'UTC')).toMatchObject({firstName: 'Guest', lastName: 'Guest'});
    });

    test.each([['waiting', 'reserved'], ['confirmed', 'reserved'], ['checked_in', 'occupied'], ['arrived', 'occupied']] as const)(
        'a booking that is %s makes the table %s', (status, expected) => {
            expect(toScheduledGuestFormValues({...booking, status}, 'UTC', ana).status).toBe(expected);
        });

    test('shows empty fields for what an old booking never had', () => {
        const old = {id: 'r', guestId: 'g', guestsCount: 2, status: 'cancelled'} as Reservation;

        expect(toReservationFormValues(old, null)).toEqual({firstName: '', lastName: '', phoneNumber: '', email: '', date: '', time: '',
            guestsCount: 2, notes: '', status: 'free', tag: '', reservedBy: '', eventId: ''});
    });
});
