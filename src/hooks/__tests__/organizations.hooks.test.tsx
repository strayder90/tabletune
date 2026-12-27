import {renderHook, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {createTestContext, createWrapper} from '@/hooks/__tests__/testUtils';
import {useOrganization, useTeamLoginDomain} from '@/hooks/organizations.hooks';
import {FirestoreServiceError} from '@/services/errors';
import type {Organization} from '@/types/firestore';

const organizationServiceMocks = vi.hoisted(() => ({
    getOrganizationMock: vi.fn(),
}));

vi.mock('@/services/organizations', () => ({
    getOrganization: organizationServiceMocks.getOrganizationMock,
}));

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

describe('useOrganization', () => {
    beforeEach(() => {
        vi.clearAllMocks();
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
