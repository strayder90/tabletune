import {collection, onSnapshot, query, where} from 'firebase/firestore';
import {getFirestore} from 'firebase-admin/firestore';
import {afterAll, beforeAll, describe, expect, test, vi} from 'vitest';

import {openRestaurant, type Restaurant} from '../e2e/organization';
import {writeReservationAtomically} from '@/services/reservation-transactions';
import {FirestoreServiceError} from '@/services/errors';
import type {CreateServiceReservationInput} from '@/types/firestore';

import {connect, type Client} from './clients';
import {writeAll} from './fixtures';
import {record} from './record';

vi.mock('@/firebase/firebase', async () => (await import('./clients')).firebaseOfCurrentPerson);
vi.mock('firebase/firestore', async (original) => (await import('./clients')).countTransactions(await original()));

/** The team sizes of the three plans. */
const counts = (process.env.PERF_CLIENTS || '15,50,80').split(',').map(Number);
const rounds = 5;
const HOUR = 3_600_000;

if (counts.some((count) => !Number.isInteger(count) || count < 2)) throw new Error('PERF_CLIENTS has to be a list of whole numbers');

describe.each(counts)('%i people at once', (count) => {
    let r: Restaurant;
    let people: Client[];
    const tableOf = (index: number) => `${r.organizationId}-t${index}`;
    const timed = async <T>(action: () => Promise<T>) => {
        const start = performance.now();
        const [outcome] = await Promise.allSettled([action()]);

        return {outcome, value: performance.now() - start};
    };
    const booking = (tableId: string, round: number): CreateServiceReservationInput => {
        const start = Math.ceil(Date.now() / HOUR) * HOUR + 24 * HOUR * (round + 1);

        return {organizationId: r.organizationId, venueId: r.venueId, guestId: 'guest', guestName: {firstName: 'Guest', lastName: 'Bench'}, tableId, status: 'confirmed', guestsCount: 2,
            serviceDate: new Date(Date.parse(r.today) + (round + 1) * 24 * HOUR).toISOString().slice(0, 10), startsAt: new Date(start).toISOString(),
            endsAt: new Date(start + HOUR).toISOString(), createdBy: r.organizationId, reservedBy: r.organizationId, bookingSource: 'floor'};
    };
    /** Everybody books at the same moment. */
    const rush = async (name: string, round: number, tableFor: (index: number) => string) => {
        for (const {work} of people) work.attempts = work.reads = 0;
        const answers = await Promise.all(people.map((person, index) => timed(() => person.as(() => writeReservationAtomically({create: booking(tableFor(index), round)})))));

        answers.forEach(({outcome, value}, index) => {
            const isRefused = outcome.status === 'rejected' && outcome.reason instanceof FirestoreServiceError && outcome.reason.code === 'reservation/table-conflict';

            // To be told that the table is gone is an answer too. Anything else is not.
            if (outcome.status === 'fulfilled' || isRefused) record({name: `${count} people: ${name}`, metric: 'operation', value, diagnostics: {...people[index]!.work}});
            else record({name: `${count} people: ${name}`, metric: 'operation', error: 'failure', reason: String(outcome.reason).slice(0, 200)});
        });

        return answers.filter(({outcome}) => outcome.status === 'fulfilled').length;
    };

    beforeAll(async () => {
        r = await openRestaurant();
        const db = getFirestore();
        const now = new Date();
        const accounts = await Promise.all(Array.from({length: count}, () => r.addMember({kind: 'manager'})));

        await writeAll(100, (i) => [db.doc('tables/' + tableOf(i)), {venueId: r.venueId, floorMapId: r.floorId, label: 'T' + i, capacity: 4, shape: 'square',
            positionX: i, positionY: i, width: 90, height: 90, rotation: 0, diameter: null, createdAt: now, updatedAt: now}]);
        const logins = await Promise.all(accounts.map((account) => timed(() => connect(account))));

        people = logins.map(({outcome, value}) => {
            if (outcome.status === 'rejected') throw outcome.reason;
            record({name: `${count} people: log in`, metric: 'operation', value});

            return outcome.value;
        });
    });

    afterAll(async () => { await Promise.all((people ?? []).map((person) => person.close())); });

    test('want the same table, and only one of them gets it', async () => {
        for (let round = 0; round < rounds; round++) {
            const winners = await rush('book the same table', round, () => tableOf(0));
            const stored = (await r.stored('reservations')).filter(({tableId, serviceDate}) => tableId === tableOf(0) && serviceDate === booking('', round).serviceDate);

            expect(stored).toHaveLength(winners);
            expect(winners).toBe(1);
        }
    });

    test('each book a table of their own', async () => {
        for (let round = 0; round < rounds; round++) await rush('book different tables', round, (index) => tableOf(1 + index % 99));
    });

    test('all see a table change', async () => {
        const table = getFirestore().doc('tables/' + tableOf(0));
        let start = performance.now();
        let label = 'T0';
        let waiting = new Set(people);
        let everybody = Promise.withResolvers<void>();
        const stops = people.map((person) => onSnapshot(
            query(collection(person.db, 'tables'), where('venueId', '==', r.venueId), where('floorMapId', '==', r.floorId)), (tables) => {
                if (tables.metadata.fromCache || tables.docs.find(({id}) => id === table.id)?.get('label') !== label || !waiting.delete(person)) return;
                record({name: `${count} people: ${label === 'T0' ? 'start listening to 101 tables' : 'see a change'}`, metric: 'operation', value: performance.now() - start});
                if (!waiting.size) everybody.resolve();
            }, everybody.reject));

        try {
            await everybody.promise;
            for (let round = 0; round < rounds * 2; round++) {
                waiting = new Set(people);
                everybody = Promise.withResolvers();
                label = 'Round ' + round;
                start = performance.now();
                await table.update({label});
                await everybody.promise;
            }
        } finally {
            for (const stop of stops) stop();
        }
    }, 120_000);
});
