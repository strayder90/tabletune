import {describe, expect, test} from 'vitest';

import type {GuestProfile, Reservation, ServiceReservation} from '@/types/firestore';
import {getGuestOverview} from '@modules/reservations/schedule/utils/guestOverview';

const shared = {
    organizationId: 'o', venueId: 'v', guestId: 'g', deposit: 0, depositCurrency: '', notes: '', tag: null,
    reservedBy: 'u', createdBy: 'u', createdAt: '', updatedAt: '',
};
const service = (id: string, time: string, guestsCount: number, more: Partial<ServiceReservation> = {}): ServiceReservation => ({
    ...shared, id, bookingType: 'service', serviceDate: '2026-06-10', startsAt: `2026-06-10T${time}:00Z`, guestsCount,
    tableId: 't', status: 'confirmed', ...more,
});
const event = (id: string, more: Partial<Reservation>): Reservation => ({
    ...shared, id, eventId: 'e', date: '2026-06-10', time: '20:00', guestsCount: 2, tableId: 't', status: 'confirmed', ...more,
});
const guests: GuestProfile[] = [{
    id: 'g', organizationId: 'o', firstName: 'Ada', lastName: 'Lee', phoneNumber: null, email: '', notes: '', tags: [], createdAt: '', updatedAt: '',
}];
const at = (time: string) => Date.parse(`2026-06-10T${time}:00Z`);

describe('getGuestOverview', () => {
    test('splits the guests by arrival and leaves out cancelled reservations', () => {
        const overview = getGuestOverview([
            service('a', '10:00', 4, {status: 'checked_in'}),
            service('b', '11:00', 2, {status: 'waiting', tableId: null}),
            service('c', '12:00', 9, {status: 'cancelled'}),
        ], guests, 'UTC', at('10:30'));

        expect(overview).toMatchObject({total: 6, checkedIn: 4, expected: 2, waitList: 0, withoutTable: 2, average: 3});
    });

    test('keeps the wait list of an event apart from the guests still to come', () => {
        const overview = getGuestOverview([event('a', {}), event('b', {status: 'waiting', tableId: null})], guests, 'UTC', 0);

        expect(overview).toMatchObject({total: 4, expected: 2, waitList: 2, withoutTable: 0, hours: [{label: '20:00', guests: 2}]});
    });

    test('groups arrivals by the hour on the clock of the venue', () => {
        const overview = getGuestOverview([service('a', '10:15', 2), service('b', '10:29', 3), service('c', '12:30', 4)], guests, 'Asia/Kolkata', 0);

        expect(overview.hours).toEqual([
            {label: '15:00', guests: 5}, {label: '18:00', guests: 4},
        ]);
        expect(overview.busiest).toEqual({label: '15:00', guests: 5});
    });

    test('names the next party that has not checked in', () => {
        const day = [service('late', '10:00', 2), service('seated', '12:00', 2, {status: 'checked_in'}), service('next', '13:00', 5)];

        expect(getGuestOverview(day, guests, 'UTC', at('11:00')).next?.id).toBe('next');
        expect(getGuestOverview(day, guests, 'UTC', at('14:00')).next).toBeUndefined();
    });

    test('handles a day without reservations', () => {
        expect(getGuestOverview([], [], 'UTC', 0)).toMatchObject({total: 0, average: 0, hours: [], busiest: undefined, largest: undefined});
    });

    test('counts the tags, the most common one first, without those of cancelled reservations', () => {
        const overview = getGuestOverview([
            service('a', '10:00', 2, {tag: 'Birthday'}), service('b', '11:00', 2, {tag: 'VIP'}), service('c', '12:00', 2, {tag: 'VIP'}),
            service('d', '13:00', 2, {tag: 'Birthday', status: 'cancelled'}), service('e', '14:00', 2),
        ], guests, 'UTC', 0);

        expect(overview.tags).toEqual([{tag: 'VIP', count: 2}, {tag: 'Birthday', count: 1}]);
    });
});
