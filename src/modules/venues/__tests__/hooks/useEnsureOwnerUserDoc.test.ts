import {act, renderHook, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import type {AppUser} from '@/types/firestore';
import type {User} from '@redux/authentication/types';
import {useEnsureOwnerUserDoc} from '@modules/venues/hooks/useEnsureOwnerUserDoc';

const usersHooksMocks = vi.hoisted(() => ({
    useUser: vi.fn(),
    useCreateUser: vi.fn(),
    useUpdateUser: vi.fn(),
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
    useUpdateUser: usersHooksMocks.useUpdateUser,
}));

vi.mock('@/services/roles', () => ({
    ensureOrgDefaultRoles: rolesServiceMocks.ensureOrgDefaultRoles,
}));

vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => queryClientMocks,
}));

interface MutateOptions {
    onSuccess?: () => void;
}

const signedInUser: User = {uid: 'user-1', email: 'owner@example.com', name: 'Venue Owner'};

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
    };
}

describe('useEnsureOwnerUserDoc', () => {
    let createUserMutate: ReturnType<typeof vi.fn>;
    let capturedOnSuccess: (() => void) | undefined;

    beforeEach(() => {
        vi.clearAllMocks();

        createUserMutate = vi.fn((_variables: unknown, options?: MutateOptions) => {
            capturedOnSuccess = options?.onSuccess;
        });
        usersHooksMocks.useUser.mockReturnValue({isSuccess: true, data: null});
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: createUserMutate, isPending: false});
        usersHooksMocks.useUpdateUser.mockReturnValue({mutate: vi.fn(), isPending: false});
        rolesServiceMocks.ensureOrgDefaultRoles.mockResolvedValue({created: 3});
        queryClientMocks.invalidateQueries.mockResolvedValue(undefined);
        capturedOnSuccess = undefined;
    });

    test('given no signed-in uid, when ensure is called, then it returns false without any write', () => {
        const {result} = renderHook(() => useEnsureOwnerUserDoc(null));

        let outcome: boolean | undefined;
        act(() => {
            outcome = result.current();
        });

        expect(outcome).toBe(false);
        expect(createUserMutate).not.toHaveBeenCalled();
        expect(usersHooksMocks.useUpdateUser).not.toHaveBeenCalled();
        expect(rolesServiceMocks.ensureOrgDefaultRoles).not.toHaveBeenCalled();
    });

    test('given a pending profile read, when ensure is called twice, then both calls return false without a write', () => {
        usersHooksMocks.useUser.mockReturnValue({isSuccess: false, data: undefined, isError: false});
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let first: boolean | undefined;
        let second: boolean | undefined;
        act(() => {
            first = result.current();
            second = result.current();
        });

        expect(first).toBe(false);
        expect(second).toBe(false);
        expect(createUserMutate).not.toHaveBeenCalled();
        expect(rolesServiceMocks.ensureOrgDefaultRoles).not.toHaveBeenCalled();
    });

    test('given a failed profile read, when ensure is called, then it returns false without any write', () => {
        usersHooksMocks.useUser.mockReturnValue({isSuccess: false, data: undefined, isError: true});
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let outcome: boolean | undefined;
        act(() => {
            outcome = result.current();
        });

        expect(outcome).toBe(false);
        expect(createUserMutate).not.toHaveBeenCalled();
    });

    test('given a successful read with undefined data, when ensure is called, then it returns false without a write', () => {
        usersHooksMocks.useUser.mockReturnValue({isSuccess: true, data: undefined});
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let outcome: boolean | undefined;
        act(() => {
            outcome = result.current();
        });

        expect(outcome).toBe(false);
        expect(createUserMutate).not.toHaveBeenCalled();
    });

    test('given an unresolved read that later resolves to absent, when ensure is called again, then it can create', () => {
        usersHooksMocks.useUser.mockReturnValue({isSuccess: false, data: undefined});
        const {result, rerender} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let unresolved: boolean | undefined;
        act(() => {
            unresolved = result.current();
        });
        expect(unresolved).toBe(false);
        expect(createUserMutate).not.toHaveBeenCalled();

        usersHooksMocks.useUser.mockReturnValue({isSuccess: true, data: null});
        rerender();

        let resolved: boolean | undefined;
        act(() => {
            resolved = result.current();
        });

        expect(resolved).toBe(true);
        expect(createUserMutate).toHaveBeenCalledTimes(1);
    });

    test('given an absent profile, when ensure is called, then it creates the owner doc with the uid-keyed payload', () => {
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let outcome: boolean | undefined;
        act(() => {
            outcome = result.current();
        });

        expect(outcome).toBe(true);
        expect(createUserMutate).toHaveBeenCalledTimes(1);
        expect(createUserMutate).toHaveBeenCalledWith(
            {
                userId: 'user-1',
                data: {
                    organizationId: 'user-1',
                    firstName: 'Venue',
                    lastName: 'Owner',
                    email: 'owner@example.com',
                    role: 'venue_owner',
                },
            },
            expect.objectContaining({onSuccess: expect.any(Function)})
        );
    });

    test('given an absent profile and no auth email, when ensure is called, then the payload uses an empty email', () => {
        const {result} = renderHook(() => useEnsureOwnerUserDoc({...signedInUser, email: null}));

        act(() => {
            result.current();
        });

        expect(createUserMutate).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({email: ''}),
            }),
            expect.objectContaining({onSuccess: expect.any(Function)})
        );
    });

    test('given an absent profile, when ensure is called twice in one mount, then creation is attempted once', () => {
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let first: boolean | undefined;
        let second: boolean | undefined;
        act(() => {
            first = result.current();
            second = result.current();
        });

        expect(first).toBe(true);
        expect(second).toBe(true);
        expect(createUserMutate).toHaveBeenCalledTimes(1);
    });

    test('given an absent profile, when the create succeeds, then default roles are seeded and invalidated only afterwards', async () => {
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        act(() => {
            result.current();
        });

        expect(rolesServiceMocks.ensureOrgDefaultRoles).not.toHaveBeenCalled();
        expect(queryClientMocks.invalidateQueries).not.toHaveBeenCalled();

        await act(async () => {
            capturedOnSuccess?.();
        });

        expect(rolesServiceMocks.ensureOrgDefaultRoles).toHaveBeenCalledWith('user-1', 'user-1');
        await waitFor(() => {
            expect(queryClientMocks.invalidateQueries).toHaveBeenCalledWith({queryKey: ['roles']});
        });
    });

    test('given role seeding fails, when the create succeeds, then the failure is swallowed without invalidating roles', async () => {
        rolesServiceMocks.ensureOrgDefaultRoles.mockRejectedValue(new Error('seeding denied'));
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        act(() => {
            result.current();
        });

        await act(async () => {
            capturedOnSuccess?.();
        });

        await waitFor(() => {
            expect(queryClientMocks.invalidateQueries).not.toHaveBeenCalled();
        });
    });

    test('given an existing profile with custom names, when ensure is called, then it returns true as a strict no-op', () => {
        usersHooksMocks.useUser.mockReturnValue({
            isSuccess: true,
            data: makeExistingProfile('Alex', 'Rivera'),
        });
        const {result} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        let outcome: boolean | undefined;
        act(() => {
            outcome = result.current();
            result.current();
        });

        expect(outcome).toBe(true);
        expect(createUserMutate).not.toHaveBeenCalled();
        expect(usersHooksMocks.useUpdateUser).not.toHaveBeenCalled();
        expect(rolesServiceMocks.ensureOrgDefaultRoles).not.toHaveBeenCalled();
        expect(queryClientMocks.invalidateQueries).not.toHaveBeenCalled();
    });

    test('given an existing profile after a prior creation, when ensure is called again, then it stays a no-op', () => {
        const {result, rerender} = renderHook(() => useEnsureOwnerUserDoc(signedInUser));

        act(() => {
            result.current();
        });
        expect(createUserMutate).toHaveBeenCalledTimes(1);

        usersHooksMocks.useUser.mockReturnValue({
            isSuccess: true,
            data: makeExistingProfile('Alex', 'Rivera'),
        });
        rerender();

        let outcome: boolean | undefined;
        act(() => {
            outcome = result.current();
        });

        expect(outcome).toBe(true);
        expect(createUserMutate).toHaveBeenCalledTimes(1);
        expect(usersHooksMocks.useUpdateUser).not.toHaveBeenCalled();
    });

    test('given a new mount with an absent profile, when ensure is called, then creation can be retried', () => {
        const first = renderHook(() => useEnsureOwnerUserDoc(signedInUser));
        act(() => {
            first.result.current();
        });
        expect(createUserMutate).toHaveBeenCalledTimes(1);

        first.unmount();
        const retry = renderHook(() => useEnsureOwnerUserDoc(signedInUser));
        act(() => {
            retry.result.current();
        });

        expect(createUserMutate).toHaveBeenCalledTimes(2);
    });
});
