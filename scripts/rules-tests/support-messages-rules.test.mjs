/**
 * Firestore Security Rules tests: `supportMessages`, filled by the form under Contact Support.
 *
 * Everybody who uses the app may write one, so these tests cover who can pretend to be somebody else and who can read.
 * That an owner still reaches us after the free trial is in organization-lock-rules.test.mjs.
 *
 * Run with: npm run test:rules (needs Java 21 or newer)
 */
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

import {assertFails, assertSucceeds, initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc} from 'firebase/firestore';

const RULES_PATH = fileURLToPath(new URL('../../.config/firebase/firestore.rules', import.meta.url));
const COLLECTION = 'supportMessages';
const OWNER = 'support-owner';
const emailOf = (uid) => `${uid}@example.com`;

const testEnv = await initializeTestEnvironment({
    projectId: 'demo-tabletune',
    firestore: {host: '127.0.0.1', port: 8080, rules: await readFile(RULES_PATH, 'utf8')},
});

async function check(assertion, operation, label) {
    try {
        await assertion(operation);
        console.log(`  ✔ ${label}`);
    } catch (error) {
        console.error(`  ✘ ${label}\n${error}`);
        process.exitCode = 1;
    }
}

const allow = (operation, label) => check(assertSucceeds, operation, `ALLOWED  ${label}`);
const deny = (operation, label) => check(assertFails, operation, `DENIED   ${label}`);

/** What the app of this person writes. */
const messageOf = (uid, role, changes = {}) => ({
    topic: 'problem', text: 'The floor plan stays empty.', contact: 'mia@example.com', senderId: uid, senderName: 'Mia Member', account: emailOf(uid),
    role, organizationId: OWNER, venueName: 'Retro Bar', page: '/dashboard', device: 'Android phone · Chrome', appVersion: 'v1.0.0', status: 'new',
    createdAt: serverTimestamp(), ...changes,
});

try {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore();
        const person = (role, changes) => ({role, organizationId: OWNER, isActive: true, ...changes});

        await setDoc(doc(db, 'users/support-admin'), {role: 'super_admin', isActive: true});
        await setDoc(doc(db, 'users', OWNER), person('venue_owner'));
        await setDoc(doc(db, 'users/support-hostess'), person('hostess'));
        await setDoc(doc(db, 'users/support-off'), person('staff', {isActive: false}));
        await setDoc(doc(db, 'users/support-early'), {role: 'venue_owner'});
        await setDoc(doc(db, COLLECTION, 'existing'), messageOf('support-hostess', 'hostess'));
    });

    const as = (uid) => testEnv.authenticatedContext(uid, {email: emailOf(uid)}).firestore();
    const visitor = testEnv.unauthenticatedContext().firestore();
    const [owner, hostess, admin] = [OWNER, 'support-hostess', 'support-admin'].map(as);
    const period = () => Math.floor(Date.now() / 300_000);
    const idOf = (uid) => `${uid}_${period()}`;
    const send = (db, data, id = idOf(data.senderId)) => setDoc(doc(db, COLLECTION, id), data);
    /** Lets the same person write again without waiting. */
    const forget = () => testEnv.withSecurityRulesDisabled(async (context) => {
        const {docs} = await getDocs(collection(context.firestore(), COLLECTION));

        await Promise.all(docs.filter(({id}) => id !== 'existing').map(({ref}) => deleteDoc(ref)));
    });

    console.log('\n1. Everybody with an account that is on');
    await allow(send(hostess, messageOf('support-hostess', 'hostess')), 'a hostess');
    await allow(send(owner, messageOf(OWNER, 'venue_owner')), 'the owner');
    await forget();
    await allow(send(owner, messageOf(OWNER, 'venue_owner', {venueName: null, page: null, appVersion: null})), 'without a venue, a page or a version');
    await forget();
    await allow(send(owner, messageOf(OWNER, 'venue_owner', {text: 'a'.repeat(2000)})), 'the longest text');
    await allow(send(as('support-early'), messageOf('support-early', 'venue_owner', {organizationId: null})), 'an owner from before organizations');

    console.log('\n2. Nobody else');
    await deny(send(visitor, messageOf('support-hostess', 'hostess')), 'a visitor');
    await deny(send(as('support-stranger'), messageOf('support-stranger', 'staff', {organizationId: null})), 'a login that TableTune does not know');
    await deny(send(as('support-off'), messageOf('support-off', 'staff')), 'an account that is turned off');

    console.log('\n3. Not in the name of somebody else, and not without limits');
    const unfinished = messageOf('support-hostess', 'hostess');
    delete unfinished.contact;
    const refused = {
        'the id of the owner': {senderId: OWNER},
        'the login of the owner': {account: emailOf(OWNER)},
        'the role of the owner': {role: 'venue_owner'},
        'another organization': {organizationId: 'somebody-else'},
        'an unknown topic': {topic: 'other'},
        'an empty text': {text: '  '},
        'a text that is too long': {text: 'a'.repeat(2001)},
        'a text that is not a text': {text: ['a']},
        'no way to answer': {contact: ''},
        'a script as the way to answer': {contact: 'javascript:alert(1)'},
        'a phone number': {contact: '+381641234567'},
        'two lines as the way to answer': {contact: 'mia@example.com\nbcc: all@example.com'},
        'a contact that is too long': {contact: `${'a'.repeat(250)}@example.com`},
        'a name that is too long': {senderName: 'a'.repeat(101)},
        'a device that is not a text': {device: 7},
        'a map as the venue': {venueName: {a: 1}},
        'a page that is too long': {page: 'a'.repeat(301)},
        'an extra field': {isImportant: true},
        'a message that is done already': {status: 'done'},
        'a chosen time': {createdAt: new Date(0)},
    };

    await forget();
    for (const [label, changes] of Object.entries(refused)) await deny(send(hostess, messageOf('support-hostess', 'hostess', changes), idOf('support-hostess')), label);
    await deny(send(hostess, unfinished), 'a missing field');

    console.log('\n4. One message every 5 minutes');
    const message = messageOf('support-hostess', 'hostess');

    await deny(send(hostess, message, 'any-id'), 'an id of their own choice');
    await deny(send(hostess, message, idOf(OWNER)), 'the place of somebody else');
    await deny(send(hostess, message, `support-hostess_${period() + 1}`), 'a period that has not come yet');
    await deny(send(hostess, message, `support-hostess_${period() - 2}`), 'a period that is over');
    const id = idOf('support-hostess');

    await allow(send(hostess, message, id), 'the first one');
    await deny(send(hostess, message, id), 'a second one in the same period');

    console.log('\n5. Only the admin reads and answers');
    for (const [name, db] of [['a visitor', visitor], ['the owner', owner], ['the sender', hostess]]) {
        const existing = doc(db, COLLECTION, 'existing');

        await deny(getDoc(existing), `${name} reads a message`);
        await deny(getDocs(collection(db, COLLECTION)), `${name} lists the messages`);
        await deny(updateDoc(existing, {status: 'done'}), `${name} changes a message`);
        await deny(deleteDoc(existing), `${name} deletes a message`);
    }

    await allow(getDocs(collection(admin, COLLECTION)), 'the admin lists the messages');
    await allow(updateDoc(doc(admin, COLLECTION, 'existing'), {status: 'done'}), 'the admin marks one as done');
    await allow(deleteDoc(doc(admin, COLLECTION, 'existing')), 'the admin deletes one');
} finally {
    await testEnv.cleanup();
}
