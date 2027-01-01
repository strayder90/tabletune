/**
 * What the admin of TableTune sees and changes. Only the database is a double: hooks, listeners, query cache and services are
 * the real ones, so a wrong filter, field or refresh shows up here.
 */
import {act, renderHook, waitFor} from '@testing-library/react';
import {Timestamp} from 'firebase/firestore';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {auth} from '@/firebase/firebase';
import {
    useApproveRequest, useChangeCustomer, useCustomerAccounts, useDeclineRequest, useOrganizations, useOrganizationUsage, useOwners, usePaymentSummary,
    usePendingRequests,
} from '@/hooks/administration.hooks';
import {closeLiveQueries, LISTENER_SILENT_MS} from '@/hooks/liveQuery';
import {useOrganization} from '@/hooks/organizations.hooks';
import {useChangeSupportMessage, useNewSupportCounts, useSendSupportMessage, useSupportMessage, useSupportMessages} from '@/hooks/support.hooks';
import {FirestoreServiceError} from '@/services/errors';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import type {Payment} from '@/types/firestore';
import {sumReceived} from '@/utils/paymentSummary';
import {makeOrganization, makePayment, makeRequest} from '@modules/administration/__tests__/fixtures';

import {createTestContext} from './testUtils';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const logins = vi.hoisted(() => ({signUpWithIdentityToolkit: vi.fn(), deleteAuthAccount: vi.fn(), sendPasswordEmail: vi.fn()}));
const db = () => world.db as FakeFirestore;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));

vi.mock('@/services/identityToolkit', () => logins);

let context: ReturnType<typeof createTestContext>;
const show = <T,>(hook: () => T) => renderHook(hook, {wrapper: context.Wrapper}).result;
const ids = (rows: readonly {id: string}[] | undefined) => rows?.map(({id}) => id);

beforeEach(() => {
    world.db = createFakeFirestore();
    logins.signUpWithIdentityToolkit.mockReset().mockResolvedValue({localId: 'elena', idToken: 'token'});
    logins.deleteAuthAccount.mockReset().mockResolvedValue(undefined);
    logins.sendPasswordEmail.mockReset().mockResolvedValue(undefined);
    context = createTestContext();
});

afterEach(() => { closeLiveQueries(context.queryClient); });

describe('requests from the website', () => {
    beforeEach(() => {
        db().colleague.save('registrationRequests/rossi', {organization: 'Rossi', status: 'pending'});
        db().colleague.save('registrationRequests/old', {organization: 'Old', status: 'approved'});
    });

    test('only those wait that nobody has answered, and a new one shows up by itself', async () => {
        const requests = show(usePendingRequests);

        await waitFor(() => expect(ids(requests.current.data)).toEqual(['rossi']));
        act(() => db().colleague.save('registrationRequests/blue', {organization: 'Blue Bar', status: 'pending'}));
        await waitFor(() => expect(ids(requests.current.data)).toEqual(['blue', 'rossi']));
    });

    test('they still show when the live connection stays silent', async () => {
        vi.useFakeTimers();
        db().hold();
        const requests = show(usePendingRequests);

        await act(() => vi.advanceTimersByTimeAsync(LISTENER_SILENT_MS + 1));
        expect(ids(requests.current.data)).toEqual(['rossi']);
        vi.useRealTimers();
    });

    test('a declined one leaves the list and is kept as declined', async () => {
        const shown = show(() => ({requests: usePendingRequests(), decline: useDeclineRequest()}));

        await waitFor(() => expect(ids(shown.current.requests.data)).toEqual(['rossi']));
        await act(() => shown.current.decline.mutateAsync('rossi'));
        await waitFor(() => expect(shown.current.requests.data).toEqual([]));
        expect(db().read('registrationRequests/rossi')).toMatchObject({organization: 'Rossi', status: 'declined'});
    });

    test('one that could not be declined still waits, and the reason is known', async () => {
        const shown = show(() => ({requests: usePendingRequests(), decline: useDeclineRequest()}));

        await waitFor(() => expect(ids(shown.current.requests.data)).toEqual(['rossi']));
        db().refuseSaves('permission-denied');
        await act(() => expect(shown.current.decline.mutateAsync('rossi')).rejects.toMatchObject({code: 'permission-denied'}));
        expect(ids(shown.current.requests.data)).toEqual(['rossi']);
        expect(db().read('registrationRequests/rossi')).toMatchObject({status: 'pending'});
    });
});

describe('approving a request', () => {
    const rossi = makeRequest('rossi', 'Rossi');
    const input = {organizationName: 'Rossi Group', slug: 'rossi', ownerEmail: 'elena@example.com'};
    const approve = () => {
        const approval = show(useApproveRequest);

        return act(() => approval.current.mutateAsync({request: rossi, input, adminId: 'admin'}));
    };

    beforeEach(() => { db().colleague.save('registrationRequests/rossi', {organization: 'Rossi', status: 'pending'}); });

    test('makes an organization with a free trial and its owner, who is no member of any other', async () => {
        await expect(approve()).resolves.toEqual({organizationId: 'elena', emailSent: true});

        expect(db().read('organizations/elena')).toMatchObject({name: 'Rossi Group', slug: 'rossi', status: 'trial', ownerId: 'elena', trialStartedAt: null, plan: null});
        expect(db().read('users/elena')).toMatchObject({organizationId: 'elena', role: 'venue_owner', email: 'elena@example.com', venueIds: [], isActive: true});
        expect(db().read('registrationRequests/rossi')).toMatchObject({status: 'approved'});
    });

    test('leaves no login and no half customer behind when somebody else answered the request first', async () => {
        db().colleague.save('registrationRequests/rossi', {status: 'declined'});

        await expect(approve()).rejects.toThrow('This request was already answered.');
        expect(logins.deleteAuthAccount).toHaveBeenCalledExactlyOnceWith('token');
        expect(db().list('organizations')).toEqual([]);
        expect(db().list('users')).toEqual([]);
    });

    test('takes the login back when the database refuses the customer', async () => {
        Object.assign(db().sdk, {runTransaction: async () => { throw Object.assign(new Error('denied'), {code: 'permission-denied'}); }});

        await expect(approve()).rejects.toMatchObject({code: 'permission-denied'});
        expect(logins.deleteAuthAccount).toHaveBeenCalledExactlyOnceWith('token');
    });

    test('passes on why no login could be made, and writes nothing', async () => {
        logins.signUpWithIdentityToolkit.mockRejectedValue(new FirestoreServiceError('auth/network-request-failed', 'No connection.'));

        await expect(approve()).rejects.toThrow('No connection.');
        expect(db().read('registrationRequests/rossi')).toMatchObject({status: 'pending'});
        expect(db().list('organizations')).toEqual([]);
    });
});

describe('customers', () => {
    const retro = makeOrganization('retro');

    beforeEach(() => {
        for (const organizationId of ['retro', 'rival']) {
            db().colleague.save(`organizations/${organizationId}`, {name: organizationId, status: 'trial'});
            db().colleague.save(`users/owner-of-${organizationId}`, {organizationId, role: 'venue_owner', firstName: organizationId});
            db().colleague.save(`venues/venue-of-${organizationId}`, {organizationId});
        }
        db().colleague.save('users/hostess', {organizationId: 'retro', role: 'hostess'});
    });

    test('the list follows a change that a customer makes elsewhere', async () => {
        const list = show(useOrganizations);

        await waitFor(() => expect(ids(list.current.data)).toEqual(['retro', 'rival']));
        act(() => db().colleague.save('organizations/rival', {requestedPlan: 'pro'}));
        await waitFor(() => expect(list.current.data?.find(({id}) => id === 'rival')?.requestedPlan).toBe('pro'));
    });

    test('a customer who is paused finds out at once, and another one notices nothing', async () => {
        const mine = show(() => useOrganization('retro'));
        const theirs = show(() => useOrganization('rival'));
        const change = show(useChangeCustomer);

        await waitFor(() => expect(mine.current.data?.name).toBe('retro'));
        await waitFor(() => expect(theirs.current.data?.name).toBe('rival'));
        await act(() => change.current.mutateAsync({organization: retro, change: {kind: 'pause'}}));
        await waitFor(() => expect(mine.current.data?.pausedAt).toEqual(expect.any(String)));
        expect(theirs.current.data?.pausedAt).toBeUndefined();
    });

    test('what a customer uses is counted without what others have', async () => {
        db().colleague.save('floorMaps/hall', {organizationId: 'retro'});
        const usage = show(() => useOrganizationUsage('retro'));

        await waitFor(() => expect(usage.current.data).toEqual({venues: 1, users: 2, floorPlans: 1}));
    });

    test('a count that is refused is an error and never looks like an empty customer', async () => {
        db().refuseAll('permission-denied');
        const usage = show(() => useOrganizationUsage('retro'));

        await waitFor(() => expect(usage.current.error).toMatchObject({code: 'permission-denied'}));
        expect(usage.current.data).toBeUndefined();
    });

    test('the search for an owner finds owners only', async () => {
        const owners = show(() => useOwners(true));

        await waitFor(() => expect(ids(owners.current.data)).toEqual(['owner-of-retro', 'owner-of-rival']));
    });
});

describe('payments', () => {
    const retro = makeOrganization('retro');
    const january = makePayment('january');
    const february = makePayment('february', {amount: 99});
    const stored = () => (db().read('payments/retro')?.entries ?? []) as {id: string}[];

    /** The customer's payments as the admin sees them, and a way to change them. */
    const open = () => show(() => ({payments: useCustomerAccounts([retro]).payments?.[0], change: useChangeCustomer()}));

    test('are added to those of before, with their dates, and stay with this customer', async () => {
        db().colleague.save('payments/rival', {organizationName: 'rival', entries: [{id: 'theirs'}]});
        db().colleague.save(`users/${retro.ownerId}`, {firstName: 'Olga', lastName: 'Owner', email: 'olga@example.com'});
        const customer = open();

        await act(() => customer.current.change.mutateAsync({organization: retro, change: {kind: 'recordPayment', payment: january}}));
        await act(() => customer.current.change.mutateAsync({organization: retro, change: {kind: 'recordPayment', payment: february}}));
        expect(db().read('payments/retro')).toMatchObject({organizationName: 'retro', firstName: 'Olga', lastName: 'Owner', email: 'olga@example.com'});

        await waitFor(() => expect(customer.current.payments).toMatchObject({id: 'retro', entries: [january, february]}));
        expect(db().read('payments/rival')?.entries).toEqual([{id: 'theirs'}]);
    });

    test('the same payment sent again after a lost answer is stored once', async () => {
        const customer = open();

        for (let attempt = 0; attempt < 2; attempt += 1) {
            await act(() => customer.current.change.mutateAsync({organization: retro, change: {kind: 'recordPayment', payment: january}}));
        }
        expect(ids(stored())).toEqual(['january']);
    });

    test('taking back a mistake removes that one payment', async () => {
        const customer = open();

        for (const payment of [january, february]) {
            await act(() => customer.current.change.mutateAsync({organization: retro, change: {kind: 'recordPayment', payment}}));
        }
        await act(() => customer.current.change.mutateAsync({organization: retro, change: {kind: 'removePayment', payment: january}}));
        await waitFor(() => expect(customer.current.payments?.entries).toEqual([february]));
    });

    test.each(['recordPayment', 'removePayment'] as const)('%s that is refused changes nothing and says so', async (kind) => {
        const customer = open();

        await act(() => customer.current.change.mutateAsync({organization: retro, change: {kind: 'recordPayment', payment: january}}));
        db().refuseSaves('permission-denied');
        const payment = kind === 'recordPayment' ? february : january;

        await act(() => expect(customer.current.change.mutateAsync({organization: retro, change: {kind, payment}})).rejects.toMatchObject({code: 'permission-denied'}));
        expect(ids(stored())).toEqual(['january']);
    });

    test('the first payment makes the summary of all, and every later one keeps it up to date', async () => {
        db().colleague.save('payments/rival', {organizationName: 'rival', entries: [makePayment('theirs', {amount: 10.1})]});
        const customer = show(() => ({summary: usePaymentSummary(), change: useChangeCustomer()}));
        const change = (kind: 'recordPayment' | 'removePayment', payment: Payment) =>
            act(() => customer.current.change.mutateAsync({organization: retro, change: {kind, payment}}));
        const sum = () => sumReceived(customer.current.summary.data!, 0, Infinity);

        await waitFor(() => expect(customer.current.summary.data).toBeNull());
        await change('recordPayment', january);
        await waitFor(() => expect(customer.current.summary.data).toMatchObject({paidUntilByCustomer: {retro: january.paidUntil, rival: expect.any(String)}}));
        expect(sum()).toBe(59.1);
        await change('recordPayment', february);
        await waitFor(() => expect(sum()).toBe(158.1));
        await change('removePayment', january);
        await change('removePayment', february);
        await waitFor(() => expect(sum()).toBe(10.1));
        expect(customer.current.summary.data!.paidUntilByCustomer).not.toHaveProperty('retro');
    });

    test('there is nothing to take back from a customer who never paid', async () => {
        const customer = open();

        await act(() => expect(customer.current.change.mutateAsync({organization: retro, change: {kind: 'removePayment', payment: january}}))
            .rejects.toMatchObject({code: 'not-found'}));
        expect(db().read('payments/retro')).toBeUndefined();
    });

    test('a customer who never paid has an empty list, and an old entry without dates does not break the page', async () => {
        const customer = open();

        await waitFor(() => expect(customer.current.payments).toEqual({id: 'retro', organizationName: '', entries: []}));
        act(() => db().colleague.save('payments/retro', {organizationName: 'retro', entries: [{id: 'old', amount: 49}]}));
        await waitFor(() => expect(customer.current.payments?.entries).toEqual([{id: 'old', amount: 49, paidAt: '', paidUntil: ''}]));
    });
});

describe('messages to support', () => {
    let sent = 0;
    const write = (id: string, topic: string, status = 'new') => db().colleague.save(`supportMessages/${id}`, {
        topic, status, text: id, createdAt: Timestamp.fromMillis(Date.now() + (sent += 1)),
    });

    beforeEach(() => {
        write('broken', 'problem');
        write('idea', 'idea');
        write('answered', 'problem', 'done');
    });

    test('a topic shows its own messages, a new one comes by itself, and another topic never shows them meanwhile', async () => {
        const shown = renderHook(({topic}: {topic: 'problem' | 'idea'}) => useSupportMessages(topic, 10), {
            wrapper: context.Wrapper, initialProps: {topic: 'problem'},
        });

        await waitFor(() => expect(ids(shown.result.current.data)).toEqual(['broken', 'answered']));
        act(() => write('another', 'problem'));
        await waitFor(() => expect(ids(shown.result.current.data)).toEqual(['another', 'broken', 'answered']));

        shown.rerender({topic: 'idea'});
        expect(shown.result.current.data).toBeUndefined();
        await waitFor(() => expect(ids(shown.result.current.data)).toEqual(['idea']));
    });

    test('the list stays on the screen while more of it loads', async () => {
        const shown = renderHook(({count}) => useSupportMessages('problem', count), {wrapper: context.Wrapper, initialProps: {count: 10}});

        await waitFor(() => expect(shown.result.current.data).toHaveLength(2));
        db().hold();
        shown.rerender({count: 20});
        expect(ids(shown.result.current.data)).toEqual(['broken', 'answered']);
    });

    test('one that somebody sends names who and where they are, whatever they typed', async () => {
        db().colleague.save('users/mia', {organizationId: 'retro', role: 'hostess', firstName: 'Mia', lastName: 'Member'});
        Object.assign(auth, {currentUser: {uid: 'mia', email: 'mia@retro.org', getIdTokenResult: async () => ({issuedAtTime: new Date().toUTCString()})}});
        const send = show(useSendSupportMessage);

        await act(() => send.current.mutateAsync({
            topic: 'problem', text: 'The floor is empty', contact: 'mia@example.com', venueName: 'x'.repeat(500), page: null, device: 'iPhone', appVersion: null,
        }));
        const sent = db().list('supportMessages').find(({text}) => text === 'The floor is empty');

        expect(sent).toMatchObject({senderId: 'mia', senderName: 'Mia Member', account: 'mia@retro.org', role: 'hostess', organizationId: 'retro', status: 'new', page: null});
        expect(sent?.venueName).toHaveLength(100);
        Object.assign(auth, {currentUser: null});
    });

    test('the number of new ones per topic follows a message that arrives', async () => {
        const counts = show(useNewSupportCounts);

        await waitFor(() => expect(counts.current.data).toEqual({problem: 1, question: 0, idea: 1}));
        act(() => write('a-question', 'question'));
        await waitFor(() => expect(counts.current.data).toEqual({problem: 1, question: 1, idea: 1}));
    });

    test('numbers that cannot be counted are an error, not zero', async () => {
        const counts = show(useNewSupportCounts);

        await waitFor(() => expect(counts.current.isSuccess).toBe(true));
        db().refuseReads('unavailable');
        await act(async () => { await counts.current.refetch(); });
        await waitFor(() => expect(counts.current.error).toMatchObject({code: 'unavailable'}));
    });

    test('one message opens by its address, also when it was deleted meanwhile, and nothing is asked without one', async () => {
        const message = show(() => useSupportMessage('broken'));
        const deleted = show(() => useSupportMessage('deleted'));
        const none = show(() => useSupportMessage(undefined));

        await waitFor(() => expect(message.current.data).toMatchObject({id: 'broken', text: 'broken'}));
        await waitFor(() => expect(deleted.current.data).toBeNull());
        expect(none.current.fetchStatus).toBe('idle');
    });

    test('answering and deleting one message leaves the others alone', async () => {
        const shown = show(() => ({list: useSupportMessages(null, 10), change: useChangeSupportMessage()}));

        await waitFor(() => expect(shown.current.list.data).toHaveLength(3));
        await act(() => shown.current.change.mutateAsync({messageId: 'broken', change: 'done'}));
        await act(() => shown.current.change.mutateAsync({messageId: 'idea', change: 'delete'}));
        await waitFor(() => expect(shown.current.list.data?.map(({id, status}) => `${id} ${status}`)).toEqual(['answered done', 'broken done']));
    });
});
