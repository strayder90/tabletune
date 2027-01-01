import {getFirestore, Timestamp} from 'firebase-admin/firestore';

import {openRestaurant, type Admin, type Restaurant} from '../e2e/organization';
import {DECOR_TYPES, type DecorElement, type ReservationStatus} from '@/types/firestore';

import {ANY_GUEST, bookingDetails, chooseProfile, contactOf, eventAt, guestNameOf, idOf} from './realistic';
import {writeAll} from './write';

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

/** Guest 12 of every dataset is "Clara Smith12", so a benchmark knows whom to look for. */
const legacyName = (index: number) => ({firstName: FIRST_NAMES[index % FIRST_NAMES.length]!, lastName: 'Smith' + index});
const isRealistic = chooseProfile() === 'realistic';
const guestName = isRealistic ? guestNameOf : legacyName;
/** Ids of the old profile share 44 characters, which makes the Firestore library compare them slowly. */
const nameId = (organizationId: string, kind: 'g' | 'r' | 'e' | 't', index: number) =>
    isRealistic ? idOf(organizationId, kind, index) : `${organizationId}-${kind}${index}`;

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
    /** How many bookings of today were not cancelled. */
    expected: number;
    /** Finds any guest on a page. */
    anyGuest: string;
    /** Finds anybody of the team on a page. */
    anyMember: string;
    /** What somebody types to find this guest, and nobody else. */
    guest: (index: number) => string;
    /** The booking of guest 19 waits for a table. */
    waitingId: string;
}

/** One organization of a given size and `PERF_FIXTURE_PROFILE`. Both together always give the same data, apart from ids and today's date. */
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

    const members = await Promise.all(Array.from({length: scale.users - 1}, (_, i) => {
        const name = isRealistic ? guestNameOf(i * 5 + 3) : {firstName: 'Member' + i};

        return r.addMember(i === 3 ? {custom: {}} : {kind: kinds[i % kinds.length], ...name});
    }));
    // Managers and hostesses take the bookings, and the owner helps out.
    const takers = isRealistic ? [...members.filter((_, i) => i % 3 !== 2 && i !== 3).slice(0, 7).map(({id}) => id), organizationId] : [organizationId];

    const tables = Array.from({length: scale.tables - venues.length + 1}, (_, i) => i ? nameId(organizationId, 't', i) : r.tableId);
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
    const nextEvent = isRealistic ? await seedVariedEvents(r, scale.events, venues) : await seedEvents(r, scale.events);
    await writeAll(scale.guests, (i) => {
        const contact = isRealistic ? contactOf(i) : {phoneNumber: null, email: `guest${i}@example.test`, tags: i % 10 ? [] : ['VIP'], notes: ''};

        return [db.doc('guestProfiles/' + nameId(organizationId, 'g', i)), {organizationId, ...guestName(i), ...contact, ...dates}];
    });
    const freeTable = tables[upstairs - 1]!;

    const expected = await seedReservations(r, tables.filter((id) => id !== freeTable), scale, nextEvent, takers);

    return {...r, levels: [tables.slice(0, upstairs), tables.slice(upstairs)], freeTable, expected,
        anyGuest: isRealistic ? `(?:${ANY_GUEST})` : 'Smith\\d', anyMember: isRealistic ? `(?:${ANY_GUEST})` : 'Member',
        guest: (index) => isRealistic ? Object.values(guestNameOf(index)).join(' ') : 'Smith' + index, waitingId: nameId(organizationId, 'r', 19)};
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

/** Like `seedEvents`, but at all venues, with some still to come and most of the others never closed. */
async function seedVariedEvents(r: Restaurant, count: number, venues: string[]): Promise<string> {
    const events = Array.from({length: count}, (_, i) => eventAt(i, count, venues.length));
    const ids: string[] = [];

    for (const {name, weeksAgo, status, venue} of events) {
        ids.push(await r.addEvent({name, status, venueId: venues[venue], floorId: r.floorId, startsIn: 48 - weeksAgo * 7 * 24}));
    }

    return ids[0]!;
}

/** Today's restaurant bookings, those of earlier days, and bookings for the next event, which are what the reports count. Answers how many of today's are active. */
async function seedReservations({organizationId, venueId, today}: Restaurant, booked: string[], {daily, guests, history}: Scale, eventId: string, takers: string[]): Promise<number> {
    const db = getFirestore();
    const hour = Math.floor(Date.now() / HOUR) * HOUR;
    const locks = new Map<string, Record<string, object>>();
    let expected = daily;

    await writeAll(daily + history * HISTORY_PER_DAY, (i) => {
        const id = nameId(organizationId, 'r', i);
        const days = i < daily ? 0 : 1 + Math.floor((i - daily) / HISTORY_PER_DAY);
        const isWaiting = !days && i % 20 === 19;
        const round = days ? 0 : Math.floor(i / booked.length);
        const tableId = isWaiting ? null : booked[i % booked.length]!;
        const start = hour - days * DAY + round * 2 * HOUR;
        const end = start + 1.5 * HOUR;
        // Guests of the first round are seated. Nobody who is still expected may lose the table while the benchmark runs.
        const usual: ReservationStatus = days ? 'completed' : isWaiting ? 'waiting' : round ? 'confirmed' : 'checked_in';
        const details = isRealistic ? bookingDetails(i, {days, round, isWaiting}, takers)
            : {status: usual, guestsCount: 2 + i % 3, notes: '', reservedBy: organizationId, tag: null, keepsTable: Boolean(tableId && !days)};
        const {status, keepsTable, reservedBy, ...others} = details;
        const serviceDate = new Date(Date.parse(today) - days * DAY).toISOString().slice(0, 10);

        if (!days && status === 'cancelled') expected -= 1;
        if (tableId && keepsTable) {
            locks.set(tableId, {...locks.get(tableId), [id]: {kind: 'service', eventId: null, start, end, serviceDate, status}});
        }

        return [db.doc('reservations/' + id), {
            organizationId, venueId, serviceDate, guestId: nameId(organizationId, 'g', i % guests), guestName: guestName(i % guests), ...others, tableId: keepsTable ? tableId : null, status,
            bookingType: 'service', bookingSource: 'floor', eventId: null, startsAt: Timestamp.fromMillis(start), endsAt: Timestamp.fromMillis(end),
            reservedBy, createdBy: reservedBy, deposit: 0, depositCurrency: '',
            createdAt: Timestamp.fromMillis(start - DAY), updatedAt: Timestamp.fromMillis(start - DAY),
        }];
    });
    const eventDay = (await db.doc('events/' + eventId).get()).get('startDate') as string;

    await writeAll(Math.ceil(daily / 3), (i) => [db.doc('reservations/' + nameId(organizationId, 'e', i)), {
        organizationId, venueId, eventId, date: eventDay.slice(0, 10), time: eventDay.slice(11, 16), guestId: nameId(organizationId, 'g', i % guests),
        guestName: guestName(i % guests), guestsCount: 2 + i % 3, tableId: null, status: 'waiting', reservedBy: organizationId, createdBy: organizationId, deposit: 0, depositCurrency: '',
        tag: null, notes: '', createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
    }]);
    const entries = [...locks];

    await writeAll(entries.length, (i) => [db.doc('reservationTableLocks/' + entries[i]![0]), {
        organizationId, venueId, revision: 1, lastReservationId: Object.keys(entries[i]![1]).at(-1)!, entries: entries[i]![1],
    }]);

    return expected;
}

/** Years of reports: an event every week that 333 parties booked in the four weeks before it, and restaurant bookings, which no report counts. */
export const REPORTS = {weeks: 156, perEvent: 333, guests: 5_000, team: 30, serviceDays: 365, servicePerDay: 100};

/** Answers how many event bookings were made on each day, by its number counted back from today. */
export async function seedYearsOfEvents(r: Restaurant): Promise<Map<number, number>> {
    const db = getFirestore();
    const {organizationId, venueId} = r;
    const {weeks, perEvent, guests, team, serviceDays, servicePerDay} = REPORTS;
    const noon = new Date().setUTCHours(12, 0, 0, 0);
    const members = await Promise.all(Array.from({length: team}, (_, i) => r.addMember({kind: 'hostess', firstName: 'Member' + i})));
    const events: string[] = [];
    const perDay = new Map<number, number>();

    for (let week = 0; week < weeks; week++) events.push(await r.addEvent({name: 'Night ' + week, startsIn: -week * 7 * 24, status: week ? 'completed' : 'confirmed'}));
    await writeAll(weeks * perEvent, (i) => {
        const week = Math.floor(i / perEvent);
        const daysAgo = week * 7 + i % 28;
        const madeAt = Timestamp.fromMillis(noon - daysAgo * DAY);

        perDay.set(daysAgo, (perDay.get(daysAgo) ?? 0) + 1);

        return [db.doc(`reservations/${organizationId}-y${i}`), {
            organizationId, venueId, eventId: events[week]!, date: new Date(noon - week * 7 * DAY).toISOString().slice(0, 10), time: '21:00', guestId: `${organizationId}-g${i * 7 % guests}`,
            guestName: guestName(i * 7 % guests), guestsCount: 2 + i % 3, tableId: null, status: i % 9 ? 'completed' : 'cancelled', reservedBy: members[i % team]!.id, createdBy: organizationId,
            deposit: 0, depositCurrency: '', tag: null, notes: '', createdAt: madeAt, updatedAt: madeAt,
        }];
    });
    await writeAll(serviceDays * servicePerDay, (i) => {
        const madeAt = Timestamp.fromMillis(noon - i % serviceDays * DAY);

        return [db.doc(`reservations/${organizationId}-s${i}`), {
            organizationId, venueId, serviceDate: madeAt.toDate().toISOString().slice(0, 10), guestId: `${organizationId}-g${i % guests}`, guestName: guestName(i % guests), guestsCount: 2,
            tableId: null, status: 'completed', bookingType: 'service', bookingSource: 'floor', eventId: null, startsAt: madeAt, endsAt: madeAt, reservedBy: organizationId,
            createdBy: organizationId, deposit: 0, depositCurrency: '', tag: null, notes: '', createdAt: madeAt, updatedAt: madeAt,
        }];
    });

    return perDay;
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
    const payers = Array.from({length: count}, (_, i) => i).filter((i) => !isOnTrial(i));
    const quarterOf = (month: number) => Math.floor((now.toMillis() - month * 30 * DAY) / (15 * 60_000));

    // What the app itself keeps up to date with every payment.
    await db.doc('payments/~summary').set({
        updatedAt: now, paidUntilByCustomer: Object.fromEntries(payers.map((i) => ['org' + i, Timestamp.fromMillis(now.toMillis() + 30 * DAY)])),
        centsByQuarter: Object.fromEntries(Array.from({length: 12}, (_, month) => [quarterOf(month), 4900 * payers.length])),
    });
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
