import {beforeEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import {approveRequest, declineRequest} from '@/services/registrationRequests';
import type {RegistrationRequest} from '@/types/firestore';

const mocks = vi.hoisted(() => ({
    findSlug: vi.fn(),
    signUp: vi.fn(),
    deleteAccount: vi.fn(),
    sendEmail: vi.fn(),
    stored: vi.fn(),
    transaction: vi.fn(),
    savedOrganization: vi.fn(),
    set: vi.fn(),
    update: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
    collection: vi.fn(),
    query: vi.fn(),
    where: vi.fn(),
    limit: vi.fn(),
    serverTimestamp: () => 'now',
    doc: (_db: unknown, collection: string, id: string) => `${collection}/${id}`,
    runTransaction: (_db: unknown, run: Run) => mocks.transaction(run),
}));
vi.mock('@/services/formattedReads', () => ({readFormattedDocuments: vi.fn(), readFirstFormattedDocument: mocks.findSlug}));
vi.mock('@/services/timedReads', () => ({getDoc: mocks.savedOrganization, confirmWrite: (write: Promise<unknown>) => write}));
vi.mock('@/services/liveReads', () => ({watchFormattedDocuments: vi.fn()}));
vi.mock('@/services/identityToolkit', () => ({
    signUpWithIdentityToolkit: mocks.signUp, deleteAuthAccount: mocks.deleteAccount, sendPasswordEmail: mocks.sendEmail,
}));

type Run = (transaction: unknown) => Promise<void>;

/** One try of the transaction, on what is stored now. */
const attempt = (run: Run, {isOrganizationThere = false} = {}) => run({
    get: async (ref: string) => ({data: mocks.stored, exists: () => !ref.startsWith('organizations/') || isOrganizationThere}),
    set: mocks.set,
    update: mocks.update,
});

const request: RegistrationRequest = {
    id: 'request-1', firstName: 'Elena', lastName: 'Rossi', email: 'elena@example.com', organization: 'Bella Vista', status: 'pending',
    environment: 'production', createdAt: new Date().toISOString(),
};
const input = {organizationName: 'Bella Vista', slug: 'bella-vista', ownerEmail: 'elena@example.com'};
const approve = () => approveRequest(request, input, 'admin-1');

describe('approveRequest', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.findSlug.mockResolvedValue(null);
        mocks.signUp.mockResolvedValue({localId: 'owner-1', idToken: 'token-1'});
        mocks.stored.mockReturnValue({status: 'pending', createdAt: 'sent'});
        mocks.transaction.mockImplementation((run: Run) => attempt(run));
        mocks.savedOrganization.mockResolvedValue({exists: () => false});
    });

    test('a request from before the dates were kept can be approved as well', async () => {
        mocks.stored.mockReturnValue({status: 'pending'});
        await expect(approve()).resolves.toMatchObject({organizationId: 'owner-1'});
        expect(mocks.set).toHaveBeenCalledWith('organizations/owner-1', expect.objectContaining({requestedAt: null}));
    });

    test('makes the owner and an organization whose free days have not begun, closes the request and sends the email', async () => {
        await expect(approve()).resolves.toEqual({organizationId: 'owner-1', emailSent: true});

        expect(mocks.set).toHaveBeenCalledWith('organizations/owner-1', expect.objectContaining({
            name: 'Bella Vista', slug: 'bella-vista', ownerId: 'owner-1', status: 'trial', trialDays: 30, trialStartedAt: null, plan: null,
            pausedAt: null, requestedAt: 'sent', createdBy: 'admin-1',
        }));
        expect(mocks.set).toHaveBeenCalledWith('users/owner-1', expect.objectContaining({
            uid: 'owner-1', organizationId: 'owner-1', role: 'venue_owner', firstName: 'Elena', email: 'elena@example.com', venueIds: [], isActive: true,
        }));
        expect(mocks.update).toHaveBeenCalledWith('registrationRequests/request-1', {status: 'approved'});
        expect(mocks.sendEmail).toHaveBeenCalledWith('elena@example.com');
    });

    test('never stores the password that nobody knows', async () => {
        await approve();

        const password = mocks.signUp.mock.calls[0]![1] as string;

        expect(password.length).toBeGreaterThan(30);
        expect(JSON.stringify(mocks.set.mock.calls)).not.toContain(password);
    });

    test('refuses an ending that another organization has, before anything is made', async () => {
        mocks.findSlug.mockResolvedValue({name: 'Old Vista'});

        await expect(approve()).rejects.toThrow('Old Vista already uses this ending');
        expect(mocks.signUp).not.toHaveBeenCalled();
    });

    test('takes the login back when the request was answered meanwhile', async () => {
        mocks.stored.mockReturnValue({status: 'declined'});

        await expect(approve()).rejects.toThrow('already answered');
        expect(mocks.deleteAccount).toHaveBeenCalledWith('token-1');
        expect(mocks.set).not.toHaveBeenCalled();
        expect(mocks.sendEmail).not.toHaveBeenCalled();
    });

    test('does not take its own first try for an answer by somebody else when the save has to be repeated', async () => {
        mocks.transaction.mockImplementation(async (run: Run) => {
            await attempt(run);
            mocks.stored.mockReturnValue({status: 'approved'});
            await attempt(run, {isOrganizationThere: true});
        });

        await expect(approve()).resolves.toEqual({organizationId: 'owner-1', emailSent: true});
        expect(mocks.set).toHaveBeenCalledTimes(2);
        expect(mocks.deleteAccount).not.toHaveBeenCalled();
    });

    test('keeps the login of a customer who was saved although an error came back', async () => {
        mocks.transaction.mockRejectedValue(new Error('deadline exceeded'));
        mocks.savedOrganization.mockResolvedValue({exists: () => true});

        await expect(approve()).resolves.toEqual({organizationId: 'owner-1', emailSent: true});
        expect(mocks.deleteAccount).not.toHaveBeenCalled();
    });

    test('keeps the login and says where to look when nobody can tell whether the customer was saved', async () => {
        mocks.transaction.mockRejectedValue(new Error('offline'));
        mocks.savedOrganization.mockRejectedValue(new Error('offline'));

        await expect(approve()).rejects.toThrow('Look for the organization under Customers');
        expect(mocks.deleteAccount).not.toHaveBeenCalled();
    });

    test('says what to do about an email that already has a login, and does not use that login', async () => {
        mocks.signUp.mockRejectedValue(new FirestoreServiceError('auth/email-already-in-use', 'Sign in instead.'));

        await expect(approve()).rejects.toThrow('delete it in Firebase under Authentication');
        expect(mocks.set).not.toHaveBeenCalled();
    });

    test('keeps the customer and says so when only the email fails', async () => {
        mocks.sendEmail.mockRejectedValue(new Error('offline'));

        await expect(approve()).resolves.toEqual({organizationId: 'owner-1', emailSent: false});
        expect(mocks.deleteAccount).not.toHaveBeenCalled();
    });
});

describe('declining a request', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.transaction.mockImplementation((run: Run) => attempt(run));
    });

    test.each([['is still open', 'pending', 1], ['was declined by the try before, whose answer got lost', 'declined', 0]])('works when it %s', async (_, status, writes) => {
        mocks.stored.mockReturnValue({status});
        await expect(declineRequest('request-1')).resolves.toBeUndefined();
        expect(mocks.update).toHaveBeenCalledTimes(writes);
    });

    test('is refused when it has become a customer meanwhile', async () => {
        mocks.stored.mockReturnValue({status: 'approved'});
        await expect(declineRequest('request-1')).rejects.toMatchObject({code: 'requests/already-answered'});
        expect(mocks.update).not.toHaveBeenCalled();
    });
});
