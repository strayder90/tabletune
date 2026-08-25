import {act, renderHook} from '@testing-library/react';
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

vi.mock('@/hooks/users.hooks', () => ({
    useCreateUser: usersHooksMocks.useCreateUser,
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
    });

    test('does nothing when no user is signed in, even with venues present', () => {
        const ownerUserMutate = vi.fn();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: ownerUserMutate, isPending: false});

        renderHook(() => useEnsureOwnerDoc([makeVenue('v1')]), {wrapper: createWrapper()});

        expect(ownerUserMutate).not.toHaveBeenCalled();
    });

    test('does nothing for undefined venues', () => {
        const ownerUserMutate = vi.fn();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: ownerUserMutate, isPending: false});

        store.dispatch(login(mockUser));

        renderHook(() => useEnsureOwnerDoc(undefined), {wrapper: createWrapper()});

        expect(ownerUserMutate).not.toHaveBeenCalled();
    });

    test('does nothing for an empty venues list', () => {
        const ownerUserMutate = vi.fn();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: ownerUserMutate, isPending: false});

        store.dispatch(login(mockUser));

        renderHook(() => useEnsureOwnerDoc([]), {wrapper: createWrapper()});

        expect(ownerUserMutate).not.toHaveBeenCalled();
    });

    test('fires exactly once with the owner-doc payload and stays silent across re-renders', () => {
        const ownerUserMutate = vi.fn();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: ownerUserMutate, isPending: false});

        store.dispatch(login(mockUser));

        // Venues arrive after mount (query resolves) — the guard must still fire once
        const {rerender} = renderHook(
            ({venues}: {venues: Venue[] | undefined}) => useEnsureOwnerDoc(venues),
            {
                initialProps: {venues: undefined as Venue[] | undefined},
                wrapper: createWrapper(),
            }
        );

        rerender({venues: [makeVenue('v1')]});
        rerender({venues: [makeVenue('v1'), makeVenue('v2')]});
        rerender({venues: [makeVenue('v1'), makeVenue('v2')]});

        expect(ownerUserMutate).toHaveBeenCalledTimes(1);
        expect(ownerUserMutate).toHaveBeenCalledWith({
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

    test('falls back to an empty email when the signed-in user has none', () => {
        const ownerUserMutate = vi.fn();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: ownerUserMutate, isPending: false});

        store.dispatch(login({uid: 'user-1', email: null, name: null}));

        renderHook(() => useEnsureOwnerDoc([makeVenue('v1')]), {wrapper: createWrapper()});

        expect(ownerUserMutate).toHaveBeenCalledTimes(1);
        expect(ownerUserMutate).toHaveBeenCalledWith({
            userId: 'user-1',
            data: expect.objectContaining({email: ''}),
        });
    });

    test('a fresh mount may fire again — the ref guard is per mount only', () => {
        const ownerUserMutate = vi.fn();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: ownerUserMutate, isPending: false});

        store.dispatch(login(mockUser));

        const first = renderHook(() => useEnsureOwnerDoc([makeVenue('v1')]), {wrapper: createWrapper()});

        act(() => {
            first.unmount();
        });

        renderHook(() => useEnsureOwnerDoc([makeVenue('v1')]), {wrapper: createWrapper()});

        expect(ownerUserMutate).toHaveBeenCalledTimes(2);
    });
});
