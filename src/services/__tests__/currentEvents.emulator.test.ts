/// <reference types="node" />
import {readFile} from 'node:fs/promises';
import {afterAll, beforeAll, describe, expect, test, vi} from 'vitest';
import {initializeTestEnvironment, type RulesTestEnvironment} from '@firebase/rules-unit-testing';
import {doc, setDoc, writeBatch, type Firestore} from 'firebase/firestore';

import {getCurrentEvents, watchCurrentEvents} from '@/services/events';
import type {Event} from '@/types/firestore';

const holder = vi.hoisted(() => ({db: undefined as Firestore | undefined}));
vi.mock('@/firebase/firebase', () => ({get db() { return holder.db; }}));

const HOUR = 3_600_000;
/** What the form saves: the time on the wall of the venue, without a zone. */
const wallClock = (hours: number, zone = 0) => new Date(Date.now() + (hours + zone) * HOUR).toISOString().slice(0, 19);
const event = (startsIn: number, changes: Partial<Event> = {}, zone = 0) =>
    ({organizationId: 'org', venueId: 'venue', name: 'Night', status: 'confirmed', startDate: wallClock(startsIn, zone), endDate: wallClock(startsIn + 6, zone), ...changes});
const needed = {
    'running': event(-2),
    'next-year': event(24 * 365),
    'started-yesterday-and-still-on': event(-20, {endDate: wallClock(3)}),
    'over-but-its-guests-have-the-tables': event(-30),
    'called-off-tonight': event(1, {status: 'cancelled'}),
    'closed-today': event(-6, {status: 'completed'}),
    'in-samoa': event(-20, {}, -11),
    'in-kiribati': event(-20, {}, 14),
    'at-the-other-venue': event(5, {venueId: 'annex'}),
};

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('the current events with Firestore rules', () => {
    let env: RulesTestEnvironment;
    const change = (work: (db: Firestore) => Promise<unknown>) =>
        env.withSecurityRulesDisabled(async (context) => { await work(context.firestore() as unknown as Firestore); });
    const idsOf = (events: Event[]) => events.map(({id}) => id).sort();

    beforeAll(async () => {
        env = await initializeTestEnvironment({projectId: 'demo-tabletune', firestore: {rules: await readFile('.config/firebase/firestore.rules', 'utf8')}});
        await env.clearFirestore();
        await change(async (db) => {
            await setDoc(doc(db, 'users', 'hostess'), {role: 'hostess', organizationId: 'org'});
            await setDoc(doc(db, 'events', 'theirs'), event(-2, {organizationId: 'elsewhere'}));
            await Promise.all(Object.entries(needed).map(([id, data]) => setDoc(doc(db, 'events', id), data)));
        });
        holder.db = env.authenticatedContext('hostess').firestore() as unknown as Firestore;
    });

    afterAll(() => env?.cleanup());

    // Nobody closes an event that is over. A list by status alone would hold all of these.
    test('are the same few after years of confirmed and cancelled ones', async () => {
        let written = 0;

        for (const total of [0, 100, 500, 1_000]) {
            await change(async (db) => {
                for (; written < total; written += 100) {
                    const batch = writeBatch(db);

                    for (let i = written; i < written + 100; i++) {
                        batch.set(doc(db, 'events', 'old' + i), event(-(5 + i * 1.8) * 24, {status: i % 2 ? 'confirmed' : 'cancelled'}));
                    }
                    await batch.commit();
                }
            });
            expect(idsOf(await getCurrentEvents('org')), `after ${total} old events`).toEqual(Object.keys(needed).sort());
        }
    });

    test('come the same way to a page that listens', async () => {
        let stop!: () => void;
        const events = await new Promise<Event[]>((resolve, reject) => { stop = watchCurrentEvents('org')(resolve, () => reject(new Error('refused'))); });

        stop();
        expect(idsOf(events)).toEqual(Object.keys(needed).sort());
    });

    test('of another organization are refused', async () => {
        await expect(getCurrentEvents('elsewhere')).rejects.toMatchObject({code: 'permission-denied'});
    });

    // The emulator answers without an index, and the live database does not.
    test('have an index in the file that the deployment installs', async () => {
        const {indexes} = JSON.parse(await readFile('.config/firebase/firestore.indexes.json', 'utf8')) as {
            indexes: {collectionGroup: string; fields: {fieldPath: string; order: string}[]}[];
        };
        const ofEvents = indexes.filter(({collectionGroup}) => collectionGroup === 'events').map(({fields}) => fields.map(({fieldPath, order}) => `${fieldPath} ${order}`));

        expect(ofEvents).toContainEqual(['organizationId ASCENDING', 'startDate DESCENDING']);
    });
});
