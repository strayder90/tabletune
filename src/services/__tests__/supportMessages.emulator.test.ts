/// <reference types="node" />
import {readFile} from 'node:fs/promises';
import {afterAll, beforeAll, describe, expect, test, vi} from 'vitest';
import {initializeTestEnvironment, type RulesTestEnvironment} from '@firebase/rules-unit-testing';
import {doc, setDoc, Timestamp, writeBatch, type Firestore} from 'firebase/firestore';

import {countNewSupportMessages, getLatestSupportMessageId, getSupportMessages, setSupportMessageStatus} from '@/services/supportMessages';

const holder = vi.hoisted(() => ({db: undefined as Firestore | undefined}));
vi.mock('@/firebase/firebase', () => ({get db() { return holder.db; }, auth: {}}));
// Only sending needs the account, and its service wants the settings of a real project.
vi.mock('@/services/users', () => ({getUser: vi.fn()}));

const TOPICS = ['problem', 'question', 'idea'] as const;
const PER_TOPIC = 400;

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('the support messages of many customers', () => {
    let env: RulesTestEnvironment;

    // Message 0 of each topic is the oldest, and every one but each tenth is done.
    beforeAll(async () => {
        env = await initializeTestEnvironment({projectId: 'demo-tabletune', firestore: {rules: await readFile('.config/firebase/firestore.rules', 'utf8')}});
        await env.clearFirestore();
        await env.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore() as unknown as Firestore;
            const start = Date.now() - 1_000_000;

            await setDoc(doc(db, 'users', 'admin'), {role: 'super_admin'});

            for (const [offset, topic] of TOPICS.entries()) {
                const batch = writeBatch(db);

                for (let index = 0; index < PER_TOPIC; index += 1) {
                    batch.set(doc(db, 'supportMessages', `${topic}-${index}`), {
                        topic, status: index % 10 === 0 ? 'new' : 'done', createdAt: Timestamp.fromMillis(start + index * 1000 + offset),
                    });
                }
                await batch.commit();
            }
        });
        holder.db = env.authenticatedContext('admin').firestore() as unknown as Firestore;
    });

    afterAll(() => env.cleanup());

    test('reads only as many as asked for: an old one that is still open before a newer one that is done', async () => {
        const messages = await getSupportMessages('question', 42);

        expect(messages).toHaveLength(42);
        expect(messages.map(({id}) => id).slice(0, 2)).toEqual(['question-390', 'question-380']);
        expect(messages.map(({id}) => id).slice(39)).toEqual(['question-0', 'question-399', 'question-398']);
    });

    test('mixes all topics in the same order: open ones first, then the newest', async () => {
        const messages = await getSupportMessages(null, 125);
        const open = messages.filter(({status}) => status === 'new');

        expect(messages).toHaveLength(125);
        expect(new Set(messages.map(({topic}) => topic)).size).toBe(3);
        expect(messages.slice(0, 120)).toEqual(open);
        expect(open.map(({createdAt}) => createdAt)).toEqual(open.map(({createdAt}) => createdAt).toSorted().toReversed());
    });

    test('counts the open ones of each topic, and follows an answer', async () => {
        await expect(countNewSupportMessages()).resolves.toEqual({problem: 40, question: 40, idea: 40});
        await setSupportMessageStatus('idea-0', 'done');
        await expect(countNewSupportMessages()).resolves.toEqual({problem: 40, question: 40, idea: 39});
    });

    test('knows the latest message of all topics', async () => {
        await expect(getLatestSupportMessageId()).resolves.toBe('idea-399');
    });
});
