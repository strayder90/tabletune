import {collection, onSnapshot, query, where, type QueryDocumentSnapshot} from 'firebase/firestore';
import {getFirestore} from 'firebase-admin/firestore';
import {afterAll, beforeAll, expect, test, vi} from 'vitest';

import {createServiceReservation, updateServiceReservation} from '@/services/reservations';
import type {CreateServiceReservationInput} from '@/types/firestore';

import {connect, type Client} from './clients';
import {openRestaurant, type Restaurant} from '../e2e/organization';
import {writeAll} from './fixtures';
import {record} from './record';

vi.mock('@/firebase/firebase', async () => (await import('./clients')).firebaseOfCurrentPerson);
vi.mock('firebase/firestore', async (original) => (await import('./clients')).countTransactions(await original()));

/** The largest plan, with everybody at work: 80 people in five venues, and 1,000 reservations on one day. */
const TEAM = 80;
const VENUES = 5;
const PER_VENUE = TEAM / VENUES;
const BOOKINGS = 1_000;
const HOUR = 3_600_000;
/** People who change something while everybody watches. Four of every venue are enough for a reliable middle. */
const BUSY = 20;
const LIMIT_MS = 30_000;

interface Colleague extends Client {
    venueId: string;
    /** What this person waits to see on their own list. */
    expected: Set<{isIt: (booking: QueryDocumentSnapshot) => boolean; seen: () => void}>;
    received: number;
    stop: () => void;
}

let r: Restaurant;
let team: Colleague[] = [];
let isWatching = true;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeAll(async () => {
    r = await openRestaurant();
    const db = getFirestore();
    const now = new Date();
    const venues = [r, ...await Promise.all(Array.from({length: VENUES - 1}, (_, i) => r.addVenue('Annex ' + i)))];
    const venueOf = (index: number) => venues[index % VENUES]!;
    const accounts = await Promise.all(Array.from({length: TEAM}, (_, i) => r.addMember({kind: i % 4 ? 'hostess' : 'manager', venueIds: [venueOf(i).venueId]})));

    await writeAll(BOOKINGS, (i) => [db.doc(`reservations/${r.organizationId}-r${i}`), {organizationId: r.organizationId, venueId: venueOf(i).venueId, serviceDate: r.today,
        guestId: 'guest', guestName: {firstName: 'Guest', lastName: 'Bench'}, guestsCount: 2, tableId: null, status: 'waiting', bookingType: 'service', bookingSource: 'floor', eventId: null, startsAt: now, endsAt: null,
        reservedBy: r.organizationId, createdBy: r.organizationId, deposit: 0, depositCurrency: '', tag: null, notes: '', createdAt: now, updatedAt: now}]);

    // One table each, so that nobody is refused because somebody else was faster. That is what contention.load.ts is about.
    await writeAll(TEAM, (i) => [db.doc(`tables/${r.organizationId}-own${i}`), {venueId: venueOf(i).venueId, floorMapId: venueOf(i).floorId, label: 'Own' + i, capacity: 8,
        shape: 'square', positionX: i, positionY: i, width: 90, height: 90, rotation: 0, diameter: null, createdAt: now, updatedAt: now}]);
    const clients = await Promise.all(accounts.map(connect));
    const start = performance.now();

    // The list of today, as the reservations page follows it.
    team = await Promise.all(clients.map((client, index) => new Promise<Colleague>((resolve, reject) => {
        const person: Colleague = {...client, venueId: venueOf(index).venueId, expected: new Set(), received: 0, stop: () => undefined};
        let isOpen = false;

        person.stop = onSnapshot(query(collection(client.db, 'reservations'), where('organizationId', '==', r.organizationId), where('venueId', '==', person.venueId),
            where('serviceDate', '>=', r.today), where('serviceDate', '<=', r.today)), (list) => {
            const changes = list.docChanges();

            person.received += changes.length;
            if (!isOpen && !list.metadata.fromCache) {
                isOpen = true;
                record({name: `${TEAM} people at work: open the list of ${BOOKINGS / VENUES} reservations`, metric: 'operation', value: performance.now() - start});
                resolve(person);
            }

            for (const {doc} of changes) {
                // What this device wrote itself, or does not know from the server yet, proves nothing about a colleague.
                if (doc.metadata.hasPendingWrites) continue;
                for (const wish of person.expected) if (wish.isIt(doc)) wish.seen();
            }
        }, reject);
    })));
});

afterAll(async () => {
    for (const {stop} of team) stop();
    await Promise.all(team.map((person) => person.close()));
});

/** One change, measured until it is saved and, while everybody watches, until a colleague has it. */
async function change(scenario: string, step: string, index: number, write: () => Promise<unknown>, isIt: (booking: QueryDocumentSnapshot) => boolean): Promise<void> {
    const person = team[index]!;
    // Venues take turns in the list, so this one works in the same venue.
    const colleague = team[(index + VENUES * PER_VENUE / 2) % TEAM]!;
    const name = `${TEAM} people ${scenario}: ${step}`;
    const {promise: seen, resolve} = Promise.withResolvers<number>();
    const start = performance.now();
    const wish = {isIt, seen: () => resolve(performance.now() - start)};

    colleague.expected.add(wish);

    try {
        person.work.attempts = person.work.reads = 0;
        await person.as(write);
        record({name, metric: 'operation', value: performance.now() - start, diagnostics: {...person.work}});
        if (!isWatching) return;
        const value = await Promise.race([seen, wait(LIMIT_MS).then(() => null)]);

        if (value === null) record({name: name + ', seen by a colleague', metric: 'operation', error: 'timeout', reason: 'Not seen within 30 seconds'});
        else record({name: name + ', seen by a colleague', metric: 'operation', value});
    } catch (error) {
        record({name, metric: 'operation', error: 'failure', reason: String(error).slice(0, 200)});
    } finally {
        colleague.expected.delete(wish);
    }
}

/** Guests who walk in, are seated, become more and leave. */
async function serve(scenario: string, index: number, round: number): Promise<void> {
    const key = `${scenario} ${index} ${round}`;
    const start = Math.ceil(Date.now() / HOUR) * HOUR;
    const booking: CreateServiceReservationInput = {organizationId: r.organizationId, venueId: team[index]!.venueId, guestId: 'guest', guestName: {firstName: 'Guest', lastName: 'Bench'},
        tableId: `${r.organizationId}-own${index}`, status: 'confirmed', guestsCount: 2, serviceDate: r.today, startsAt: new Date(start).toISOString(),
        endsAt: new Date(start + HOUR).toISOString(), createdBy: r.organizationId, reservedBy: r.organizationId, bookingSource: 'floor', notes: key};
    let id = '';
    const isMine = (doc: QueryDocumentSnapshot) => doc.get('notes') === key;

    await change(scenario, 'create a reservation', index, async () => { id = await createServiceReservation(booking); }, isMine);
    if (!id) return;
    await change(scenario, 'change the number of guests', index, () => updateServiceReservation(id, {guestsCount: 3}), (doc) => isMine(doc) && doc.get('guestsCount') === 3);
    await change(scenario, 'check in', index, () => updateServiceReservation(id, {status: 'checked_in'}), (doc) => isMine(doc) && doc.get('status') === 'checked_in');
    await change(scenario, 'guests leave', index, () => updateServiceReservation(id, {status: 'completed'}), (doc) => isMine(doc) && doc.get('status') === 'completed');
}

test('everybody watches while colleagues work', async () => {
    const received = () => team.reduce((sum, person) => sum + person.received, 0);
    const booking = getFirestore().doc(`reservations/${r.organizationId}-r0`);

    // The emulator checks every open list on every write, one after another. A write without the app shows how long that takes.
    for (let i = 0; i < 20; i++) {
        const start = performance.now();

        await booking.update({notes: 'Change ' + i});
        record({name: `${TEAM} people with their list open: the emulator alone, a write without the app`, metric: 'operation', value: performance.now() - start});
    }
    await wait(2_000);
    const before = received();

    // In turns, because together they would only measure the queue of the emulator.
    for (let index = 0; index < BUSY; index++) await serve('with their list open', index, 0);
    const documents = (received() - before) / (4 * BUSY);

    // This is what is paid for. Every write also gives the writer a first copy with an estimated time.
    process.stdout.write(`  One change is sent ${documents} times, with ${PER_VENUE} people in that venue and ${TEAM} in the organization\n`);
    // Other venues hear nothing.
    expect(documents).toBeLessThanOrEqual(PER_VENUE + 2);
});

test('everybody saves at the same moment', async () => {
    for (const {stop} of team) stop();
    isWatching = false;
    for (let round = 0; round < 3; round++) await Promise.all(team.map((_, index) => serve('at the same moment', index, round)));
    const open = (await r.stored('reservations')).filter(({notes, status}) => String(notes).includes(' the same moment ') && status !== 'completed');

    // Nobody's work got lost: all guests have left.
    expect(open).toEqual([]);
});
