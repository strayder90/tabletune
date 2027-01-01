/** Bookings and floor plans as they end up in the database. Only the database is a double, and it runs the real transactions. */
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {duplicateFloorMap, importFloorPlan, saveFloorPlan} from '@/services/floorPlanPersistence';
import {addSecondFloor, deleteFloorMap, getFloorMapUsage, setActiveFloorMap} from '@/services/floorMaps';
import {
    createReservation, createServiceReservation, deleteReservation, findReservedTable, freeTable, getScheduleReservations, moveReservationToWaitingList, updateReservation,
    updateServiceReservation,
} from '@/services/reservations';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {updateGuest} from '@/services/guests';
import type {CreateReservationInput, CreateServiceReservationInput, GuestProfile, ScheduleReservation} from '@/types/firestore';
import {addLocalDays} from '@/utils/venue-time';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));

const day = addLocalDays(new Date().toISOString().slice(0, 10), 7);
const dinner = (changes: object = {}) => ({
    organizationId: 'org', venueId: 'bar', tableId: 't1', guestId: 'ada', guestsCount: 2, serviceDate: day,
    startsAt: `${day}T18:00:00.000Z`, endsAt: `${day}T20:00:00.000Z`, createdBy: 'mia', reservedBy: 'mia', ...changes,
}) as CreateServiceReservationInput;
const booking = (id: string) => db().read(`reservations/${id}`);
const lockEntries = (tableId: string) => Object.keys((db().read(`reservationTableLocks/${tableId}`)?.entries ?? {}) as object);

beforeEach(() => {
    world.db = createFakeFirestore();
    db().colleague.save('venues/bar', {organizationId: 'org', timeZone: 'UTC'});
    for (const id of ['t1', 't2']) db().colleague.save(`tables/${id}`, {venueId: 'bar', floorMapId: 'hall', label: id, capacity: 4, shape: 'round'});
});

describe('a restaurant booking', () => {
    test('keeps its table for its time, and a second one for the same time is told why it cannot have it', async () => {
        await createServiceReservation(dinner());

        await expect(createServiceReservation(dinner({guestId: 'ben'}))).rejects.toMatchObject({code: 'reservation/table-conflict'});
        expect(db().list('reservations')).toHaveLength(1);
    });

    test('moves to another table and leaves the old one free for others', async () => {
        const id = await createServiceReservation(dinner());

        await updateServiceReservation(id, {tableId: 't2'});
        expect(booking(id)).toMatchObject({tableId: 't2'});
        expect([lockEntries('t1'), lockEntries('t2')]).toEqual([[], [id]]);
        await expect(createServiceReservation(dinner({guestId: 'ben'}))).resolves.toBeDefined();
    });

    test('cannot move onto a taken table, and stays where it was', async () => {
        const id = await createServiceReservation(dinner());

        await createServiceReservation(dinner({guestId: 'ben', tableId: 't2'}));
        await expect(updateServiceReservation(id, {tableId: 't2'})).rejects.toMatchObject({code: 'reservation/table-conflict'});
        expect(booking(id)).toMatchObject({tableId: 't1'});
    });

    test('takes no table when it is entered after the guests have left', async () => {
        const id = await createServiceReservation(dinner({status: 'completed'}));

        expect(booking(id)).toMatchObject({status: 'completed', tableId: null});
        expect(lockEntries('t1')).toEqual([]);
    });

    test('waiting, cancelled or deleted, it gives its table back', async () => {
        const [first, second] = [await createServiceReservation(dinner()), await createServiceReservation(dinner({tableId: 't2'}))];

        await moveReservationToWaitingList(first);
        await deleteReservation(second);
        expect(booking(first)).toMatchObject({status: 'waiting', tableId: null});
        expect(booking(second)).toBeUndefined();
        expect([lockEntries('t1'), lockEntries('t2')]).toEqual([[], []]);
    });

    test('a table is freed without losing the booking', async () => {
        const id = await createServiceReservation(dinner());

        await freeTable(id);
        expect(booking(id)).toMatchObject({guestId: 'ada', tableId: null});
        expect(lockEntries('t1')).toEqual([]);
    });

    test('keeps its time when the new one is no time', async () => {
        const id = await createServiceReservation(dinner());

        await expect(updateServiceReservation(id, {startsAt: 'soon'})).rejects.toMatchObject({code: 'reservation/invalid-time'});
        expect(booking(id)).toMatchObject({tableId: 't1', guestsCount: 2});
        expect(lockEntries('t1')).toEqual([id]);
    });

    test('with a time that is no time is refused before anything is saved', async () => {
        await expect(createServiceReservation(dinner({startsAt: 'soon'}))).rejects.toMatchObject({code: 'reservation/invalid-time'});
        expect(db().list('reservations')).toEqual([]);
        expect(lockEntries('t1')).toEqual([]);
    });
});

describe('what a booking may never do', () => {
    test.each([
        ['without an organization', {organizationId: ''}],
        ['without a venue', {venueId: ''}],
        ['at a venue of another organization', {organizationId: 'rival'}],
    ])('be saved %s', async (_, changes) => {
        await expect(createServiceReservation(dinner(changes))).rejects.toMatchObject({code: expect.stringMatching(/^reservation\/invalid/) as string});
        expect(db().list('reservations')).toEqual([]);
    });

    test('take a table whose lock belongs to another organization', async () => {
        db().colleague.save('reservationTableLocks/t1', {organizationId: 'rival', venueId: 'bar', revision: 1, entries: {}});

        await expect(createServiceReservation(dinner())).rejects.toMatchObject({code: 'reservation/invalid-scope'});
        expect(db().list('reservations')).toEqual([]);
    });
});

describe('a refused save', () => {
    const REFUSED = {code: 'permission-denied'};

    test.each([
        ['a new event booking', () => createReservation({...dinner(), eventId: 'gala'} as unknown as Parameters<typeof createReservation>[0])],
        ['a new restaurant booking', () => createServiceReservation(dinner())],
        ['a change', () => updateReservation('kept', {status: 'confirmed'})],
        ['a change of a restaurant booking', () => updateServiceReservation('kept', {guestsCount: 3})],
        ['freeing a table', () => freeTable('kept')],
        ['the waiting list', () => moveReservationToWaitingList('kept')],
        ['deleting', () => deleteReservation('kept')],
        ['the question whether a table is booked', () => findReservedTable(['t1'], 'org')],
    ])('says so for %s and changes nothing', async (_, save) => {
        db().colleague.save('reservations/kept', {...dinner(), status: 'pending'});
        const before = db().list('reservations');

        db().refuseSaves('permission-denied');
        db().refuseReads('permission-denied');
        await expect(save()).rejects.toMatchObject(REFUSED);
        expect(db().list('reservations')).toEqual(before);
    });

    test('explains a full table in its own words, also for a change', async () => {
        const id = await createServiceReservation(dinner());

        await expect(updateReservation(id, {guestsCount: 9})).rejects.toMatchObject({code: 'reservation/capacity'});
        expect(booking(id)).toMatchObject({guestsCount: 2});
    });
});

describe('saving a floor plan', () => {
    const table = {label: '9', shape: 'round', capacity: 2, positionX: 10, positionY: 20, venueId: 'bar', floorMapId: 'hall'} as
        Parameters<typeof saveFloorPlan>[1]['creates'][number]['input'];

    beforeEach(() => db().colleague.save('floorMaps/hall', {
        organizationId: 'org', venueId: 'bar', name: 'Hall', activeMap: true, backgroundColor: '#123456', objectOrder: ['table:t1', 'table:t2'],
    }));

    test('saves new, changed and removed tables with the floor in one step, and the floor names the new table by its stored id', async () => {
        const ids = await saveFloorPlan('hall', {
            floor: {objectOrder: ['table:t1', 'table:draft', 'table:t2']}, creates: [{id: 'draft', input: table}],
            updates: [{id: 't1', changes: {label: 'Window'}}], removes: ['t2'],
        });
        const stored = ids.get('draft')!;

        expect(db().read(`tables/${stored}`)).toMatchObject({label: '9', positionX: 10});
        expect(db().read('tables/t1')).toMatchObject({label: 'Window', capacity: 4});
        expect(db().read('tables/t2')).toBeUndefined();
        expect(db().read('floorMaps/hall')).toMatchObject({name: 'Hall', objectOrder: ['table:t1', `table:${stored}`]});
    });

    test('leaves the floor alone when only tables changed', async () => {
        const before = db().read('floorMaps/hall');

        await saveFloorPlan('hall', {creates: [], updates: [{id: 't1', changes: {label: 'Window'}}], removes: []});
        expect(db().read('floorMaps/hall')).toBe(before);
    });

    test('saves nothing at all when it is refused', async () => {
        db().refuseSaves('permission-denied');
        await expect(saveFloorPlan('hall', {floor: {backgroundColor: '#ffffff'}, creates: [{id: 'draft', input: table}], updates: [], removes: ['t1']}))
            .rejects.toMatchObject({code: 'permission-denied'});
        expect(db().list('tables').map(({id}) => id)).toEqual(['t1', 't2']);
        expect(db().read('floorMaps/hall')).toMatchObject({backgroundColor: '#123456'});
    });

    test('a copy has both floors and its own tables, and is not in use', async () => {
        db().colleague.save('floorMaps/hall', {secondLevel: {backgroundColor: '#654321', objectOrder: ['table:t2']}});
        db().colleague.save('tables/t2', {level: 2, width: 80, height: 40, rotation: 90, positionX: 5, positionY: 6, diameter: 30});
        const copyId = await duplicateFloorMap('hall', 'Hall copy');
        const copy = db().read(`floorMaps/${copyId}`)!;
        const tables = db().list('tables').filter(({floorMapId}) => floorMapId === copyId);
        const upstairs = tables.find(({level}) => level === 2)!;

        expect(copy).toMatchObject({name: 'Hall copy', organizationId: 'org', venueId: 'bar', activeMap: false, backgroundColor: '#123456'});
        expect(copy.secondLevel).toMatchObject({backgroundColor: '#654321', objectOrder: [`table:${upstairs.id as string}`]});
        expect(copy).not.toHaveProperty('createdBy');
        expect(tables).toHaveLength(2);
        expect(upstairs).toMatchObject({label: 't2', width: 80, height: 40, rotation: 90, positionX: 5, positionY: 6, diameter: 30});
        expect(db().read('floorMaps/hall')).toMatchObject({activeMap: true});
    });

    test('a map that is gone cannot be copied', async () => {
        await expect(duplicateFloorMap('gone', 'Copy')).rejects.toMatchObject({code: 'not-found'});
    });

    test('an import that is refused leaves no half of a floor', async () => {
        db().refuseSaves('unavailable');
        await expect(importFloorPlan({organizationId: 'org', venueId: 'bar', name: 'Plan'} as Parameters<typeof importFloorPlan>[0], [table]))
            .rejects.toMatchObject({code: 'unconfirmed'});
        expect(db().list('floorMaps')).toHaveLength(1);
        expect(db().list('tables')).toHaveLength(2);
    });

    test('only one map of a venue is in use, and those of other venues keep their state', async () => {
        db().colleague.save('floorMaps/roof', {organizationId: 'org', venueId: 'bar', activeMap: false});
        db().colleague.save('floorMaps/club', {organizationId: 'org', venueId: 'club', activeMap: true});
        await setActiveFloorMap('bar', 'roof', true);
        expect(['hall', 'roof', 'club'].map((id) => db().read(`floorMaps/${id}`)?.activeMap)).toEqual([false, true, true]);
    });

    test('a floor that a colleague has put in use already stays in use, and can be taken out of use', async () => {
        await setActiveFloorMap('bar', 'hall', true);
        expect(db().read('floorMaps/hall')).toMatchObject({activeMap: true});
        await setActiveFloorMap('bar', 'hall', false);
        expect(db().read('floorMaps/hall')).toMatchObject({activeMap: false});
        await expect(setActiveFloorMap('bar', 'gone', true)).rejects.toMatchObject({code: 'not-found'});
        db().refuseSaves('permission-denied');
        await expect(setActiveFloorMap('bar', 'hall', true)).rejects.toMatchObject({code: 'permission-denied'});
    });

    test('a second floor is added once, to a map that still exists', async () => {
        const upstairs = {secondLevel: {backgroundColor: '#ffffff'}} as unknown as Parameters<typeof addSecondFloor>[1];

        await expect(addSecondFloor('gone', upstairs)).rejects.toMatchObject({code: 'not-found'});
        await addSecondFloor('hall', upstairs);
        await expect(addSecondFloor('hall', upstairs)).rejects.toMatchObject({code: 'already-exists'});
        db().refuseSaves('permission-denied');
        await expect(addSecondFloor('hall', upstairs)).rejects.toMatchObject({code: 'permission-denied'});
    });

    test('a map that is gone is used by no event', async () => {
        await expect(getFloorMapUsage('gone')).resolves.toEqual([]);
    });

    test('a map with a booked table stays, and deleting one that is already gone is no error', async () => {
        db().colleague.save('reservations/old', {organizationId: 'org', venueId: 'bar', tableId: 't1', status: 'completed'});
        await expect(deleteFloorMap('hall')).rejects.toMatchObject({code: 'floor-map-reserved', message: expect.stringContaining('table t1') as string});
        expect(db().read('floorMaps/hall')).toBeDefined();
        await expect(deleteFloorMap('gone')).resolves.toBeUndefined();

        db().colleague.remove('reservations/old');
        await deleteFloorMap('hall');
        expect([db().list('floorMaps'), db().list('tables')]).toEqual([[], []]);
    });
});

describe('a booking for an event', () => {
    const party = (changes: object = {}) => ({organizationId: 'org', venueId: 'bar', eventId: 'gala', date: day, time: '21:00', tableId: 't1', guestId: 'ada', guestsCount: 2,
        status: 'confirmed', createdBy: 'mia', reservedBy: 'mia', ...changes}) as CreateReservationInput;

    beforeEach(() => db().colleague.save('events/gala', {organizationId: 'org', venueId: 'bar', name: 'Gala', status: 'confirmed', startDate: `${day}T20:00:00`, endDate: `${day}T23:00:00`}));

    test('is told why it cannot have a taken table, when it is made and when it is moved', async () => {
        await createReservation(party());
        await expect(createReservation(party({guestId: 'ben'}))).rejects.toMatchObject({code: 'reservation/table-conflict'});
        const other = await createReservation(party({guestId: 'ben', tableId: 't2'}));

        await expect(updateReservation(other, {tableId: 't1'})).rejects.toMatchObject({code: 'reservation/table-conflict'});
        expect(booking(other)).toMatchObject({tableId: 't2'});
    });

    test('that was given a table meanwhile is not moved by somebody who still saw it waiting', async () => {
        const id = await createReservation(party({tableId: null, status: 'waiting'}));
        const scope = {eventId: 'gala', organizationId: 'org', venueId: 'bar'};

        await updateReservation(id, {tableId: 't1', status: 'confirmed'}, scope as never);
        await expect(updateReservation(id, {tableId: 't2', status: 'confirmed'}, scope as never)).rejects.toMatchObject({code: 'reservation/not-available'});
        expect(booking(id)).toMatchObject({tableId: 't1'});
    });
});

test('a table that somebody else freed meanwhile says so', async () => {
    const id = await createServiceReservation(dinner());

    await freeTable(id);
    await updateServiceReservation(id, {status: 'completed'});
    await expect(freeTable(id)).rejects.toMatchObject({code: 'reservation/not-available'});
});

describe('the schedule of a few days', () => {
    beforeEach(async () => {
        db().colleague.save('events/gala', {organizationId: 'org', venueId: 'bar', name: 'Gala', status: 'confirmed', startDate: `${day}T20:00:00`, endDate: `${day}T23:00:00`});
        await createServiceReservation(dinner());
        await createReservation({organizationId: 'org', venueId: 'bar', eventId: 'gala', date: day, time: '21:30', tableId: 't2', guestId: 'ben', guestsCount: 2,
            status: 'confirmed', createdBy: 'mia', reservedBy: 'mia'} as CreateReservationInput);
    });

    test('has the guests from day to day and those of the event, and nobody from another venue or organization', async () => {
        db().colleague.save('reservations/elsewhere', {...db().list('reservations')[0], venueId: 'club'});
        db().colleague.save('reservations/foreign', {...db().list('reservations')[0], organizationId: 'rival'});
        const found = await getScheduleReservations('org', 'bar', day, day);

        expect(found.map(({guestId}) => guestId).sort()).toEqual(['ada', 'ben']);
        await expect(getScheduleReservations('org', 'bar', addLocalDays(day, 1), addLocalDays(day, 2))).resolves.toEqual([]);
    });

    test('that cannot be read is an error, never an empty day', async () => {
        db().refuseReads('permission-denied');
        await expect(getScheduleReservations('org', 'bar', day, day)).rejects.toMatchObject({code: 'permission-denied'});
        db().refuseReads('failed-precondition');
        await expect(getScheduleReservations('org', 'bar', day, day)).rejects.toMatchObject({code: 'failed-precondition'});
    });
});

describe('a form that was open while a colleague saved something else', () => {
    /** The booking as the form showed it when it was opened. */
    const shown = async (id: string) => (await getScheduleReservations('org', 'bar', day, day)).find((item) => item.id === id)!;
    const save = (seen: ScheduleReservation, changes: object) => updateServiceReservation(seen.id, {
        tableId: 't1', status: 'confirmed', guestsCount: 2, notes: '', serviceDate: day, startsAt: `${day}T18:00:00.000Z`, endsAt: `${day}T20:00:00.000Z`,
        reservedBy: 'mia', ...changes,
    }, undefined, undefined, seen);
    let seen: ScheduleReservation;

    beforeEach(async () => { seen = await shown(await createServiceReservation(dinner({status: 'confirmed'}))); });

    test('keeps what both changed', async () => {
        await updateServiceReservation(seen.id, {guestsCount: 4, tableId: 't2'});
        await save(seen, {notes: 'Window seat'});
        expect(booking(seen.id)).toMatchObject({notes: 'Window seat', guestsCount: 4, tableId: 't2'});
        expect([lockEntries('t1'), lockEntries('t2')]).toEqual([[], [seen.id]]);
    });

    test('writes nothing when both changed the same, and the own version once people have seen the other one', async () => {
        await updateServiceReservation(seen.id, {guestsCount: 4});
        await expect(save(seen, {guestsCount: 3, notes: 'Window seat'})).rejects.toMatchObject({code: 'changed-meanwhile', current: {guestsCount: 4}});
        expect(booking(seen.id)).toMatchObject({guestsCount: 4});
        expect(booking(seen.id)?.notes).toBeUndefined();

        await save({...seen, guestsCount: 4}, {guestsCount: 3, notes: 'Window seat'});
        expect(booking(seen.id)).toMatchObject({guestsCount: 3, notes: 'Window seat'});
    });

    test('has nothing to ask when both entered the same', async () => {
        await updateServiceReservation(seen.id, {guestsCount: 4});
        await expect(save(seen, {guestsCount: 4})).resolves.toBeUndefined();
    });

    test('compares start and end as one: a new start does not get the end of somebody else', async () => {
        await updateServiceReservation(seen.id, {endsAt: `${day}T22:00:00.000Z`});
        await expect(save(seen, {startsAt: `${day}T17:00:00.000Z`, endsAt: `${day}T19:00:00.000Z`}))
            .rejects.toMatchObject({current: {startsAt: `${day}T18:00:00.000Z`, endsAt: `${day}T22:00:00.000Z`}});
        expect(booking(seen.id)).toMatchObject({endsAt: expect.anything()});
    });

    test('seats the guests at the table a colleague has moved them to', async () => {
        await updateServiceReservation(seen.id, {tableId: 't2'});
        await save(seen, {status: 'checked_in'});
        expect(booking(seen.id)).toMatchObject({status: 'checked_in', tableId: 't2'});
    });

    test('never seats guests without a table: after the question they get the one the form shows', async () => {
        await freeTable(seen.id);
        await expect(save(seen, {status: 'checked_in'})).rejects.toMatchObject({current: {status: 'waiting', tableId: null}});

        await save({...seen, status: 'waiting', tableId: null} as ScheduleReservation, {status: 'checked_in'});
        expect(booking(seen.id)).toMatchObject({status: 'checked_in', tableId: 't1'});
        expect(lockEntries('t1')).toEqual([seen.id]);
    });

    test('still refuses more guests than the table of the colleague has seats', async () => {
        db().colleague.save('tables/t2', {venueId: 'bar', floorMapId: 'hall', label: 't2', capacity: 2, shape: 'round'});
        await updateServiceReservation(seen.id, {tableId: 't2'});
        await expect(save(seen, {guestsCount: 4})).rejects.toMatchObject({code: 'reservation/capacity'});
    });

    test('does not put guests on the waiting list who were checked in meanwhile', async () => {
        await updateServiceReservation(seen.id, {status: 'checked_in'});
        await expect(moveReservationToWaitingList(seen.id, {notes: 'Called'}, seen)).rejects.toMatchObject({current: {status: 'checked_in'}});
        expect(booking(seen.id)).toMatchObject({status: 'checked_in', tableId: 't1'});
    });

    test('keeps the table of guests who became late while the form was open', async () => {
        vi.useFakeTimers({now: Date.parse(`${day}T19:10:00.000Z`), toFake: ['Date']});

        try {
            await save(seen, {startsAt: `${day}T19:30:00.000Z`, endsAt: `${day}T21:30:00.000Z`});
            expect(booking(seen.id)).toMatchObject({tableId: 't1', status: 'confirmed'});
        } finally {
            vi.useRealTimers();
        }
    });

    test('asks for the contact details of a guest in the same way', async () => {
        const ada = {id: 'ada', organizationId: 'org', firstName: 'Ada', lastName: 'Kos', phoneNumber: '1', email: ''} as GuestProfile;

        db().colleague.save('guestProfiles/ada', {...ada, phoneNumber: '2'});
        await updateGuest('ada', {email: 'ada@example.com'}, undefined, ada);
        expect(db().read('guestProfiles/ada')).toMatchObject({phoneNumber: '2', email: 'ada@example.com'});

        await expect(updateGuest('ada', {phoneNumber: '3'}, undefined, ada)).rejects.toMatchObject({code: 'changed-meanwhile', current: {phoneNumber: '2'}});
        await updateGuest('ada', {phoneNumber: '3'}, undefined, {...ada, phoneNumber: '2'});
        expect(db().read('guestProfiles/ada')).toMatchObject({phoneNumber: '3'});
        await expect(updateGuest('gone', {phoneNumber: '3'}, undefined, ada)).rejects.toMatchObject({code: 'not-found'});
    });
});
