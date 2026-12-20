import {readFile} from 'node:fs/promises';
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {initializeTestEnvironment, assertFails, type RulesTestEnvironment} from '@firebase/rules-unit-testing';
import {doc, getDoc, setDoc, type Firestore} from 'firebase/firestore';

const holder = vi.hoisted(() => ({db: undefined as Firestore | undefined}));
vi.mock('@/firebase/firebase', () => ({get db() { return holder.db; }}));

import {writeReservationAtomically} from '@/services/reservation-transactions';
import {getServiceReservationsByVenue, getScheduleReservations} from '@/services/reservations';
import type {CreateServiceReservationInput} from '@/types/firestore';

const input: CreateServiceReservationInput = {
    organizationId: 'org', venueId: 'venue', guestId: 'guest', tableId: 'table', status: 'confirmed',
    guestsCount: 2, serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z',
    endsAt: '2026-06-10T13:00:00Z', createdBy: 'owner', reservedBy: 'owner',
};

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('reservation transactions with Firestore rules', () => {
    let env: RulesTestEnvironment;

    beforeAll(async () => {
        const rules = await readFile('.config/firebase/firestore.rules', 'utf8');
        env = await initializeTestEnvironment({projectId: 'demo-tabletune', firestore: {rules}});
    });

    beforeEach(async () => {
        await env.clearFirestore();
        await env.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore();
            await setDoc(doc(db, 'users', 'owner'), {role: 'venue_owner', organizationId: 'org'});
            await setDoc(doc(db, 'venues', 'venue'), {organizationId: 'org', timeZone: 'UTC', active: true});
            await setDoc(doc(db, 'tables', 'table'), {venueId: 'venue', capacity: 4});
            await setDoc(doc(db, 'tables', 'other'), {venueId: 'venue', capacity: 4});
        });
        holder.db = env.authenticatedContext('owner').firestore() as unknown as Firestore;
    });

    afterAll(async () => { await env?.cleanup(); });

    it('returns the same pending floor booking to the list, schedule and floor queries', async () => {
        const id = await writeReservationAtomically({create: {...input, bookingSource: 'floor', status: 'pending'}});
        const list = await getServiceReservationsByVenue('venue', 'org');
        const schedule = await getScheduleReservations('org', 'venue', input.serviceDate, input.serviceDate);

        for (const bookings of [list, schedule]) {
            expect(bookings).toHaveLength(1);
            expect(bookings[0]).toMatchObject({id, bookingType: 'service', bookingSource: 'floor', status: 'pending', tableId: 'table'});
        }
    });

    it.each(['schedule', 'list'] as const)('persists new %s bookings as waiting and confirms table assignment', async (bookingSource) => {
        const id = await writeReservationAtomically({create: {...input, bookingSource, status: 'waiting', tableId: null}});
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({
            bookingType: 'service', bookingSource, status: 'waiting', tableId: null,
        });
        await writeReservationAtomically({id, changes: {tableId: 'table', status: 'confirmed'},
            assignExisting: {organizationId: 'org', venueId: 'venue', originalTableId: null}});
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({status: 'confirmed', tableId: 'table'});
    });

    it('serializes competing bookings and permits adjacent intervals', async () => {
        const results = await Promise.allSettled([
            writeReservationAtomically({create: input}), writeReservationAtomically({create: input}),
        ]);
        expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
        expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
        await expect(writeReservationAtomically({create: {
            ...input, startsAt: input.endsAt, endsAt: '2026-06-10T14:00:00Z',
        }})).resolves.toBeTruthy();
    });

    it('assigns a scheduled booking only once when two tables compete', async () => {
        const id = await writeReservationAtomically({create: {...input, tableId: null, bookingSource: 'schedule'}});
        const assignScheduled = {organizationId: input.organizationId, venueId: input.venueId};
        const results = await Promise.allSettled([
            writeReservationAtomically({id, changes: {tableId: 'table'}, assignScheduled}),
            writeReservationAtomically({id, changes: {tableId: 'other'}, assignScheduled}),
        ]);

        expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
        expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
        expect(['table', 'other']).toContain((await getDoc(doc(holder.db!, 'reservations', id))).data()?.tableId);
    });

    it('assigns an existing booking atomically and rejects stale table or venue scope', async () => {
        const id = await writeReservationAtomically({create: input});
        const assignExisting = {organizationId: 'org', venueId: 'venue', originalTableId: 'table'};

        await expect(writeReservationAtomically({id, changes: {tableId: 'other', status: 'confirmed'},
            assignExisting: {...assignExisting, venueId: 'another-venue'}})).rejects.toMatchObject({code: 'reservation/not-available'});
        await expect(writeReservationAtomically({id, changes: {tableId: 'other', status: 'confirmed'},
            assignExisting})).resolves.toBe(id);
        const saved = (await getDoc(doc(holder.db!, 'reservations', id))).data();
        expect(saved).toMatchObject({tableId: 'other', status: 'confirmed'});
        await expect(writeReservationAtomically({id, changes: {tableId: 'table'}, assignExisting}))
            .rejects.toMatchObject({code: 'reservation/not-available'});
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()?.tableId).toBe('other');
    });

    it.each(['manager', 'hostess', 'staff'])('creates and assigns a service booking with the default %s reservation permissions', async (role) => {
        await env.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore();

            await setDoc(doc(db, 'users', role), {role, roleId: `org:${role}`, organizationId: 'org'});
            await setDoc(doc(db, 'roles', `org:${role}`), {organizationId: 'org', permissions: {reservations: 7}});
        });
        holder.db = env.authenticatedContext(role).firestore() as unknown as Firestore;
        const id = await writeReservationAtomically({create: {...input, createdBy: role, reservedBy: role, tableId: null, bookingSource: 'schedule'}});

        await expect(writeReservationAtomically({id, changes: {tableId: 'table'},
            assignScheduled: {organizationId: 'org', venueId: 'venue'}})).resolves.toBe(id);
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()?.tableId).toBe('table');
    });

    it('releases and moves table locks on updates and deletion', async () => {
        const id = await writeReservationAtomically({create: input});
        await writeReservationAtomically({id, changes: {tableId: 'other'}});
        const replacement = await writeReservationAtomically({create: input});
        await writeReservationAtomically({id: replacement, remove: true});
        await expect(writeReservationAtomically({create: input})).resolves.toBeTruthy();
        expect((await getDoc(doc(holder.db!, 'reservationTableLocks', 'other'))).exists()).toBe(true);
    });

    it('releases only the completed restaurant booking and retains other table locks and history', async () => {
        const id = await writeReservationAtomically({create: input});
        const other = await writeReservationAtomically({create: {...input, startsAt: input.endsAt, endsAt: '2026-06-10T14:00:00Z'}});

        await writeReservationAtomically({id, changes: {status: 'completed'}});
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({status: 'completed', tableId: null});
        const lock = (await getDoc(doc(holder.db!, 'reservationTableLocks', 'table'))).data();

        expect(Object.keys(lock?.entries ?? {})).toEqual([other]);
        expect((await getDoc(doc(holder.db!, 'reservations', other))).data()).toMatchObject({status: 'confirmed', tableId: 'table'});
        await expect(writeReservationAtomically({create: input})).resolves.toBeTruthy();
        await expect(writeReservationAtomically({create: {...input, startsAt: input.endsAt, endsAt: '2026-06-10T14:00:00Z'}}))
            .rejects.toMatchObject({code: 'reservation/table-conflict'});
    });

    it('preserves the event booking table reference on completion', async () => {
        const id = await writeReservationAtomically({create: {
            organizationId: 'org', venueId: 'venue', guestId: 'guest', tableId: 'table', status: 'confirmed',
            guestsCount: 2, createdBy: 'owner', eventId: 'event', date: input.serviceDate, time: '12:00',
        }});

        await writeReservationAtomically({id, changes: {status: 'completed'}});
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({status: 'completed', tableId: 'table'});
    });

    it('blocks shared event conflicts and direct writes without a lock', async () => {
        await writeReservationAtomically({create: {
            organizationId: 'org', venueId: 'venue', guestId: 'guest', tableId: 'table', status: 'confirmed',
            guestsCount: 2, createdBy: 'owner', eventId: 'event', date: input.serviceDate, time: '12:00',
        }});
        await expect(writeReservationAtomically({create: input})).rejects.toMatchObject({code: 'reservation/table-conflict'});
        await assertFails(setDoc(doc(holder.db!, 'reservations', 'bypass'), {
            ...input, bookingType: 'service',
        }));
    });
});
