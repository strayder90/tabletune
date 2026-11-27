import {act, renderHook, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import type {AppUser} from '@/types/firestore';
import type {User} from '@redux/authentication/types';
import type {EnsureOwnerUserDocStatus} from '@modules/venues/types';
import {useEnsureOwnerUserDoc} from '@modules/venues/hooks/useEnsureOwnerUserDoc';

const usersHooksMocks = vi.hoisted(() => ({
    useUser: vi.fn(),
    useCreateUser: vi.fn(),
    useCreateUserIfAbsent: vi.fn(),
}));

const rolesServiceMocks = vi.hoisted(() => ({
    ensureOrgDefaultRoles: vi.fn(),
}));

const queryClientMocks = vi.hoisted(() => ({
    invalidateQueries: vi.fn(),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUser: usersHooksMocks.useUser,
    useCreateUser: usersHooksMocks.useCreateUser,
    useCreateUserIfAbsent: usersHooksMocks.useCreateUserIfAbsent,
}));

vi.mock('@/services/roles', () => ({
    ensureOrgDefaultRoles: rolesServiceMocks.ensureOrgDefaultRoles,
}));

vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => queryClientMocks,
}));

interface MutateOptions {
    onSuccess?: (created: boolean) => void;
}

const signedInUser: User = {uid: 'user-1', email: 'owner@example.com', name: 'Venue Owner'};
const ownerPayload = {
    uid: 'user-1',
    organizationId: 'user-1',
    firstName: 'Venue',
    lastName: 'Owner',
    email: 'owner@example.com',
    role: 'venue_owner',
};

function makeExistingProfile(firstName: string, lastName: string): AppUser {
    return {
        id: 'user-1',
        organizationId: 'user-1',
        firstName,
        lastName,
        email: 'owner@example.com',
        role: 'venue_owner',
        venueIds: [],
        isActive: true,
        createdAt: '2026-06-18T10:00:00Z',
        updatedAt: '2026-11-26T10:00:00Z',
        createdBy: null,
        updatedBy: 'user-1',
        phoneNumber: '555-0100',
    };
}

describe('useEnsureOwnerUserDoc', () => {
    let createIfAbsentMutate: ReturnType<typeof vi.fn>;
    let capturedOnSuccess: ((created: boolean) => void) | undefined;

    beforeEach(() => {
        vi.clearAllMocks();

        createIfAbsentMutate = vi.fn((_variables: unknown, options?: MutateOptions) => {
            capturedOnSuccess = options?.onSuccess;
        });
        usersHooksMocks.useUser.mockReturnValue({isSuccess: true, data: null});
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: vi.fn(), isPending: false});
        usersHooksMocks.useCreateUserIfAbsent.mockReturnValue({mutate: createIfAbsentMutate, isPending: false});
        rolesServiceMocks.ensureOrgDefaultRoles.mockResolvedValue({created: 3});
        queryClientMocks.invalidateQueries.mockResolvedValue(undefined);
        capturedOnSuccess = undefined;
    });

    test('given no signed-in uid, when ensure is called, then it is unresolved without any write', () => {
        const {result} = renderHook(() => useEnsureOwnerUserDoc(null));

        let status: EnsureOwnerUserDocStatus | undefined;
        act(() => {
            status = result.current();
        });

        expect(status).toBe('unresolved');
        expect(createIfAbsentMutate).not.toHaveBeenCalled();
        expect(usersHooksMocks.useCreateUser).not.toHaveBeenCalled();
        expect(rolesServiceMocks.ensureOrgDefaultRoles).not.toHaveBeenCalled();
    });

    test('given a pending profile read, when ensure is called twice, then both calls are unresolved without a write', () => {
        usersHooksMocks.useUser.mockReturnValue({isSuccess: false, data: undefined, isError: false});
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let first: EnsureOwnerUserDocStatus | undefined;
        let second: EnsureOwnerUserDocStatus | undefined;
        act(() => {
            first = result.current();
            second = result.current();
        });

        expect(first).toBe('unresolved');
        expect(second).toBe('unresolved');
        expect(createIfAbsentMutate).not.toHaveBeenCalled();
        expect(rolesServiceMocks.ensureOrgDefaultRoles).not.toHaveBeenCalled();
    });

    test('given a failed profile read, when ensure is called, then it is unresolved without any write', () => {
        usersHooksMocks.useUser.mockReturnValue({isSuccess: false, data: undefined, isError: true});
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let status: EnsureOwnerUserDocStatus | undefined;
        act(() => {
            status = result.current();
        });

        expect(status).toBe('unresolved');
        expect(createIfAbsentMutate).not.toHaveBeenCalled();
    });

    test('given a successful read with undefined data, when ensure is called, then it is unresolved without a write', () => {
        usersHooksMocks.useUser.mockReturnValue({isSuccess: true, data: undefined});
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let status: EnsureOwnerUserDocStatus | undefined;
        act(() => {
            status = result.current();
        });

        expect(status).toBe('unresolved');
        expect(createIfAbsentMutate).not.toHaveBeenCalled();
    });

    test('given an unresolved read that later resolves to absent, when ensure is called again, then it can create', () => {
        usersHooksMocks.useUser.mockReturnValue({isSuccess: false, data: undefined});
        const {result, rerender} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let unresolved: EnsureOwnerUserDocStatus | undefined;
        act(() => {
            unresolved = result.current();
        });
        expect(unresolved).toBe('unresolved');
        expect(createIfAbsentMutate).not.toHaveBeenCalled();

        usersHooksMocks.useUser.mockReturnValue({isSuccess: true, data: null});
        rerender();

        let resolved: EnsureOwnerUserDocStatus | undefined;
        act(() => {
            resolved = result.current();
        });

        expect(resolved).toBe('create-attempted');
        expect(createIfAbsentMutate).toHaveBeenCalledTimes(1);
    });

    test('given an absent profile, when ensure is called, then it attempts a uid-keyed create-if-absent write', () => {
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let status: EnsureOwnerUserDocStatus | undefined;
        act(() => {
            status = result.current();
        });

        expect(status).toBe('create-attempted');
        expect(createIfAbsentMutate).toHaveBeenCalledTimes(1);
        expect(createIfAbsentMutate).toHaveBeenCalledWith(
            {
                userId: 'user-1',
                data: ownerPayload,
            },
            expect.objectContaining({onSuccess: expect.any(Function)})
        );
        expect(ownerPayload.uid).toBe('user-1');
    });

    test('given an absent profile and no auth email, when ensure is called, then the payload uses an empty email', () => {
        const {result} = renderHook(() => useEnsureOwnerUserDoc({...signedInUser, email: null}));

        act(() => {
            result.current();
        });

        expect(createIfAbsentMutate).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({uid: 'user-1', email: ''}),
            }),
            expect.objectContaining({onSuccess: expect.any(Function)})
        );
    });

    test('given an absent profile, when ensure is called twice in one mount, then creation is attempted once', () => {
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let first: EnsureOwnerUserDocStatus | undefined;
        let second: EnsureOwnerUserDocStatus | undefined;
        act(() => {
            first = result.current();
            second = result.current();
        });

        expect(first).toBe('create-attempted');
        expect(second).toBe('create-attempted');
        expect(createIfAbsentMutate).toHaveBeenCalledTimes(1);
    });

    test('given a uid change within one mount, when ensure is called, then the new uid can be bootstrapped', () => {
        const {result, rerender} = renderHook(({user}) => useEnsureOwnerUserDoc(user), {
            initialProps: {user: signedInUser},
        });
        act(() => {
            result.current();
        });
        expect(createIfAbsentMutate).toHaveBeenCalledTimes(1);

        rerender({user: {...signedInUser, uid: 'user-2'}});
        act(() => {
            result.current();
        });

        expect(createIfAbsentMutate).toHaveBeenCalledTimes(2);
        expect(createIfAbsentMutate).toHaveBeenLastCalledWith(
            expect.objectContaining({userId: 'user-2', data: expect.objectContaining({uid: 'user-2'})}),
            expect.objectContaining({onSuccess: expect.any(Function)})
        );
    });

    test('given two stale-cache instances, when both attempt a create, then both attempt but neither reports creation success', () => {
        const first = renderHook(() => useEnsureOwnerUserDoc(signedInUser));
        const second = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let firstStatus: EnsureOwnerUserDocStatus | undefined;
        let secondStatus: EnsureOwnerUserDocStatus | undefined;
        act(() => {
            firstStatus = first.result.current();
            secondStatus = second.result.current();
        });

        expect([firstStatus, secondStatus]).toEqual(['create-attempted', 'create-attempted']);
        expect(createIfAbsentMutate).toHaveBeenCalledTimes(2);
        for (const [variables] of createIfAbsentMutate.mock.calls) {
            expect(variables).toMatchObject({userId: 'user-1', data: {uid: 'user-1', role: 'venue_owner'}});
        }
    });

    test('given the transaction created the doc, when the create succeeds, then default roles are seeded and invalidated only afterwards', async () => {
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        act(() => {
            result.current();
        });

        expect(rolesServiceMocks.ensureOrgDefaultRoles).not.toHaveBeenCalled();
        expect(queryClientMocks.invalidateQueries).not.toHaveBeenCalled();

        await act(async () => {
            capturedOnSuccess?.(true);
        });

        expect(rolesServiceMocks.ensureOrgDefaultRoles).toHaveBeenCalledWith('user-1', 'user-1');
        await waitFor(() => {
            expect(queryClientMocks.invalidateQueries).toHaveBeenCalledWith({queryKey: ['roles']});
        });
    });

    test('given the transaction found an existing doc, when the create resolves, then no roles are seeded', async () => {
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        act(() => {
            result.current();
        });

        await act(async () => {
            capturedOnSuccess?.(false);
        });

        expect(rolesServiceMocks.ensureOrgDefaultRoles).not.toHaveBeenCalled();
        expect(queryClientMocks.invalidateQueries).not.toHaveBeenCalled();
    });

    test('given role seeding fails, when the create succeeds, then the failure is swallowed without invalidating roles', async () => {
        rolesServiceMocks.ensureOrgDefaultRoles.mockRejectedValue(new Error('seeding denied'));
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        act(() => {
            result.current();
        });

        await act(async () => {
            capturedOnSuccess?.(true);
        });

        await waitFor(() => {
            expect(queryClientMocks.invalidateQueries).not.toHaveBeenCalled();
        });
    });

    test('given an existing profile with custom names, when ensure is called, then it reports present as a strict no-op', () => {
        usersHooksMocks.useUser.mockReturnValue({
            isSuccess: true,
            data: makeExistingProfile('Alex', 'Rivera'),
        });
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let status: EnsureOwnerUserDocStatus | undefined;
        act(() => {
            status = result.current();
            expect(result.current()).toBe('present');
        });

        expect(status).toBe('present');
        expect(createIfAbsentMutate).not.toHaveBeenCalled();
        expect(usersHooksMocks.useCreateUser).not.toHaveBeenCalled();
        expect(rolesServiceMocks.ensureOrgDefaultRoles).not.toHaveBeenCalled();
        expect(queryClientMocks.invalidateQueries).not.toHaveBeenCalled();
    });

    test('given an existing profile after a prior creation, when ensure is called again, then it stays a no-op', () => {
        const {result, rerender} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        act(() => {
            result.current();
        });
        expect(createIfAbsentMutate).toHaveBeenCalledTimes(1);

        usersHooksMocks.useUser.mockReturnValue({
            isSuccess: true,
            data: makeExistingProfile('Alex', 'Rivera'),
        });
        rerender();

        let status: EnsureOwnerUserDocStatus | undefined;
        act(() => {
            status = result.current();
        });

        expect(status).toBe('present');
        expect(createIfAbsentMutate).toHaveBeenCalledTimes(1);
    });

    test('given a new mount with an absent profile, when ensure is called, then creation can be retried', () => {
        const first = renderHook(() => useEnsureOwnerUserDoc(signedInUser));
        act(() => {
            first.result.current();
        });
        expect(createIfAbsentMutate).toHaveBeenCalledTimes(1);

        first.unmount();
        const retry = renderHook(() => useEnsureOwnerUserDoc(signedInUser));
        act(() => {
            retry.result.current();
        });

        expect(createIfAbsentMutate).toHaveBeenCalledTimes(2);
    });
});
