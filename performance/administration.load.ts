import {getFirestore, Timestamp} from 'firebase-admin/firestore';
import {afterAll, beforeAll, expect, test, vi} from 'vitest';

import {openAdmin} from '../e2e/organization';
import {activatePlan, extendTrial, getOrganization, pauseOrganization, resumeOrganization} from '@/services/organizations';
import {getAllPayments, getPayments, getPaymentSummary, recordPayment} from '@/services/payments';
import {approveRequest} from '@/services/registrationRequests';
import type {Payment, RegistrationRequest} from '@/types/firestore';
import {summarizePayments} from '@/utils/paymentSummary';

import {connect, type Client} from './clients';
import {seedCustomers} from './fixtures';
import {record} from './record';

vi.mock('@/firebase/firebase', async () => (await import('./clients')).firebaseOfCurrentPerson);
// Making a login is the work of Firebase Auth. What several admins could spoil is the customer behind it.
vi.mock('@/services/identityToolkit', () => ({
    signUpWithIdentityToolkit: async () => ({localId: crypto.randomUUID(), idToken: ''}),
    deleteAuthAccount: async () => undefined,
    sendPasswordEmail: async () => undefined,
}));

/** The people who run TableTune, all at work on the same 2,000 customers. */
const ADMINS = 5;
const CUSTOMERS = 2_000;
const ROUNDS = 20;
const DAY = 24 * 3_600_000;
const title = `${ADMINS} admins, ${CUSTOMERS} customers: `;
const db = getFirestore();
let ids: string[] = [];
let admins: Client[] = [];

beforeAll(async () => {
    const accounts = await Promise.all(Array.from({length: ADMINS}, () => openAdmin()));

    ids = accounts.map(({id}) => id);
    await seedCustomers(accounts[0]!, CUSTOMERS);
    admins = await Promise.all(accounts.map(connect));
});

afterAll(async () => { await Promise.all(admins.map((admin) => admin.close())); });

async function timed<T>(name: string, admin: number, action: () => Promise<T>): Promise<T | null> {
    const start = performance.now();

    try {
        const answer = await admins[admin]!.as(action);

        record({name: title + name, metric: 'operation', value: performance.now() - start});

        return answer;
    } catch (error) {
        record({name: title + name, metric: 'operation', error: 'failure', reason: String(error).slice(0, 200)});

        return null;
    }
}

const everybody = <T>(work: (admin: number) => Promise<T>) => Promise.all(admins.map((_, admin) => work(admin)));
const payment = (id: string): Payment => ({id, plan: 'pro', amount: 99, months: 1, note: null, paidAt: new Date(0).toISOString(), paidUntil: new Date(30 * DAY).toISOString()});

test('each works on customers of their own', async () => {
    for (let round = 0; round < ROUNDS; round++) {
        await everybody(async (admin) => {
            // Every third customer is on trial, see seedCustomers.
            const id = `org${(round * ADMINS + admin) * 3}`;
            const trial = (await admins[admin]!.as(() => getOrganization(id)))!;

            await timed('extend a trial', admin, () => extendTrial(trial, 14));
            await timed('turn on a plan', admin, () => activatePlan(id, 'pro', 'monthly'));
            await timed('write down a payment', admin, () => recordPayment(trial, payment('new')));
            await timed('pause a customer', admin, () => pauseOrganization(id));
            await timed('turn a customer on again', admin, () => resumeOrganization(id));
        });
    }

    for (let i = 0; i < ROUNDS * ADMINS; i++) {
        const id = `org${i * 3}`;

        expect((await db.doc('organizations/' + id).get()).data()).toMatchObject({status: 'active', plan: 'pro', pausedAt: null});
        expect((await db.doc('payments/' + id).get()).get('entries')).toHaveLength(1);
    }
    // Nobody else's customer changed on the way.
    expect((await db.doc('organizations/org1').get()).data()).toMatchObject({plan: 'basic'});
});

test('all write down a payment of the same customer at once, and a repeated one counts once', async () => {
    await everybody((admin) => timed('write down payments of one customer', admin, () => recordPayment({id: 'org1', name: 'Bench 1', ownerId: 'org1'}, payment('from' + admin))));
    await everybody((admin) => timed('write down payments of one customer', admin, () => recordPayment({id: 'org1', name: 'Bench 1', ownerId: 'org1'}, payment('the same'))));
    const {entries} = await admins[0]!.as(() => getPayments('org1'));

    // Twelve from before, one from everybody, and the repeated one.
    expect(entries).toHaveLength(12 + ADMINS + 1);
    // All of them changed the one summary, and it still agrees with every payment there is.
    expect(await admins[0]!.as(getPaymentSummary)).toEqual(summarizePayments(await admins[0]!.as(getAllPayments)));
});

test('all approve the same request at once, and it becomes one customer', async () => {
    for (let round = 0; round < ROUNDS; round++) {
        const request = db.collection('registrationRequests').doc();

        await request.set({firstName: 'Elena', lastName: 'Rossi', email: request.id + '@example.test', organization: 'New ' + round, status: 'pending', environment: 'staging', createdAt: Timestamp.now()});
        const stored = {id: request.id, ...(await request.get()).data()} as RegistrationRequest;
        const start = performance.now();
        const answers = await Promise.allSettled(admins.map(async (admin, index) => {
            try {
                await admin.as(() => approveRequest(stored, {organizationName: 'New ' + round, slug: 'new' + round, ownerEmail: stored.email}, ids[index]!));
            } finally {
                record({name: title + 'approve the same request', metric: 'operation', value: performance.now() - start});
            }
        }));
        const customers = await db.collection('organizations').where('slug', '==', 'new' + round).get();

        expect(answers.filter(({status}) => status === 'fulfilled')).toHaveLength(1);
        expect(customers.size).toBe(1);
        expect((await db.collection('users').where('email', '==', stored.email).get()).size).toBe(1);
        // The others read why, instead of an error nobody understands.
        for (const answer of answers) if (answer.status === 'rejected') expect(String(answer.reason)).toMatch(/already (answered|uses this ending)/);
    }
});
