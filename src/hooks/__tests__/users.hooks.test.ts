import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

// Mock the service module before importing the hooks.
vi.mock('@/services/users', () => ({
    getUser: vi.fn(),
    getUsersByOrganization: vi.fn(),
    createUser: vi.fn(),
    createUserIfAbsent: vi.fn(),
    createUserAccount: vi.fn(),
    updateUser: vi.fn(),
    deleteUser: vi.fn(),
}));

import * as userService from '@/services/users';
import {FirestoreServiceError} from '@/services/errors';
import type {AppUser, CreateAppUserInput, UpdateAppUserInput} from '@/types/firestore';

import {createWrapper, createTestContext} from './testUtils';
import {
    useUser,
    useUsersByOrganization,
    useCreateUser,
    useCreateUserIfAbsent,
    useCreateUserAccount,
    useUpdateUser,
    useDeleteUser,
} from '../users.hooks';

// ── Data fixtures ──

const mockUser: AppUser = {
    id: 'user-1',
    organizationId: 'org-1',
    firstName: 'Maria',
    lastName: 'Schmidt',
    email: 'maria@luminus.org',
    role: 'manager',
    venueIds: ['venue-1'],
    isActive: true,
    createdAt: '18/06/2026',
    updatedAt: '18/06/2026',
    createdBy: 'creator-1',
    updatedBy: 'creator-1',
};

const mockUsers: AppUser[] = [
    mockUser,
    {
        ...mockUser,
        id: 'user-2',
        firstName: 'John',
        lastName: 'Weber',
        email: 'john@luminus.org',
    },
];

const createInput: CreateAppUserInput = {
    organizationId: 'org-1',
    firstName: 'Jane',
    lastName: 'Doe',
    email: 'jane@luminus.org',
    role: 'hostess',
    venueIds: ['venue-1'],
    isActive: true,
    createdBy: 'creator-1',
};

const updateInput: UpdateAppUserInput = {
    firstName: 'Jane Updated',
    role: 'manager',
    updatedBy: 'creator-1',
};

// ── Tests ──

describe('useUser', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns user when service resolves', async () => {
        vi.mocked(userService.getUser).mockResolvedValue(mockUser);

        const {result} = renderHook(() => useUser('user-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockUser);
        expect(userService.getUser).toHaveBeenCalledWith('user-1');
    });

    test('returns null when the user document does not exist', async () => {
        vi.mocked(userService.getUser).mockResolvedValue(null);

        const {result} = renderHook(() => useUser('missing'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(userService.getUser).mockRejectedValue(testError);

        const {result} = renderHook(() => useUser('user-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('is disabled when userId is null or undefined', () => {
        vi.mocked(userService.getUser).mockResolvedValue(mockUser);

        const {result: nullResult} = renderHook(() => useUser(null), {wrapper: createWrapper()});
        expect(nullResult.current.isLoading).toBe(false);
        expect(nullResult.current.data).toBeUndefined();
        expect(userService.getUser).not.toHaveBeenCalled();

        const {result: undefResult} = renderHook(() => useUser(undefined), {wrapper: createWrapper()});
        expect(undefResult.current.isLoading).toBe(false);
        expect(userService.getUser).not.toHaveBeenCalled();
    });

    test('queries with the detail key hierarchy', async () => {
        vi.mocked(userService.getUser).mockResolvedValue(mockUser);

        const {queryClient, Wrapper} = createTestContext();

        renderHook(() => useUser('user-1'), {wrapper: Wrapper});

        await waitFor(() => {
            expect(queryClient.getQueryState(['users', 'user-1'])?.status).toBe('success');
        });
    });
});

describe('useUsersByOrganization', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns organization users when service resolves', async () => {
        vi.mocked(userService.getUsersByOrganization).mockResolvedValue(mockUsers);

        const {result} = renderHook(() => useUsersByOrganization('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockUsers);
        expect(userService.getUsersByOrganization).toHaveBeenCalledWith('org-1');
    });

    test('is disabled when orgId is null', () => {
        vi.mocked(userService.getUsersByOrganization).mockResolvedValue([]);

        const {result} = renderHook(() => useUsersByOrganization(null), {wrapper: createWrapper()});
        expect(result.current.isLoading).toBe(false);
        expect(userService.getUsersByOrganization).not.toHaveBeenCalled();
    });
});

describe('useCreateUser', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls createUser with userId and input data', async () => {
        vi.mocked(userService.createUser).mockResolvedValue(undefined);

        const {result} = renderHook(() => useCreateUser(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync({userId: 'user-9', data: createInput});
        });

        expect(userService.createUser).toHaveBeenCalledWith('user-9', createInput);
    });

    test('invalidates the organization users query and all users on success', async () => {
        vi.mocked(userService.createUser).mockResolvedValue(undefined);
        vi.mocked(userService.getUsersByOrganization).mockResolvedValue(mockUsers);

        const {queryClient, Wrapper} = createTestContext();

        await queryClient.fetchQuery({
            queryKey: ['users', 'organization', 'org-1'],
            queryFn: () => userService.getUsersByOrganization('org-1'),
        });
        await queryClient.fetchQuery({
            queryKey: ['users'],
            queryFn: () => userService.getUsersByOrganization('org-1'),
        });

        expect(queryClient.getQueryData(['users', 'organization', 'org-1'])).toEqual(mockUsers);

        const {result} = renderHook(() => useCreateUser(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync({userId: 'user-9', data: createInput});
        });

        expect(queryClient.getQueryState(['users', 'organization', 'org-1'])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['users'])?.isInvalidated).toBe(true);
    });
});

describe('useCreateUserIfAbsent', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls the transaction service and resolves whether it wrote the profile', async () => {
        vi.mocked(userService.createUserIfAbsent).mockResolvedValue(true);

        const {result} = renderHook(() => useCreateUserIfAbsent(), {wrapper: createWrapper()});

        let created: boolean | undefined;
        await act(async () => {
            created = await result.current.mutateAsync({userId: 'user-9', data: createInput});
        });

        expect(userService.createUserIfAbsent).toHaveBeenCalledWith('user-9', createInput);
        expect(created).toBe(true);
    });

    test('invalidates the detail, organization and all-users queries only after a create', async () => {
        vi.mocked(userService.createUserIfAbsent).mockResolvedValue(true);
        vi.mocked(userService.getUser).mockResolvedValue(mockUser);
        vi.mocked(userService.getUsersByOrganization).mockResolvedValue(mockUsers);

        const {queryClient, Wrapper} = createTestContext();
        await queryClient.fetchQuery({queryKey: ['users', 'user-9'], queryFn: () => userService.getUser('user-9')});
        await queryClient.fetchQuery({
            queryKey: ['users', 'organization', 'org-1'],
            queryFn: () => userService.getUsersByOrganization('org-1'),
        });
        await queryClient.fetchQuery({queryKey: ['users'], queryFn: () => userService.getUsersByOrganization('org-1')});

        const {result} = renderHook(() => useCreateUserIfAbsent(), {wrapper: Wrapper});
        await act(async () => {
            await result.current.mutateAsync({userId: 'user-9', data: createInput});
        });

        expect(queryClient.getQueryState(['users', 'user-9'])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['users', 'organization', 'org-1'])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['users'])?.isInvalidated).toBe(true);
    });

    test('does not invalidate caches when the profile already existed', async () => {
        vi.mocked(userService.createUserIfAbsent).mockResolvedValue(false);
        vi.mocked(userService.getUser).mockResolvedValue(mockUser);
        vi.mocked(userService.getUsersByOrganization).mockResolvedValue(mockUsers);

        const {queryClient, Wrapper} = createTestContext();
        await queryClient.fetchQuery({queryKey: ['users', 'user-9'], queryFn: () => userService.getUser('user-9')});
        await queryClient.fetchQuery({queryKey: ['users'], queryFn: () => userService.getUsersByOrganization('org-1')});

        const {result} = renderHook(() => useCreateUserIfAbsent(), {wrapper: Wrapper});
        await act(async () => {
            const created = await result.current.mutateAsync({userId: 'user-9', data: createInput});
            expect(created).toBe(false);
        });

        expect(queryClient.getQueryState(['users', 'user-9'])?.isInvalidated).toBeFalsy();
        expect(queryClient.getQueryState(['users'])?.isInvalidated).toBeFalsy();
    });

    test('propagates service errors', async () => {
        const testError = new FirestoreServiceError('firestore/aborted', 'Transaction aborted');
        vi.mocked(userService.createUserIfAbsent).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateUserIfAbsent(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync({userId: 'user-9', data: createInput});
            } catch {
                // Expected
            }
        });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error?.code).toBe('firestore/aborted');
    });
});

describe('useCreateUserAccount', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls createUserAccount with data and password and resolves the new UID', async () => {
        vi.mocked(userService.createUserAccount).mockResolvedValue('auth-uid-1');

        const {result} = renderHook(() => useCreateUserAccount(), {wrapper: createWrapper()});

        let uid: string | undefined;

        await act(async () => {
            uid = await result.current.mutateAsync({data: createInput, password: 'password123'});
        });

        expect(userService.createUserAccount).toHaveBeenCalledWith(createInput, 'password123');
        expect(uid).toBe('auth-uid-1');
    });

    test('propagates service errors', async () => {
        const testError = new FirestoreServiceError('auth/email-already-in-use', 'Account exists');
        vi.mocked(userService.createUserAccount).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateUserAccount(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync({data: createInput, password: 'password123'});
            } catch {
                // Expected
            }
        });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error?.code).toBe('auth/email-already-in-use');
    });

    test('invalidates the organization users query and all users on success', async () => {
        vi.mocked(userService.createUserAccount).mockResolvedValue('auth-uid-1');
        vi.mocked(userService.getUsersByOrganization).mockResolvedValue(mockUsers);

        const {queryClient, Wrapper} = createTestContext();

        await queryClient.fetchQuery({
            queryKey: ['users', 'organization', 'org-1'],
            queryFn: () => userService.getUsersByOrganization('org-1'),
        });
        await queryClient.fetchQuery({
            queryKey: ['users'],
            queryFn: () => userService.getUsersByOrganization('org-1'),
        });

        const {result} = renderHook(() => useCreateUserAccount(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync({data: createInput, password: 'password123'});
        });

        expect(queryClient.getQueryState(['users', 'organization', 'org-1'])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['users'])?.isInvalidated).toBe(true);
    });

    test('does not invalidate on mutation failure', async () => {
        const testError = new FirestoreServiceError('auth/network-request-failed', 'Network');
        vi.mocked(userService.createUserAccount).mockRejectedValue(testError);

        const {queryClient, Wrapper} = createTestContext();

        const {result} = renderHook(() => useCreateUserAccount(), {wrapper: Wrapper});

        await act(async () => {
            try {
                await result.current.mutateAsync({data: createInput, password: 'password123'});
            } catch {
                // Expected
            }
        });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(queryClient.getQueryState(['users', 'organization', 'org-1'])?.isInvalidated).toBeFalsy();
    });
});

describe('useUpdateUser', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls updateUser with userId and partial data', async () => {
        vi.mocked(userService.updateUser).mockResolvedValue(undefined);

        const {result} = renderHook(() => useUpdateUser(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync({userId: 'user-1', data: updateInput});
        });

        expect(userService.updateUser).toHaveBeenCalledWith('user-1', updateInput);
    });

    test('invalidates the user detail and all users on success', async () => {
        vi.mocked(userService.updateUser).mockResolvedValue(undefined);
        vi.mocked(userService.getUser).mockResolvedValue(mockUser);

        const {queryClient, Wrapper} = createTestContext();

        await queryClient.fetchQuery({
            queryKey: ['users', 'user-1'],
            queryFn: () => userService.getUser('user-1'),
        });
        await queryClient.fetchQuery({
            queryKey: ['users'],
            queryFn: () => userService.getUsersByOrganization('org-1'),
        });

        const {result} = renderHook(() => useUpdateUser(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync({userId: 'user-1', data: updateInput});
        });

        expect(queryClient.getQueryState(['users', 'user-1'])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['users'])?.isInvalidated).toBe(true);
    });
});

describe('useDeleteUser', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls deleteUser with the user id', async () => {
        vi.mocked(userService.deleteUser).mockResolvedValue(undefined);

        const {result} = renderHook(() => useDeleteUser(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync('user-2');
        });

        expect(userService.deleteUser).toHaveBeenCalledWith('user-2');
    });

    test('invalidates all users on success', async () => {
        vi.mocked(userService.deleteUser).mockResolvedValue(undefined);
        vi.mocked(userService.getUsersByOrganization).mockResolvedValue(mockUsers);

        const {queryClient, Wrapper} = createTestContext();

        await queryClient.fetchQuery({
            queryKey: ['users', 'organization', 'org-1'],
            queryFn: () => userService.getUsersByOrganization('org-1'),
        });
        await queryClient.fetchQuery({
            queryKey: ['users'],
            queryFn: () => userService.getUsersByOrganization('org-1'),
        });

        const {result} = renderHook(() => useDeleteUser(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync('user-2');
        });

        expect(queryClient.getQueryState(['users'])?.isInvalidated).toBe(true);
    });
});