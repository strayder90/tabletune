/**
 * What an organization can still write once its free trial is over or TableTune paused it: nothing, except the own profile and
 * the request for a plan. Every collection a team writes to is tried here, so a new one belongs in `byManager` or `byOwner`.
 *
 * Run with `npm run test:rules` (requires Java 21 or later).
 */
import {readFile} from 'node:fs/promises';

import {assertFails, assertSucceeds, initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {deleteDoc, doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch} from 'firebase/firestore';

const RULES = new URL('../../.config/firebase/firestore.rules', import.meta.url);
const OWNER = 'lock-owner';
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

let failures = 0;
const check = (assertion, word) => (operation, label) => assertion(operation).then(
    () => console.log(`  ✔ ${word}  ${label}`),
    (error) => {
        failures += 1;
        console.error(`  ✘ expected ${word} — ${label}\n${error}`);
    },
);
const allow = check(assertSucceeds, 'ALLOWED');
const deny = check(assertFails, 'DENIED');

const env = await initializeTestEnvironment({
    projectId: 'demo-tabletune', firestore: {host: '127.0.0.1', port: 8080, rules: await readFile(RULES, 'utf8')},
});
const unchecked = (write) => env.withSecurityRulesDisabled((ctx) => write(ctx.firestore()));
const ago = (time) => Timestamp.fromMillis(Date.now() - time);

const trial = (changes = {}) => ({
    name: 'Retro', slug: 'retro', status: 'trial', ownerId: OWNER, trialDays: 30, trialStartedAt: ago(DAY), pausedAt: null, plan: null,
    requestedPlan: null, planRequestedAt: null, requestedAt: null, createdBy: 'admin', createdAt: ago(200 * DAY), updatedAt: ago(DAY), ...changes,
});
/** Puts the record of the organization in this state. `null` leaves it without one. */
const given = (record) => unchecked((db) => record ? setDoc(doc(db, 'organizations', OWNER), record) : deleteDoc(doc(db, 'organizations', OWNER)));

const scope = {organizationId: OWNER, venueId: 'venue'};
const person = (uid, role, changes = {}) => ({uid, role, organizationId: OWNER, venueIds: ['venue'], isActive: true, ...changes});
const ALL = {venues: 15, floors: 15, tables: 15, events: 15, reservations: 15, schedule: 15, staff: 15};
const role = {organizationId: OWNER, name: 'Role', permissions: {events: 1}, capabilities: {}};
const booking = {...scope, eventId: 'event', guestId: 'guest', guestsCount: 2, status: 'confirmed', date: '2030-01-01', time: '19:00'};

/** What the writes change and delete. */
async function seed() {
    await env.clearFirestore();
    await unchecked(async (db) => {
        const documents = {
            [`users/${OWNER}`]: person(OWNER, 'venue_owner'),
            'users/admin': {uid: 'admin', role: 'super_admin'},
            'users/manager': person('manager', 'manager', {roleId: `${OWNER}:manager`}),
            'users/colleague': person('colleague', 'staff'),
            'users/leaver': person('leaver', 'staff'),
            [`roles/${OWNER}:manager`]: {...role, kind: 'manager', permissions: ALL},
            'roles/custom': role,
            // As much as the manager holds. The costliest role to hand out: every venue bit is compared.
            'roles/venues': {...role, permissions: ALL},
            'venues/venue': {organizationId: OWNER, ownerId: OWNER, name: 'Venue'},
            'venues/closed': {organizationId: OWNER, ownerId: OWNER, name: 'Closed'},
            'tables/table': {venueId: 'venue', label: 'T1', capacity: 4},
            'tables/old': {venueId: 'venue', label: 'T2', capacity: 4},
            'events/event': {...scope, name: 'Jazz'},
            'events/old': {...scope, name: 'Old'},
            'floorMaps/floor': {...scope, name: 'Floor'},
            'floorMaps/old': {...scope, name: 'Old'},
            'floorMaps/first': {ownerId: OWNER, name: 'From the first version'},
            'eventFloorMaps/old': {...scope, name: 'Copy'},
            'guestProfiles/guest': {organizationId: OWNER, firstName: 'Ana'},
            'guestProfiles/old': {organizationId: OWNER, firstName: 'Old'},
            'reservations/waiting': {...booking, tableId: null, status: 'waiting'},
            'reservations/old': {...booking, tableId: null, status: 'cancelled'},
        };

        for (const [path, data] of Object.entries(documents)) await setDoc(doc(db, path), data);
    });
}

/** A booking for a table, together with the lock that protects the table. */
function book(db, id) {
    const batch = writeBatch(db);

    batch.set(doc(db, 'reservations', id), {...booking, tableId: 'table'});
    batch.set(doc(db, 'reservationTableLocks/table'), {...scope, revision: 1, lastReservationId: id, entries: {[id]: {status: 'confirmed'}}});

    return batch.commit();
}

const byManager = {
    'adds a table': (db) => setDoc(doc(db, 'tables/new'), {venueId: 'venue', label: 'T9', capacity: 2}),
    'changes a table': (db) => updateDoc(doc(db, 'tables/table'), {capacity: 6}),
    'deletes a table': (db) => deleteDoc(doc(db, 'tables/old')),
    'adds an event': (db) => setDoc(doc(db, 'events/new'), {...scope, name: 'New'}),
    'changes an event': (db) => updateDoc(doc(db, 'events/event'), {name: 'Blues'}),
    'deletes an event': (db) => deleteDoc(doc(db, 'events/old')),
    'adds a floor': (db) => setDoc(doc(db, 'floorMaps/new'), {...scope, name: 'New'}),
    'changes a floor': (db) => updateDoc(doc(db, 'floorMaps/floor'), {name: 'Terrace'}),
    'deletes a floor': (db) => deleteDoc(doc(db, 'floorMaps/old')),
    'copies a floor for an event': (db) => setDoc(doc(db, 'eventFloorMaps/new'), {...scope, name: 'Copy'}),
    'adds a guest': (db) => setDoc(doc(db, 'guestProfiles/new'), {organizationId: OWNER, firstName: 'Bo'}),
    'changes a guest': (db) => updateDoc(doc(db, 'guestProfiles/guest'), {firstName: 'Anna'}),
    'deletes a guest': (db) => deleteDoc(doc(db, 'guestProfiles/old')),
    'books a table': (db) => book(db, 'new'),
    'adds somebody to the wait list': (db) => setDoc(doc(db, 'reservations/new-waiting'), {...booking, tableId: null, status: 'waiting'}),
    'changes a reservation': (db) => updateDoc(doc(db, 'reservations/waiting'), {notes: 'Window'}),
    'deletes a reservation': (db) => deleteDoc(doc(db, 'reservations/old')),
    'adds a colleague': (db) => setDoc(doc(db, 'users/new'), person('new', 'staff')),
    'changes a colleague': (db) => updateDoc(doc(db, 'users/colleague'), {firstName: 'Lena'}),
    'adds a colleague with a role that changes venues': (db) => setDoc(doc(db, 'users/deputy'), person('deputy', 'staff', {roleId: 'venues'})),
    'gives a colleague a role that changes venues': (db) => updateDoc(doc(db, 'users/colleague'), {roleId: 'venues'}),
    'deletes a colleague': (db) => deleteDoc(doc(db, 'users/leaver')),
    'changes a venue': (db) => updateDoc(doc(db, 'venues/venue'), {name: 'Renamed'}),
    'makes a default role': (db) => setDoc(doc(db, `roles/${OWNER}:staff`), {...role, kind: 'staff'}),
    'changes a role': (db) => updateDoc(doc(db, 'roles/custom'), {permissions: {events: 3}}),
    'adds a permission to the catalog': (db) => setDoc(doc(db, 'permissions/new'), {name: 'new'}),
    'writes to the activity log': (db) => setDoc(doc(db, 'activity_logs/new'), {...scope, userId: 'manager', action: 'x'}),
};

const byOwner = {
    'adds a venue': (db) => setDoc(doc(db, 'venues/new'), {organizationId: OWNER, ownerId: OWNER, name: 'New'}),
    'changes an own venue': (db) => updateDoc(doc(db, 'venues/venue'), {name: 'Again'}),
    'deletes a venue': (db) => deleteDoc(doc(db, 'venues/closed')),
    'books a table': (db) => book(db, 'owners'),
    'adds a custom role': (db) => setDoc(doc(db, 'roles/another'), role),
    'deletes a custom role': (db) => deleteDoc(doc(db, 'roles/custom')),
    'deletes the copy of a floor': (db) => deleteDoc(doc(db, 'eventFloorMaps/old')),
    'deletes the lock of a table': (db) => deleteDoc(doc(db, 'reservationTableLocks/table')),
    'adds a floor of the first version': (db) => setDoc(doc(db, 'floorMaps/second'), {ownerId: OWNER, name: 'Second'}),
    'changes a floor of the first version': (db) => updateDoc(doc(db, 'floorMaps/first'), {name: 'Changed'}),
    'deletes a floor of the first version': (db) => deleteDoc(doc(db, 'floorMaps/first')),
};

try {
    const as = (uid) => env.authenticatedContext(uid, {email: `${uid}@example.com`}).firestore();
    const [owner, manager, admin] = [OWNER, 'manager', 'admin'].map(as);
    const own = doc(owner, 'organizations', OWNER);
    const touch = () => updateDoc(doc(manager, 'tables/table'), {capacity: 5});

    const locked = {
        'the trial is over': trial({trialStartedAt: ago(40 * DAY)}),
        // Or an owner who holds back the start would get these days on top of the trial.
        'approved yesterday, but the owner has not started the trial': trial({trialStartedAt: null, createdAt: ago(DAY)}),
        'TableTune paused a customer with a plan': trial({status: 'active', plan: 'pro', pausedAt: ago(HOUR)}),
    };

    await seed();
    await unchecked((db) => setDoc(doc(db, 'reservationTableLocks/table'), {...scope, revision: 1, lastReservationId: 'x', entries: {}}));

    for (const [state, record] of Object.entries(locked)) {
        console.log(`\nLocked: ${state}`);
        await given(record);

        for (const [what, write] of Object.entries(byManager)) await deny(write(manager), `a manager ${what}`);
        for (const [what, write] of Object.entries(byOwner)) await deny(write(owner), `the owner ${what}`);
    }

    console.log('\nLocked, but still possible');
    await given(locked['the trial is over']);
    await allow(getDoc(doc(manager, 'organizations', OWNER)), 'a manager sees why');
    await allow(getDoc(doc(manager, 'reservations/waiting')), 'a manager reads a reservation');
    await allow(updateDoc(doc(manager, 'users/manager'), {firstName: 'Mia'}), 'a manager changes the own name');
    await allow(updateDoc(doc(owner, 'users', OWNER), {firstName: 'Olga'}), 'the owner changes the own name');
    await allow(updateDoc(own, {requestedPlan: 'pro', planRequestedAt: serverTimestamp(), updatedAt: serverTimestamp()}), 'the owner asks for a plan');
    await deny(touch(), 'asking alone opens nothing');
    await allow(setDoc(doc(owner, 'supportMessages', `${OWNER}_${Math.floor(Date.now() / 300_000)}`), {
        topic: 'question', text: 'How do I go on?', contact: 'olga@example.com', senderId: OWNER, senderName: 'Olga', account: `${OWNER}@example.com`,
        role: 'venue_owner', organizationId: OWNER, venueName: null, page: null, device: 'Mac', appVersion: null, status: 'new', createdAt: serverTimestamp(),
    }), 'the owner writes to TableTune');
    await allow(updateDoc(doc(admin, 'tables/table'), {capacity: 8}), 'the admin of TableTune changes a table');
    await allow(updateDoc(doc(admin, 'organizations', OWNER), {status: 'active', plan: 'pro', requestedPlan: null, planRequestedAt: null}), 'the admin turns the plan on');
    await allow(touch(), 'the team works again');

    console.log('\nAn owner who logs in for the first time long after the approval');
    await given(trial({trialStartedAt: null, createdAt: ago(40 * DAY)}));
    await allow(updateDoc(own, {trialStartedAt: serverTimestamp(), updatedAt: serverTimestamp()}), 'starts the trial');
    await allow(touch(), 'and can work from then on');

    console.log('\nThe last hours: never locked before the app, which waits for 06:00 at the venue');
    await given(trial({trialStartedAt: ago(30 * DAY + 25.5 * HOUR)}));
    await allow(touch(), '25 and a half hours after the last day');
    await given(trial({trialStartedAt: ago(30 * DAY + 26.5 * HOUR)}));
    await deny(touch(), '26 and a half hours after the last day');
    await given(trial({trialStartedAt: ago(40 * DAY), trialDays: 45}));
    await allow(touch(), 'after more free days were given');

    console.log('\nNever locked by accident');
    await given(null);
    await allow(touch(), 'an organization from before there were records');
    await given({name: 'Old', ownerId: OWNER, createdAt: ago(900 * DAY)});
    await allow(touch(), 'a record from before the trial');
    const withoutLength = trial({trialStartedAt: ago(20 * DAY)});
    delete withoutLength.trialDays;
    await given(withoutLength);
    await allow(touch(), 'a trial without a length counts 30 days');

    // The same writes once more: refused above because of the lock, not because they are wrong.
    for (const [who, db, writes] of [['a manager', manager, byManager], ['the owner', owner, byOwner]]) {
        console.log(`\nOpen: everything ${who} was refused`);
        await seed();
        await given(trial());

        for (const [what, write] of Object.entries(writes)) await allow(write(db), `${who} ${what}`);
    }
} finally {
    await env.cleanup();
}

console.log(`\norganization lock rules test run finished (failures: ${failures})`);
process.exitCode = failures ? 1 : 0;
