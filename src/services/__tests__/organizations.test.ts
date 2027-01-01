import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    activatePlan, cancelDeletion, declinePlan, deleteOrganization, extendTrial, getOrganization, markWelcomeSent, pauseOrganization,
    requestDeletion, requestPlan, resumeOrganization, startTrial, updateOrganization,
} from '@/services/organizations';
import {CHANGED_MEANWHILE_CODE, FirestoreServiceError, UNCONFIRMED_CODE} from '@/services/errors';
import {READ_TIMEOUT_MS} from '@/services/timedReads';
import type {Organization} from '@/types/firestore';
import type {MockedFirestoreModule, MockedFirebaseInstance} from '@/services/__tests__/types';

const firestoreModuleMocks: MockedFirestoreModule = vi.hoisted(
    (): MockedFirestoreModule => ({
        docMock: vi.fn(),
        getDocMock: vi.fn(),
        getDocsMock: vi.fn(),
        setDocMock: vi.fn(),
        addDocMock: vi.fn(),
        updateDocMock: vi.fn(),
        deleteDocMock: vi.fn(),
        collectionMock: vi.fn(),
        queryMock: vi.fn(),
        whereMock: vi.fn(),
        orderByMock: vi.fn(),
        serverTimestampMock: vi.fn(),
        writeBatchMock: vi.fn(),
    })
);

const firebaseInstanceMocks: MockedFirebaseInstance = vi.hoisted(
    (): MockedFirebaseInstance => ({
        dbMock: {kind: 'db'},
    })
);

vi.mock('firebase/firestore', () => ({
    doc: firestoreModuleMocks.docMock,
    getDoc: firestoreModuleMocks.getDocMock,
    getDocsFromServer: firestoreModuleMocks.getDocsMock,
    setDoc: firestoreModuleMocks.setDocMock,
    addDoc: firestoreModuleMocks.addDocMock,
    updateDoc: firestoreModuleMocks.updateDocMock,
    deleteDoc: firestoreModuleMocks.deleteDocMock,
    collection: firestoreModuleMocks.collectionMock,
    query: firestoreModuleMocks.queryMock,
    where: firestoreModuleMocks.whereMock,
    orderBy: firestoreModuleMocks.orderByMock,
    serverTimestamp: firestoreModuleMocks.serverTimestampMock,
    writeBatch: firestoreModuleMocks.writeBatchMock,
    runTransaction,
}));

const {deleteContents, runTransaction} = vi.hoisted(() => ({deleteContents: vi.fn(), runTransaction: vi.fn()}));

vi.mock('@/services/cascadeDelete', () => ({deleteOrganizationWithContents: deleteContents}));
vi.mock('@/firebase/firebase', () => ({
    db: firebaseInstanceMocks.dbMock,
}));

describe('organizations service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const orgId = 'org-1';
    const docRef = {kind: 'doc-ref'};

    describe('getOrganization', () => {
        test('returns organization data when document exists', async () => {
            const orgData = {
                name: 'Test Org',
                type: 'nightclub',
                ownerId: 'user-1',
                createdAt: '18/06/2026',
                updatedAt: '18/06/2026',
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: orgId,
                exists: () => true,
                data: () => orgData,
            });

            const result = await getOrganization(orgId);

            expect(result).toEqual({id: orgId, ...orgData});
            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(
                firebaseInstanceMocks.dbMock,
                'organizations',
                orgId
            );
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: orgId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getOrganization(orgId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing or insufficient permissions.',
            });

            await expect(getOrganization(orgId)).rejects.toThrow(FirestoreServiceError);
            await expect(getOrganization(orgId)).rejects.toMatchObject({
                code: 'firestore/permission-denied',
            });
        });
    });

    describe('updateOrganization', () => {
        test('updates organization with partial data and server timestamp', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateOrganization(orgId, {name: 'Updated Org'});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                name: 'Updated Org',
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/not-found',
                message: 'Document not found.',
            });

            await expect(updateOrganization(orgId, {name: 'Test'})).rejects.toThrow(FirestoreServiceError);
        });
    });

    // The rules refuse any other field, and any other time than now.
    test('startTrial writes the start and nothing else', async () => {
        firestoreModuleMocks.docMock.mockReturnValue(docRef);
        firestoreModuleMocks.serverTimestampMock.mockReturnValue('now');
        firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

        await startTrial(orgId);

        expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {trialStartedAt: 'now', updatedAt: 'now'});
    });

    // Without a connection Firestore never settles a write: the first login would wait on an empty page, and the admin in a window.
    test.each([
        ['startTrial', () => startTrial(orgId)],
        ['activatePlan', () => activatePlan(orgId, 'pro', 'monthly')],
        ['pauseOrganization', () => pauseOrganization(orgId)],
    ])('%s gives up when the connection stays silent', async (_name, change) => {
        vi.useFakeTimers();
        firestoreModuleMocks.docMock.mockReturnValue(docRef);
        firestoreModuleMocks.updateDocMock.mockReturnValue(new Promise(() => undefined));
        const failure = change().catch((error: unknown) => error);

        await vi.advanceTimersByTimeAsync(READ_TIMEOUT_MS);
        vi.useRealTimers();

        // A race, so that a write without a limit fails here at once.
        expect(await Promise.race([failure, Promise.resolve('still waiting')])).toMatchObject({code: UNCONFIRMED_CODE});
    });

    // The rules refuse any other field, so a request can never turn a plan on.
    test('requestPlan writes the wish and nothing else', async () => {
        firestoreModuleMocks.docMock.mockReturnValue(docRef);
        firestoreModuleMocks.serverTimestampMock.mockReturnValue('now');
        firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

        await requestPlan(orgId, {plan: 'pro', period: 'annual', contact: 'olga@example.com', message: null});

        expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
            requestedPlan: 'pro', billingPeriod: 'annual', planRequestedAt: 'now', planContact: 'olga@example.com', planMessage: null, updatedAt: 'now',
        });
    });

    test('the deletion is asked for with the time of the server, and taken back without a trace', async () => {
        firestoreModuleMocks.docMock.mockReturnValue(docRef);
        firestoreModuleMocks.serverTimestampMock.mockReturnValue('now');
        firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

        await requestDeletion(orgId, 'We close');
        expect(firestoreModuleMocks.updateDocMock).toHaveBeenLastCalledWith(docRef, {deletionRequestedAt: 'now', deletionReason: 'We close', updatedAt: 'now'});
        await cancelDeletion(orgId);
        expect(firestoreModuleMocks.updateDocMock).toHaveBeenLastCalledWith(docRef, {deletionRequestedAt: null, deletionReason: null, updatedAt: 'now'});
    });

    describe('changes by the admin', () => {
        const written = () => firestoreModuleMocks.updateDocMock.mock.calls[0]![1];

        beforeEach(() => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue('now');
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);
        });

        test('activating a plan answers the request and ends a pause', async () => {
            await activatePlan(orgId, 'pro', 'annual');

            expect(written()).toEqual({status: 'active', plan: 'pro', billingPeriod: 'annual', requestedPlan: null, planRequestedAt: null, pausedAt: null, updatedAt: 'now'});
        });

        test('declining takes back only the request, so the trial or plan goes on', async () => {
            await declinePlan(orgId, 'monthly');

            expect(written()).toEqual({billingPeriod: 'monthly', requestedPlan: null, planRequestedAt: null, updatedAt: 'now'});
        });

        test('a pause keeps the plan, so that turning on again brings it back', async () => {
            await pauseOrganization(orgId);
            expect(written()).toEqual({pausedAt: 'now', updatedAt: 'now'});

            firestoreModuleMocks.updateDocMock.mockClear();
            await resumeOrganization(orgId);
            expect(written()).toEqual({pausedAt: null, updatedAt: 'now'});
        });

        test('a welcome message is marked with the time of the server, and nothing else changes', async () => {
            await markWelcomeSent(orgId);

            expect(written()).toEqual({welcomeSentAt: 'now', updatedAt: 'now'});
        });

        test('a trial that has not begun gets longer by exactly the extra days', async () => {
            await extendTrial({id: orgId, trialDays: 30, trialStartedAt: null} as Organization, 14);

            expect(written()).toEqual({trialDays: 44, updatedAt: 'now'});
        });
    });

    // What is deleted, and what stays, is in cascadeDelete.emulator.test.ts.
    describe('deleteOrganization', () => {
        const update = vi.fn();
        const stored = (data: Record<string, unknown>) => runTransaction.mockImplementation(
            (_db: unknown, work: (transaction: unknown) => Promise<void>) => work({get: async () => ({data: () => data}), update})
        );

        beforeEach(() => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue('now');
        });

        test.each([
            ['nobody asked for it', null, null],
            ['the owner asked for it', '2026-01-01T10:00:00.000Z', 'a timestamp'],
            ['the owner asks only now', null, 'a timestamp'],
        ])('stops the team before it deletes anything, when %s', async (_case, seen, now) => {
            stored({deletionRequestedAt: now});
            await deleteOrganization({id: orgId, deletionRequestedAt: seen});

            expect(update).toHaveBeenCalledWith(docRef, {pausedAt: 'now', updatedAt: 'now'});
            expect(update.mock.invocationCallOrder[0]).toBeLessThan(deleteContents.mock.invocationCallOrder[0]!);
        });

        test('changes nothing when the owner has taken the request back', async () => {
            stored({deletionRequestedAt: null});

            await expect(deleteOrganization({id: orgId, deletionRequestedAt: '2026-01-01T10:00:00.000Z'})).rejects.toMatchObject({code: CHANGED_MEANWHILE_CODE});
            expect(update).not.toHaveBeenCalled();
            expect(deleteContents).not.toHaveBeenCalled();
        });

        test('deletes nothing when the team could not be stopped', async () => {
            runTransaction.mockRejectedValue({code: 'firestore/permission-denied', message: 'No permission.'});

            await expect(deleteOrganization({id: orgId})).rejects.toThrow(FirestoreServiceError);
            expect(deleteContents).not.toHaveBeenCalled();
        });
    });
});
