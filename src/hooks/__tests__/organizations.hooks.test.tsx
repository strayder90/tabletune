import {act, renderHook, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {createTestContext, createWrapper} from '@/hooks/__tests__/testUtils';
import {useCancelDeletion, useOrganization, useRequestDeletion, useRequestPlan, useStartTrial, useTeamLoginDomain, useTrialDaysLeft} from '@/hooks/organizations.hooks';
import {FirestoreServiceError} from '@/services/errors';
import type {AppUser, Organization} from '@/types/firestore';

const organizationServiceMocks = vi.hoisted(() => ({
    getOrganizationMock: vi.fn(),
    startTrialMock: vi.fn(),
    requestPlanMock: vi.fn(),
    requestDeletionMock: vi.fn(),
    cancelDeletionMock: vi.fn(),
    watchOrganizationMock: vi.fn(),
    getUserMock: vi.fn(),
}));

vi.mock('@/services/organizations', () => ({
    getOrganization: organizationServiceMocks.getOrganizationMock,
    startTrial: organizationServiceMocks.startTrialMock,
    requestPlan: organizationServiceMocks.requestPlanMock,
    requestDeletion: organizationServiceMocks.requestDeletionMock,
    cancelDeletion: organizationServiceMocks.cancelDeletionMock,
    watchOrganization: () => organizationServiceMocks.watchOrganizationMock,
}));

vi.mock('@/services/users', () => ({getUser: organizationServiceMocks.getUserMock}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'owner-1'})}));

const mockOrganization: Organization = {
    id: 'org-1',
    name: 'Luminus Group',
    slug: 'luminus',
    status: 'active',
    ownerId: 'owner-1',
    createdBy: 'owner-1',
    createdAt: '2026-01-01',
    trialDays: 30,
    trialStartedAt: null,
    pausedAt: null,
    plan: null,
    requestedPlan: null,
    planRequestedAt: null,
    requestedAt: null,
    updatedAt: '2026-01-02',
};

/** Until a test reports something there is no listener, so the plain read answers. */
function refuseToListen(): void {
    organizationServiceMocks.watchOrganizationMock.mockImplementation((_onValue: unknown, onRefused: () => void) => {
        onRefused();

        return () => undefined;
    });
}

describe('useOrganization', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        refuseToListen();
    });

    test('follows the record, so that a plan the admin turns on arrives without a reload', async () => {
        organizationServiceMocks.getOrganizationMock.mockResolvedValue({...mockOrganization, status: 'trial'});
        const {result} = renderHook(() => useOrganization('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.data?.status).toBe('trial'));
        const report = organizationServiceMocks.watchOrganizationMock.mock.calls[0]![0] as (value: Organization) => void;

        act(() => report({...mockOrganization, status: 'active', plan: 'pro'}));
        await waitFor(() => expect(result.current.data).toMatchObject({status: 'active', plan: 'pro'}));
    });

    test('given an organization id, when the document exists, then the organization is returned', async () => {
        // GIVEN the service resolves the organization document
        organizationServiceMocks.getOrganizationMock.mockResolvedValue(mockOrganization);

        // WHEN the hook runs with an id
        const {result} = renderHook(() => useOrganization('org-1'), {wrapper: createWrapper()});

        // THEN it exposes the resolved organization and asked for that id
        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockOrganization);
        expect(organizationServiceMocks.getOrganizationMock).toHaveBeenCalledWith('org-1');
    });

    test('given a missing organization document, when the query settles, then null is returned without an error', async () => {
        // GIVEN the document does not exist
        organizationServiceMocks.getOrganizationMock.mockResolvedValue(null);

        // WHEN the hook runs
        const {result} = renderHook(() => useOrganization('org-missing'), {wrapper: createWrapper()});

        // THEN the caller receives null in a success state (fallback, not a failure)
        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
        expect(result.current.isError).toBe(false);
    });

    test('given a failing read, when the query settles, then the error state is exposed', async () => {
        // GIVEN the service rejects with a mapped Firestore error
        const failure = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        organizationServiceMocks.getOrganizationMock.mockRejectedValue(failure);

        // WHEN the hook runs
        const {result} = renderHook(() => useOrganization('org-1'), {wrapper: createWrapper()});

        // THEN the error is surfaced for the caller to render
        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('given no organization id, when the hook runs, then the query stays disabled', () => {
        // GIVEN the session has no resolved organization
        organizationServiceMocks.getOrganizationMock.mockResolvedValue(mockOrganization);

        // WHEN the hook runs with null / undefined
        const {result: nullResult} = renderHook(() => useOrganization(null), {wrapper: createWrapper()});
        const {result: undefinedResult} = renderHook(() => useOrganization(undefined), {wrapper: createWrapper()});

        // THEN no read is issued and nothing is loading
        expect(nullResult.current.isLoading).toBe(false);
        expect(nullResult.current.data).toBeUndefined();
        expect(undefinedResult.current.isLoading).toBe(false);
        expect(undefinedResult.current.data).toBeUndefined();
        expect(organizationServiceMocks.getOrganizationMock).not.toHaveBeenCalled();
    });

    test('given an organization id, when the query runs, then it uses the organization key hierarchy', async () => {
        // GIVEN the service resolves
        organizationServiceMocks.getOrganizationMock.mockResolvedValue(mockOrganization);

        const {queryClient, Wrapper} = createTestContext();

        // WHEN the hook runs
        renderHook(() => useOrganization('org-1'), {wrapper: Wrapper});

        // THEN the cache entry lives at ['organizations', id]
        await waitFor(() => {
            expect(queryClient.getQueryState(['organizations', 'org-1'])?.status).toBe('success');
        });
    });
});

describe('useTeamLoginDomain', () => {
    beforeEach(refuseToListen);

    test.each([
        ['the short name of the organization', {...mockOrganization, slug: 'retro'}, 'retro.org'],
        ['the shared ending when the organization has no record yet', null, 'luminus.org'],
    ])('gives %s', async (_what, organization, loginDomain) => {
        organizationServiceMocks.getOrganizationMock.mockResolvedValue(organization);
        const {result} = renderHook(() => useTeamLoginDomain('org-1'), {wrapper: createWrapper()});

        // Until the answer is there, nobody may get a login with a guessed ending.
        expect(result.current).toEqual({loginDomain: undefined, loginDomainError: false});
        await waitFor(() => expect(result.current).toEqual({loginDomain, loginDomainError: false}));
    });

    test('does not fall back to the shared ending when the organization cannot be read', async () => {
        organizationServiceMocks.getOrganizationMock.mockRejectedValue(new FirestoreServiceError('firestore/unavailable', 'Offline'));
        const {result} = renderHook(() => useTeamLoginDomain('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current).toEqual({loginDomain: undefined, loginDomainError: true}));
    });
});

const owner = {id: 'owner-1', role: 'venue_owner', organizationId: 'owner-1'} as AppUser;
const waiting: Organization = {...mockOrganization, id: 'owner-1', status: 'trial', trialStartedAt: null};

describe('useStartTrial', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        refuseToListen();
        organizationServiceMocks.getUserMock.mockResolvedValue(owner);
    });

    test('begins the free days at the first visit of the owner, and shows them at once', async () => {
        const started = {...waiting, trialStartedAt: new Date().toISOString()};

        organizationServiceMocks.getOrganizationMock.mockResolvedValueOnce(waiting).mockResolvedValue(started);
        organizationServiceMocks.startTrialMock.mockResolvedValue(undefined);
        const {result} = renderHook(() => {
            useStartTrial();

            return useOrganization('owner-1').data;
        }, {wrapper: createWrapper()});

        await waitFor(() => expect(result.current).toEqual(started));
        expect(organizationServiceMocks.startTrialMock).toHaveBeenCalledTimes(1);
        expect(organizationServiceMocks.startTrialMock.mock.calls[0]![0]).toBe('owner-1');
    });

    test('asks for nothing when the free days have begun already, also when somebody presses Retry', async () => {
        organizationServiceMocks.getOrganizationMock.mockResolvedValue({...waiting, trialStartedAt: new Date().toISOString()});
        const {result} = renderHook(() => ({trial: useStartTrial(), organization: useOrganization('owner-1').data}), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.organization).toBeTruthy());
        act(() => result.current.trial.retry());
        expect(organizationServiceMocks.startTrialMock).not.toHaveBeenCalled();
    });

    test('tries only once per visit when the start is refused', async () => {
        organizationServiceMocks.getOrganizationMock.mockResolvedValue(waiting);
        organizationServiceMocks.startTrialMock.mockRejectedValue(new FirestoreServiceError('firestore/permission-denied', 'No'));
        renderHook(() => useStartTrial(), {wrapper: createWrapper()});

        // The second read is the one after the refusal.
        await waitFor(() => expect(organizationServiceMocks.getOrganizationMock).toHaveBeenCalledTimes(2));
        await new Promise((resolve) => { setTimeout(resolve, 50); });
        expect(organizationServiceMocks.startTrialMock).toHaveBeenCalledTimes(1);
    });

    test('reports a start that failed, and tries again when asked', async () => {
        organizationServiceMocks.getOrganizationMock.mockResolvedValue(waiting);
        organizationServiceMocks.startTrialMock.mockRejectedValueOnce(new FirestoreServiceError('firestore/unavailable', 'Offline')).mockResolvedValue(undefined);
        const {result} = renderHook(() => useStartTrial(), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.hasFailed).toBe(true));
        act(() => result.current.retry());
        await waitFor(() => expect(result.current.hasFailed).toBe(false));
        expect(organizationServiceMocks.startTrialMock).toHaveBeenCalledTimes(2);
    });

    test.each([
        ['the free days have begun', {...waiting, trialStartedAt: '2026-01-01T00:00:00.000Z'}],
        ['a plan is active', {...waiting, status: 'active' as const}],
        ['the organization is paused', {...waiting, pausedAt: '2026-01-01T00:00:00.000Z'}],
        ['there is no record', null],
    ])('starts nothing when %s', async (_why, organization) => {
        organizationServiceMocks.getOrganizationMock.mockResolvedValue(organization);
        const {result} = renderHook(() => {
            useStartTrial();

            return useOrganization('owner-1');
        }, {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(organizationServiceMocks.startTrialMock).not.toHaveBeenCalled();
    });

    // The rules would refuse them, and the free days belong to the first login of the owner.
    test.each([
        ['a team member', {...owner, id: 'mia', role: 'manager'} as AppUser],
        ['a second owner', {...owner, id: 'co-owner'} as AppUser],
        ['the admin of TableTune', {...owner, role: 'super_admin'} as AppUser],
    ])('does not start for %s', async (_who, profile) => {
        organizationServiceMocks.getUserMock.mockResolvedValue(profile);
        organizationServiceMocks.getOrganizationMock.mockResolvedValue(waiting);
        const {result} = renderHook(() => {
            useStartTrial();

            return useOrganization('owner-1');
        }, {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(organizationServiceMocks.startTrialMock).not.toHaveBeenCalled();
    });
});

describe('useTrialDaysLeft', () => {
    const running = {...waiting, trialStartedAt: new Date().toISOString()};

    beforeEach(() => {
        vi.resetAllMocks();
        refuseToListen();
        organizationServiceMocks.getOrganizationMock.mockResolvedValue(running);
    });

    test('tells the owner how many free days are left', async () => {
        organizationServiceMocks.getUserMock.mockResolvedValue(owner);
        const {result} = renderHook(() => useTrialDaysLeft(), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current).toBe(30));
    });

    // Only the main owner can ask for a plan.
    test.each([
        ['a team member', {...owner, id: 'mia', role: 'manager'}],
        ['a second owner', {...owner, id: 'co-owner'}],
    ])('tells %s nothing', async (_who, profile) => {
        organizationServiceMocks.getUserMock.mockResolvedValue(profile);
        const {result} = renderHook(() => useTrialDaysLeft(), {wrapper: createWrapper()});

        await waitFor(() => expect(organizationServiceMocks.getUserMock).toHaveBeenCalled());
        await new Promise((resolve) => { setTimeout(resolve, 50); });
        expect(result.current).toBeNull();
    });
});

describe('useRequestPlan', () => {
    test('sends the request and reads the organization again', async () => {
        refuseToListen();
        organizationServiceMocks.getOrganizationMock.mockResolvedValue(waiting);
        organizationServiceMocks.requestPlanMock.mockResolvedValue(undefined);
        const request = {plan: 'pro' as const, period: 'annual' as const, contact: 'olga@example.com', message: null};
        const {result} = renderHook(() => ({organization: useOrganization('owner-1').data, request: useRequestPlan()}), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.organization).toEqual(waiting));
        organizationServiceMocks.getOrganizationMock.mockResolvedValue({...waiting, requestedPlan: 'pro'});
        act(() => result.current.request.mutate({organizationId: 'owner-1', request}));

        await waitFor(() => expect(result.current.organization?.requestedPlan).toBe('pro'));
        expect(organizationServiceMocks.requestPlanMock).toHaveBeenCalledWith('owner-1', request);
    });
});

test('the owner asks for the deletion and takes it back, and sees both', async () => {
    const asked = '2026-01-01T10:00:00.000Z';

    refuseToListen();
    organizationServiceMocks.requestDeletionMock.mockResolvedValue(undefined);
    organizationServiceMocks.cancelDeletionMock.mockResolvedValue(undefined);
    organizationServiceMocks.getOrganizationMock.mockResolvedValue(waiting);
    const {result} = renderHook(
        () => ({organization: useOrganization('owner-1').data, request: useRequestDeletion(), cancel: useCancelDeletion()}), {wrapper: createWrapper()}
    );

    await waitFor(() => expect(result.current.organization).toEqual(waiting));
    organizationServiceMocks.getOrganizationMock.mockResolvedValue({...waiting, deletionRequestedAt: asked});
    act(() => result.current.request.mutate({organizationId: 'owner-1', reason: 'We close'}));
    await waitFor(() => expect(result.current.organization?.deletionRequestedAt).toBe(asked));
    expect(organizationServiceMocks.requestDeletionMock).toHaveBeenCalledWith('owner-1', 'We close');

    organizationServiceMocks.getOrganizationMock.mockResolvedValue(waiting);
    act(() => result.current.cancel.mutate({organizationId: 'owner-1'}));
    await waitFor(() => expect(result.current.organization?.deletionRequestedAt).toBeUndefined());
    expect(organizationServiceMocks.cancelDeletionMock).toHaveBeenCalledWith('owner-1');
});
