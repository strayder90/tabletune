import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

vi.mock('@/services/roles', () => ({
    getRole: vi.fn(),
    getSystemRoles: vi.fn(),
    getCustomRoles: vi.fn(),
    getRolesByOrganization: vi.fn(),
    createRole: vi.fn(),
    updateRole: vi.fn(),
    deleteRole: vi.fn(),
    ensureSystemRoles: vi.fn(),
}));

import * as roleService from '@/services/roles';
import {FirestoreServiceError} from '@/services/errors';

import {createWrapper, createTestContext} from './testUtils';
import {useRole, useRoles, useSystemRoles, useCreateRole, useUpdateRole, useDeleteRole} from '../roles.hooks';

const mockRoles = [
    {
        id: 'venue_owner',
        name: 'Venue Owner',
        description: 'Full access to their venues and all management features.',
        type: 'system' as const,
        permissions: ['dashboard.view'],
        organizationId: null,
        createdAt: '18/06/2026',
        updatedAt: '18/06/2026',
        createdBy: '',
        updatedBy: '',
    },
    {
        id: 'custom-1',
        name: 'Bouncer',
        description: 'Door security',
        type: 'custom' as const,
        permissions: ['dashboard.view'],
        organizationId: 'org-1',
        createdAt: '18/06/2026',
        updatedAt: '18/06/2026',
        createdBy: 'user-1',
        updatedBy: 'user-1',
    },
];

describe('useRoles', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns roles when service resolves', async () => {
        vi.mocked(roleService.getRolesByOrganization).mockResolvedValue(mockRoles);

        const {result} = renderHook(() => useRoles('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockRoles);
        expect(roleService.getRolesByOrganization).toHaveBeenCalledWith('org-1');
    });

    test('shows loading state initially', () => {
        vi.mocked(roleService.getRolesByOrganization).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useRoles('org-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(roleService.getRolesByOrganization).mockRejectedValue(testError);

        const {result} = renderHook(() => useRoles('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('is disabled when orgId is null', () => {
        const {result} = renderHook(() => useRoles(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(roleService.getRolesByOrganization).not.toHaveBeenCalled();
    });

    test('is disabled when orgId is undefined', () => {
        const {result} = renderHook(() => useRoles(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(roleService.getRolesByOrganization).not.toHaveBeenCalled();
    });
});

describe('useSystemRoles', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns system roles when service resolves', async () => {
        vi.mocked(roleService.getSystemRoles).mockResolvedValue(mockRoles);

        const {result} = renderHook(() => useSystemRoles(), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockRoles);
        expect(roleService.getSystemRoles).toHaveBeenCalled();
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/unavailable', 'Down');
        vi.mocked(roleService.getSystemRoles).mockRejectedValue(testError);

        const {result} = renderHook(() => useSystemRoles(), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });
});

describe('useRole', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns role when service resolves', async () => {
        vi.mocked(roleService.getRole).mockResolvedValue(mockRoles[0]);

        const {result} = renderHook(() => useRole('venue_owner'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockRoles[0]);
        expect(roleService.getRole).toHaveBeenCalledWith('venue_owner');
    });

    test('returns null when service returns null', async () => {
        vi.mocked(roleService.getRole).mockResolvedValue(null);

        const {result} = renderHook(() => useRole('missing'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Not found');
        vi.mocked(roleService.getRole).mockRejectedValue(testError);

        const {result} = renderHook(() => useRole('venue_owner'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error?.code).toBe('firestore/not-found');
    });

    test('is disabled when roleId is null or undefined', () => {
        vi.mocked(roleService.getRole).mockResolvedValue(mockRoles[0]);

        const {result} = renderHook(() => useRole(null), {wrapper: createWrapper()});
        expect(result.current.isLoading).toBe(false);
        expect(roleService.getRole).not.toHaveBeenCalled();

        const {result: resultUndef} = renderHook(() => useRole(undefined), {wrapper: createWrapper()});
        expect(resultUndef.current.isLoading).toBe(false);
        expect(roleService.getRole).not.toHaveBeenCalled();
    });
});

describe('useCreateRole', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with input and returns ID', async () => {
        vi.mocked(roleService.createRole).mockResolvedValue('new-role-id');

        const {result} = renderHook(() => useCreateRole(), {wrapper: createWrapper()});

        const input = {
            name: 'Bouncer',
            description: 'Door security',
            permissions: ['dashboard.view'],
            organizationId: 'org-1',
        };

        await act(async () => {
            const id = await result.current.mutateAsync(input);
            expect(id).toBe('new-role-id');
        });

        expect(roleService.createRole).toHaveBeenCalledWith(input);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(roleService.createRole).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateRole(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync({
                    name: 'X',
                    description: '',
                    permissions: ['dashboard.view'],
                    organizationId: 'org-1',
                });
            } catch {
                // Expected
            }
        });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('invalidates organization role list and all roles on success', async () => {
        vi.mocked(roleService.createRole).mockResolvedValue('new-id');
        vi.mocked(roleService.getRolesByOrganization).mockResolvedValue(mockRoles);

        const {queryClient, Wrapper} = createTestContext();

        await queryClient.fetchQuery({
            queryKey: ['roles', 'list', 'org-1'],
            queryFn: () => roleService.getRolesByOrganization('org-1'),
        });
        await queryClient.fetchQuery({
            queryKey: ['roles', 'organization', 'org-1'],
            queryFn: () => roleService.getRolesByOrganization('org-1'),
        });

        expect(queryClient.getQueryData(['roles', 'list', 'org-1'])).toEqual(mockRoles);

        const {result} = renderHook(() => useCreateRole(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync({
                name: 'Bouncer',
                description: '',
                permissions: ['dashboard.view'],
                organizationId: 'org-1',
            });
        });

        expect(queryClient.getQueryState(['roles', 'organization', 'org-1'])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['roles', 'list', 'org-1'])?.isInvalidated).toBe(true);
    });
});

describe('useUpdateRole', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with role id and data', async () => {
        vi.mocked(roleService.updateRole).mockResolvedValue(undefined);

        const {result} = renderHook(() => useUpdateRole(), {wrapper: createWrapper()});

        const data = {description: 'Updated', updatedBy: 'user-1'};

        await act(async () => {
            await result.current.mutateAsync({roleId: 'venue_owner', data});
        });

        expect(roleService.updateRole).toHaveBeenCalledWith('venue_owner', data);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Gone');
        vi.mocked(roleService.updateRole).mockRejectedValue(testError);

        const {result} = renderHook(() => useUpdateRole(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync({roleId: 'x', data: {description: 'd'}});
            } catch {
                // Expected
            }
        });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error?.code).toBe('firestore/not-found');
    });

    test('invalidates all roles on success', async () => {
        vi.mocked(roleService.updateRole).mockResolvedValue(undefined);
        vi.mocked(roleService.getRolesByOrganization).mockResolvedValue(mockRoles);

        const {queryClient, Wrapper} = createTestContext();

        await queryClient.fetchQuery({
            queryKey: ['roles', 'list', 'org-1'],
            queryFn: () => roleService.getRolesByOrganization('org-1'),
        });
        await queryClient.fetchQuery({
            queryKey: ['roles', 'organization', 'org-1'],
            queryFn: () => roleService.getRolesByOrganization('org-1'),
        });

        const {result} = renderHook(() => useUpdateRole(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync({roleId: 'venue_owner', data: {description: 'd'}});
        });

        expect(queryClient.getQueryState(['roles', 'organization', 'org-1'])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['roles', 'list', 'org-1'])?.isInvalidated).toBe(true);
    });
});

describe('useDeleteRole', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with role id', async () => {
        vi.mocked(roleService.deleteRole).mockResolvedValue(undefined);

        const {result} = renderHook(() => useDeleteRole(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync('custom-1');
        });

        expect(roleService.deleteRole).toHaveBeenCalledWith('custom-1');
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No');
        vi.mocked(roleService.deleteRole).mockRejectedValue(testError);

        const {result} = renderHook(() => useDeleteRole(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync('custom-1');
            } catch {
                // Expected
            }
        });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('invalidates all roles on success', async () => {
        vi.mocked(roleService.deleteRole).mockResolvedValue(undefined);
        vi.mocked(roleService.getRolesByOrganization).mockResolvedValue(mockRoles);

        const {queryClient, Wrapper} = createTestContext();

        await queryClient.fetchQuery({
            queryKey: ['roles', 'list', 'org-1'],
            queryFn: () => roleService.getRolesByOrganization('org-1'),
        });
        await queryClient.fetchQuery({
            queryKey: ['roles', 'organization', 'org-1'],
            queryFn: () => roleService.getRolesByOrganization('org-1'),
        });

        const {result} = renderHook(() => useDeleteRole(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync('custom-1');
        });

        expect(queryClient.getQueryState(['roles', 'organization', 'org-1'])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['roles', 'list', 'org-1'])?.isInvalidated).toBe(true);
    });
});