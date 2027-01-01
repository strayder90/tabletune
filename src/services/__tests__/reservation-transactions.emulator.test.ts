/// <reference types="node" />
import {readFile} from 'node:fs/promises';
import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import {initializeTestEnvironment, assertFails, type RulesTestEnvironment} from '@firebase/rules-unit-testing';
import {deleteDoc, doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc, type Firestore} from 'firebase/firestore';

import {observeSavedReservations, writeReservationAtomically} from '@/services/reservation-transactions';
import type {SavedReservation} from '@/services/reservation-transactions';
import {getReservation, getServiceReservations, getScheduleReservations, renameGuestOnBookings} from '@/services/reservations';
import type {CreateServiceReservationInput} from '@/types/firestore';

const holder = vi.hoisted(() => ({db: undefined as Firestore | undefined, losesAnswer: false}));
vi.mock('@/firebase/firebase', () => ({get db() { return holder.db; }}));
vi.mock('firebase/firestore', async (importOriginal) => {
    const original = await importOriginal<typeof import('firebase/firestore')>();

    return {
        ...original,
        // Firestore sends a transaction again by itself when the answer to the first one did not arrive.
        runTransaction: async (...request: Parameters<typeof original.runTransaction>) => {
            if (holder.losesAnswer) await original.runTransaction(...request);

            return original.runTransaction(...request);
        },
    };
});

const input: CreateServiceReservationInput = {
    organizationId: 'org', venueId: 'venue', guestId: 'guest', guestName: {firstName: 'John', lastName: 'Doe'}, tableId: 'table', status: 'confirmed',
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
        // Bookings nobody checked in are given up after an hour, so the clock stands before all of them.
        vi.setSystemTime(Date.parse('2026-06-10T10:00:00Z'));
        await env.clearFirestore();
        await env.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore();
            await setDoc(doc(db, 'users', 'owner'), {role: 'venue_owner', organizationId: 'org'});
            await setDoc(doc(db, 'organizations', 'org'), {status: 'trial', trialDays: 30, trialStartedAt: serverTimestamp(), createdAt: serverTimestamp(), pausedAt: null});
            await setDoc(doc(db, 'venues', 'venue'), {organizationId: 'org', timeZone: 'UTC', active: true});
            await setDoc(doc(db, 'tables', 'table'), {venueId: 'venue', capacity: 4});
            await setDoc(doc(db, 'tables', 'other'), {venueId: 'venue', capacity: 4});
        });
        holder.db = env.authenticatedContext('owner').firestore() as unknown as Firestore;
    });

    afterAll(async () => {
        vi.useRealTimers();
        await env?.cleanup();
    });

    test('returns the same pending floor booking to the list, schedule and floor queries', async () => {
        const id = await writeReservationAtomically({create: {...input, bookingSource: 'floor', status: 'pending'}});
        const list = await getServiceReservations('org', 'venue', input.serviceDate, input.serviceDate);
        const schedule = await getScheduleReservations('org', 'venue', input.serviceDate, input.serviceDate);

        for (const bookings of [list, schedule]) {
            expect(bookings).toHaveLength(1);
            expect(bookings[0]).toMatchObject({id, bookingType: 'service', bookingSource: 'floor', status: 'pending', tableId: 'table'});
        }
    });

    test.each(['schedule', 'list'] as const)('persists new %s bookings as waiting and confirms table assignment', async (bookingSource) => {
        const id = await writeReservationAtomically({create: {...input, bookingSource, status: 'waiting', tableId: null}});
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({
            bookingType: 'service', bookingSource, status: 'waiting', tableId: null,
        });
        await writeReservationAtomically({id, changes: {tableId: 'table', status: 'confirmed'},
            assignExisting: {organizationId: 'org', venueId: 'venue', originalTableId: null}});
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({status: 'confirmed', tableId: 'table'});
    });

    describe('what the pages are told of a save', () => {
        let told: SavedReservation[];
        let stop: () => void;

        beforeEach(async () => {
            await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'events', 'event'), {
                organizationId: 'org', venueId: 'venue', status: 'confirmed', startDate: '2026-06-10T19:00:00', endDate: '2026-06-10T23:00:00'}));
            told = [];
            stop = observeSavedReservations((saved) => { told.push(saved); });
        });
        afterEach(() => stop());

        /** Everything but the times of the server, which only a read can tell. */
        const withoutTimes = (booking: object | null) => booking && {...booking, createdAt: null, updatedAt: null};

        test('is what the database holds after each step, and names the version that was replaced', async () => {
            const steps: ((id: string) => Promise<string>)[] = [
                (id) => writeReservationAtomically({id, changes: {tableId: 'other', status: 'confirmed', startsAt: '2026-06-10T12:15:00Z', endsAt: null}}),
                (id) => writeReservationAtomically({id, changes: {status: 'checked_in', guestsCount: 3, notes: 'Window'}}),
                (id) => writeReservationAtomically({id, free: true}),
            ];
            const eventBooking = {organizationId: 'org', venueId: 'venue', eventId: 'event', tableId: 'table', guestId: 'eve', guestsCount: 2, status: 'confirmed' as const,
                date: '2026-06-10', time: '19:00', createdBy: 'owner'};

            for (const create of [input, eventBooking]) {
                const id = await writeReservationAtomically({create: create as typeof input});

                expect(told.at(-1)).toMatchObject({id, before: null});

                // An event booking has no times of its own.
                for (const step of [() => Promise.resolve(id), ...steps.slice(create === input ? 0 : 2)]) {
                    const before = await getReservation(id);
                    const {length} = told;

                    await step(id);
                    const stored = await getReservation(id);
                    const saved = told.at(-1)!;

                    expect(withoutTimes(saved.after)).toEqual(withoutTimes(stored));

                    if (told.length === length) continue;
                    expect(saved.before).toEqual(before);
                    // This is how a page tells a report of this save from an older one.
                    expect(stored!.updatedAt > saved.before!.updatedAt).toBe(true);
                }
                await writeReservationAtomically({id, remove: true});
                expect(told.at(-1)).toMatchObject({id, after: null});
            }
        });

        test('includes what became of late guests who are changed after they lost their table', async () => {
            const id = await writeReservationAtomically({create: input});

            vi.setSystemTime(Date.parse('2026-06-10T13:30:00Z'));
            await writeReservationAtomically({id, changes: {notes: 'Called'}});
            expect(told.at(-1)!.after).toMatchObject({tableId: null, status: 'waiting', notes: 'Called'});
            expect(withoutTimes(told.at(-1)!.after)).toEqual(withoutTimes(await getReservation(id)));
        });

        test('is nothing when the save is refused, and then nothing of it is stored either', async () => {
            await writeReservationAtomically({create: input});
            const stranger = env.authenticatedContext('stranger').firestore() as unknown as Firestore;
            const owner = holder.db;

            await expect(writeReservationAtomically({create: {...input, guestId: 'late'}})).rejects.toMatchObject({code: 'reservation/table-conflict'});
            await expect(writeReservationAtomically({create: {...input, tableId: 'other', guestsCount: 9}})).rejects.toMatchObject({code: 'reservation/capacity'});
            holder.db = stranger;
            await expect(writeReservationAtomically({create: {...input, tableId: 'other'}})).rejects.toThrow();
            holder.db = owner;
            expect(told).toHaveLength(1);
            expect(await getServiceReservations('org', 'venue', input.serviceDate, input.serviceDate)).toHaveLength(1);
            expect((await getDoc(doc(holder.db!, 'reservationTableLocks', 'other'))).exists()).toBe(false);
        });
    });

    test('gives a table only once when two people book overlapping times in the same moment', async () => {
        const results = await Promise.allSettled([
            writeReservationAtomically({create: input}),
            writeReservationAtomically({create: {...input, startsAt: '2026-06-10T12:30:00Z', endsAt: null}}),
        ]);

        expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
        expect(results.find((result) => result.status === 'rejected')?.reason).toMatchObject({code: 'reservation/table-conflict'});
    });

    test('renames every booking of a regular at the same table, also while others book it', async () => {
        const days = Array.from({length: 10}, (_, day) => `2026-06-${11 + day}`);
        const at = (serviceDate: string, hour: number) => ({...input, serviceDate, startsAt: `${serviceDate}T${hour}:00:00Z`, endsAt: `${serviceDate}T${hour + 1}:00:00Z`});

        for (const day of days) await writeReservationAtomically({create: at(day, 12)});

        await Promise.all([
            renameGuestOnBookings('guest', 'org', {firstName: 'Jon', lastName: 'Doe'}),
            writeReservationAtomically({create: {...at('2026-06-11', 18), guestId: 'someone-else'}}),
        ]);

        const stored = await getScheduleReservations('org', 'venue', '2026-06-10', '2026-06-30');
        expect(stored.filter(({guestId}) => guestId === 'guest').map(({guestName}) => guestName?.firstName)).toEqual(Array(10).fill('Jon'));
        expect(stored).toHaveLength(11);
    });

    test('takes lunch and dinner at one table, in the same moment just as one after the other', async () => {
        const dinner = {...input, startsAt: '2026-06-10T18:00:00Z', endsAt: null};

        await Promise.all([writeReservationAtomically({create: input}), writeReservationAtomically({create: dinner})]);

        await writeReservationAtomically({create: {...input, tableId: 'other'}});
        await expect(writeReservationAtomically({create: {...dinner, tableId: 'other'}})).resolves.toBeTruthy();
        // Both are written down, so a third one finds them.
        await expect(writeReservationAtomically({create: input})).rejects.toMatchObject({code: 'reservation/table-conflict'});
        await expect(writeReservationAtomically({create: dinner})).rejects.toMatchObject({code: 'reservation/table-conflict'});
    });

    test('tells everybody who was a moment too late that the table is taken, and gives other times to those who ask for them', async () => {
        const days = Array.from({length: 4}, (_, day) => `2026-06-1${day}`);
        const results = await Promise.allSettled([...days, ...days].map((serviceDate) => writeReservationAtomically({create: {
            ...input, serviceDate, startsAt: `${serviceDate}T12:00:00Z`, endsAt: `${serviceDate}T13:00:00Z`,
        }})));
        const refusals = results.flatMap((result) => result.status === 'rejected' ? [result.reason] : []);

        expect(refusals).toHaveLength(4);
        expect(refusals.map(({code}) => code)).toEqual(Array(4).fill('reservation/table-conflict'));
    });

    test.each(['schedule', 'list'] as const)('assigns a booking from the %s only once when two tables compete', async (bookingSource) => {
        const id = await writeReservationAtomically({create: {...input, tableId: null, bookingSource}});
        const assignScheduled = {organizationId: input.organizationId, venueId: input.venueId};
        const results = await Promise.allSettled([
            writeReservationAtomically({id, changes: {tableId: 'table'}, assignScheduled}),
            writeReservationAtomically({id, changes: {tableId: 'other'}, assignScheduled}),
        ]);

        expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
        expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
        expect(['table', 'other']).toContain((await getDoc(doc(holder.db!, 'reservations', id))).data()?.tableId);
    });

    test('gives a table to a waiting event guest only once, and only within their event', async () => {
        const id = await writeReservationAtomically({create: {
            organizationId: 'org', venueId: 'venue', guestId: 'guest', guestName: {firstName: 'John', lastName: 'Doe'}, status: 'waiting',
            guestsCount: 2, createdBy: 'owner', eventId: 'event', date: input.serviceDate, time: '12:00',
        }});
        const seat = (tableId: string, eventId?: string) => writeReservationAtomically({
            id, changes: {tableId, status: 'confirmed'}, assignScheduled: {organizationId: 'org', venueId: 'venue', eventId},
        });

        await expect(seat('table', 'another-event')).rejects.toMatchObject({code: 'reservation/not-available'});
        await expect(seat('table')).rejects.toMatchObject({code: 'reservation/not-available'});
        await expect(seat('table', 'event')).resolves.toBe(id);
        await expect(seat('other', 'event')).rejects.toMatchObject({code: 'reservation/not-available'});
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({tableId: 'table', status: 'confirmed'});
    });

    test('assigns an existing booking atomically and rejects stale table or venue scope', async () => {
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

    test.each(['manager', 'hostess', 'staff'])('creates and assigns a service booking with the default %s reservation permissions', async (role) => {
        await env.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore();

            await setDoc(doc(db, 'users', role), {role, roleId: `org:${role}`, organizationId: 'org'});
            await setDoc(doc(db, 'roles', `org:${role}`), {organizationId: 'org', permissions: {reservations: 7}});
        });
        holder.db = env.authenticatedContext(role).firestore() as unknown as Firestore;
        const id = await writeReservationAtomically({create: {...input, createdBy: role, reservedBy: role, tableId: null, bookingSource: 'schedule' as const}});

        await expect(writeReservationAtomically({id, changes: {tableId: 'table'},
            assignScheduled: {organizationId: 'org', venueId: 'venue'}})).resolves.toBe(id);
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()?.tableId).toBe('table');
    });

    test.each(['venue_owner', 'manager', 'hostess', 'staff'])('updates a floor booking with the %s reservation permissions', async (role) => {
        await env.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore();

            await setDoc(doc(db, 'users', role), {role, roleId: `org:${role}`, organizationId: 'org'});
            await setDoc(doc(db, 'roles', `org:${role}`), {organizationId: 'org', permissions: {reservations: 7}});
        });
        holder.db = env.authenticatedContext(role).firestore() as unknown as Firestore;
        const id = await writeReservationAtomically({create: {...input, bookingSource: 'floor' as const, createdBy: role}});
        const changes = {serviceDate: input.serviceDate, startsAt: '2026-06-10T12:30:00Z', endsAt: null,
            tableId: 'table', guestsCount: 3, status: 'confirmed' as const, notes: 'Window', reservedBy: role, tag: null};

        await expect(writeReservationAtomically({id, changes})).resolves.toBe(id);
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({
            serviceDate: input.serviceDate, tableId: 'table', guestsCount: 3, status: 'confirmed', notes: 'Window', tag: null,
        });
        await expect(writeReservationAtomically({id, changes: {...changes, tableId: 'other'}})).resolves.toBe(id);
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()?.tableId).toBe('other');
    });

    test.each(['table', null])('makes one booking when the answer is lost, for somebody who may create but not change it (table: %s)', async (tableId) => {
        await env.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore();

            await setDoc(doc(db, 'users', 'taker'), {role: 'staff', roleId: 'taker-role', organizationId: 'org'});
            await setDoc(doc(db, 'roles', 'taker-role'), {organizationId: 'org', permissions: {reservations: 3}});
        });
        holder.db = env.authenticatedContext('taker').firestore() as unknown as Firestore;
        holder.losesAnswer = true;

        try {
            const id = await writeReservationAtomically({create: {...input, tableId, status: tableId ? 'confirmed' : 'waiting'}});
            const stored = await getServiceReservations('org', 'venue', input.serviceDate, input.serviceDate);

            expect(stored.map((booking) => booking.id)).toEqual([id]);
        } finally {
            holder.losesAnswer = false;
        }
    });

    test('denies unlocked changes and edits from another organization or read-only role', async () => {
        const id = await writeReservationAtomically({create: input});

        await assertFails(updateDoc(doc(holder.db!, 'reservations', id), {notes: 'No lock'}));
        await env.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore();

            await setDoc(doc(db, 'users', 'outsider'), {role: 'venue_owner', organizationId: 'other-org'});
            await setDoc(doc(db, 'users', 'reader'), {role: 'staff', roleId: 'read-role', organizationId: 'org'});
            await setDoc(doc(db, 'roles', 'read-role'), {organizationId: 'org', permissions: {reservations: 1}});
        });
        for (const uid of ['outsider', 'reader']) {
            const db = env.authenticatedContext(uid).firestore();
            const original = holder.db;

            await assertFails(updateDoc(doc(db, 'reservations', id), {notes: 'Unauthorized'}));
            holder.db = db as unknown as Firestore;
            try {
                await expect(writeReservationAtomically({id, changes: {notes: 'Unauthorized'}}))
                    .rejects.toMatchObject({code: 'permission-denied'});
            } finally {
                holder.db = original;
            }
        }
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()?.notes).not.toBe('Unauthorized');
    });

    test('edits an arrival-only legacy booking and moves it with a legacy table lock', async () => {
        await env.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore();
            const start = Timestamp.fromDate(new Date(input.startsAt));

            await setDoc(doc(db, 'users', 'staff'), {role: 'staff', roleId: 'staff-role', organizationId: 'org'});
            await setDoc(doc(db, 'roles', 'staff-role'), {organizationId: 'org', permissions: {reservations: 7}});
            const legacy = {...input, bookingType: 'service', startsAt: start};

            delete (legacy as Partial<typeof legacy>).endsAt;
            await setDoc(doc(db, 'reservations', 'legacy'), legacy);
            await setDoc(doc(db, 'reservations', 'other-day'), {...legacy, serviceDate: '2026-06-11',
                startsAt: Timestamp.fromDate(new Date('2026-06-11T12:00:00Z'))});
            const interval = {kind: 'service', eventId: null, start: start.toMillis(), end: null};

            await setDoc(doc(db, 'reservationTableLocks', 'table'), {organizationId: 'org', venueId: 'venue',
                revision: 4, lastReservationId: 'other-day', entries: {legacy: interval, 'other-day': interval}});
        });
        holder.db = env.authenticatedContext('staff').firestore() as unknown as Firestore;
        const changes = {serviceDate: input.serviceDate, startsAt: input.startsAt, endsAt: null, tableId: 'table',
            guestsCount: 3, status: 'confirmed' as const, notes: 'Updated', reservedBy: 'staff', tag: null};

        await expect(writeReservationAtomically({id: 'legacy', changes})).resolves.toBe('legacy');
        await expect(writeReservationAtomically({id: 'legacy', changes: {...changes, tableId: 'other'}})).resolves.toBe('legacy');
        expect((await getDoc(doc(holder.db!, 'reservations', 'legacy'))).data()).toMatchObject({
            tableId: 'other', endsAt: null, notes: 'Updated',
        });
        expect(Object.keys((await getDoc(doc(holder.db!, 'reservationTableLocks', 'table'))).data()?.entries ?? {})).toEqual(['other-day']);
    });

    test('leaves bookings that are long over alone, but still respects an event that was moved', async () => {
        const party = {organizationId: 'org', venueId: 'venue', guestId: 'guest', guestName: {firstName: 'John', lastName: 'Doe'}, tableId: 'table', status: 'confirmed' as const,
            guestsCount: 2, createdBy: 'owner', eventId: 'party', date: '2026-06-10', time: '21:00'};
        const setParty = (startDate: string, endDate: string) => env.withSecurityRulesDisabled((context) =>
            setDoc(doc(context.firestore(), 'events', 'party'), {organizationId: 'org', venueId: 'venue', status: 'confirmed', startDate, endDate}));
        await setParty('2026-06-10T21:00:00', '2026-06-11T03:00:00');
        const forgotten = await writeReservationAtomically({create: {...input, serviceDate: '2026-06-12', startsAt: '2026-06-12T12:00:00Z', endsAt: null}});
        await writeReservationAtomically({create: party});
        await setParty('2026-07-20T21:00:00', '2026-07-21T03:00:00');
        vi.setSystemTime(Date.parse('2026-07-20T10:00:00Z'));
        const dinner = {...input, serviceDate: '2026-07-20', startsAt: '2026-07-20T20:30:00Z', endsAt: null};
        // An entry whose booking is unreadable now would fail the transaction if it were read again.
        await env.withSecurityRulesDisabled((context) => updateDoc(doc(context.firestore(), 'reservations', forgotten), {organizationId: 'moved-away'}));

        await expect(writeReservationAtomically({create: dinner})).rejects.toMatchObject({code: 'reservation/table-conflict'});
        await expect(writeReservationAtomically({create: {...dinner, startsAt: '2026-07-20T12:00:00Z'}})).resolves.toBeTruthy();
    });

    test('starts a missing lock from the open bookings of that table only', async () => {
        await writeReservationAtomically({create: input});
        const open = await writeReservationAtomically({create: {...input, serviceDate: '2026-06-20', startsAt: '2026-06-20T12:00:00Z', endsAt: null}});
        await writeReservationAtomically({create: {...input, tableId: 'other'}});
        await env.withSecurityRulesDisabled((context) => deleteDoc(doc(context.firestore(), 'reservationTableLocks', 'table')));
        vi.setSystemTime(Date.parse('2026-06-19T10:00:00Z'));

        const added = await writeReservationAtomically({create: {...input, serviceDate: '2026-06-19', startsAt: '2026-06-19T12:00:00Z', endsAt: null}});

        const lock = (await getDoc(doc(holder.db!, 'reservationTableLocks', 'table'))).data();
        expect(Object.keys(lock?.entries ?? {}).sort()).toEqual([open, added].sort());
    });

    test('releases and moves table locks on updates and deletion', async () => {
        const id = await writeReservationAtomically({create: input});
        await writeReservationAtomically({id, changes: {tableId: 'other'}});
        const replacement = await writeReservationAtomically({create: input});
        await writeReservationAtomically({id: replacement, remove: true});
        await expect(writeReservationAtomically({create: input})).resolves.toBeTruthy();
        expect((await getDoc(doc(holder.db!, 'reservationTableLocks', 'other'))).exists()).toBe(true);
    });

    test('releases only the completed restaurant booking and retains other table locks and history', async () => {
        const id = await writeReservationAtomically({create: input});
        const nextDay = {...input, serviceDate: '2026-06-11', startsAt: '2026-06-11T12:00:00Z', endsAt: null};
        const other = await writeReservationAtomically({create: nextDay});

        await writeReservationAtomically({id, changes: {status: 'completed'}});
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({status: 'completed', tableId: null});
        const lock = (await getDoc(doc(holder.db!, 'reservationTableLocks', 'table'))).data();

        expect(Object.keys(lock?.entries ?? {})).toEqual([other]);
        expect((await getDoc(doc(holder.db!, 'reservations', other))).data()).toMatchObject({status: 'confirmed', tableId: 'table'});
        await expect(writeReservationAtomically({create: input})).resolves.toBeTruthy();
        await expect(writeReservationAtomically({create: nextDay}))
            .rejects.toMatchObject({code: 'reservation/table-conflict'});
    });

    test('keeps checked-in tables occupied on their work date until checkout releases them', async () => {
        const id = await writeReservationAtomically({create: {...input, status: 'checked_in'}});
        const nextDay = {...input, serviceDate: '2026-06-11', startsAt: '2026-06-11T12:00:00Z', endsAt: null};

        await expect(writeReservationAtomically({create: input})).rejects.toMatchObject({code: 'reservation/table-conflict'});
        await expect(writeReservationAtomically({create: nextDay})).resolves.toBeTruthy();
        await writeReservationAtomically({id, changes: {status: 'completed'}});
        await expect(writeReservationAtomically({create: input})).resolves.toBeTruthy();
    });

    test('preserves the event booking table reference on completion', async () => {
        const id = await writeReservationAtomically({create: {
            organizationId: 'org', venueId: 'venue', guestId: 'guest', guestName: {firstName: 'John', lastName: 'Doe'}, tableId: 'table', status: 'confirmed',
            guestsCount: 2, createdBy: 'owner', eventId: 'event', date: input.serviceDate, time: '12:00',
        }});

        await writeReservationAtomically({id, changes: {status: 'completed'}});
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({status: 'completed', tableId: 'table'});
    });

    test('keeps checked-in event tables occupied until checkout without losing event history', async () => {
        const event = {
            organizationId: 'org', venueId: 'venue', guestId: 'guest', guestName: {firstName: 'John', lastName: 'Doe'}, tableId: 'table', status: 'confirmed',
            guestsCount: 2, createdBy: 'owner', eventId: 'event', date: input.serviceDate, time: '12:00',
        } as const;
        const id = await writeReservationAtomically({create: event});
        await writeReservationAtomically({id, changes: {status: 'checked_in'}});
        const nextDay = {...event, date: '2026-06-11'};

        await expect(writeReservationAtomically({create: nextDay})).rejects.toMatchObject({code: 'reservation/table-conflict'});
        await expect(writeReservationAtomically({create: input})).resolves.toBeTruthy();
        await writeReservationAtomically({id, changes: {status: 'completed'}});
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({status: 'completed', tableId: 'table'});
        await expect(writeReservationAtomically({create: nextDay})).resolves.toBeTruthy();
    });

    test.each([
        ['a party larger than the table', {guestsCount: 5}, 'reservation/capacity'],
        ['a party of nobody', {guestsCount: 0}, 'reservation/invalid-guests'],
        ['an end before the start', {endsAt: '2026-06-10T11:00:00Z'}, 'reservation/invalid-time'],
        ['a time that does not exist', {startsAt: 'noon'}, 'reservation/invalid-time'],
        ['a table of another venue', {tableId: 'foreign'}, 'permission-denied'],
        ['a table that was deleted', {tableId: 'gone'}, 'reservation/invalid-table'],
        ['a venue of another organization', {venueId: 'elsewhere', tableId: 'foreign'}, 'permission-denied'],
    ])('refuses %s and leaves the table free', async (_, wrong, code) => {
        await env.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore();

            await setDoc(doc(db, 'venues', 'elsewhere'), {organizationId: 'other-org', timeZone: 'UTC', active: true});
            await setDoc(doc(db, 'tables', 'foreign'), {venueId: 'elsewhere', capacity: 4});
        });
        await expect(writeReservationAtomically({create: {...input, ...wrong}})).rejects.toMatchObject({code});
        await expect(writeReservationAtomically({create: input})).resolves.toEqual(expect.any(String));
    });

    test('refuses to change a booking that was deleted meanwhile', async () => {
        const id = await writeReservationAtomically({create: input});

        await writeReservationAtomically({id, remove: true});
        await expect(writeReservationAtomically({id, changes: {guestsCount: 3}})).rejects.toMatchObject({code: 'reservation/not-found'});
    });

    test('rejects a direct write without a lock', async () => {
        await assertFails(setDoc(doc(holder.db!, 'reservations', 'bypass'), {
            ...input, bookingType: 'service',
        }));
    });

    test('moves an event booking to a free table and rejects an assigned table at any time', async () => {
        const event = {organizationId: 'org', venueId: 'venue', guestId: 'guest', guestName: {firstName: 'John', lastName: 'Doe'}, tableId: 'table', status: 'confirmed' as const,
            guestsCount: 2, createdBy: 'owner', eventId: 'event', date: input.serviceDate, time: '12:00'};
        const id = await writeReservationAtomically({create: event});

        await writeReservationAtomically({id, changes: {tableId: 'other', date: '2026-06-11', time: '18:30'}});
        expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({
            eventId: 'event', tableId: 'other', date: '2026-06-11', time: '18:30',
        });
        const second = await writeReservationAtomically({create: {...event, time: '20:00'}});
        await expect(writeReservationAtomically({id: second, changes: {tableId: 'other', date: '2026-06-12', time: '22:00'}}))
            .rejects.toMatchObject({code: 'reservation/table-conflict'});
        expect((await getDoc(doc(holder.db!, 'reservations', second))).data()).toMatchObject({tableId: 'table', time: '20:00'});
    });

    describe('one floor for the restaurant and the event', () => {
        const booking = {organizationId: 'org', venueId: 'venue', guestId: 'guest', guestName: {firstName: 'John', lastName: 'Doe'}, tableId: 'table', status: 'confirmed' as const,
            guestsCount: 2, createdBy: 'owner', eventId: 'party', date: input.serviceDate, time: '21:00'};
        const dinner = (startsAt: string) => ({...input, startsAt, endsAt: null});

        beforeEach(async () => {
            await env.withSecurityRulesDisabled(async (context) => {
                await setDoc(doc(context.firestore(), 'events', 'party'), {organizationId: 'org', venueId: 'venue', status: 'confirmed',
                    startDate: '2026-06-10T21:00:00', endDate: '2026-06-11T03:00:00'});
            });
        });

        test('refuses a dinner that would still be seated when the event starts', async () => {
            await writeReservationAtomically({create: booking});

            await expect(writeReservationAtomically({create: dinner('2026-06-10T19:30:00Z')}))
                .rejects.toMatchObject({code: 'reservation/table-conflict'});
            await expect(writeReservationAtomically({create: dinner('2026-06-10T19:00:00Z')})).resolves.toBeTruthy();
        });

        test('refuses an event booking on a table a late dinner still keeps', async () => {
            await writeReservationAtomically({create: dinner('2026-06-10T20:00:00Z')});

            await expect(writeReservationAtomically({create: booking})).rejects.toMatchObject({code: 'reservation/table-conflict'});
            await expect(writeReservationAtomically({create: {...booking, tableId: 'other'}})).resolves.toBeTruthy();
        });

        test('books a restaurant table again two hours later, but not before', async () => {
            await writeReservationAtomically({create: dinner('2026-06-10T12:00:00Z')});

            await expect(writeReservationAtomically({create: dinner('2026-06-10T13:30:00Z')}))
                .rejects.toMatchObject({code: 'reservation/table-conflict'});
            await expect(writeReservationAtomically({create: dinner('2026-06-10T14:00:00Z')})).resolves.toBeTruthy();
        });

        test('lets another event or dinner have the table only outside the event', async () => {
            await env.withSecurityRulesDisabled(async (context) => {
                await setDoc(doc(context.firestore(), 'events', 'matinee'), {organizationId: 'org', venueId: 'venue', status: 'confirmed',
                    startDate: '2026-06-10T14:00:00', endDate: '2026-06-10T18:00:00'});
            });
            await writeReservationAtomically({create: booking});

            await expect(writeReservationAtomically({create: {...booking, eventId: 'matinee', time: '14:00'}})).resolves.toBeTruthy();
            await expect(writeReservationAtomically({create: {...booking, time: '23:00'}})).rejects.toMatchObject({code: 'reservation/table-conflict'});
            await expect(writeReservationAtomically({create: dinner('2026-06-10T17:00:00Z')})).rejects.toMatchObject({code: 'reservation/table-conflict'});
        });

        test('leaves seated guests their table for the event until somebody frees it', async () => {
            const id = await writeReservationAtomically({create: {...dinner('2026-06-10T10:00:00Z'), status: 'checked_in'}});
            vi.setSystemTime(Date.parse('2026-06-10T22:00:00Z'));

            await expect(writeReservationAtomically({create: booking})).rejects.toMatchObject({code: 'reservation/table-conflict'});
            await writeReservationAtomically({id, changes: {status: 'completed'}});
            await expect(writeReservationAtomically({create: booking})).resolves.toBeTruthy();
        });

        test('seats lunch guests at a table that is booked for the event in the evening', async () => {
            await writeReservationAtomically({create: booking});

            await expect(writeReservationAtomically({create: {...dinner('2026-06-10T10:00:00Z'), status: 'checked_in'}})).resolves.toBeTruthy();
        });

        test('keeps the table of event guests who are late until the event is over', async () => {
            const late = await writeReservationAtomically({create: booking});
            vi.setSystemTime(Date.parse('2026-06-11T02:30:00Z'));

            await expect(writeReservationAtomically({create: {...booking, status: 'checked_in'}})).rejects.toMatchObject({code: 'reservation/table-conflict'});
            await expect(writeReservationAtomically({id: late, changes: {status: 'checked_in'}})).resolves.toBe(late);
        });

        test('takes a table for the event from the arrival of its guests until the venue closes', async () => {
            const openEveryDay = Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
                .map((day) => [day, [{opens: '08:00', closes: '23:59'}]]));
            await env.withSecurityRulesDisabled(async (context) => {
                await updateDoc(doc(context.firestore(), 'venues', 'venue'), {dayToDayBusiness: true, serviceHours: openEveryDay});
                await updateDoc(doc(context.firestore(), 'events', 'party'), {startDate: '2026-06-10T20:00:00', endDate: '2026-06-10T22:00:00'});
            });
            await writeReservationAtomically({create: {...booking, time: '20:30'}});

            await expect(writeReservationAtomically({create: dinner('2026-06-10T19:00:00Z')})).rejects.toMatchObject({code: 'reservation/table-conflict'});
            await expect(writeReservationAtomically({create: dinner('2026-06-10T22:30:00Z')})).rejects.toMatchObject({code: 'reservation/table-conflict'});
            await expect(writeReservationAtomically({create: {...dinner('2026-06-10T19:00:00Z'), endsAt: '2026-06-10T20:30:00Z'}})).resolves.toBeTruthy();
        });

        test('checks in guests whose bookings already overlap, but moves neither onto the other', async () => {
            const setStatus = (status: string) => env.withSecurityRulesDisabled(async (context) => {
                await updateDoc(doc(context.firestore(), 'events', 'party'), {status});
            });
            await setStatus('cancelled');
            const eventBooking = await writeReservationAtomically({create: booking});
            const lateDinner = await writeReservationAtomically({create: dinner('2026-06-10T20:00:00Z')});
            await setStatus('confirmed');

            await expect(writeReservationAtomically({id: eventBooking, changes: {status: 'checked_in'}})).resolves.toBeTruthy();
            await expect(writeReservationAtomically({id: lateDinner, changes: {status: 'checked_in'}})).resolves.toBeTruthy();
            await expect(writeReservationAtomically({id: lateDinner, changes: {startsAt: '2026-06-10T20:30:00Z'}}))
                .rejects.toMatchObject({code: 'reservation/table-conflict'});
        });
    });

    describe('day-to-day guests who do not come within an hour', () => {
        const stored = async (id: string) => (await getDoc(doc(holder.db!, 'reservations', id))).data();
        const lockedBy = async (table: string) => Object.keys((await getDoc(doc(holder.db!, 'reservationTableLocks', table))).data()?.entries ?? {});
        let missed: string;

        beforeEach(async () => {
            missed = await writeReservationAtomically({create: {...input, status: 'pending', endsAt: null}});
            // The emulator stamps new bookings with the real time of today.
            await env.withSecurityRulesDisabled((context) => updateDoc(doc(context.firestore(), 'reservations', missed), {
                createdAt: Timestamp.fromDate(new Date('2026-06-09T10:00:00Z')),
            }));
            vi.setSystemTime(Date.parse('2026-06-10T13:00:00Z'));
        });

        test('lose the table to others, but can be seated at another one', async () => {
            await writeReservationAtomically({create: {...input, startsAt: '2026-06-10T13:00:00Z', endsAt: null}});

            await expect(writeReservationAtomically({id: missed, changes: {status: 'checked_in'}})).rejects.toMatchObject({code: 'reservation/table-conflict'});
            await writeReservationAtomically({id: missed, changes: {status: 'checked_in', tableId: 'other'}});
            expect(await stored(missed)).toMatchObject({status: 'checked_in', tableId: 'other'});
            expect(await lockedBy('table')).not.toContain(missed);
        });

        test('get their table back when they come late and it is still free', async () => {
            await writeReservationAtomically({id: missed, changes: {status: 'checked_in'}});
            expect(await stored(missed)).toMatchObject({status: 'checked_in', tableId: 'table'});
        });

        test('are written down as waiting without a table with the next change of any kind', async () => {
            await writeReservationAtomically({id: missed, changes: {notes: 'Called, comes at nine'}});
            expect(await stored(missed)).toMatchObject({status: 'waiting', tableId: null, notes: 'Called, comes at nine'});
            expect(await lockedBy('table')).toEqual([]);
        });

        test('can be given the same table again by somebody who may only assign tables', async () => {
            await env.withSecurityRulesDisabled(async (context) => {
                await setDoc(doc(context.firestore(), 'users', 'host'), {role: 'staff', roleId: 'host-role', organizationId: 'org'});
                await setDoc(doc(context.firestore(), 'roles', 'host-role'), {organizationId: 'org', permissions: {reservations: 1, schedule: 3}});
            });
            holder.db = env.authenticatedContext('host').firestore() as unknown as Firestore;

            await writeReservationAtomically({id: missed, changes: {tableId: 'table', status: 'confirmed', startsAt: '2026-06-10T13:00:00Z'},
                assignExisting: {organizationId: 'org', venueId: 'venue', originalTableId: null}});
            expect(await stored(missed)).toMatchObject({tableId: 'table', status: 'pending'});
        });
    });

    describe('freeing a table', () => {
        test('sends guests who never sat down to the waiting list, and lets the next ones have it', async () => {
            const id = await writeReservationAtomically({create: input});

            await writeReservationAtomically({id, free: true});
            expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({status: 'waiting', tableId: null});
            await expect(writeReservationAtomically({create: input})).resolves.toBeTruthy();
        });

        test('completes the visit of guests who were there, but only once', async () => {
            const id = await writeReservationAtomically({create: {...input, status: 'checked_in'}});

            await writeReservationAtomically({id, free: true});
            expect((await getDoc(doc(holder.db!, 'reservations', id))).data()).toMatchObject({status: 'completed', tableId: null});
            await expect(writeReservationAtomically({id, free: true})).rejects.toMatchObject({code: 'reservation/not-available'});
        });
    });
});
