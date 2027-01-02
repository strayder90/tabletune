import {vi, describe, test, expect, beforeEach, afterEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

import * as userService from '@/services/users';
import {FirestoreServiceError} from '@/services/errors';
import {sendPasswordEmail} from '@/services/identityToolkit';
import type {AppUser, CreateAppUserInput, UpdateAppUserInput} from '@/types/firestore';

import {createWrapper, createTestContext} from './testUtils';
import {
    useUser,
    useUsersByOrganization,
    useUsersByIds,
    useCreateUser,
    useCreateUserAccount,
    useResendPasswordEmail,
    useUpdateUser,
    useDeleteUser,
} from '../users.hooks';

vi.mock('@/services/identityToolkit', () => ({sendPasswordEmail: vi.fn()}));
vi.mock('@/services/users', () => ({
    getUser: vi.fn(),
    getUsersByOrganization: vi.fn(),
    getUsersByIds: vi.fn(),
    createUser: vi.fn(),
    createUserIfAbsent: vi.fn(),
    createUserAccount: vi.fn(),
    updateUser: vi.fn(),
    deleteUser: vi.fn(),
}));

// ── Data fixtures ──

const mockUser: AppUser = {
    id: 'user-1',
    organizationId: 'org-1',
    firstName: 'Maria',
    lastName: 'Schmidt',
    email: 'maria@gmail.com',
    phoneNumber: null,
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
        email: 'john@gmail.com',
    },
];

const createInput: CreateAppUserInput = {
    organizationId: 'org-1',
    firstName: 'Jane',
    lastName: 'Doe',
    email: 'jane@gmail.com',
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

describe('useUsersByIds', () => {
    const [maria, john] = mockUsers as [AppUser, AppUser];
    const names = (users: AppUser[] | undefined) => users?.map(({firstName}) => firstName);

    beforeEach(() => {
        vi.resetAllMocks();
        vi.mocked(userService.getUsersByIds).mockImplementation(async (_organization, ids) => mockUsers.filter(({id}) => ids.includes(id)));
    });

    test('reads each of the given people once, whatever their order', async () => {
        const {Wrapper} = createTestContext();
        const {result, rerender} = renderHook(({ids}) => useUsersByIds('org-1', ids), {wrapper: Wrapper, initialProps: {ids: ['user-2', 'user-1', 'user-2']}});

        await waitFor(() => expect(names(result.current.data)).toEqual(['Maria', 'John']));
        rerender({ids: ['user-1', 'user-2']});
        expect(userService.getUsersByIds).toHaveBeenCalledExactlyOnceWith('org-1', ['user-1', 'user-2']);
    });

    test('keeps the names of before while a new one is read, but never those of another organization', async () => {
        const {Wrapper} = createTestContext();
        const {result, rerender} = renderHook(({organization, ids}) => useUsersByIds(organization, ids),
            {wrapper: Wrapper, initialProps: {organization: 'org-1', ids: ['user-1']}});

        await waitFor(() => expect(names(result.current.data)).toEqual(['Maria']));
        rerender({organization: 'org-1', ids: ['user-1', 'user-2']});
        expect(names(result.current.data)).toEqual(['Maria']);
        await waitFor(() => expect(names(result.current.data)).toEqual(['Maria', 'John']));
        rerender({organization: 'org-2', ids: ['user-3']});
        expect(result.current.data).toBeUndefined();
    });

    test('takes who is known from the team that is loaded, unless somebody changed it since', async () => {
        const {queryClient, Wrapper} = createTestContext();
        const read = (ids: string[]) => renderHook(() => useUsersByIds('org-1', ids), {wrapper: Wrapper}).result;

        queryClient.setQueryData(['users', 'organization', 'org-1'], [maria]);
        const one = read(['user-1']);

        await waitFor(() => expect(names(one.current.data)).toEqual(['Maria']));
        expect(userService.getUsersByIds).not.toHaveBeenCalled();

        const both = read(['user-1', 'user-2']);

        await waitFor(() => expect(names(both.current.data)).toEqual(['Maria', 'John']));
        expect(userService.getUsersByIds).toHaveBeenCalledExactlyOnceWith('org-1', ['user-2']);

        vi.mocked(userService.getUsersByIds).mockResolvedValue([{...maria, firstName: 'Mia'}, john]);
        await act(() => queryClient.invalidateQueries({queryKey: ['users', 'organization', 'org-1']}));
        await waitFor(() => expect(names(one.current.data)).toEqual(['Mia', 'John']));
    });

    test('reads nobody without an organization or without people', () => {
        renderHook(() => useUsersByIds(undefined, ['user-1']), {wrapper: createWrapper()});
        renderHook(() => useUsersByIds('org-1', []), {wrapper: createWrapper()});
        expect(userService.getUsersByIds).not.toHaveBeenCalled();
    });
});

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

describe('useResendPasswordEmail', () => {
    const {email} = createInput;
    const show = () => renderHook(() => ({create: useCreateUserAccount(), resend: useResendPasswordEmail()}), {wrapper: createWrapper()}).result;

    beforeEach(() => { vi.resetAllMocks(); });
    afterEach(() => { vi.useRealTimers(); });

    test('sends nothing in the minute after an email, and something again after it', async () => {
        vi.useFakeTimers({toFake: ['Date']});
        vi.mocked(userService.createUserAccount).mockResolvedValue({userId: 'auth-uid-1', emailSent: true});
        const hooks = show();

        await act(() => hooks.current.create.mutateAsync(createInput));
        await act(() => expect(hooks.current.resend.mutateAsync(email)).rejects.toMatchObject({code: 'invalid-input'}));
        expect(sendPasswordEmail).not.toHaveBeenCalled();

        vi.setSystemTime(Date.now() + 60_000);
        await act(() => hooks.current.resend.mutateAsync(email));
        await act(() => expect(hooks.current.resend.mutateAsync(email)).rejects.toMatchObject({code: 'invalid-input'}));
        expect(sendPasswordEmail).toHaveBeenCalledExactlyOnceWith(email);
        // Somebody else does not have to wait for it.
        await act(() => hooks.current.resend.mutateAsync('other@example.com'));
        expect(sendPasswordEmail).toHaveBeenCalledTimes(2);
    });

    test('sends one email for two taps before the first answer', async () => {
        const hooks = show();

        await act(async () => {
            const taps = await Promise.allSettled([hooks.current.resend.mutateAsync(email), hooks.current.resend.mutateAsync(email)]);

            expect(taps.map(({status}) => status)).toEqual(['fulfilled', 'rejected']);
        });
        expect(sendPasswordEmail).toHaveBeenCalledOnce();
    });

    test('can be tried again at once after an email that failed', async () => {
        vi.mocked(userService.createUserAccount).mockResolvedValue({userId: 'auth-uid-1', emailSent: false});
        vi.mocked(sendPasswordEmail).mockRejectedValueOnce(new FirestoreServiceError('auth/network-request-failed', 'Offline'));
        const hooks = show();

        await act(() => hooks.current.create.mutateAsync(createInput));
        await act(() => expect(hooks.current.resend.mutateAsync(email)).rejects.toMatchObject({code: 'auth/network-request-failed'}));
        await act(() => hooks.current.resend.mutateAsync(email));
        expect(sendPasswordEmail).toHaveBeenCalledTimes(2);
        expect(userService.createUserAccount).toHaveBeenCalledOnce();
    });
});

describe('useCreateUserAccount', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('tells the page whether the new person got an email', async () => {
        vi.mocked(userService.createUserAccount).mockResolvedValue({userId: 'auth-uid-1', emailSent: false});
        const {result} = renderHook(() => useCreateUserAccount(), {wrapper: createWrapper()});

        await act(() => expect(result.current.mutateAsync(createInput)).resolves.toEqual({userId: 'auth-uid-1', emailSent: false}));
        expect(userService.createUserAccount).toHaveBeenCalledExactlyOnceWith(createInput);
    });

    test('propagates service errors', async () => {
        const testError = new FirestoreServiceError('auth/email-already-in-use', 'Account exists');
        vi.mocked(userService.createUserAccount).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateUserAccount(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync(createInput);
            } catch {
                // Expected
            }
        });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error?.code).toBe('auth/email-already-in-use');
    });

    test('invalidates the organization users query and all users on success', async () => {
        vi.mocked(userService.createUserAccount).mockResolvedValue({userId: 'auth-uid-1', emailSent: true});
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
            await result.current.mutateAsync(createInput);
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
                await result.current.mutateAsync(createInput);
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