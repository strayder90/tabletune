/// <reference types="node" />
import {readFile} from 'node:fs/promises';
import {afterAll, beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import {initializeTestEnvironment, type RulesTestEnvironment} from '@firebase/rules-unit-testing';
import {deleteDoc, doc, getDoc, serverTimestamp, setDoc, Timestamp, type Firestore} from 'firebase/firestore';

import {getAllPayments, getPayments, getPaymentSummary, recordPayment, removePayment} from '@/services/payments';
import type {Payment} from '@/types/firestore';
import {summarizePayments} from '@/utils/paymentSummary';

const holder = vi.hoisted(() => ({db: undefined as Firestore | undefined}));
vi.mock('@/firebase/firebase', () => ({get db() { return holder.db; }}));

const payment = (id: string, paidAt: string, paidUntil: string): Payment => ({id, plan: 'pro', amount: 139, months: 1, paidAt, paidUntil, note: null});
const first = payment('first', '2026-01-28T13:05:00.000Z', '2026-02-28T13:05:00.000Z');
const second = payment('second', '2026-02-27T09:40:00.000Z', '2026-03-28T13:05:00.000Z');
const retro = {id: 'retro', name: 'Retro Group', ownerId: 'olga'};

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('the payments of a customer', () => {
    let env: RulesTestEnvironment;

    beforeAll(async () => {
        env = await initializeTestEnvironment({projectId: 'demo-tabletune', firestore: {rules: await readFile('.config/firebase/firestore.rules', 'utf8')}});
        await env.clearFirestore();
        await env.withSecurityRulesDisabled(async (context) => {
            await setDoc(doc(context.firestore() as unknown as Firestore, 'users', 'admin'), {role: 'super_admin'});
        });
        holder.db = env.authenticatedContext('admin').firestore() as unknown as Firestore;
    });

    afterAll(() => env.cleanup());

    // After a lost answer the window stays open, and the admin presses the button again.
    test('counts a payment once that is sent twice, and takes back only the one that was wrong', async () => {
        await recordPayment(retro, first);
        await recordPayment(retro, second);
        await recordPayment(retro, second);
        await expect(getPayments('retro')).resolves.toMatchObject({id: 'retro', organizationName: 'Retro Group', entries: [first, second]});
        // Corrected after a lost answer, it is still the same payment.
        await recordPayment(retro, {...second, amount: 99, note: 'Bank transfer', paidUntil: '2026-04-28T13:05:00.000Z'});
        await expect(getPayments('retro')).resolves.toMatchObject({entries: [first, {id: 'second', amount: 99, note: 'Bank transfer'}]});
        await recordPayment(retro, second);
        await expect(getPayments('never-paid')).resolves.toMatchObject({id: 'never-paid', entries: []});

        await removePayment('retro', 'first');
        const {entries} = await getPayments('retro');

        expect(entries).toEqual([second]);
    });

    test('names the owner at the last payment, and keeps the name when the profile is gone', async () => {
        const saveOwner = (data: object) => env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore() as unknown as Firestore, 'users', 'olga'), data));
        const stored = async () => (await getDoc(doc(holder.db!, 'payments', 'retro'))).data();

        await saveOwner({firstName: 'Olga', lastName: 'Owner', email: 'old@example.com'});
        await recordPayment(retro, first);
        // Older profiles can lack a field. That must not stop a payment.
        await saveOwner({firstName: 'Olga', email: 'olga@example.com'});
        await recordPayment(retro, second);
        const payer = {firstName: 'Olga', lastName: '', email: 'olga@example.com'};

        expect(await stored()).toMatchObject(payer);
        await env.withSecurityRulesDisabled((context) => deleteDoc(doc(context.firestore() as unknown as Firestore, 'users', 'olga')));
        await recordPayment(retro, {...second, amount: 99});
        await removePayment('retro', 'first');
        expect(await stored()).toMatchObject({...payer, organizationName: 'Retro Group', entries: [{id: 'second', amount: 99}]});
    });

    describe('the summary of all', () => {
        const stamp = (text: string) => Timestamp.fromDate(new Date(text));
        /** As the app did before there was a summary. */
        const recordTheOldWay = (id: string, {paidAt, paidUntil, ...entry}: Payment) => setDoc(doc(holder.db!, 'payments', id), {
            organizationName: id, entries: [{...entry, paidAt: stamp(paidAt), paidUntil: stamp(paidUntil)}], updatedAt: serverTimestamp(),
        });
        const added = async () => summarizePayments(await getAllPayments());

        beforeEach(async () => {
            await env.clearFirestore();
            await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore() as unknown as Firestore, 'users', 'admin'), {role: 'super_admin'}));
        });

        test('is built by the first payment, and follows every correction and removal', async () => {
            await recordTheOldWay('early', first);
            await expect(getPaymentSummary()).resolves.toBeNull();

            const steps = [
                () => recordPayment(retro, second), () => recordPayment(retro, {...second, amount: 99.99}), () => recordPayment(retro, first), () => recordPayment(retro, first),
                () => removePayment('retro', 'second'), () => removePayment('retro', 'first'),
            ];

            for (const step of steps) {
                await step();
                await expect(getPaymentSummary()).resolves.toEqual(await added());
            }
            await expect(getPaymentSummary()).resolves.toMatchObject({paidUntilByCustomer: {early: first.paidUntil}});
            expect((await getAllPayments()).map(({id}) => id)).toEqual(['early', 'retro']);
        });

        test('is not believed after a payment that did not update it, until the next one repairs it', async () => {
            await recordPayment(retro, first);
            await recordTheOldWay('skyline', second);
            await expect(getPaymentSummary()).resolves.toBeNull();
            await recordPayment(retro, second);

            await expect(getPaymentSummary()).resolves.toEqual(await added());
            expect((await getPaymentSummary())?.paidUntilByCustomer).toEqual({retro: second.paidUntil, skyline: second.paidUntil});
        });

        test('misses nothing when several admins save at the same moment, the very first time and later', async () => {
            for (const round of ['first', 'later']) {
                await Promise.all(['a', 'b', 'c'].map((id) => recordPayment({id, name: id, ownerId: 'olga'}, {...first, id: round})));
                const summary = await getPaymentSummary();

                // The first time they may have built it side by side: then it says itself that it can't be used.
                if (summary || round === 'later') expect(summary).toEqual(await added());
                else await recordPayment(retro, first);
                expect((await getAllPayments()).filter(({id}) => id !== 'retro')).toHaveLength(3);
            }
        });
    });
});
