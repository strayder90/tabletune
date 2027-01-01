/// <reference types="node" />
import {readFile} from 'node:fs/promises';
import {afterAll, beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import {initializeTestEnvironment, type RulesTestEnvironment} from '@firebase/rules-unit-testing';
import {collection, deleteDoc, doc, getDocs, setDoc, Timestamp, writeBatch, type Firestore} from 'firebase/firestore';

import {deleteEvent} from '@/services/events';
import {deleteFloorMap} from '@/services/floorMaps';
import {countOrganizationUsage, deleteOrganization} from '@/services/organizations';
import {writeReservationAtomically} from '@/services/reservation-transactions';
import {deleteVenue} from '@/services/venues';

const holder = vi.hoisted(() => ({db: undefined as Firestore | undefined}));
vi.mock('@/firebase/firebase', () => ({get db() { return holder.db; }}));

const COLLECTIONS = [
    'venues', 'events', 'eventFloorMaps', 'floorMaps', 'tables', 'reservations', 'reservationTableLocks', 'guestProfiles',
] as const;
const TEAM_PERMISSIONS = {venues: 8, events: 8, floors: 8, tables: 8, reservations: 8};

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('deleting an event, a venue or a customer with Firestore rules', () => {
    let env: RulesTestEnvironment;

    const signIn = (userId: string) => {
        holder.db = env.authenticatedContext(userId).firestore() as unknown as Firestore;
    };
    const asAdmin = async (run: (_db: Firestore) => Promise<void>) => env.withSecurityRulesDisabled(
        async (context) => run(context.firestore() as unknown as Firestore)
    );
    const readIds = async () => {
        const ids = {} as Record<typeof COLLECTIONS[number], string[]>;

        await asAdmin(async (db) => {
            for (const name of COLLECTIONS) ids[name] = (await getDocs(collection(db, name))).docs.map(({id}) => id).sort();
        });

        return ids;
    };
    const eventBooking = (eventId: string, tableId: string | null) => ({
        organizationId: 'org', venueId: 'venue', guestId: 'guest', guestName: {firstName: 'John', lastName: 'Doe'}, status: 'confirmed' as const, guestsCount: 2,
        createdBy: 'owner', eventId, date: '2026-06-10', time: '20:00', tableId,
    });
    const removeBookingOnDeletedTable = () => asAdmin(
        async (db) => deleteDoc(doc(db, 'reservations', 'on-a-deleted-table'))
    );
    const setPermissions = (permissions: Record<string, number>) => asAdmin(
        async (db) => setDoc(doc(db, 'roles', 'role'), {organizationId: 'org', permissions})
    );

    beforeAll(async () => {
        const rules = await readFile('.config/firebase/firestore.rules', 'utf8');
        env = await initializeTestEnvironment({projectId: 'demo-tabletune', firestore: {rules}});
    });

    beforeEach(async () => {
        await env.clearFirestore();
        await asAdmin(async (db) => {
            const venue = {organizationId: 'org', ownerId: 'owner', timeZone: 'UTC', active: true};
            const ofVenue = {organizationId: 'org', venueId: 'venue'};

            await setDoc(doc(db, 'users', 'owner'), {role: 'venue_owner', organizationId: 'org'});
            await setDoc(doc(db, 'organizations', 'org'), {status: 'trial', trialDays: 30, trialStartedAt: new Date(), createdAt: new Date(), pausedAt: null});
            await setDoc(doc(db, 'users', 'manager'), {role: 'manager', roleId: 'role', organizationId: 'org', venueIds: ['venue']});
            await setDoc(doc(db, 'venues', 'venue'), venue);
            await setDoc(doc(db, 'venues', 'other-venue'), venue);
            await setDoc(doc(db, 'floorMaps', 'floor'), ofVenue);
            await setDoc(doc(db, 'floorMaps', 'other-floor'), {...ofVenue, venueId: 'other-venue'});
            await setDoc(doc(db, 'guestProfiles', 'guest'), {organizationId: 'org'});

            for (const id of ['table', 'never-booked']) await setDoc(doc(db, 'tables', id), {venueId: 'venue', capacity: 4});
            await setDoc(doc(db, 'tables', 'other-table'), {venueId: 'other-venue', capacity: 4});

            for (const id of ['event', 'other-event']) {
                await setDoc(doc(db, 'events', id), ofVenue);
                await setDoc(doc(db, 'eventFloorMaps', `floor-of-${id}`), {...ofVenue, eventId: id});
            }
            // Its table was deleted before the app refused that.
            await setDoc(doc(db, 'reservations', 'on-a-deleted-table'), eventBooking('event', 'deleted-table'));
        });
        await setPermissions(TEAM_PERMISSIONS);
        signIn('owner');
        await writeReservationAtomically({create: eventBooking('event', 'table')});
        await writeReservationAtomically({create: eventBooking('event', null)});
    });

    afterAll(async () => env?.cleanup());

    test('deletes an event with its bookings and saved floor, and frees the table', async () => {
        const kept = await writeReservationAtomically({create: {...eventBooking('other-event', null)}});

        await deleteEvent('event');

        expect(await readIds()).toMatchObject({
            events: ['other-event'], eventFloorMaps: ['floor-of-other-event'], reservations: [kept],
            tables: ['never-booked', 'other-table', 'table'], guestProfiles: ['guest'],
        });
        await expect(writeReservationAtomically({create: eventBooking('other-event', 'table')})).resolves.toBeTruthy();
    });

    test('deletes a venue with everything in it and nothing of another venue', async () => {
        await deleteVenue('venue');

        expect(await readIds()).toEqual({
            venues: ['other-venue'], events: [], eventFloorMaps: [], floorMaps: ['other-floor'], tables: ['other-table'],
            reservations: [], reservationTableLocks: [], guestProfiles: ['guest'],
        });
        await asAdmin(async (db) => {
            const users = await getDocs(collection(db, 'users'));

            expect(users.docs.find(({id}) => id === 'manager')?.data().venueIds).toEqual([]);
        });
    });

    test('deletes more bookings than fit in one write', async () => {
        await asAdmin(async (db) => {
            const batch = writeBatch(db);

            for (let index = 0; index < 450; index++) {
                batch.set(doc(db, 'reservations', `booking-${index}`), eventBooking('event', `table-${index % 60}`));
            }
            await batch.commit();
        });

        await deleteEvent('event');

        expect((await readIds()).reservations).toEqual([]);
    });

    test('lets a team member with every delete permission remove a venue', async () => {
        await removeBookingOnDeletedTable();
        signIn('manager');

        await deleteVenue('venue');

        expect(await readIds()).toMatchObject({
            venues: ['other-venue'], events: [], floorMaps: ['other-floor'], tables: ['other-table'], reservations: [],
        });
    });

    test('deletes nothing for a team member when only the owner can finish it', async () => {
        signIn('manager');
        const before = await readIds();

        await expect(deleteEvent('event')).rejects.toMatchObject({code: 'reservation/invalid-table'});
        expect(await readIds()).toEqual(before);
    });

    test('frees the floor for deleting once no event uses it, also when a saved copy stayed behind', async () => {
        await asAdmin(async (db) => {
            for (const id of ['event', 'other-event']) {
                await setDoc(doc(db, 'eventFloorMaps', `floor-of-${id}`), {
                    organizationId: 'org', venueId: 'venue', eventId: id, originalFloorMapId: 'floor',
                });
            }
        });
        await deleteEvent('event');
        await expect(deleteFloorMap('floor')).rejects.toMatchObject({code: 'floor-map-in-use'});

        signIn('manager');
        await deleteEvent('other-event');
        expect((await readIds()).eventFloorMaps).toEqual(['floor-of-other-event']);
        await deleteFloorMap('floor');
        expect((await readIds()).floorMaps).toEqual(['other-floor']);
    });

    test('deletes nothing for a team member who may not delete the bookings', async () => {
        await removeBookingOnDeletedTable();
        await setPermissions({...TEAM_PERMISSIONS, reservations: 0});
        signIn('manager');
        const before = await readIds();

        await expect(deleteEvent('event')).rejects.toMatchObject({code: 'permission-denied'});
        await expect(deleteVenue('venue')).rejects.toMatchObject({code: 'permission-denied'});
        expect(await readIds()).toEqual(before);
    });

    describe('a whole customer', () => {
        const EVERYTHING = [...COLLECTIONS, 'users', 'roles', 'activity_logs', 'supportMessages', 'registrationRequests', 'organizations', 'payments'];
        const requestedAt = Timestamp.fromMillis(Date.now() - 1_000_000);
        const readAll = async () => {
            const found: string[] = [];

            await asAdmin(async (db) => {
                for (const name of EVERYTHING) found.push(...(await getDocs(collection(db, name))).docs.map(({id}) => `${name}/${id}`));
            });

            return found.sort();
        };
        /** One of everything that a customer has beyond the restaurant above, under names that begin with the customer. */
        const addCustomer = (organizationId: string) => asAdmin(async (db) => {
            const own = {organizationId};

            await setDoc(doc(db, 'organizations', organizationId), {status: 'active', plan: 'pro', pausedAt: null, requestedAt});
            await setDoc(doc(db, 'users', `${organizationId}-member`), {...own, role: 'staff'});
            for (const name of ['activity_logs', 'supportMessages', 'roles', 'guestProfiles']) await setDoc(doc(db, name, `${organizationId}-one`), own);
            await setDoc(doc(db, 'payments', organizationId), {organizationName: organizationId, entries: []});
        });

        beforeEach(async () => {
            await addCustomer('org');
            await addCustomer('neighbour');
            await asAdmin(async (db) => {
                await setDoc(doc(db, 'users', 'admin'), {role: 'super_admin', organizationId: 'org'});
                await setDoc(doc(db, 'venues', 'neighbour-venue'), {organizationId: 'neighbour', ownerId: 'neighbour'});
                await setDoc(doc(db, 'tables', 'neighbour-table'), {venueId: 'neighbour-venue'});
                await setDoc(doc(db, 'reservations', 'neighbour-booking'), {organizationId: 'neighbour', venueId: 'neighbour-venue', tableId: 'neighbour-table'});
                await setDoc(doc(db, 'registrationRequests', 'of-the-owner'), {createdAt: requestedAt, status: 'approved'});
                await setDoc(doc(db, 'registrationRequests', 'of-somebody-else'), {createdAt: Timestamp.now(), status: 'approved'});
            });
        });

        test('takes everything of this customer but the payments, and nothing of another one or of the admin', async () => {
            signIn('admin');
            await expect(countOrganizationUsage('org')).resolves.toEqual({venues: 2, users: 4, floorPlans: 2});
            await deleteOrganization({id: 'org'});

            expect(await readAll()).toEqual([
                'activity_logs/neighbour-one', 'guestProfiles/neighbour-one', 'organizations/neighbour', 'payments/neighbour', 'payments/org',
                'registrationRequests/of-somebody-else', 'reservations/neighbour-booking', 'roles/neighbour-one', 'supportMessages/neighbour-one',
                'tables/neighbour-table', 'users/admin', 'users/neighbour-member', 'venues/neighbour-venue',
            ]);
        });

        test('does not begin when the owner has taken the request back', async () => {
            signIn('admin');
            const before = await readAll();

            await expect(deleteOrganization({id: 'org', deletionRequestedAt: '2026-01-01T10:00:00.000Z'})).rejects.toMatchObject({code: 'changed-meanwhile'});
            expect(await readAll()).toEqual(before);
        });

        test('is refused to its owner', async () => {
            signIn('owner');
            const before = await readAll();

            await expect(deleteOrganization({id: 'org'})).rejects.toMatchObject({code: 'permission-denied'});
            expect(await readAll()).toEqual(before);
        });
    });
});
