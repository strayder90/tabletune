import {eventTimes} from '@/testing/eventTimes';
import type {FakeFirestore} from '@/testing/fakeFirestore';

const HOUR_MS = 3_600_000;

export const dayFromToday = (days: number = 0) => new Date(Date.now() + days * 24 * HOUR_MS).toISOString().slice(0, 10);
export const hoursFromNow = (hours: number) => new Date(Date.now() + hours * HOUR_MS).toISOString();

/** Puts guests, bookings and an event into the organization of `seedOrganization`. The id of a booking is also the first name of its guest. */
export function savedBookings(db: FakeFirestore) {
    const {save} = db.colleague;

    function guest(id: string, changes: object = {}) {
        save(`guestProfiles/${id}`, {organizationId: 'org', firstName: id, lastName: 'Kos', email: '', phoneNumber: null, notes: '', tags: [], ...changes});

        return {guestId: id, guestName: {firstName: id, lastName: 'Kos'}};
    }

    const shared = {
        organizationId: 'org', venueId: 'bar', guestsCount: 2, notes: '', tag: null, deposit: 0, depositCurrency: '', reservedBy: 'olga', createdBy: 'olga', status: 'confirmed',
    };

    return {
        guest,
        /** From day to day, at the first table: in an hour, for two hours. */
        dinner: (id: string, changes: object = {}) => save(`reservations/${id}`, {
            ...shared, ...guest(id), bookingType: 'service', bookingSource: 'list', eventId: null, serviceDate: dayFromToday(), startsAt: hoursFromNow(1), endsAt: hoursFromNow(3),
            tableId: 't1', ...changes,
        }),
        /** For the gala, at the second table. */
        party: (id: string, changes: object = {}) => save(`reservations/${id}`, {
            ...shared, ...guest(id), eventId: 'gala', date: dayFromToday(), time: '20:00', tableId: 't2', ...changes,
        }),
        /** An event in the hall. It starts in seven hours and lasts four. */
        gala: (changes: object = {}) => save('events/gala', {
            organizationId: 'org', venueId: 'bar', name: 'Gala', description: '', status: 'confirmed', entryPrice: 0, floorMapSnapshotId: 'hall', ...eventTimes(7, 4), ...changes,
        }),
        stored: (id: string) => db.read(`reservations/${id}`),
    };
}
