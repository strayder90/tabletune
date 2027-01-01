import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import type {DocumentReference, Query} from 'firebase/firestore';

import {isReadTimeoutError, UNCONFIRMED_CODE} from '@/services/errors';
import {readFormattedDocument, readFormattedDocuments} from '@/services/formattedReads';
import {confirmWrite, READ_TIMEOUT_MS} from '@/services/timedReads';

const mocks = vi.hoisted(() => ({getDoc: vi.fn(), getDocs: vi.fn(), getDocsFromServer: vi.fn()}));

vi.mock('firebase/firestore', () => mocks);

const never = () => new Promise(() => undefined);
const readOne = () => readFormattedDocument(() => ({}) as DocumentReference, 'Failed to get venue');
const readList = () => readFormattedDocuments(() => ({}) as Query, 'Failed to get events');

describe('reads with a time limit', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.resetAllMocks();
    });

    afterEach(() => vi.useRealTimers());

    test.each([['a document', readOne], ['a list', readList]])('gives up on %s when the connection stays silent', async (_, read) => {
        mocks.getDoc.mockImplementation(never);
        mocks.getDocsFromServer.mockImplementation(never);
        const failure = read().catch((error: unknown) => error);

        await vi.advanceTimersByTimeAsync(READ_TIMEOUT_MS);

        const error = await failure;
        expect(isReadTimeoutError(error)).toBe(true);
        expect((error as Error).message).toBe('The database did not answer in time.');
    });

    test('returns a slow answer that still arrives, and leaves no timer behind', async () => {
        mocks.getDocsFromServer.mockImplementation(() => new Promise((resolve) => {
            setTimeout(() => resolve({docs: [{id: 'a', data: () => ({name: 'Party'})}]}), READ_TIMEOUT_MS - 1);
        }));
        const result = readList();

        await vi.advanceTimersByTimeAsync(READ_TIMEOUT_MS - 1);

        expect(await result).toEqual([{id: 'a', name: 'Party'}]);
        expect(vi.getTimerCount()).toBe(0);
    });

    test('fails without a connection, instead of passing off an empty memory as an empty list', async () => {
        // This is how Firestore behaves offline: only the server read refuses.
        mocks.getDocs.mockResolvedValue({docs: []});
        mocks.getDocsFromServer.mockRejectedValue(Object.assign(new Error('Failed to get documents from server.'), {code: 'unavailable'}));

        await expect(readList()).rejects.toMatchObject({code: 'unavailable'});
    });
});

describe('a write that a page waits for', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    test('that never gets an answer is unconfirmed, and not a failed read', async () => {
        const outcome = confirmWrite(never()).catch((error: unknown) => error);

        await vi.advanceTimersByTimeAsync(READ_TIMEOUT_MS);
        expect(await outcome).toMatchObject({code: UNCONFIRMED_CODE});
    });

    test('whose connection breaks may still have arrived', async () => {
        await expect(confirmWrite(Promise.reject({code: 'unavailable', message: 'x'}))).rejects.toMatchObject({code: UNCONFIRMED_CODE});
    });

    test('that the database refuses has certainly changed nothing', async () => {
        const refusal = {code: 'permission-denied', message: 'x'};

        await expect(confirmWrite(Promise.reject(refusal))).rejects.toBe(refusal);
    });

    test('hands on its answer', async () => {
        await expect(confirmWrite(Promise.resolve('id-1'))).resolves.toBe('id-1');
        expect(vi.getTimerCount()).toBe(0);
    });
});
