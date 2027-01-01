import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

import * as roleService from '@/services/roles';
import {FirestoreServiceError} from '@/services/errors';

import {createWrapper, createTestContext} from './testUtils';
import {useCreateRole, useDeleteRole, useRole, useRoles, useUpdateRole} from '../roles.hooks';

vi.mock('@/services/roles', () => ({
    getRole: vi.fn(),
    getRolesByOrganization: vi.fn(),
    updateRole: vi.fn(),
    createRole: vi.fn(),
    deleteRole: vi.fn(),
    ensureOrgDefaultRoles: vi.fn(),
    findDefaultRoleByKind: vi.fn(),
}));

const mockRoles = [
    {
        id: 'org-1:manager',
        name: 'Manager',
        description: 'Manages daily operations for one venue.',
        kind: 'manager' as const,
        permissions: {reservations: 7, staff: 1},
        capabilities: {'dashboard.view': true},
        organizationId: 'org-1',
        createdAt: '18/06/2026',
        updatedAt: '18/06/2026',
        createdBy: 'user-1',
        updatedBy: 'user-1',
    },
    {
        id: 'custom-1',
        name: 'Bouncer',
        description: 'Door security',
        permissions: {events: 1},
        capabilities: {},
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

describe('useRole', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns role when service resolves', async () => {
        vi.mocked(roleService.getRole).mockResolvedValue(mockRoles[0]);

        const {result} = renderHook(() => useRole('org-1:manager'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockRoles[0]);
        expect(roleService.getRole).toHaveBeenCalledWith('org-1:manager');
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

        const {result} = renderHook(() => useRole('org-1:manager'), {wrapper: createWrapper()});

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

describe('useUpdateRole', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with role id and data', async () => {
        vi.mocked(roleService.updateRole).mockResolvedValue(undefined);

        const {result} = renderHook(() => useUpdateRole(), {wrapper: createWrapper()});

        const data = {description: 'Updated', updatedBy: 'user-1'};

        await act(async () => {
            await result.current.mutateAsync({roleId: 'org-1:manager', data});
        });

        expect(roleService.updateRole).toHaveBeenCalledWith('org-1:manager', data);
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
            await result.current.mutateAsync({roleId: 'org-1:manager', data: {description: 'd'}});
        });

        expect(queryClient.getQueryState(['roles', 'organization', 'org-1'])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['roles', 'list', 'org-1'])?.isInvalidated).toBe(true);
    });

    test('invalidateQueries does not fire on mutation failure', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No');
        vi.mocked(roleService.updateRole).mockRejectedValue(testError);

        const {queryClient, Wrapper} = createTestContext();

        const {result} = renderHook(() => useUpdateRole(), {wrapper: Wrapper});

        await act(async () => {
            try {
                await result.current.mutateAsync({roleId: 'x', data: {description: 'd'}});
            } catch {
                // Expected
            }
        });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(queryClient.getQueryState(['roles', 'organization', 'org-1'])?.isInvalidated).toBeFalsy();
    });
});
describe('adding and deleting a custom role', () => {
    const {createRole, deleteRole} = vi.mocked(roleService);
    const sommelier = {name: 'Sommelier', description: '', permissions: {reservations: 1}, capabilities: {}, organizationId: 'org-1', createdBy: 'owner'};

    beforeEach(() => { vi.resetAllMocks(); });

    /** Renders both changes beside a list of roles that has already loaded. */
    function open() {
        const {queryClient, Wrapper} = createTestContext();

        queryClient.setQueryData(['roles', 'list', 'org-1'], mockRoles);
        const {result} = renderHook(() => ({create: useCreateRole(), remove: useDeleteRole()}), {wrapper: Wrapper});

        return {result, isListOutdated: () => queryClient.getQueryState(['roles', 'list', 'org-1'])?.isInvalidated};
    }

    test('a new role can be given to people at once', async () => {
        const {result, isListOutdated} = open();

        createRole.mockResolvedValue('role-9');
        await act(() => expect(result.current.create.mutateAsync(sommelier)).resolves.toBe('role-9'));
        expect(createRole.mock.lastCall![0]).toEqual(sommelier);
        expect(isListOutdated()).toBe(true);
    });

    test('a deleted role is looked up in its own organization and leaves the list', async () => {
        const {result, isListOutdated} = open();

        await act(() => result.current.remove.mutateAsync({roleId: 'custom-1', orgId: 'org-1'}));
        expect(deleteRole).toHaveBeenCalledExactlyOnceWith('custom-1', 'org-1');
        expect(isListOutdated()).toBe(true);
    });

    test('a role that people still have stays, with the reason', async () => {
        const {result, isListOutdated} = open();

        deleteRole.mockRejectedValue(new FirestoreServiceError('role-in-use', '2 people have this role.'));
        await act(() => expect(result.current.remove.mutateAsync({roleId: 'custom-1', orgId: 'org-1'})).rejects.toThrow('2 people have this role.'));
        expect(isListOutdated()).toBe(false);
    });
});
