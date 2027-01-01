/** What a delete does when a step fails. What the rules allow is in `cascadeDelete.emulator.test.ts`. */
import {doc} from 'firebase/firestore';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {db as firestore} from '@/firebase/firebase';
import {deleteEventWithContents, deleteOrganizationWithContents} from '@/services/cascadeDelete';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));

const problem = (code: string) => Object.assign(new Error(code), {code});

/** Lets a commit fail, chosen by what it would delete. */
function failWhen(isAffected: (paths: string[]) => boolean, code: string) {
    const {writeBatch} = db().sdk;

    Object.assign(db().sdk, {writeBatch: () => {
        const batch = writeBatch();
        const paths: string[] = [];

        return {
            delete: (reference: {path: string; id: string}) => {
                paths.push(reference.path);
                batch.delete(reference);
            },
            commit: async () => {
                if (isAffected(paths)) throw problem(code);

                await batch.commit();
            },
        };
    }});
}

beforeEach(() => {
    world.db = createFakeFirestore();
    db().colleague.save('organizations/org', {name: 'Retro'});
    db().colleague.save('venues/bar', {organizationId: 'org', timeZone: 'UTC'});
    db().colleague.save('tables/t1', {venueId: 'bar', capacity: 4});
    db().colleague.save('events/gala', {organizationId: 'org', venueId: 'bar'});
    db().colleague.save('eventFloorMaps/copy', {organizationId: 'org', eventId: 'gala', venueId: 'bar'});

    for (const id of ['ada', 'ben']) {
        db().colleague.save(`reservations/${id}`, {organizationId: 'org', venueId: 'bar', eventId: 'gala', tableId: 't1', status: 'pending', guestsCount: 2});
    }
});

describe('deleting an event', () => {
    const remove = () => deleteEventWithContents(doc(firestore, 'events', 'gala'), 'org');

    test('a lost connection stops it, and the event stays so that it can be repeated', async () => {
        failWhen((paths) => paths.some((path) => path.startsWith('reservations/')), 'unavailable');

        await expect(remove()).rejects.toMatchObject({code: 'unconfirmed'});
        expect(db().read('events/gala')).toBeDefined();
        expect(db().list('reservations')).toHaveLength(2);
    });

    test('a lost connection at the last step is no reason to leave the saved floor behind', async () => {
        failWhen((paths) => paths.includes('events/gala'), 'unavailable');

        // The bookings are gone by then, so it must not read as if nothing had happened.
        await expect(remove()).rejects.toMatchObject({code: 'deletion/incomplete'});
        expect(db().read('events/gala')).toBeDefined();
        expect(db().read('eventFloorMaps/copy')).toBeDefined();
    });

    test('a team member deletes the bookings one by one, and one that a colleague deleted first does not stop it', async () => {
        failWhen((paths) => paths.length > 1 || paths[0]!.startsWith('reservations/'), 'permission-denied');
        db().whenAccepted(() => {
            db().whenAccepted(null);
            db().colleague.remove('reservations/ben');
        });

        await remove();
        expect(db().list('reservations')).toEqual([]);
        expect(db().read('events/gala')).toBeUndefined();
        // Only the owner may delete the saved floor of an event.
        expect(db().read('eventFloorMaps/copy')).toBeDefined();
    });

    test('a booking that cannot be deleted stops it before the event is gone', async () => {
        failWhen((paths) => paths.length > 1, 'permission-denied');
        Object.assign(db().sdk, {runTransaction: async () => { throw problem('unavailable'); }});

        await expect(remove()).rejects.toMatchObject({code: 'unavailable'});
        expect(db().read('events/gala')).toBeDefined();
    });
});

test('a customer from before the form on the website is deleted without touching anybody\'s request', async () => {
    db().colleague.save('registrationRequests/other', {status: 'approved', email: 'other@example.com'});
    await deleteOrganizationWithContents(doc(firestore, 'organizations', 'org'));

    expect(['organizations', 'venues', 'events', 'reservations', 'tables'].map((name) => db().list(name))).toEqual([[], [], [], [], []]);
    expect(db().read('registrationRequests/other')).toBeDefined();
});
