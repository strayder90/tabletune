import {act, renderHook, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {createTestContext, createWrapper} from '@/hooks/__tests__/testUtils';
import {useApproveRequest, useChangeCustomer, useOwners, usePayments} from '@/hooks/administration.hooks';
import type {CustomerChange} from '@/hooks/administration.hooks';
import {makeOrganization, makeOwner, makePayment, makeRequest} from '@modules/administration/__tests__/fixtures';

const services = vi.hoisted(() => ({
    activatePlan: vi.fn(), declinePlan: vi.fn(), extendTrial: vi.fn(), pauseOrganization: vi.fn(), resumeOrganization: vi.fn(),
    sendPasswordEmail: vi.fn(), approveRequest: vi.fn(), getOwners: vi.fn(), deleteOrganization: vi.fn(), recordPayment: vi.fn(), removePayment: vi.fn(),
    getPayments: vi.fn(),
}));

vi.mock('@/services/organizations', () => ({...services, getOrganizations: vi.fn(), watchOrganizations: vi.fn()}));
vi.mock('@/services/identityToolkit', () => ({sendPasswordEmail: services.sendPasswordEmail}));
vi.mock('@/services/registrationRequests', () => ({
    approveRequest: services.approveRequest, declineRequest: vi.fn(), getPendingRequests: vi.fn(), watchPendingRequests: vi.fn(),
}));
vi.mock('@/services/users', () => ({getOwners: services.getOwners}));
vi.mock('@/services/payments', () => ({
    getPayments: services.getPayments, recordPayment: services.recordPayment, removePayment: services.removePayment, watchPayments: () => () => undefined,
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
    services.approveRequest.mockResolvedValue({emailSent: true});
    services.getOwners.mockResolvedValueOnce([]).mockResolvedValue([makeOwner('Retro', 'Mila')]);
    const {Wrapper} = createTestContext();
    const {result} = renderHook(() => ({owners: useOwners(), approve: useApproveRequest()}), {wrapper: Wrapper});

    await waitFor(() => expect(result.current.owners.data).toEqual([]));
    await act(() => result.current.approve.mutateAsync({
        request: makeRequest('r1', 'Retro'), input: {organizationName: 'Retro', slug: 'retro', ownerEmail: 'mila@example.com'}, adminId: 'admin-1',
    }));

    await waitFor(() => expect(result.current.owners.data).toMatchObject([{firstName: 'Mila'}]));
});

test('a payment shows as soon as it is saved, also while the live connection is silent', async () => {
    services.getPayments.mockResolvedValueOnce([]).mockResolvedValue([{id: 'Retro', organizationName: 'Retro', entries: [payment]}]);
    const {result} = renderHook(() => ({payments: usePayments(), change: useChangeCustomer()}), {wrapper: createWrapper()});

    await waitFor(() => expect(result.current.payments.data).toEqual([]));
    await act(() => result.current.change.mutateAsync({organization: retro, change: {kind: 'recordPayment', payment}}));

    await waitFor(() => expect(result.current.payments.data).toMatchObject([{entries: [{id: 'p1'}]}]));
});
