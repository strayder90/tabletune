import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {READ_TIMEOUT_MS} from '@/services/timedReads';
import {deleteSupportMessage, SEND_REFUSED_CODE, sendSupportMessage, setSupportMessageStatus} from '@/services/supportMessages';
import type {CreateSupportMessageInput} from '@/types/firestore';

const mocks = vi.hoisted(() => ({
    auth: {currentUser: null as {uid: string; email: string; getIdTokenResult: () => Promise<{issuedAtTime: string}>} | null},
    getUser: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(),
}));

vi.mock('@/firebase/firebase', () => ({auth: mocks.auth, db: {}}));
vi.mock('@/services/users', () => ({getUser: mocks.getUser}));
vi.mock('firebase/firestore', () => ({
    setDoc: mocks.setDoc, updateDoc: mocks.updateDoc, deleteDoc: mocks.deleteDoc, getDoc: vi.fn(), getDocs: vi.fn(), onSnapshot: vi.fn(),
    collection: (_db: unknown, name: string) => name, doc: (_db: unknown, name: string, id: string) => `${name}/${id}`,
    query: vi.fn(), where: vi.fn(), orderBy: vi.fn(), limit: vi.fn(), getCountFromServer: vi.fn(), serverTimestamp: () => 'now',
}));

const input: CreateSupportMessageInput = {
    topic: 'problem', text: 'The floor is empty', contact: 'mia@example.com', venueName: 'Retro Bar', page: '/dashboard', device: 'iPhone · Safari', appVersion: null,
};
const profile = {id: 'mia', firstName: 'Mia', lastName: 'Member', role: 'hostess', organizationId: 'org-1'};

/** Differs from the clock of the device. */
const SERVER_TIME = Math.floor(Date.now() / 300_000) * 300_000 - 3 * 60 * 60_000;

beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.currentUser = {uid: 'mia', email: 'mia@retro.org.invalid', getIdTokenResult: () => Promise.resolve({issuedAtTime: new Date(SERVER_TIME).toUTCString()})};
    mocks.getUser.mockResolvedValue(profile);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('sendSupportMessage', () => {
    test('signs the message with the account as the database knows it', async () => {
        await sendSupportMessage(input);

        expect(mocks.getUser).toHaveBeenCalledWith('mia');
        // The rules take only this id, so a phone with a wrong clock must not decide it.
        expect(mocks.setDoc).toHaveBeenCalledExactlyOnceWith(`supportMessages/mia_${SERVER_TIME / 300_000}`, {
            ...input, senderId: 'mia', senderName: 'Mia Member', account: 'mia@retro.org.invalid', role: 'hostess', organizationId: 'org-1', status: 'new',
            createdAt: 'now',
        });
    });

    test('still sends without a name, a venue or an organization, and cuts what the rules would refuse as too long', async () => {
        mocks.getUser.mockResolvedValue({id: 'mia', role: 'venue_owner'});
        await sendSupportMessage({...input, venueName: '', page: 'p'.repeat(400)});

        expect(mocks.setDoc.mock.calls[0]![1]).toMatchObject({
            senderName: 'mia@retro.org.invalid', venueName: null, page: 'p'.repeat(300), organizationId: null,
        });
    });

    test('sends nothing for somebody whose login has ended', async () => {
        mocks.auth.currentUser = null;

        await expect(sendSupportMessage(input)).rejects.toMatchObject({code: 'unauthenticated'});
        expect(mocks.setDoc).not.toHaveBeenCalled();
    });

    test.each([
        ['permission-denied', SEND_REFUSED_CODE],
        ['unavailable', 'unavailable'],
    ])('tells a second message within 5 minutes from other failures: %s', async (code, reported) => {
        mocks.setDoc.mockRejectedValue(Object.assign(new Error('no'), {code}));

        await expect(sendSupportMessage(input)).rejects.toMatchObject({code: reported});
    });
});

test.each([
    ['sending', mocks.setDoc, () => sendSupportMessage(input)],
    ['marking as done', mocks.updateDoc, () => setSupportMessageStatus('m1', 'done')],
    ['deleting', mocks.deleteDoc, () => deleteSupportMessage('m1')],
])('%s gives up when the database stays silent', async (_what, write, run) => {
    vi.useFakeTimers();
    write.mockReturnValue(new Promise(() => undefined));
    const result = expect(run()).rejects.toMatchObject({code: 'deadline-exceeded'});

    await vi.advanceTimersByTimeAsync(READ_TIMEOUT_MS);
    await result;
});
