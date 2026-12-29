import {getFirestore, Timestamp, type DocumentReference} from 'firebase-admin/firestore';

import {openRestaurant, type Admin, type Restaurant} from '../e2e/organization';
import {DECOR_TYPES, type DecorElement, type ReservationStatus} from '@/types/firestore';

/** `daily` counts today's reservations and `history` the days before that, with ten reservations each. */
export const sizes = {
    S: {venues: 1, tables: 10, daily: 30, guests: 30, users: 5, decor: 10, zones: 1, history: 0, events: 2},
    M: {venues: 2, tables: 50, daily: 150, guests: 2_000, users: 20, decor: 25, zones: 3, history: 30, events: 12},
    L: {venues: 3, tables: 100, daily: 300, guests: 10_000, users: 50, decor: 50, zones: 5, history: 180, events: 52},
    XL: {venues: 5, tables: 250, daily: 1_000, guests: 100_000, users: 80, decor: 100, zones: 10, history: 1_095, events: 156},
};
export type Size = keyof typeof sizes;
type Scale = (typeof sizes)[Size];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const HISTORY_PER_DAY = 10;
const FIRST_NAMES = ['Ada', 'Bruno', 'Clara', 'David', 'Elena', 'Filip', 'Greta', 'Hugo', 'Ivana', 'Jonas'];

/** Writes many documents. Several batches travel at once, because the emulator answers each of them slowly. */
export async function writeAll(count: number, toDocument: (index: number) => [DocumentReference, FirebaseFirestore.DocumentData]): Promise<void> {
    const db = getFirestore();
    const size = 400;
    let next = 0;
    const work = async () => {
        while (next < count) {
            const start = next;
            const batch = db.batch();

            next += size;
            for (let i = start; i < Math.min(start + size, count); i++) batch.set(...toDocument(i));
            await batch.commit();
        }
    };

    await Promise.all(Array.from({length: 6}, work));
}

/** Guest 12 of every dataset is "Clara Smith12", so a benchmark knows whom to look for. */
const guestName = (index: number) => ({firstName: FIRST_NAMES[index % FIRST_NAMES.length]!, lastName: 'Smith' + index});

function decorate(tables: readonly string[], {decor, zones}: {decor: number; zones: number}): DecorElement[] {
    const kinds = DECOR_TYPES.filter((type) => type !== 'zone');
    const perZone = Math.ceil(tables.length / 2 / zones);

    return [
        ...Array.from({length: zones}, (_, i): DecorElement => ({id: 'zone' + i, type: 'zone', name: 'Zone ' + i, x: 20, y: 20, width: 200, height: 120,
            rotation: 0, locked: false, zone: {visible: true, color: ['#3344ff', '#22aa66', '#cc6622'][i % 3]!, tableIds: tables.slice(i * perZone, (i + 1) * perZone)}})),
        ...Array.from({length: decor}, (_, i): DecorElement => ({id: 'decor' + i, type: kinds[i % kinds.length]!, x: 20 + i % 25 * 90, y: 1_560 + Math.floor(i / 25) * 55,
            width: 50, height: 45, rotation: i % 4 * 45, locked: false})),
    ];
}

export interface Dataset extends Restaurant {
    /** The tables on each of the two levels of the floor. */
    levels: [string[], string[]];
    /** A table downstairs that nobody has booked. */
    freeTable: string;
}

/** One organization of a given size. The same size always gives the same data, apart from ids and today's date. */
export async function seed(size: Size, changes: Partial<Scale> = {}): Promise<Dataset> {
    const scale = {...sizes[size], ...changes};
    const r = await openRestaurant();
    const db = getFirestore();
    const {organizationId, venueId, floorId} = r;
    const now = Timestamp.now();
    const dates = {createdAt: now, updatedAt: now};
    const venues = [venueId];

    for (let i = 1; i < scale.venues; i++) venues.push((await r.addVenue('Annex ' + i)).venueId);
    await db.doc('users/' + organizationId).update({venueIds: venues});
    await db.doc('organizations/' + organizationId).update({plan: size === 'XL' ? 'enterprise' : 'pro'});
    const kinds = ['manager', 'hostess', 'staff'] as const;

    await Promise.all(Array.from({length: scale.users - 1}, (_, i) => r.addMember(i === 3 ? {custom: {}} : {kind: kinds[i % kinds.length], firstName: 'Member' + i})));

    const tables = Array.from({length: scale.tables - venues.length + 1}, (_, i) => i ? `${organizationId}-t${i}` : r.tableId);
    const upstairs = Math.ceil(tables.length / 2);
    const layout = {canvasWidth: 2_400, canvasHeight: 1_800, gridStep: 20, backgroundColor: '#ffffff'};

    await writeAll(tables.length, (i) => {
        const place = i % upstairs;

        return [db.doc('tables/' + tables[i]), {venueId, floorMapId: floorId, label: 'T' + (i + 1), level: i < upstairs ? 1 : 2, positionX: 90 + place % 15 * 150,
            positionY: 100 + Math.floor(place / 15) * 160, width: 90, height: 90, capacity: 4 + i % 3 * 2, shape: i % 4 === 3 ? 'round' : 'square',
            rotation: 0, diameter: i % 4 === 3 ? 90 : null, ...dates}];
    });
    const floor = db.doc('floorMaps/' + floorId);

    await floor.update({...layout, secondLevel: layout, decorElements: decorate(tables, scale)});
    const nextEvent = await seedEvents(r, scale.events);
    await writeAll(scale.guests, (i) => {
        return [db.doc(`guestProfiles/${organizationId}-g${i}`), {organizationId, ...guestName(i), phoneNumber: null, email: `guest${i}@example.test`,
            tags: i % 10 ? [] : ['VIP'], notes: '', ...dates}];
    });
    const freeTable = tables[upstairs - 1]!;

    await seedReservations(r, tables.filter((id) => id !== freeTable), scale, nextEvent);

    return {...r, levels: [tables.slice(0, upstairs), tables.slice(upstairs)], freeTable};
}

/** One a week: one comes the day after tomorrow, the others are over. The latest of those keep the floor as it was, like events made by older versions. */
async function seedEvents(r: Restaurant, count: number): Promise<string> {
    const db = getFirestore();
    let next = '';
    const floor = (await db.doc('floorMaps/' + r.floorId).get()).data();

    for (let i = 0; i < count; i++) {
        const snapshot = db.collection('eventFloorMaps').doc();
        const isPast = i > 0;
        const eventId = await r.addEvent({name: 'Night ' + i, floorId: isPast ? snapshot.id : r.floorId, startsIn: 48 - i * 7 * 24, status: isPast ? 'completed' : 'confirmed'});

        if (!isPast) next = eventId;
        if (isPast && i <= 5) {
            await snapshot.set({organizationId: r.organizationId, venueId: r.venueId, eventId, originalFloorMapId: r.floorId, originalFloorMapVersion: 1,
                canvasData: JSON.stringify({...floor, tables: []}), createdAt: Timestamp.now(), updatedAt: Timestamp.now()});
        }
    }

    return next;
}

/** Today's restaurant bookings, those of earlier days, and bookings for the next event, which are what the reports count. */
async function seedReservations({organizationId, venueId, today}: Restaurant, booked: string[], {daily, guests, history}: Scale, eventId: string): Promise<void> {
    const db = getFirestore();
    const hour = Math.floor(Date.now() / HOUR) * HOUR;
    const locks = new Map<string, Record<string, object>>();

    await writeAll(daily + history * HISTORY_PER_DAY, (i) => {
        const id = `${organizationId}-r${i}`;
        const days = i < daily ? 0 : 1 + Math.floor((i - daily) / HISTORY_PER_DAY);
        const isWaiting = !days && i % 20 === 19;
        const round = days ? 0 : Math.floor(i / booked.length);
        const tableId = isWaiting ? null : booked[i % booked.length]!;
        const start = hour - days * DAY + round * 2 * HOUR;
        const end = start + 1.5 * HOUR;
        // Guests of the first round are seated. Nobody who is still expected may lose the table while the benchmark runs.
        const status: ReservationStatus = days ? 'completed' : isWaiting ? 'waiting' : round ? 'confirmed' : 'checked_in';
        const serviceDate = new Date(Date.parse(today) - days * DAY).toISOString().slice(0, 10);

        if (tableId && !days) {
            locks.set(tableId, {...locks.get(tableId), [id]: {kind: 'service', eventId: null, start, end, serviceDate, status}});
        }

        return [db.doc('reservations/' + id), {
            organizationId, venueId, serviceDate, guestId: `${organizationId}-g${i % guests}`, guestName: guestName(i % guests), guestsCount: 2 + i % 3, tableId: days ? null : tableId, status,
            bookingType: 'service', bookingSource: 'floor', eventId: null, startsAt: Timestamp.fromMillis(start), endsAt: Timestamp.fromMillis(end),
            reservedBy: organizationId, createdBy: organizationId, deposit: 0, depositCurrency: '', tag: null, notes: '',
            createdAt: Timestamp.fromMillis(start - DAY), updatedAt: Timestamp.fromMillis(start - DAY),
        }];
    });
    const eventDay = (await db.doc('events/' + eventId).get()).get('startDate') as string;

    await writeAll(Math.ceil(daily / 3), (i) => [db.doc(`reservations/${organizationId}-e${i}`), {
        organizationId, venueId, eventId, date: eventDay.slice(0, 10), time: eventDay.slice(11, 16), guestId: `${organizationId}-g${i % guests}`,
        guestName: guestName(i % guests), guestsCount: 2 + i % 3, tableId: null, status: 'waiting', reservedBy: organizationId, createdBy: organizationId, deposit: 0, depositCurrency: '',
        tag: null, notes: '', createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
    }]);
    const entries = [...locks];

    await writeAll(entries.length, (i) => [db.doc('reservationTableLocks/' + entries[i]![0]), {
        organizationId, venueId, revision: 1, lastReservationId: Object.keys(entries[i]![1]).at(-1)!, entries: entries[i]![1],
    }]);
}

/** Customers of TableTune: a third on trial, some paused, some asking for a plan, the rest with a year of payments. */
export async function seedCustomers(admin: Admin, count: number): Promise<void> {
    const db = getFirestore();
    const now = Timestamp.now();
    const dates = {createdAt: now, updatedAt: now};
    const isOnTrial = (i: number) => i % 3 === 0;

    await writeAll(count, (i) => [db.doc('organizations/org' + i), {...dates, ownerId: 'org' + i, slug: 'org' + i, name: 'Bench ' + i,
        status: isOnTrial(i) ? 'trial' : 'active', trialDays: 30, trialStartedAt: isOnTrial(i) ? now : null, pausedAt: i % 7 === 1 ? now : null,
        plan: isOnTrial(i) ? null : 'basic', requestedPlan: i % 60 === 0 ? 'pro' : null, planRequestedAt: i % 60 === 0 ? now : null, billingPeriod: 'monthly',
        createdBy: admin.id, requestedAt: null}]);
    await writeAll(count, (i) => [db.doc('users/org' + i), {...dates, uid: 'org' + i, organizationId: 'org' + i, role: 'venue_owner', firstName: 'Alex',
        lastName: 'Owner' + i, email: `org${i}@example.test`, venueIds: [], isActive: true, phoneNumber: null, createdBy: null, updatedBy: null}]);
    await writeAll(count, (i) => [db.doc('payments/org' + i), {organizationName: 'Bench ' + i, updatedAt: now, entries: isOnTrial(i) ? [] : Array.from({length: 12}, (_, month) => ({
        id: 'payment' + month, plan: 'basic', amount: 49, months: 1, note: null, paidAt: Timestamp.fromMillis(now.toMillis() - month * 30 * DAY),
        paidUntil: Timestamp.fromMillis(now.toMillis() - (month - 1) * 30 * DAY),
    }))}]);
}

/** 15, 50 or 80 people, as many as the plans allow, and 50 on average. */
const teamSize = (organization: number) => organization % 26 < 6 ? 15 : organization % 26 < 13 ? 80 : 50;

/** Gives the customers of `seedCustomers` a whole team, a venue, a floor, guests, an event and reservations of today. Answers how many people that are. */
export async function seedTeams(count: number): Promise<number> {
    const db = getFirestore();
    const now = Timestamp.now();
    const dates = {createdAt: now, updatedAt: now};
    const today = now.toDate().toISOString().slice(0, 10);
    const people = Array.from({length: count}, (_, organization) => Array.from({length: teamSize(organization) - 1}, (_, person) => [organization, person] as const)).flat();
    const each = (perOrganization: number, toDocument: (organizationId: string, index: number) => [string, FirebaseFirestore.DocumentData]) =>
        writeAll(count * perOrganization, (i) => {
            const [path, data] = toDocument('org' + Math.floor(i / perOrganization), i % perOrganization);

            return [db.doc(path), {...data, ...dates}];
        });

    await writeAll(people.length, (i) => {
        const [organization, person] = people[i]!;
        const organizationId = 'org' + organization;
        const uid = `${organizationId}-u${person}`;

        return [db.doc('users/' + uid), {...dates, uid, organizationId, role: 'hostess', roleId: null, firstName: 'Member' + person, lastName: 'Bench',
            email: uid + '@example.test', venueIds: [organizationId + '-venue'], isActive: true, phoneNumber: null, createdBy: organizationId, updatedBy: null}];
    });
    await each(1, (organizationId) => [`venues/${organizationId}-venue`, {organizationId, name: 'Venue', type: 'restaurant', address: '', ownerId: organizationId,
        active: true, dayToDayBusiness: true, timeZone: 'UTC', serviceHours: {}}]);
    await each(1, (organizationId) => [`floorMaps/${organizationId}-floor`, {organizationId, venueId: organizationId + '-venue', name: 'Dining Room', activeMap: true,
        canvasWidth: 1_000, canvasHeight: 700, gridStep: 20, backgroundColor: '#ffffff', createdBy: organizationId}]);
    await each(1, (organizationId) => [`events/${organizationId}-event`, {organizationId, venueId: organizationId + '-venue', floorMapSnapshotId: organizationId + '-floor',
        name: 'Night', status: 'confirmed', startDate: today + 'T20:00', endDate: today + 'T23:00', createdBy: organizationId}]);
    await each(6, (organizationId, i) => [`tables/${organizationId}-t${i}`, {venueId: organizationId + '-venue', floorMapId: organizationId + '-floor', label: 'T' + i,
        capacity: 4, shape: 'square', positionX: 100 * i, positionY: 100, width: 90, height: 90, rotation: 0, diameter: null}]);
    await each(5, (organizationId, i) => [`guestProfiles/${organizationId}-g${i}`, {organizationId, firstName: 'Guest', lastName: 'Bench' + i, phoneNumber: null,
        email: '', tags: [], notes: ''}]);
    await each(10, (organizationId, i) => [`reservations/${organizationId}-r${i}`, {organizationId, venueId: organizationId + '-venue', serviceDate: today,
        guestId: `${organizationId}-g${i % 5}`, guestName: {firstName: 'Guest', lastName: 'Bench' + i % 5}, guestsCount: 2, tableId: null, status: 'waiting', bookingType: 'service', bookingSource: 'floor', eventId: null, startsAt: now,
        endsAt: null, reservedBy: organizationId, createdBy: organizationId, deposit: 0, depositCurrency: '', tag: null, notes: ''}]);

    return people.length + count;
}
