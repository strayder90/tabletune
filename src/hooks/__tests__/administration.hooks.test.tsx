import {act, renderHook, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {createTestContext, createWrapper} from '@/hooks/__tests__/testUtils';
import {useApproveRequest, useChangeCustomer, useCustomerAccounts, useMarkWelcomeSent, useOrganizations, useOwners} from '@/hooks/administration.hooks';
import type {CustomerChange} from '@/hooks/administration.hooks';
import {FirestoreServiceError} from '@/services/errors';
import {makeOrganization, makeOwner, makePayment, makeRequest} from '@modules/administration/__tests__/fixtures';

const services = vi.hoisted(() => ({
    activatePlan: vi.fn(), declinePlan: vi.fn(), extendTrial: vi.fn(), pauseOrganization: vi.fn(), resumeOrganization: vi.fn(),
    sendPasswordEmail: vi.fn(), approveRequest: vi.fn(), getOwners: vi.fn(), deleteOrganization: vi.fn(), recordPayment: vi.fn(), removePayment: vi.fn(),
    getPayments: vi.fn(), getUser: vi.fn(), getOrganizations: vi.fn(), markWelcomeSent: vi.fn(),
}));

vi.mock('@/services/organizations', () => ({
    ...services,
    watchOrganizations: (_onValue: unknown, onRefused: () => void) => {
        onRefused();

        return () => undefined;
    },
}));
vi.mock('@/services/identityToolkit', () => ({sendPasswordEmail: services.sendPasswordEmail}));
vi.mock('@/services/registrationRequests', () => ({
    approveRequest: services.approveRequest, declineRequest: vi.fn(), getPendingRequests: vi.fn(), watchPendingRequests: vi.fn(),
}));
vi.mock('@/services/users', () => ({getOwners: services.getOwners, getUser: services.getUser}));
vi.mock('@/services/payments', () => ({
    getPayments: services.getPayments, recordPayment: services.recordPayment, removePayment: services.removePayment,
    watchPayments: () => (_onValue: unknown, onRefused: () => void) => {
        onRefused();

        return () => undefined;
    },
}));

const retro = makeOrganization('Retro');
const payment = makePayment('p1');

beforeEach(() => {
    vi.resetAllMocks();
});

describe('useChangeCustomer', () => {
    test.each<[CustomerChange, keyof typeof services, unknown[]]>([
        [{kind: 'activate', plan: 'pro', period: 'annual'}, 'activatePlan', ['Retro', 'pro', 'annual']],
        [{kind: 'extend', days: 7}, 'extendTrial', [retro, 7]],
        [{kind: 'declinePlan', period: 'annual'}, 'declinePlan', ['Retro', 'annual']],
        [{kind: 'pause'}, 'pauseOrganization', ['Retro']],
        [{kind: 'resume'}, 'resumeOrganization', ['Retro']],
        [{kind: 'recordPayment', payment}, 'recordPayment', [retro, payment]],
        [{kind: 'removePayment', payment}, 'removePayment', ['Retro', 'p1']],
        [{kind: 'delete'}, 'deleteOrganization', ['Retro']],
        [{kind: 'sendPasswordEmail', email: 'mila@example.com'}, 'sendPasswordEmail', ['mila@example.com']],
    ])('$kind does that to this customer and nothing else', async (change, service, args) => {
        const {result} = renderHook(() => useChangeCustomer(), {wrapper: createWrapper()});

        await act(() => result.current.mutateAsync({organization: retro, change}));

        expect(services[service]).toHaveBeenCalledExactlyOnceWith(...args);
        expect(Object.values(services).flatMap(({mock}) => mock.calls)).toHaveLength(1);
    });
});

// The owners are read once and not followed, so a new customer would stand in the list without a name.
test('an approved customer appears together with the owner', async () => {
    services.approveRequest.mockResolvedValue({organizationId: 'Retro', emailSent: true});
    services.getOwners.mockResolvedValueOnce([]).mockResolvedValue([makeOwner('Retro', 'Mila')]);
    const {Wrapper} = createTestContext();
    const {result} = renderHook(() => ({owners: useOwners(true), approve: useApproveRequest()}), {wrapper: Wrapper});

    await waitFor(() => expect(result.current.owners.data).toEqual([]));
    await act(() => result.current.approve.mutateAsync({
        request: makeRequest('r1', 'Retro'), input: {organizationName: 'Retro', slug: 'retro', ownerEmail: 'mila@example.com'}, adminId: 'admin-1',
    }));

    await waitFor(() => expect(result.current.owners.data).toMatchObject([{firstName: 'Mila'}]));
});

test('the reminder for the welcome message can go as soon as it is marked as sent, also without a live connection', async () => {
    services.getOrganizations.mockResolvedValueOnce([retro]).mockResolvedValue([{...retro, welcomeSentAt: 'now'}]);
    const {Wrapper} = createTestContext();
    const {result} = renderHook(() => ({organizations: useOrganizations(), mark: useMarkWelcomeSent()}), {wrapper: Wrapper});

    await waitFor(() => expect(result.current.organizations.data).toEqual([retro]));
    await act(() => result.current.mark.mutateAsync('Retro'));

    expect(services.markWelcomeSent.mock.calls[0]?.[0]).toBe('Retro');
    await waitFor(() => expect(result.current.organizations.data).toMatchObject([{welcomeSentAt: 'now'}]));
});

test('a payment shows as soon as it is saved, also without a live connection', async () => {
    const paid = (entries: (typeof payment)[]) => ({id: 'Retro', organizationName: 'Retro', entries});
    services.getUser.mockResolvedValue(makeOwner('Retro', 'Mila'));
    services.getPayments.mockResolvedValueOnce(paid([])).mockResolvedValue(paid([payment]));
    const customers = [retro];
    const {result} = renderHook(() => ({accounts: useCustomerAccounts(customers), change: useChangeCustomer()}), {wrapper: createWrapper()});

    await waitFor(() => expect(result.current.accounts).toMatchObject({owners: [{firstName: 'Mila'}], payments: [{entries: []}], paymentsFailed: false}));
    await act(() => result.current.change.mutateAsync({organization: retro, change: {kind: 'recordPayment', payment}}));

    await waitFor(() => expect(result.current.accounts.payments).toMatchObject([{entries: [{id: 'p1'}]}]));
});

test('reads the accounts of the given customers only, and keeps the owners when the payments are refused', async () => {
    services.getUser.mockImplementation(async (id: string) => makeOwner(id, 'Owner of ' + id));
    services.getPayments.mockRejectedValue(new FirestoreServiceError('permission-denied', 'No access.'));
    const customers = [retro, makeOrganization('Skyline')];
    const {result} = renderHook(() => useCustomerAccounts(customers), {wrapper: createWrapper()});

    await waitFor(() => expect(result.current.paymentsFailed).toBe(true));
    expect(result.current).toMatchObject({owners: [{id: 'Retro'}, {id: 'Skyline'}], payments: []});
    expect(services.getUser).toHaveBeenCalledTimes(2);
    expect(services.getOwners).not.toHaveBeenCalled();
});
