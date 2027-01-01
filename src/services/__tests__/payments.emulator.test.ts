/// <reference types="node" />
import {readFile} from 'node:fs/promises';
import {afterAll, beforeAll, describe, expect, test, vi} from 'vitest';
import {initializeTestEnvironment, type RulesTestEnvironment} from '@firebase/rules-unit-testing';
import {doc, setDoc, type Firestore} from 'firebase/firestore';

import {getPayments, recordPayment, removePayment} from '@/services/payments';
import type {Payment} from '@/types/firestore';

const holder = vi.hoisted(() => ({db: undefined as Firestore | undefined}));
vi.mock('@/firebase/firebase', () => ({get db() { return holder.db; }}));

const payment = (id: string, paidAt: string, paidUntil: string): Payment => ({id, plan: 'pro', amount: 139, months: 1, paidAt, paidUntil, note: null});
const first = payment('first', '2026-01-28T13:05:00.000Z', '2026-02-28T13:05:00.000Z');
const second = payment('second', '2026-02-27T09:40:00.000Z', '2026-03-28T13:05:00.000Z');
const retro = {id: 'retro', name: 'Retro Group'};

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
});
