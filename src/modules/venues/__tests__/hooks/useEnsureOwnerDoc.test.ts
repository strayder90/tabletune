import {act, renderHook, waitFor} from '@testing-library/react';
import {Provider} from 'react-redux';
import {createElement} from 'react';
import type {ReactNode} from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import type {Venue} from '@/types/firestore';
import {useEnsureOwnerDoc} from '@modules/venues/hooks/useEnsureOwnerDoc';
import {login, logout} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';

const usersHooksMocks = vi.hoisted(() => ({
    useCreateUser: vi.fn(),
}));
const rolesServiceMocks = vi.hoisted(() => ({
    ensureOrgDefaultRoles: vi.fn(),
}));
const queryClientMocks = vi.hoisted(() => ({
    invalidateQueries: vi.fn(),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useCreateUser: usersHooksMocks.useCreateUser,
}));
vi.mock('@/services/roles', () => ({
    ensureOrgDefaultRoles: rolesServiceMocks.ensureOrgDefaultRoles,
}));
vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => queryClientMocks,
}));

const mockUser = {uid: 'user-1', email: 'owner@example.com', name: 'Test User'};

function makeVenue(id: string): Venue {
    return {
        id,
        organizationId: 'org-1',
        name: 'Club A',
        type: 'nightclub',
        address: '123 Main St',
        ownerId: 'user-1',
        active: true,
        createdAt: '2026-06-18T10:00:00Z',
        updatedAt: '2026-06-18T10:00:00Z',
    };
}

function createWrapper() {
    return function Wrapper({children}: {children: ReactNode}): React.JSX.Element {
        return createElement(Provider, {store}, children);
    };
}

describe('useEnsureOwnerDoc', () => {
    beforeEach(() => {
        store.dispatch(logout());

        usersHooksMocks.useCreateUser.mockReset();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: vi.fn(), isPending: false});
        rolesServiceMocks.ensureOrgDefaultRoles.mockReset();
        rolesServiceMocks.ensureOrgDefaultRoles.mockResolvedValue({created: 3});
        queryClientMocks.invalidateQueries.mockReset();
        queryClientMocks.invalidateQueries.mockResolvedValue(undefined);
    });

    test('does nothing when no user is signed in, even with venues present', () => {
        const ownerUserMutate = vi.fn();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: ownerUserMutate, isPending: false});

        renderHook(() => useEnsureOwnerDoc([makeVenue('venue-1')]), {wrapper: createWrapper()});

        expect(ownerUserMutate).not.toHaveBeenCalled();
    });

    test('does nothing when there are no venues yet', () => {
        store.dispatch(login(mockUser));
        const ownerUserMutate = vi.fn();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: ownerUserMutate, isPending: false});

        renderHook(() => useEnsureOwnerDoc(undefined), {wrapper: createWrapper()});

        expect(ownerUserMutate).not.toHaveBeenCalled();
    });

    test('creates the owner doc once venues exist', () => {
        store.dispatch(login(mockUser));
        const ownerUserMutate = vi.fn();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: ownerUserMutate, isPending: false});

        renderHook(() => useEnsureOwnerDoc([makeVenue('venue-1')]), {wrapper: createWrapper()});

        expect(ownerUserMutate).toHaveBeenCalledTimes(1);
        expect(ownerUserMutate.mock.calls[0][0]).toEqual({
            userId: 'user-1',
            data: {
                organizationId: 'user-1',
                firstName: 'Venue',
                lastName: 'Owner',
                email: 'owner@example.com',
                role: 'venue_owner',
            },
        });
    });

    test('does not create the owner doc a second time on re-render', () => {
        store.dispatch(login(mockUser));
        const ownerUserMutate = vi.fn();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: ownerUserMutate, isPending: false});

        const {rerender} = renderHook(
            ({venues}) => useEnsureOwnerDoc(venues),
            {
                initialProps: {venues: [makeVenue('venue-1')]},
                wrapper: createWrapper(),
            }
        );
        rerender({venues: [makeVenue('venue-1'), makeVenue('venue-2')]});

        expect(ownerUserMutate).toHaveBeenCalledTimes(1);
    });

    test('seeds the org default roles AFTER the owner doc exists and invalidates role queries', async () => {
        store.dispatch(login(mockUser));
        let capturedOnSuccess: (() => void) | undefined;
        const ownerUserMutate = vi.fn((_arg: unknown, options: {onSuccess?: () => void}) => {
            capturedOnSuccess = options.onSuccess;
        });
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: ownerUserMutate, isPending: false});

        renderHook(() => useEnsureOwnerDoc([makeVenue('venue-1')]), {wrapper: createWrapper()});

        expect(rolesServiceMocks.ensureOrgDefaultRoles).not.toHaveBeenCalled();

        // Owner doc write succeeds → default roles seeding runs with the org id
        // (= owner uid convention) as both org and createdBy.
        await act(async () => {
            capturedOnSuccess?.();
        });

        expect(rolesServiceMocks.ensureOrgDefaultRoles).toHaveBeenCalledWith('user-1', 'user-1');

        await waitFor(() => {
            expect(queryClientMocks.invalidateQueries).toHaveBeenCalledWith({queryKey: ['roles']});
        });
    });

    test('swallows seeding failures so the roles page retry (useRoleSeed) can recover', async () => {
        store.dispatch(login(mockUser));
        let capturedOnSuccess: (() => void) | undefined;
        usersHooksMocks.useCreateUser.mockReturnValue({
            mutate: (_arg: unknown, options: {onSuccess?: () => void}) => {
                capturedOnSuccess = options.onSuccess;
            },
        });
        rolesServiceMocks.ensureOrgDefaultRoles.mockRejectedValue(new Error('seeding denied'));

        renderHook(() => useEnsureOwnerDoc([makeVenue('venue-1')]), {wrapper: createWrapper()});

        await act(async () => {
            capturedOnSuccess?.();
        });

        // No unhandled rejection: invalidateQueries must NOT fire, hook returns normally.
        await waitFor(() => {
            expect(queryClientMocks.invalidateQueries).not.toHaveBeenCalled();
        });
    });
});