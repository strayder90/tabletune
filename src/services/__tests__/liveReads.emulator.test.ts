/// <reference types="node" />
import {readFile} from 'node:fs/promises';
import {afterAll, beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import {initializeTestEnvironment, type RulesTestEnvironment} from '@firebase/rules-unit-testing';
import {deleteDoc, doc, setDoc, updateDoc, type Firestore} from 'firebase/firestore';

import {watchEvent, watchEventsByVenue} from '@/services/events';
import {watchActiveFloorMap, watchFloorMap, watchFloorMapsByVenue} from '@/services/floorMaps';
import type {Watch} from '@/services/liveReads';
import {watchReservation, watchReservationsByEvent, watchScheduleReservations, watchServiceReservations} from '@/services/reservations';
import {watchTablesByFloorMap, watchTablesByVenue} from '@/services/tables';

const holder = vi.hoisted(() => ({db: undefined as Firestore | undefined}));
vi.mock('@/firebase/firebase', () => ({get db() { return holder.db; }}));

const DAY = '2026-06-10';
const scope = {organizationId: 'org', venueId: 'venue'};
const documents = {
    'events/party': {...scope, name: 'Party'},
    'floorMaps/floor': {...scope, name: 'Dining Room', activeMap: true, updatedAt: new Date()},
    'tables/table': {venueId: 'venue', floorMapId: 'floor', label: 'T1'},
    'reservations/lunch': {...scope, bookingType: 'service', serviceDate: DAY, status: 'confirmed'},
    'reservations/dance': {...scope, eventId: 'party', date: DAY, status: 'confirmed'},
};

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('live reads with Firestore rules', () => {
    let env: RulesTestEnvironment;
    const asColleague = (change: (db: Firestore) => Promise<unknown>) =>
        env.withSecurityRulesDisabled(async (context) => { await change(context.firestore() as unknown as Firestore); });
    const signIn = (uid: string) => { holder.db = env.authenticatedContext(uid).firestore() as unknown as Firestore; };

    beforeAll(async () => {
        const rules = await readFile('.config/firebase/firestore.rules', 'utf8');
        env = await initializeTestEnvironment({projectId: 'demo-tabletune', firestore: {rules}});
    });

    beforeEach(async () => {
        await env.clearFirestore();
        await asColleague(async (db) => {
            await setDoc(doc(db, 'users', 'hostess'), {role: 'hostess', organizationId: 'org'});
            await setDoc(doc(db, 'users', 'competitor'), {role: 'venue_owner', organizationId: 'elsewhere'});
            await setDoc(doc(db, 'venues', 'venue'), {organizationId: 'org', active: true});
            await Promise.all(Object.entries(documents).map(([path, data]) => setDoc(doc(db, path), data)));
        });
        signIn('hostess');
    });

    afterAll(() => env?.cleanup());

    const lists: [string, () => Watch<{id: string}[]>, string, string[]][] = [
        ['events of a venue', () => watchEventsByVenue('venue', 'org'), 'events/party', ['party']],
        ['floor maps of a venue', () => watchFloorMapsByVenue('venue', 'org'), 'floorMaps/floor', ['floor']],
        ['tables of a venue', () => watchTablesByVenue('venue'), 'tables/table', ['table']],
        ['tables of a floor', () => watchTablesByFloorMap('venue', 'floor'), 'tables/table', ['table']],
        ['bookings of an event', () => watchReservationsByEvent('party', 'org'), 'reservations/dance', ['dance']],
        ['bookings of the restaurant', () => watchServiceReservations('org', 'venue', DAY, DAY), 'reservations/lunch', ['lunch']],
        ['the whole schedule', () => watchScheduleReservations('org', 'venue', DAY, DAY), 'reservations/dance', ['lunch', 'dance']],
    ];

    test.each(lists)('shows a colleague\'s changes: %s', async (_, watch, path, ids) => {
        const onValue = vi.fn();
        const onError = vi.fn();
        const stop = watch()(onValue, onError);

        await vi.waitFor(() => expect(onValue.mock.lastCall?.[0].map(({id}: {id: string}) => id)).toEqual(ids));
        await asColleague((db) => updateDoc(doc(db, path), {note: 'changed'}));
        await vi.waitFor(() => expect(onValue.mock.lastCall?.[0]).toContainEqual(expect.objectContaining({note: 'changed'})));
        await asColleague((db) => deleteDoc(doc(db, path)));
        await vi.waitFor(() => expect(onValue.mock.lastCall?.[0]).toHaveLength(ids.length - 1));
        expect(onError).not.toHaveBeenCalled();
        stop();
    });

    const single: [string, () => Watch<{id: string} | null>, string][] = [
        ['an event', () => watchEvent('party'), 'events/party'],
        ['a floor map', () => watchFloorMap('floor'), 'floorMaps/floor'],
        ['the main floor', () => watchActiveFloorMap('venue', 'org'), 'floorMaps/floor'],
        ['a booking', () => watchReservation('lunch'), 'reservations/lunch'],
    ];

    test.each(single)('shows a colleague\'s changes: %s', async (_, watch, path) => {
        const onValue = vi.fn();
        const onError = vi.fn();
        const stop = watch()(onValue, onError);

        await vi.waitFor(() => expect(onValue).toHaveBeenLastCalledWith(expect.objectContaining({id: path.split('/')[1]})));
        await asColleague((db) => deleteDoc(doc(db, path)));
        await vi.waitFor(() => expect(onValue).toHaveBeenLastCalledWith(null));
        expect(onError).not.toHaveBeenCalled();
        stop();
    });

    const everything: [string, () => Watch<unknown>][] = [...lists, ...single].map(([name, watch]) => [name, watch]);

    test.each(everything)('refuses to show another organization: %s', async (_, watch) => {
        signIn('competitor');
        const onValue = vi.fn();
        const onError = vi.fn();
        const stop = watch()(onValue, onError);

        await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(expect.objectContaining({code: 'permission-denied'})));
        expect(onValue).not.toHaveBeenCalled();
        stop();
    });

    test('stops showing changes to somebody whose account is switched off while the page is open', async () => {
        const onValue = vi.fn();
        const onError = vi.fn();
        const stop = watchReservationsByEvent('party', 'org')(onValue, onError);

        await vi.waitFor(() => expect(onValue).toHaveBeenCalled());
        await asColleague((db) => updateDoc(doc(db, 'users', 'hostess'), {isActive: false}));
        await asColleague((db) => updateDoc(doc(db, 'reservations', 'dance'), {note: 'secret'}));
        await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(expect.objectContaining({code: 'permission-denied'})), {timeout: 5_000});
        expect(onValue.mock.calls.flat(2)).not.toContainEqual(expect.objectContaining({note: 'secret'}));
        stop();
    });
});
