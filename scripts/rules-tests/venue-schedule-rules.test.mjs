/**
 * Firestore Security Rules tests — venue permissions of team members and the
 * separate Scheduler permission.
 *
 *   • A team member changes only venues they are assigned to, with the matching
 *     bit, and never moves a venue to another owner or organization.
 *   • A venue they create belongs to the owner, and the same commit may assign
 *     it to them. Existing venues can never be self-assigned.
 *   • A manager can only hand out venue write bits their own role holds.
 *     Nor can they get them by making anybody an owner or changing their own role.
 *   • Only the owner adds and deletes custom roles; managers adjust them. The
 *     default roles can't be deleted, and no role changes its `kind`.
 *   • The floor copy of a new event needs the same permission as the event.
 *   • Reservations accept the `reservations` OR the `schedule` bit; `schedule`
 *     CREATE also moves bookings, but changes nothing else about them.
 *   • The name of a guest on a booking is a first and a last name, nothing more.
 *   • A role without a `schedule` key falls back to `reservations`.
 *
 * Run with: npm run test:rules (see users-rules.test.mjs for hosts without Java)
 */
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

import {assertFails, assertSucceeds, initializeTestEnvironment} from '@firebase/rules-unit-testing';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RULES_PATH = path.join(__dirname, '..', '..', '.config', 'firebase', 'firestore.rules');

const ORG = 'vs-org';
const OTHER_ORG = 'vs-other-org';
const OWNER = 'vs-owner';
const VENUE = 'vs-venue';
const OTHER_VENUE = 'vs-unassigned-venue';

let testEnv;
let revision = 0;

async function check(expectation, operation, label) {
    try {
        await expectation(operation);
        console.log(`  ✔ ${expectation === assertSucceeds ? 'ALLOWED ' : 'DENIED  '} ${label}`);
    } catch (error) {
        console.error(`  ✘ UNEXPECTED — ${label}\n${error}`);
        process.exitCode = 1;
    }
}

const allow = (operation, label) => check(assertSucceeds, operation, label);
const deny = (operation, label) => check(assertFails, operation, label);
const as = (uid) => testEnv.authenticatedContext(uid).firestore();
const seed = (write) => testEnv.withSecurityRulesDisabled((context) => write(context.firestore()));

/** A team member whose role has exactly these masks. */
async function member(uid, permissions, {role = 'manager', venueIds = [VENUE]} = {}) {
    await seed(async (fs) => {
        await fs.doc(`roles/${ORG}:${uid}`).set({name: uid, permissions, capabilities: {}, organizationId: ORG, kind: 'manager'});
        await fs.doc(`users/${uid}`).set({uid, role, organizationId: ORG, roleId: `${ORG}:${uid}`, venueIds, isActive: true});
    });

    return as(uid);
}

async function venues() {
    console.log('\n1 — venues: update and delete only where assigned, with the bit');
    const viewer = await member('vs-venue-viewer', {venues: 1});
    const editor = await member('vs-venue-editor', {venues: 5});
    const remover = await member('vs-venue-remover', {venues: 15});
    const outsider = await member('vs-venue-unassigned', {venues: 15}, {venueIds: []});

    await deny(viewer.doc(`venues/${VENUE}`).update({name: 'x'}), 'view only cannot update');
    await allow(editor.doc(`venues/${VENUE}`).update({name: 'Edited'}), 'update bit edits an assigned venue');
    await deny(editor.doc(`venues/${OTHER_VENUE}`).update({name: 'x'}), 'update bit cannot edit an unassigned venue');
    await deny(editor.doc(`venues/${VENUE}`).update({ownerId: 'vs-venue-editor'}), 'a member cannot take over a venue');
    await deny(editor.doc(`venues/${VENUE}`).update({organizationId: OTHER_ORG}), 'a member cannot move a venue to another organization');
    await deny(editor.doc(`venues/${VENUE}`).delete(), 'update bit cannot delete');
    await deny(outsider.doc(`venues/${VENUE}`).update({name: 'x'}), 'all bits without assignment cannot update');
    await deny(outsider.doc(`venues/${VENUE}`).delete(), 'all bits without assignment cannot delete');

    const foreign = await member('vs-venue-foreign', {venues: 15}, {venueIds: ['vs-foreign-venue']});
    await deny(foreign.doc('venues/vs-foreign-venue').update({name: 'x'}), 'a stale assignment in another organization grants nothing');

    await seed((fs) => fs.doc('venues/vs-disposable').set({name: 'Old', ownerId: OWNER, organizationId: ORG}));
    await seed((fs) => fs.doc('users/vs-venue-remover').update({venueIds: ['vs-disposable']}));
    await allow(remover.doc('venues/vs-disposable').delete(), 'delete bit deletes an assigned venue');
}

async function venueCreation() {
    console.log('\n2 — venues: a member creates for the owner and is assigned to the new venue only');
    const creator = await member('vs-creator', {venues: 3}, {role: 'staff'});
    const viewer = await member('vs-creator-viewer', {venues: 1}, {role: 'staff'});
    const venue = {name: 'New', ownerId: OWNER, organizationId: ORG};
    const create = (fs, uid, id, data, venueIds) => {
        const batch = fs.batch();

        batch.set(fs.doc(`venues/${id}`), data);
        batch.update(fs.doc(`users/${uid}`), {venueIds});

        return batch.commit();
    };

    await deny(create(viewer, 'vs-creator-viewer', 'vs-new-0', venue, [VENUE, 'vs-new-0']), 'view only cannot create');
    await deny(create(creator, 'vs-creator', 'vs-new-1', {...venue, ownerId: 'vs-creator-viewer'}, [VENUE, 'vs-new-1']), 'the owner must be a venue owner of the organization');
    await deny(create(creator, 'vs-creator', 'vs-new-1', {...venue, ownerId: 'vs-creator'}, [VENUE, 'vs-new-1']), 'the creator cannot become the owner');
    await deny(create(creator, 'vs-creator', 'vs-new-1', {...venue, organizationId: OTHER_ORG}, [VENUE, 'vs-new-1']), 'not in another organization');
    await deny(create(creator, 'vs-creator', 'vs-new-1', venue, [VENUE, OTHER_VENUE, 'vs-new-1']), 'an existing venue cannot come along');
    await deny(create(creator, 'vs-creator', 'vs-new-1', venue, ['vs-new-1']), 'the other assignments cannot be dropped');
    await allow(create(creator, 'vs-creator', 'vs-new-1', venue, [VENUE, 'vs-new-1']), 'create bit creates and self-assigns in one commit');
    await deny(creator.doc('users/vs-creator').update({venueIds: [VENUE, 'vs-new-1', OTHER_VENUE]}), 'an existing venue cannot be self-assigned');
    await deny(creator.doc('users/vs-creator').update({venueIds: [VENUE, 'vs-new-1', 'vs-missing']}), 'a venue that does not exist cannot be self-assigned');
}

async function roleGrants() {
    console.log('\n3 — roles: venue write bits are the owner\'s to give');
    const manager = await member('vs-role-manager', {venues: 1, reservations: 15});
    const trusted = await member('vs-role-trusted', {venues: 3, reservations: 15});
    await seed((fs) => fs.doc(`roles/${ORG}:target`).set({name: 'Target', permissions: {venues: 0}, capabilities: {}, organizationId: ORG, kind: 'staff'}));
    const setVenues = (fs, mask, id = 'target') => fs.doc(`roles/${ORG}:${id}`).update({permissions: {venues: mask, reservations: 7}});

    await allow(setVenues(manager, 1), 'a manager may give Can view');
    await deny(setVenues(manager, 3), 'a manager without Can create cannot give it');
    await deny(setVenues(manager, 15, 'vs-role-manager'), 'a manager cannot give it to their own role');
    await allow(setVenues(trusted, 3), 'a manager with Can create may give it');
    await deny(setVenues(trusted, 7), 'but not Can update, which they do not have');
    await deny(setVenues(manager, 0), 'a manager without Can create cannot take it away');
    await allow(manager.doc(`roles/${ORG}:target`).update({permissions: {venues: 3, reservations: 1}}), 'other permissions stay editable while venue bits are unchanged');
    await allow(setVenues(as(OWNER), 15), 'the owner gives everything');
    await deny(manager.doc(`roles/${ORG}:staff`).set({name: 'S', permissions: {venues: 15}, capabilities: {}, organizationId: ORG, kind: 'staff'}),
        'a new role cannot carry them either');

    const seeded = {name: 'S', permissions: {venues: 1}, capabilities: {}, organizationId: ORG, kind: 'staff'};
    await deny(manager.doc('roles/0').set(seeded), 'a default role needs its own id, so nothing can pose as one');
    await deny(manager.doc(`roles/${OTHER_ORG}:staff`).set(seeded), 'and nobody takes the id of another organization');
    await allow(manager.doc(`roles/${ORG}:staff`).set(seeded), 'a manager still seeds a default role');

    await seed((fs) => fs.doc(`roles/${ORG}:legacy`).set({name: 'Legacy', permissions: ['old.list'], organizationId: ORG, kind: 'staff'}));
    await allow(setVenues(manager, 0, 'legacy'), 'a manager can still upgrade a role stored in the old list form');
}

async function selfPromotion() {
    console.log('\n3b — users: owner powers cannot be taken');
    const manager = await member('vs-staff-manager', {venues: 1, staff: 15});
    await member('vs-powerful', {venues: 15});
    await member('vs-colleague', {venues: 0}, {role: 'staff'});
    const own = manager.doc('users/vs-staff-manager');

    await deny(own.update({role: 'venue_owner'}), 'a manager cannot make themselves owner');
    await deny(own.update({roleId: `${ORG}:vs-powerful`}), 'a manager cannot take a stronger role');
    await allow(own.update({firstName: 'New', role: 'manager', roleId: `${ORG}:vs-staff-manager`}), 'their other details stay editable');
    await deny(manager.doc('users/vs-colleague').update({role: 'venue_owner'}), 'a manager cannot make a colleague owner');
    await deny(manager.doc('users/vs-second-owner').set({uid: 'vs-second-owner', role: 'venue_owner', organizationId: ORG, venueIds: []}), 'a manager cannot create an owner');
    await allow(manager.doc('users/vs-colleague').update({role: 'hostess', venueIds: [VENUE, OTHER_VENUE]}), 'managing a colleague still works');
    await deny(manager.doc(`users/${OWNER}`).update({role: 'staff'}), 'a manager cannot demote the owner');
    await deny(manager.doc(`users/${OWNER}`).update({isActive: false}), 'a manager cannot disable the owner');
    await deny(manager.doc(`users/${OWNER}`).delete(), 'a manager cannot delete the owner');
    await allow(as(OWNER).doc(`users/${OWNER}`).update({firstName: 'Olivia'}), 'the owner edits their own account');
    await allow(as(OWNER).doc('users/vs-colleague').update({role: 'venue_owner'}), 'the owner may add an owner');
    await allow(as(OWNER).doc('users/vs-colleague').delete(), 'and remove one');
    await member('vs-leaver', {venues: 0}, {role: 'staff'});
    await allow(manager.doc('users/vs-leaver').delete(), 'a manager with the delete bit still removes a colleague');
}

async function roleAssignment() {
    console.log('\n3d — users: nobody hands out more than they may');
    const manager = await member('vs-assigner', {venues: 1, staff: 7});
    const role = (name, permissions, kind) => seed((fs) => fs.doc(`roles/${name}`)
        .set({name, permissions, capabilities: {}, organizationId: ORG, ...(kind ? {kind} : {})}));
    await role('vsplanner', {events: 7, venues: 1});
    await role('vslead', {venues: 15});
    await role('vshr', {staff: 7});
    const hr = await member('vs-hr', {}, {role: 'staff'});
    await seed((fs) => fs.doc('users/vs-hr').update({roleId: 'vshr'}));
    const user = (roleId, role = 'staff') => ({role, roleId, organizationId: ORG, venueIds: [VENUE], isActive: true});

    await allow(manager.doc('users/vs-new-planner').set(user('vsplanner')), 'a manager gives a custom role');
    await deny(manager.doc('users/vs-new-lead').set(user('vslead')), 'but not one with venue actions they lack');
    await deny(manager.doc('users/vs-new-planner').update({roleId: 'vslead'}), 'nor by changing somebody\'s role');
    await allow(as(OWNER).doc('users/vs-new-planner').update({roleId: 'vslead'}), 'the owner gives it');
    await allow(manager.doc('users/vs-new-planner').update({firstName: 'New'}), 'a manager still edits somebody who has it');
    await allow(manager.doc('users/vs-new-manager').set(user(`${ORG}:vs-assigner`, 'manager')), 'a manager adds a manager');

    await allow(hr.doc('users/vs-hr-made').set(user('vsplanner')), 'a custom role with staff rights adds people');
    await deny(hr.doc('users/vs-hr-manager').set(user(null, 'manager')), 'but no managers');
    await deny(hr.doc('users/vs-hr-manager').set(user(`${ORG}:vs-assigner`)), 'nor staff with the Manager role');
    await deny(hr.doc('users/vs-hr-made').update({role: 'manager'}), 'nor by promoting somebody');
    await allow(hr.doc('users/vs-new-manager').update({firstName: 'New'}), 'other details of a manager stay editable');
}

/** Writes a booking together with the lock of its table, as the app does. */
async function writeBooking(fs, id, changes, {tableId = 'vs-table', assigned = true, kind = 'update'} = {}) {
    const lock = fs.doc(`reservationTableLocks/${tableId}`);
    const booking = fs.doc(`reservations/${id}`);
    const batch = fs.batch();

    batch.set(lock, {organizationId: ORG, venueId: VENUE, revision: revision + 1, lastReservationId: id, entries: assigned ? {[id]: {kind: 'event'}} : {}});

    if (kind === 'delete') batch.delete(booking);
    else if (kind === 'create') batch.set(booking, changes);
    else batch.update(booking, changes);

    await batch.commit();
    revision += 1;
}

/** The largest write the app makes: a restaurant booking leaves one table for another, with both locks. */
async function moveService(fs) {
    const id = 'vs-service';
    const startsAt = new Date('2030-01-01T19:00:00Z');
    const lock = (lockRevision, assigned) => ({organizationId: ORG, venueId: VENUE, revision: lockRevision, lastReservationId: id, entries: assigned ? {[id]: {kind: 'service'}} : {}});

    await seed(async (admin) => {
        await admin.doc(`reservations/${id}`).set({organizationId: ORG, venueId: VENUE, bookingType: 'service', serviceDate: '2030-01-01', startsAt, endsAt: null,
            guestId: 'g', guestName: {firstName: 'Ana', lastName: 'Kos'}, guestsCount: 2, status: 'confirmed', tableId: 'vs-from'});
        await admin.doc('reservationTableLocks/vs-from').set(lock(1, true));
        await admin.doc('reservationTableLocks/vs-to').set({...lock(1, false), lastReservationId: 'other'});
    });

    const batch = fs.batch();

    batch.set(fs.doc('reservationTableLocks/vs-from'), lock(2, false));
    batch.set(fs.doc('reservationTableLocks/vs-to'), lock(2, true));
    batch.update(fs.doc(`reservations/${id}`), {tableId: 'vs-to', startsAt: new Date('2030-01-01T20:00:00Z'), endsAt: new Date('2030-01-01T21:00:00Z'), updatedAt: new Date()});

    await batch.commit();
}

async function customRoles() {
    console.log('\n3c — roles: the owner adds and deletes custom roles, managers adjust them');
    const owner = as(OWNER);
    const manager = await member('vs-role-manager', {venues: 1, staff: 15, events: 5});
    const custom = {name: 'Event Planner', permissions: {events: 3, venues: 2}, capabilities: {}, organizationId: ORG};

    await allow(owner.doc('roles/vscustom').set(custom), 'the owner adds a custom role');
    await deny(manager.doc('roles/vsmanagermade').set({...custom, permissions: {events: 1}}), 'a manager cannot add one');
    await deny(owner.doc('roles/vsforeign').set({...custom, organizationId: OTHER_ORG}), 'nor the owner for another organization');
    await deny(owner.doc(`roles/${OTHER_ORG}:manager`).set(custom), 'nor under the id of a default role');
    await deny(owner.doc('roles/vskind').set({...custom, kind: 'boss'}), 'nor with a made-up kind');

    await allow(manager.doc('roles/vscustom').update({permissions: {events: 7, venues: 2}}), 'a manager adjusts a custom role');
    await deny(manager.doc('roles/vscustom').update({permissions: {events: 7, venues: 10}}), 'but gives it no venue action they lack');
    await deny(manager.doc('roles/vscustom').update({kind: 'manager'}), 'a custom role cannot pose as a default one');
    await seed((fs) => fs.doc('roles/vsdefault').set({...custom, kind: 'staff'}));
    await deny(owner.doc('roles/vsdefault').set(custom), 'nor can a default role become a custom one');

    const planner = await member('vs-planner', {}, {role: 'staff'});
    await seed((fs) => fs.doc('users/vs-planner').update({roleId: 'vscustom'}));
    const snapshot = {organizationId: ORG, venueId: VENUE, name: 'Copy'};
    await allow(planner.doc('eventFloorMaps/vs-copy').set(snapshot), 'whoever may create events saves the floor copy');
    await deny(manager.doc('eventFloorMaps/vs-copy-2').set(snapshot), 'without that permission nobody does');
    await deny(planner.doc('eventFloorMaps/vs-copy-3').set({...snapshot, venueId: 'vs-foreign-venue'}), 'nor for a venue of another organization');
    await deny(planner.doc('roles/vscustom').update({permissions: {events: 15}}), 'someone with a custom role cannot change roles');

    await deny(manager.doc('roles/vscustom').delete(), 'a manager cannot delete a custom role');
    await deny(owner.doc('roles/vsdefault').delete(), 'the owner cannot delete a default role');
    await seed((fs) => fs.doc('roles/vsforeign').set({...custom, organizationId: OTHER_ORG}));
    await deny(owner.doc('roles/vsforeign').delete(), 'nor a role of another organization');
    await allow(owner.doc('roles/vscustom').delete(), 'the owner deletes a custom role');
    await deny(planner.doc('eventFloorMaps/vs-copy-4').set(snapshot), 'a deleted role grants nothing any more');
}

async function deletingWithContents() {
    console.log('\n3d — what goes along with an event or a venue: only the owner deletes it directly');
    const ofOrg = {organizationId: ORG, venueId: VENUE};
    const paths = ['eventFloorMaps/vs-gone', 'reservationTableLocks/vs-gone', 'reservations/vs-gone'];
    const manager = await member('vs-delete-manager', {venues: 15, events: 15, floors: 15, tables: 15, reservations: 15});

    await seed((fs) => fs.doc(paths[0]).set({...ofOrg, eventId: 'vs-gone-event'}));
    await seed((fs) => fs.doc(paths[1]).set({...ofOrg, revision: 1, lastReservationId: 'x', entries: {}}));
    await seed((fs) => fs.doc(paths[2]).set({...ofOrg, tableId: 'vs-gone', eventId: 'vs-gone-event', status: 'confirmed'}));
    await seed((fs) => fs.doc('users/vs-other-owner').set({role: 'venue_owner', organizationId: OTHER_ORG}));
    await seed((fs) => fs.doc('users/vs-off-owner').set({role: 'venue_owner', organizationId: ORG, isActive: false}));
    await seed((fs) => fs.doc('users/vs-no-org-owner').set({role: 'venue_owner'}));
    await seed((fs) => fs.doc('eventFloorMaps/vs-no-org').set({venueId: VENUE}));
    await deny(as('vs-no-org-owner').doc('eventFloorMaps/vs-no-org').delete(), 'no organization on both sides is not a match');

    for (const path of paths) {
        await deny(manager.doc(path).delete(), `a team member with every permission cannot delete ${path}`);
        await deny(as('vs-other-owner').doc(path).delete(), `nor the owner of another organization: ${path}`);
        await deny(as('vs-off-owner').doc(path).delete(), `nor a second owner whose account is off: ${path}`);
        await allow(as(OWNER).doc(path).delete(), `the owner deletes ${path}`);
    }
}

async function scheduler() {
    console.log('\n4 — scheduler: its own bits, and moving with Can create');
    const viewer = await member('vs-sched-viewer', {reservations: 0, schedule: 1});
    const planner = await member('vs-sched-planner', {reservations: 0, schedule: 3});
    const editor = await member('vs-sched-editor', {reservations: 0, schedule: 7});
    const remover = await member('vs-sched-remover', {reservations: 0, schedule: 15});
    const waiting = {organizationId: ORG, venueId: VENUE, eventId: 'e', guestId: 'g', guestsCount: 2, date: '2030-01-01', time: '19:00', status: 'waiting', notes: ''};

    await deny(viewer.doc('reservations/vs-new-viewer').set(waiting), 'view only cannot add');
    await allow(planner.doc('reservations/vs-booking').set(waiting), 'create bit adds');

    const guestName = {firstName: 'Ana', lastName: 'Kos'};
    await allow(planner.doc('reservations/vs-named').set({...waiting, guestName}), 'a new booking carries the name of the guest');

    for (const [label, wrong] of [['text', 'Ana Kos'], ['half a name', {firstName: 'Ana'}], ['a phone number', {...guestName, phone: '1'}],
        ['a number', {...guestName, lastName: 7}], ['a novel', {...guestName, lastName: 'x'.repeat(201)}]]) {
        await deny(planner.doc('reservations/vs-misnamed').set({...waiting, guestName: wrong}), `${label} is no name for a new booking`);
        await deny(editor.doc('reservations/vs-named').update({guestName: wrong}), `nor for an existing one: ${label}`);
    }
    await deny(planner.doc('reservations/vs-named').update({guestName: {...guestName, lastName: 'New'}}), 'create bit cannot rename the guest');
    await allow(editor.doc('reservations/vs-named').update({guestName: {...guestName, lastName: 'New'}}), 'update bit renames the guest');

    await deny(writeBooking(viewer, 'vs-booking', {tableId: 'vs-table', status: 'confirmed'}), 'view only cannot assign a table');
    await deny(writeBooking(planner, 'vs-booking', {tableId: 'vs-table', status: 'checked_in'}), 'create bit cannot check in while assigning');
    await deny(writeBooking(planner, 'vs-booking', {tableId: 'vs-table', guestsCount: 9}), 'create bit cannot change the party while assigning');
    await allow(writeBooking(planner, 'vs-booking', {tableId: 'vs-table', status: 'confirmed'}), 'create bit assigns a table and confirms');
    await allow(writeBooking(planner, 'vs-booking', {tableId: 'vs-table', time: '20:00'}), 'create bit moves to another time');
    await deny(writeBooking(planner, 'vs-booking', {tableId: null}, {assigned: false}), 'create bit cannot take the table away');
    await allow(moveService(planner), 'create bit moves a restaurant booking between two tables');
    await deny(writeBooking(planner, 'vs-booking', {status: 'cancelled'}, {assigned: false}), 'create bit cannot cancel');
    await deny(writeBooking(planner, 'vs-booking', {notes: 'x'}), 'create bit cannot edit notes');
    await deny(writeBooking(planner, 'vs-booking', null, {assigned: false, kind: 'delete'}), 'create bit cannot delete');

    await allow(writeBooking(editor, 'vs-booking', {notes: 'Window', guestsCount: 4}), 'update bit edits');
    await deny(writeBooking(editor, 'vs-booking', null, {assigned: false, kind: 'delete'}), 'update bit cannot delete');
    await allow(writeBooking(remover, 'vs-booking', null, {assigned: false, kind: 'delete'}), 'delete bit deletes');

    await seed((fs) => fs.doc('reservations/vs-foreign-booking').set({...waiting, organizationId: OTHER_ORG, venueId: 'vs-foreign-venue'}));
    await deny(remover.doc('reservations/vs-foreign-booking').update({notes: 'x'}), 'another organization stays out of reach');

    console.log('\n5 — a role saved before the scheduler permission existed');
    const legacy = await member('vs-legacy', {reservations: 7});
    const closed = await member('vs-closed', {reservations: 1, schedule: 0});
    await allow(legacy.doc('reservations/vs-legacy-booking').set(waiting), 'falls back to its reservations bits');
    await allow(legacy.doc('reservations/vs-legacy-booking').update({notes: 'x'}), 'including update');
    await allow(moveService(legacy), 'including a move between two tables');
    await deny(legacy.doc('reservations/vs-legacy-booking').delete(), 'and nothing more');
    await deny(closed.doc('reservations/vs-closed-booking').set(waiting), 'an explicit 0 does not fall back');
}

async function main() {
    testEnv = await initializeTestEnvironment({
        projectId: 'demo-tabletune',
        firestore: {host: '127.0.0.1', port: 8080, rules: await readFile(RULES_PATH, 'utf8')},
    });

    await seed(async (fs) => {
        // On a running trial, which costs a rule the most to check.
        await fs.doc(`organizations/${ORG}`).set({status: 'trial', trialDays: 30, trialStartedAt: new Date(), createdAt: new Date(), pausedAt: null, ownerId: OWNER});
        await fs.doc(`users/${OWNER}`).set({uid: OWNER, role: 'venue_owner', organizationId: ORG, venueIds: []});
        await fs.doc(`venues/${VENUE}`).set({name: 'Assigned', ownerId: OWNER, organizationId: ORG});
        await fs.doc(`venues/${OTHER_VENUE}`).set({name: 'Unassigned', ownerId: OWNER, organizationId: ORG});
        await fs.doc('venues/vs-foreign-venue').set({name: 'Foreign', ownerId: 'someone', organizationId: OTHER_ORG});
        for (const id of ['vs-table', 'vs-from', 'vs-to']) await fs.doc(`tables/${id}`).set({venueId: VENUE, label: id, capacity: 10});
    });

    await venues();
    await venueCreation();
    await roleGrants();
    await selfPromotion();
    await customRoles();
    await deletingWithContents();
    await roleAssignment();
    await scheduler();
    console.log(`\n✓ venue and scheduler rules test run finished (exitCode=${process.exitCode ?? '0'})`);
}

main()
    .catch((error) => {
        console.error('✘ Venue and scheduler rules test harness failed:', error);
        process.exitCode = 1;
    })
    .finally(() => testEnv?.cleanup());
