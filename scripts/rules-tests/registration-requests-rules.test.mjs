/**
 * Firestore Security Rules tests: `registrationRequests`, filled by the sign-up form of the public website.
 *
 * It is the only collection that accepts a write without an account, so these tests cover what a stranger can try.
 *
 * Run with: npm run test:rules (needs Java 21 or newer)
 */
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

import {assertFails, assertSucceeds, initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc} from 'firebase/firestore';

const RULES_PATH = fileURLToPath(new URL('../../.config/firebase/firestore.rules', import.meta.url));
const COLLECTION = 'registrationRequests';
const EXISTING_ID = '00000000-0000-4000-8000-000000000000';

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

function requestData(overrides = {}) {
    return {
        firstName: 'Ada',
        lastName: 'Lee',
        email: 'ada@example.com',
        organization: 'Juniper',
        status: 'pending',
        environment: 'production',
        createdAt: serverTimestamp(),
        ...overrides,
    };
}

try {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore();
        await setDoc(doc(db, 'users/registration-super'), {role: 'super_admin'});
        await setDoc(doc(db, 'users/registration-owner'), {
            role: 'venue_owner', organizationId: 'registration-owner', isActive: true,
        });
        await setDoc(doc(db, COLLECTION, EXISTING_ID), requestData());
    });

    const visitor = testEnv.unauthenticatedContext().firestore();
    const owner = testEnv.authenticatedContext('registration-owner').firestore();
    const superAdmin = testEnv.authenticatedContext('registration-super').firestore();
    const create = (data, id = crypto.randomUUID()) => setDoc(doc(visitor, COLLECTION, id), data);

    console.log('\n1. A visitor sends a request');
    await allow(create(requestData()), 'complete request');
    await allow(create(requestData({environment: 'staging'})), 'request from the staging site');
    await allow(
        create(requestData({firstName: 'a'.repeat(50), lastName: 'b'.repeat(50), organization: 'c'.repeat(100)})),
        'longest names'
    );

    console.log('\n2. Anything else is refused');
    const incomplete = requestData();
    delete incomplete.organization;
    const invalid = {
        'missing field': incomplete,
        'extra field': requestData({role: 'super_admin'}),
        'blank name': requestData({firstName: '   '}),
        'first name too long': requestData({firstName: 'a'.repeat(51)}),
        'last name too long': requestData({lastName: 'a'.repeat(51)}),
        'organization too long': requestData({organization: 'a'.repeat(101)}),
        'email too long': requestData({email: `${'a'.repeat(250)}@b.co`}),
        'email without a full domain': requestData({email: 'ada@example'}),
        'email with a space': requestData({email: 'a da@example.com'}),
        'email with two @ signs': requestData({email: 'ada@lee@example.com'}),
        'email with a second line': requestData({email: 'ada@example.com\nBcc: lee@example.com'}),
        'text that is not a string': requestData({organization: ['Juniper']}),
        'request that approves itself': requestData({status: 'approved'}),
        'unknown environment': requestData({environment: 'test'}),
        'chosen creation time': requestData({createdAt: new Date(0)}),
    };

    for (const [label, data] of Object.entries(invalid)) {
        await deny(create(data), label);
    }

    await deny(create(requestData(), 'my-own-id'), 'chosen document id');
    await deny(create(requestData(), EXISTING_ID), 'overwriting a request');

    console.log('\n3. Only a super admin sees and handles requests');
    for (const [name, db] of [['visitor', visitor], ['venue owner', owner]]) {
        const existing = doc(db, COLLECTION, EXISTING_ID);
        await deny(getDoc(existing), `${name} reads a request`);
        await deny(getDocs(collection(db, COLLECTION)), `${name} lists requests`);
        await deny(updateDoc(existing, {status: 'approved'}), `${name} changes a request`);
        await deny(deleteDoc(existing), `${name} deletes a request`);
    }

    await allow(getDocs(collection(superAdmin, COLLECTION)), 'super admin lists requests');
    await allow(updateDoc(doc(superAdmin, COLLECTION, EXISTING_ID), {status: 'approved'}), 'super admin changes a request');
    await allow(deleteDoc(doc(superAdmin, COLLECTION, EXISTING_ID)), 'super admin deletes a request');
} finally {
    await testEnv.cleanup();
}
