/**
 * Who decides about an organization and its access (`organizations/{id}`).
 *
 * TableTune (super_admin) makes it, and alone changes how long and with which plan it can use the app. Its owner may rename
 * it, start the trial once, and ask for a plan. Nobody else changes anything.
 *
 * Run with `npm run test:rules` (requires Java 21 or later).
 */
import {readFile} from 'node:fs/promises';

import {assertFails, assertSucceeds, initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch} from 'firebase/firestore';

const RULES = new URL('../../.config/firebase/firestore.rules', import.meta.url);
const OWNER = 'org-owner';
const LEGACY = 'legacy-owner'; // an owner from before organizations had a record
const NEW_OWNER = 'approved-owner';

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

const organization = (ownerId, changes = {}) => ({
    name: 'Retro', slug: 'retro', status: 'trial', ownerId, trialDays: 30, trialStartedAt: null, pausedAt: null, plan: null,
    requestedPlan: null, planRequestedAt: null, requestedAt: null, createdBy: 'admin', createdAt: Timestamp.now(), updatedAt: Timestamp.now(), ...changes,
});
const person = (uid, role, organizationId) => ({uid, role, organizationId, venueIds: [], isActive: true});

const env = await initializeTestEnvironment({
    projectId: 'demo-tabletune', firestore: {host: '127.0.0.1', port: 8080, rules: await readFile(RULES, 'utf8')},
});

/** Puts the organization of OWNER back to this state. */
const given = (changes) => env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'organizations', OWNER), organization(OWNER, changes)));

try {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();

        await setDoc(doc(db, 'users/admin'), {uid: 'admin', role: 'super_admin'});
        await setDoc(doc(db, 'users/former-admin'), {uid: 'former-admin', role: 'super_admin', isActive: false});
        await setDoc(doc(db, 'users', OWNER), person(OWNER, 'venue_owner', OWNER));
        await setDoc(doc(db, 'users', LEGACY), person(LEGACY, 'venue_owner', LEGACY));
        await setDoc(doc(db, 'users/co-owner'), person('co-owner', 'venue_owner', OWNER));
        await setDoc(doc(db, 'users/member'), person('member', 'manager', OWNER));
        await setDoc(doc(db, 'registrationRequests/request'), {organization: 'Retro', status: 'pending'});
    });
    await given({});

    const as = (uid) => env.authenticatedContext(uid).firestore();
    const [admin, owner, legacy, member, stranger] = ['admin', OWNER, LEGACY, 'member', 'stranger'].map(as);
    const own = doc(owner, 'organizations', OWNER);

    console.log('\nWho makes an organization');
    const approval = writeBatch(admin);

    approval.set(doc(admin, 'organizations', NEW_OWNER), organization(NEW_OWNER));
    approval.set(doc(admin, 'users', NEW_OWNER), person(NEW_OWNER, 'venue_owner', NEW_OWNER));
    approval.update(doc(admin, 'registrationRequests/request'), {status: 'approved'});
    await allow(approval.commit(), 'the admin approves a request');
    await deny(setDoc(doc(stranger, 'organizations/stranger'), organization('stranger')), 'a login makes an organization of its own');
    await deny(setDoc(doc(stranger, 'users/stranger'), person('stranger', 'venue_owner', 'stranger')), 'a login makes itself an owner');
    await deny(setDoc(doc(legacy, 'organizations', LEGACY), organization(LEGACY, {status: 'active'})), 'an owner without a record writes an active one');
    await deny(setDoc(doc(owner, 'organizations/second'), organization(OWNER)), 'an owner makes a second organization');

    console.log('\nThe approved owner starts, and so do owners without a record');
    await deny(setDoc(doc(as(NEW_OWNER), 'venues/too-early'), {ownerId: NEW_OWNER, organizationId: NEW_OWNER, name: 'First'}), 'an approved owner works before the trial has begun');
    await allow(updateDoc(doc(as(NEW_OWNER), 'organizations', NEW_OWNER), {trialStartedAt: serverTimestamp(), updatedAt: serverTimestamp()}), 'an approved owner starts the trial');
    for (const [uid, label] of [[NEW_OWNER, 'an approved owner'], [LEGACY, 'an owner without a record']]) {
        await allow(setDoc(doc(as(uid), 'venues', `venue-of-${uid}`), {ownerId: uid, organizationId: uid, name: 'First'}), `${label} creates a venue`);
    }
    await deny(setDoc(doc(stranger, 'venues/venue-of-stranger'), {ownerId: 'stranger', organizationId: 'stranger', name: 'First'}), 'a stranger creates a venue');
    await deny(setDoc(doc(stranger, 'floorMaps/floor-of-stranger'), {ownerId: 'stranger', name: 'Floor'}), 'a stranger creates a floor');

    console.log('\nWho sees it');
    await allow(getDoc(doc(member, 'organizations', OWNER)), 'a team member reads the own organization');
    await deny(getDoc(doc(legacy, 'organizations', OWNER)), 'another customer reads it');
    await allow(getDocs(collection(admin, 'organizations')), 'the admin lists all customers');
    await allow(getDocs(query(collection(admin, 'users'), where('role', '==', 'venue_owner'))), 'the admin lists all owners');
    await deny(getDocs(collection(owner, 'organizations')), 'an owner lists all customers');
    await deny(getDocs(query(collection(owner, 'users'), where('role', '==', 'venue_owner'))), 'an owner lists all owners');

    console.log('\nThe trial begins once, and only now');
    await deny(updateDoc(own, {trialStartedAt: Timestamp.fromMillis(Date.now() + 1000 * 60 * 60 * 24 * 365)}), 'a start in the future');
    await deny(updateDoc(own, {trialStartedAt: Timestamp.fromMillis(Date.now() - 1000 * 60 * 60)}), 'a start in the past');
    await deny(updateDoc(own, {trialStartedAt: serverTimestamp(), trialDays: 365}), 'a start with a longer trial');
    await deny(updateDoc(doc(member, 'organizations', OWNER), {trialStartedAt: serverTimestamp()}), 'a team member starts it');
    await deny(updateDoc(doc(as('co-owner'), 'organizations', OWNER), {trialStartedAt: serverTimestamp()}), 'a second owner starts it');
    await allow(updateDoc(own, {trialStartedAt: serverTimestamp(), updatedAt: serverTimestamp()}), 'the main owner starts it');
    await deny(updateDoc(own, {trialStartedAt: serverTimestamp()}), 'a second start');
    await deny(updateDoc(own, {trialStartedAt: null}), 'taking the start back');

    console.log('\nAn admin who was switched off is nobody');
    const former = as('former-admin');

    await deny(getDocs(collection(former, 'organizations')), 'lists all customers');
    await deny(updateDoc(doc(former, 'organizations', OWNER), {status: 'active'}), 'activates a customer');
    await deny(setDoc(doc(former, 'organizations/friend'), organization('friend')), 'makes an organization');
    await deny(updateDoc(doc(former, 'users/former-admin'), {isActive: true}), 'switches itself on again');

    console.log('\nOnly the admin decides about access');
    await given({trialStartedAt: Timestamp.fromMillis(0), pausedAt: Timestamp.now()});
    for (const change of [{status: 'active'}, {plan: 'pro'}, {trialDays: 900}, {pausedAt: null}, {slug: 'other'}, {ownerId: 'member'}, {createdBy: OWNER},
        {welcomeSentAt: Timestamp.now()}]) {
        await deny(updateDoc(own, change), `the owner writes ${JSON.stringify(change)}`);
        await deny(updateDoc(own, {...change, name: 'Hidden among the name'}), `the owner hides ${JSON.stringify(change)} in a rename`);
    }
    await allow(updateDoc(doc(admin, 'organizations', OWNER), {welcomeSentAt: serverTimestamp(), updatedAt: serverTimestamp()}), 'the admin marks the welcome message as sent');
    await allow(updateDoc(own, {name: 'Retro Club', updatedAt: serverTimestamp()}), 'the owner renames the organization');
    await deny(updateDoc(own, {name: ''}), 'the owner removes the name');
    await deny(updateDoc(doc(member, 'organizations', OWNER), {name: 'Mine'}), 'a team member renames it');

    console.log('\nThe owner asks for the deletion and takes it back');
    const askDeletion = (changes = {}, db = owner) => updateDoc(doc(db, 'organizations', OWNER), {deletionRequestedAt: serverTimestamp(), deletionReason: 'We close', updatedAt: serverTimestamp(), ...changes});
    await deny(askDeletion({deletionRequestedAt: Timestamp.fromMillis(0)}), 'the owner asks in the past');
    await deny(askDeletion({deletionReason: 'x'.repeat(501)}), 'the owner writes a longer reason than fits');
    await deny(askDeletion({deletionReason: {hidden: 'field'}}), 'the owner sends a reason that is no text');
    await deny(askDeletion({pausedAt: null}), 'the owner ends a pause along with the request');
    await deny(askDeletion({}, member), 'a team member asks for the deletion');
    await deny(askDeletion({}, as('co-owner')), 'a second owner asks for the deletion');
    await deny(askDeletion({}, legacy), 'another customer asks for the deletion');
    await allow(askDeletion({deletionReason: null}), 'the owner asks without a reason');
    await allow(askDeletion(), 'the owner asks with a reason');
    await deny(updateDoc(own, {deletionReason: 'Another one'}), 'the owner changes only the reason');
    await deny(askDeletion({deletionRequestedAt: null, deletionReason: null}), 'the owner takes it back while TableTune already deletes');
    await given({deletionRequestedAt: Timestamp.now(), deletionReason: 'We close'});
    await deny(askDeletion({deletionRequestedAt: null, deletionReason: null}, member), 'a team member takes it back');
    await deny(askDeletion({deletionRequestedAt: null}), 'the owner takes it back but leaves the reason');
    await allow(askDeletion({deletionRequestedAt: null, deletionReason: null}), 'the owner takes it back');

    console.log('\nThe owner asks for a plan, the admin gives it');
    await allow(updateDoc(own, {requestedPlan: 'pro', planRequestedAt: serverTimestamp()}), 'the owner asks for Pro');
    const ask = (changes) => updateDoc(own, {
        requestedPlan: 'pro', planRequestedAt: serverTimestamp(), planContact: 'olga@example.com', planMessage: 'Can we pay once a year?', ...changes,
    });

    await allow(ask({}), 'the owner asks with an address and a message');
    await allow(ask({planMessage: null}), 'the owner asks without a message');
    await allow(ask({billingPeriod: 'annual'}), 'the owner asks to pay by the year');
    await deny(ask({billingPeriod: 'never'}), 'the owner asks for a period that does not exist');
    await deny(updateDoc(own, {billingPeriod: 'monthly'}), 'the owner changes the period without asking for a plan');
    await deny(updateDoc(doc(member, 'organizations', OWNER), {requestedPlan: 'pro', billingPeriod: 'annual', planRequestedAt: serverTimestamp()}), 'a team member asks to pay by the year');
    await deny(ask({planContact: 'call me'}), 'the owner leaves something that is no address');
    await deny(ask({planMessage: 'x'.repeat(2001)}), 'the owner writes more than fits');
    await deny(ask({planMessage: {hidden: 'field'}}), 'the owner sends something that is no text');
    await deny(updateDoc(own, {planContact: 'other@example.com'}), 'the owner changes the address without asking for a plan');
    await deny(updateDoc(own, {requestedPlan: 'free forever', planRequestedAt: serverTimestamp()}), 'the owner asks for a plan that does not exist');
    await deny(updateDoc(own, {requestedPlan: 'pro', planRequestedAt: serverTimestamp(), status: 'active'}), 'the owner asks and activates at once');
    await deny(updateDoc(doc(member, 'organizations', OWNER), {requestedPlan: 'pro', planRequestedAt: serverTimestamp()}), 'a team member asks');
    await allow(updateDoc(doc(admin, 'organizations', OWNER), {status: 'active', plan: 'pro', requestedPlan: null, pausedAt: null}), 'the admin activates it');

    console.log('\nOnly the admin knows and writes who paid');
    const paid = {organizationName: 'Retro', entries: [{id: 'one', amount: 139}]};
    const paymentsOf = (db) => doc(db, 'payments', OWNER);

    await allow(setDoc(paymentsOf(admin), paid), 'the admin writes down a payment');
    await allow(getDocs(collection(admin, 'payments')), 'the admin reads all payments');
    await allow(setDoc(doc(admin, 'payments', '~summary'), {paidUntilByCustomer: {}, centsByQuarter: {}}), 'the admin updates the summary of all payments');
    for (const [db, who] of [[owner, 'the owner'], [member, 'a team member'], [former, 'an admin who was switched off']]) {
        await deny(getDoc(paymentsOf(db)), `${who} reads the payments`);
        await deny(setDoc(paymentsOf(db), paid), `${who} writes a payment`);
        await deny(getDoc(doc(db, 'payments', '~summary')), `${who} reads the summary of all payments`);
        await deny(setDoc(doc(db, 'payments', '~summary'), {centsByQuarter: {}}), `${who} writes the summary of all payments`);
        await deny(deleteDoc(doc(db, 'organizations', OWNER)), `${who} deletes the organization`);
    }

    console.log('\nThe admin deletes the bookings of a customer without a look at each table');
    await env.withSecurityRulesDisabled(async (context) => {
        await setDoc(doc(context.firestore(), 'reservations/booking'), {organizationId: OWNER, tableId: 'table'});
        await setDoc(doc(context.firestore(), 'reservationTableLocks/table'), {organizationId: OWNER, entries: {booking: {}}});
    });
    for (const path of ['reservations/booking', 'reservationTableLocks/table']) {
        await deny(deleteDoc(doc(legacy, path)), `another customer deletes ${path}`);
        await deny(deleteDoc(doc(member, path)), `a team member deletes ${path}`);
        await deny(deleteDoc(doc(former, path)), `an admin who was switched off deletes ${path}`);
        await allow(deleteDoc(doc(admin, path)), `the admin deletes ${path}`);
    }
} finally {
    await env.cleanup();
}

console.log(`\norganization rules test run finished (failures: ${failures})`);
process.exitCode = failures ? 1 : 0;
