/// <reference types="node" />
import {readFile} from 'node:fs/promises';
import {afterAll, beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import {initializeTestEnvironment, type RulesTestEnvironment} from '@firebase/rules-unit-testing';
import {deleteDoc, doc, setDoc, Timestamp, updateDoc, type Firestore} from 'firebase/firestore';

import {getReservationsByVenue} from '@/services/reservations';

const holder = vi.hoisted(() => ({db: undefined as Firestore | undefined}));
vi.mock('@/firebase/firebase', () => ({get db() { return holder.db; }}));

const timeZone = 'America/New_York';
const at = (instant: string) => Timestamp.fromDate(new Date(instant));
const ours = {organizationId: 'org', venueId: 'venue'};
const bookings = {
    'first-minute': {...ours, eventId: 'party', createdAt: at('2024-01-01T05:00:00Z')},
    'cancelled': {...ours, eventId: 'party', status: 'cancelled', createdAt: at('2025-07-04T12:00:00Z')},
    'last-moment': {...ours, eventId: 'gala', createdAt: at('2026-01-01T04:59:59.999Z')},
    'the-evening-before': {...ours, eventId: 'party', createdAt: at('2024-01-01T04:59:59.999Z')},
    'the-morning-after': {...ours, eventId: 'party', createdAt: at('2026-01-01T05:00:00Z')},
    'dinner': {...ours, eventId: null, bookingType: 'service', createdAt: at('2025-07-04T12:00:00Z')},
    'other-venue': {...ours, venueId: 'annex', eventId: 'party', createdAt: at('2025-07-04T12:00:00Z')},
    'other-organization': {organizationId: 'elsewhere', venueId: 'theirs', eventId: 'party', createdAt: at('2025-07-04T12:00:00Z')},
};

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('bookings for a report with Firestore rules', () => {
    let env: RulesTestEnvironment;
    const change = (work: (db: Firestore) => Promise<unknown>) =>
        env.withSecurityRulesDisabled(async (context) => { await work(context.firestore() as unknown as Firestore); });
    const twoYears = (venueId = 'venue', organizationId = 'org') =>
        getReservationsByVenue(venueId, organizationId, {start: '2024-01-01', end: '2025-12-31', timeZone});

    beforeAll(async () => {
        env = await initializeTestEnvironment({projectId: 'demo-tabletune', firestore: {rules: await readFile('.config/firebase/firestore.rules', 'utf8')}});
    });

    beforeEach(async () => {
        await env.clearFirestore();
        await change(async (db) => {
            await setDoc(doc(db, 'users', 'manager'), {role: 'manager', organizationId: 'org'});
            await Promise.all(Object.entries(bookings).map(([id, data]) => setDoc(doc(db, 'reservations', id), data)));
        });
        holder.db = env.authenticatedContext('manager').firestore() as unknown as Firestore;
    });

    afterAll(() => env?.cleanup());

    test('finds every event booking of the period, and no others', async () => {
        expect((await twoYears()).map(({id}) => id).sort()).toEqual(['cancelled', 'first-minute', 'last-moment']);
    });

    test('follows what happens to old bookings later', async () => {
        await change(async (db) => {
            await deleteDoc(doc(db, 'reservations', 'cancelled'));
            await updateDoc(doc(db, 'reservations', 'first-minute'), {reservedBy: 'hostess', updatedAt: Timestamp.now()});
        });
        const found = await twoYears();

        expect(found.map(({id}) => id)).toEqual(['first-minute', 'last-moment']);
        expect(found[0]).toMatchObject({reservedBy: 'hostess', createdAt: '2024-01-01T05:00:00.000Z'});
    });

    test('refuses the bookings of another organization', async () => {
        await expect(twoYears('theirs', 'elsewhere')).rejects.toMatchObject({code: 'permission-denied'});
    });
});
