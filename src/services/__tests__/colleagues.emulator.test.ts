/// <reference types="node" />
/** Several people with logins of their own who work in the same moment, against the real transactions and rules. */
import {AsyncLocalStorage} from 'node:async_hooks';
import {readFile} from 'node:fs/promises';
import {afterAll, beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import {initializeTestEnvironment, type RulesTestEnvironment} from '@firebase/rules-unit-testing';
import {collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, type Firestore, type Transaction} from 'firebase/firestore';

import {setActiveFloorMap} from '@/services/floorMaps';
import {approveRequest, declineRequest} from '@/services/registrationRequests';
import {createServiceReservation, deleteReservation, freeTable, updateServiceReservation, watchServiceReservations} from '@/services/reservations';
import {createUserAccount} from '@/services/users';
import type {CreateAppUserInput, CreateServiceReservationInput, RegistrationRequest} from '@/types/firestore';

/** Each person has a connection of their own, and keeps it through everything one call waits for. */
const connections = new AsyncLocalStorage<Firestore>();
/** Who has a login now. Firebase Auth itself takes part in the browser tests. */
const logins = vi.hoisted(() => new Set<string>());
/** Lets a save wait until the same save of another person is ready too. */
const meeting = vi.hoisted(() => ({expected: 0, arrived: [] as (() => void)[]}));

vi.mock('@/firebase/firebase', () => ({get db() { return connections.getStore(); }}));
vi.mock('firebase/firestore', async (importOriginal) => {
    const original = await importOriginal<typeof import('firebase/firestore')>();

    return {
        ...original,
        /** Everybody has read before anybody writes. Who has to try again goes on alone. */
        runTransaction: (db: Firestore, work: (transaction: Transaction) => Promise<unknown>) => original.runTransaction(db, async (transaction) => {
            const result = await work(transaction);

            if (meeting.arrived.length < meeting.expected) {
                await new Promise<void>((resolve) => {
                    meeting.arrived.push(resolve);

                    if (meeting.arrived.length === meeting.expected) meeting.arrived.forEach((go) => go());
                });
            }

            return result;
        }),
    };
});
vi.mock('@/services/identityToolkit', () => {
    let count = 0;

    return {
        signUpWithIdentityToolkit: async () => {
            const localId = `login-${count += 1}`;

            logins.add(localId);

            return {localId, idToken: localId};
        },
        deleteAuthAccount: async (idToken: string) => { logins.delete(idToken); },
        sendPasswordEmail: async () => undefined,
    };
});

const PEOPLE = ['hana', 'hugo', 'mia', 'admin', 'second-admin', 'stranger'] as const;
type Person = typeof PEOPLE[number];

const day = '2026-06-10';
const at = (hour: number) => `${day}T${hour}:00:00Z`;
const dinner = (changes: object = {}) => ({
    organizationId: 'org', venueId: 'venue', guestId: 'guest', guestName: {firstName: 'Ada', lastName: 'Kos'}, tableId: 't1', status: 'confirmed', guestsCount: 2,
    serviceDate: day, startsAt: at(18), endsAt: at(20), createdBy: 'hana', reservedBy: 'hana', ...changes,
}) as CreateServiceReservationInput;

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('colleagues who work in the same moment', () => {
    let env: RulesTestEnvironment;
    let connectionOf: Record<Person, Firestore>;

    const as = <T>(person: Person, work: () => Promise<T>): Promise<T> => connections.run(connectionOf[person], work);
    const outcomes = async (...works: Promise<unknown>[]) => (await Promise.allSettled(works)).map((result) => result.status === 'fulfilled' ? 'done' : result.reason.code);

    /** Everything as it is stored, whatever anybody may read. */
    async function stored(name: string) {
        let found: Record<string, unknown>[] = [];

        await env.withSecurityRulesDisabled(async (context) => {
            found = (await getDocs(collection(context.firestore(), name))).docs.map((item) => ({...item.data(), id: item.id}));
        });

        return found;
    }

    async function change(path: string, data: object) {
        await env.withSecurityRulesDisabled(async (context) => { await updateDoc(doc(context.firestore(), path), {...data}); });
    }

    /** Which booking holds which table, as the locks say and as the bookings say. */
    async function tables() {
        const locks = (await stored('reservationTableLocks')).flatMap(({id, entries}) => Object.keys(entries as object).map((booking) => `${id}:${booking}`));
        const bookings = (await stored('reservations')).filter(({tableId}) => tableId).map(({id, tableId}) => `${tableId}:${id}`);

        return {locks: locks.sort(), bookings: bookings.sort()};
    }

    beforeAll(async () => {
        env = await initializeTestEnvironment({projectId: 'demo-tabletune', firestore: {rules: await readFile('.config/firebase/firestore.rules', 'utf8')}});
        connectionOf = Object.fromEntries(PEOPLE.map((person) => [person, env.authenticatedContext(person).firestore()])) as unknown as typeof connectionOf;
    });

    beforeEach(async () => {
        // Guests nobody checked in lose their table after an hour, so the clock stands before all of them.
        vi.setSystemTime(Date.parse(at(10)));
        meeting.expected = 0;
        meeting.arrived = [];
        logins.clear();
        await env.clearFirestore();
        await env.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore();
            const person = {organizationId: 'org', isActive: true};

            await setDoc(doc(db, 'organizations/org'), {status: 'trial', trialDays: 30, trialStartedAt: serverTimestamp(), createdAt: serverTimestamp(), pausedAt: null});
            await setDoc(doc(db, 'venues/venue'), {organizationId: 'org', timeZone: 'UTC', active: true});
            await setDoc(doc(db, 'roles/desk'), {organizationId: 'org', permissions: {reservations: 15}});
            await setDoc(doc(db, 'roles/plans'), {organizationId: 'org', permissions: {reservations: 15, floors: 15, tables: 15}});

            for (const hostess of ['hana', 'hugo']) await setDoc(doc(db, 'users', hostess), {...person, role: 'hostess', roleId: 'desk'});
            await setDoc(doc(db, 'users/mia'), {...person, role: 'manager', roleId: 'plans'});
            await setDoc(doc(db, 'users/stranger'), {...person, organizationId: 'rival', role: 'venue_owner'});

            for (const admin of ['admin', 'second-admin']) await setDoc(doc(db, 'users', admin), {role: 'super_admin', isActive: true});

            for (const id of ['t1', 't2', 't3']) await setDoc(doc(db, 'tables', id), {venueId: 'venue', floorMapId: 'hall', label: id, capacity: 4});
        });
    });

    afterAll(async () => {
        vi.useRealTimers();
        await env?.cleanup();
    });

    test('only one of three gets the table, and the others leave nothing behind', async () => {
        const results = await outcomes(
            as('hana', () => createServiceReservation(dinner())),
            as('hugo', () => createServiceReservation(dinner({guestId: 'ben', createdBy: 'hugo', startsAt: at(19), endsAt: at(21)}))),
            as('mia', () => createServiceReservation(dinner({guestId: 'eva', createdBy: 'mia'})))
        );

        expect(results.sort()).toEqual(['done', 'reservation/table-conflict', 'reservation/table-conflict']);
        const {locks, bookings} = await tables();

        expect(bookings).toHaveLength(1);
        expect(locks).toEqual(bookings);
        expect(await stored('reservations')).toHaveLength(1);
    });

    test('two bookings are not put at one free table by two people', async () => {
        const [first, second] = [await as('hana', () => createServiceReservation(dinner())), await as('hana', () => createServiceReservation(dinner({tableId: 't2'})))];
        const results = await outcomes(
            as('hana', () => updateServiceReservation(first, {tableId: 't3'})),
            as('hugo', () => updateServiceReservation(second, {tableId: 't3'}))
        );

        expect(results.sort()).toEqual(['done', 'reservation/table-conflict']);
        const {locks, bookings} = await tables();

        expect(bookings.filter((entry) => entry.startsWith('t3:'))).toHaveLength(1);
        expect(bookings).toHaveLength(2);
        expect(locks).toEqual(bookings);
    });

    test('a booking that one person deletes does not come back through the change of another', async () => {
        const id = await as('hana', () => createServiceReservation(dinner()));
        const [deleted] = await outcomes(
            as('hana', () => deleteReservation(id)),
            as('hugo', () => updateServiceReservation(id, {tableId: 't2', guestsCount: 3}))
        );

        expect(deleted).toBe('done');
        expect(await stored('reservations')).toEqual([]);
        expect(await tables()).toEqual({locks: [], bookings: []});
    });

    test('guests who are checked in and sent home in the same moment end in one of the two states, with a lock that agrees', async () => {
        const id = await as('hana', () => createServiceReservation(dinner()));

        await outcomes(as('hana', () => updateServiceReservation(id, {status: 'checked_in'})), as('hugo', () => freeTable(id)));
        const [booking] = await stored('reservations');
        const {locks} = await tables();

        // Checked in last, they sit at their table again. Freed last, the table is free.
        expect(locks).toEqual(booking!.status === 'checked_in' && booking!.tableId ? [`t1:${id}`] : []);
    });

    test('two changes of different things are both kept', async () => {
        const id = await as('hana', () => createServiceReservation(dinner()));

        await Promise.all([
            as('hana', () => updateServiceReservation(id, {notes: 'Window seat'})),
            as('hugo', () => updateServiceReservation(id, {guestsCount: 4})),
        ]);
        expect(await stored('reservations')).toEqual([expect.objectContaining({notes: 'Window seat', guestsCount: 4, tableId: 't1'})]);
    });

    test('a table that a colleague deleted takes no booking any more, and nothing is left of the attempt', async () => {
        await env.withSecurityRulesDisabled(async (context) => { await deleteDoc(doc(context.firestore(), 'tables/t1')); });

        expect(await outcomes(as('hana', () => createServiceReservation(dinner())))).toEqual(['reservation/invalid-table']);
        expect(await stored('reservations')).toEqual([]);
        expect(await stored('reservationTableLocks')).toEqual([]);
    });

    describe('somebody whose rights end while they work', () => {
        test.each([
            ['the role loses the right', 'roles/desk', {permissions: {reservations: 1}}],
            ['the account is turned off', 'users/hana', {isActive: false}],
            ['the organization is paused', 'organizations/org', {pausedAt: new Date()}],
            ['they move to another organization', 'users/hana', {organizationId: 'rival'}],
        ])('saves nothing more as soon as %s', async (_name, path, data) => {
            const id = await as('hana', () => createServiceReservation(dinner()));

            await change(path, data);
            expect(await outcomes(
                as('hana', () => createServiceReservation(dinner({tableId: 't2'}))),
                as('hana', () => updateServiceReservation(id, {notes: 'late'})),
                as('hana', () => deleteReservation(id))
            )).toEqual(Array(3).fill('permission-denied'));
            expect(await stored('reservations')).toEqual([expect.not.objectContaining({notes: 'late'})]);
            expect(await tables()).toEqual({locks: [`t1:${id}`], bookings: [`t1:${id}`]});
        });
    });

    test('a page of one person follows what another does, until it is closed', async () => {
        const seen: string[][] = [];
        const stop = await as('hugo', async () => watchServiceReservations('org', 'venue', day, day)((bookings) => seen.push(bookings.map(({tableId}) => tableId ?? 'none')), (error) => {
            throw error;
        }));

        await vi.waitFor(() => expect(seen.at(-1)).toEqual([]));
        const id = await as('hana', () => createServiceReservation(dinner()));

        await vi.waitFor(() => expect(seen.at(-1)).toEqual(['t1']));
        stop();
        const reports = seen.length;

        await as('hana', () => deleteReservation(id));
        await as('hugo', async () => { await getDoc(doc(connectionOf.hugo, 'reservations', id)); });
        expect(seen).toHaveLength(reports);
    });

    test('a stranger from another organization neither books here nor learns what is booked', async () => {
        await as('hana', () => createServiceReservation(dinner()));
        const refused = vi.fn();

        expect(await outcomes(as('stranger', () => createServiceReservation(dinner({tableId: 't2'}))))).toEqual(['permission-denied']);
        await as('stranger', async () => watchServiceReservations('org', 'venue', day, day)(() => { throw new Error('They saw the bookings.'); }, refused));
        await vi.waitFor(() => expect(refused).toHaveBeenCalledWith(expect.objectContaining({code: 'permission-denied'})));
        expect(await stored('reservations')).toHaveLength(1);
    });

    describe('a new colleague', () => {
        const nora = (changes: Partial<CreateAppUserInput> = {}): CreateAppUserInput =>
            ({organizationId: 'org', firstName: 'Nora', lastName: 'Newcomer', email: 'nora@example.com', role: 'hostess', venueIds: ['venue'], createdBy: 'mia', ...changes});

        beforeEach(() => env.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore();

            await setDoc(doc(db, 'roles/deputy'), {organizationId: 'org', permissions: {staff: 15}});
            await setDoc(doc(db, 'roles/boss'), {organizationId: 'org', kind: 'manager', permissions: {staff: 15, venues: 15}});
            await setDoc(doc(db, 'roles/foreign'), {organizationId: 'rival', permissions: {}});
            await updateDoc(doc(db, 'users/mia'), {role: 'staff', roleId: 'deputy'});
        }));

        test('gets a profile at the id of the login, with the role and venues that were chosen', async () => {
            const {userId} = await as('mia', () => createUserAccount(nora({roleId: 'desk'})));

            expect([...logins]).toEqual([userId]);
            expect((await stored('users')).find(({id}) => id === userId))
                .toMatchObject({organizationId: 'org', email: 'nora@example.com', role: 'hostess', roleId: 'desk', venueIds: ['venue'], isActive: true});
        });

        test.each<[string, Person, Partial<CreateAppUserInput>]>([
            ['somebody without the right to add people', 'hana', {}],
            ['somebody of another organization', 'stranger', {}],
            ['a deputy who makes an owner', 'mia', {role: 'venue_owner'}],
            ['a deputy who makes an admin of TableTune', 'mia', {role: 'super_admin'}],
            ['a deputy who makes a manager', 'mia', {role: 'manager'}],
            ['a deputy who gives away a role with more rights than they have', 'mia', {roleId: 'boss'}],
            ['a deputy who takes a role of another organization', 'mia', {roleId: 'foreign'}],
            ['a deputy who adds people elsewhere', 'mia', {organizationId: 'rival'}],
        ])('is refused to %s, and no login stays behind', async (_who, person, changes) => {
            const before = await stored('users');

            expect(await outcomes(as(person, () => createUserAccount(nora(changes))))).toEqual(['permission-denied']);
            expect(await stored('users')).toEqual(before);
            expect(logins.size).toBe(0);
        });
    });

    describe('two admins with one request', () => {
        const request = {id: 'r1', firstName: 'Ann', lastName: 'Lee', email: 'ann@example.com', organization: 'Juniper'} as RegistrationRequest;
        const input = {organizationName: 'Juniper', ownerEmail: 'ann@example.com'} as Parameters<typeof approveRequest>[1];

        beforeEach(() => env.withSecurityRulesDisabled(async (context) => {
            const {id, ...data} = request;

            await setDoc(doc(context.firestore(), 'registrationRequests', id), {...data, status: 'pending', createdAt: serverTimestamp()});
        }));

        test('make one customer, and the other one reads that it was answered', async () => {
            const results = await outcomes(
                as('admin', () => approveRequest(request, input, 'admin')),
                as('second-admin', () => approveRequest(request, input, 'second-admin'))
            );

            expect(results.sort()).toEqual(['done', 'requests/already-answered']);
            expect((await stored('organizations')).filter(({name}) => name === 'Juniper')).toHaveLength(1);
            expect((await stored('users')).filter(({email}) => email === 'ann@example.com')).toHaveLength(1);
        });

        test('a request that became a customer cannot be declined afterwards', async () => {
            await as('admin', () => approveRequest(request, input, 'admin'));
            expect(await outcomes(as('second-admin', () => declineRequest('r1')))).toEqual(['requests/already-answered']);
            expect(await stored('registrationRequests')).toEqual([expect.objectContaining({status: 'approved'})]);
        });

        test('declining it twice is no conflict', async () => {
            expect(await outcomes(as('admin', () => declineRequest('r1')), as('second-admin', () => declineRequest('r1')))).toEqual(['done', 'done']);
            expect(await stored('registrationRequests')).toEqual([expect.objectContaining({status: 'declined'})]);
        });
    });

    describe('the floor in use', () => {
        const inUse = async () => (await stored('floorMaps')).filter(({activeMap}) => activeMap).map(({id}) => id);

        async function buildFloors(active?: string) {
            await env.withSecurityRulesDisabled(async (context) => {
                for (const id of ['hall', 'terrace', 'cellar']) {
                    await setDoc(doc(context.firestore(), 'floorMaps', id), {organizationId: 'org', venueId: 'venue', name: id, activeMap: id === active});
                }
            });
        }

        test.each(['hall', undefined])('is only one when two people choose different floors in the same moment, with %s in use before', async (before) => {
            await buildFloors(before);
            meeting.expected = 2;
            expect(await outcomes(as('mia', () => setActiveFloorMap('venue', 'terrace', true)), as('mia', () => setActiveFloorMap('venue', 'cellar', true))))
                .toEqual(['done', 'done']);
            expect(await inUse()).toHaveLength(1);
            expect(await inUse()).not.toContain('hall');
        });

        test('stays in use when two people put the same one in use', async () => {
            await buildFloors('hall');
            meeting.expected = 2;
            expect(await outcomes(as('mia', () => setActiveFloorMap('venue', 'terrace', true)), as('mia', () => setActiveFloorMap('venue', 'terrace', true))))
                .toEqual(['done', 'done']);
            expect(await inUse()).toEqual(['terrace']);
        });
    });
});
