import {act, renderHook} from '@testing-library/react';
import {Provider} from 'react-redux';
import {createElement} from 'react';
import type {ReactNode} from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import type {Venue} from '@/types/firestore';
import {useEnsureOwnerDoc} from '@modules/venues/hooks/useEnsureOwnerDoc';
import {login, logout} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';

const ownerBootstrapMocks = vi.hoisted(() => ({
    useEnsureOwnerUserDoc: vi.fn(),
}));

const usersHooksMocks = vi.hoisted(() => ({
    useCreateUser: vi.fn(),
}));

vi.mock('@modules/venues/hooks/useEnsureOwnerUserDoc', () => ({
    useEnsureOwnerUserDoc: ownerBootstrapMocks.useEnsureOwnerUserDoc,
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
    let ensureOwnerUserDoc: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        store.dispatch(logout());

        ensureOwnerUserDoc = vi.fn(() => 'present');
        ownerBootstrapMocks.useEnsureOwnerUserDoc.mockReset();
        ownerBootstrapMocks.useEnsureOwnerUserDoc.mockReturnValue(ensureOwnerUserDoc);

        usersHooksMocks.useCreateUser.mockReset();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: vi.fn(), isPending: false});
    });

    test('does nothing when no user is signed in, even with venues present', () => {
        renderHook(() => useEnsureOwnerDoc([makeVenue('venue-1')]), {wrapper: createWrapper()});

        expect(ensureOwnerUserDoc).not.toHaveBeenCalled();
    });

    test('does nothing when there are no venues yet', () => {
        store.dispatch(login(mockUser));

        renderHook(() => useEnsureOwnerDoc(undefined), {wrapper: createWrapper()});

        expect(ensureOwnerUserDoc).not.toHaveBeenCalled();
    });

    test('delegates to the shared owner bootstrap once venues exist', () => {
        store.dispatch(login(mockUser));

        renderHook(() => useEnsureOwnerDoc([makeVenue('venue-1')]), {wrapper: createWrapper()});

        expect(ensureOwnerUserDoc).toHaveBeenCalledTimes(1);
        expect(ownerBootstrapMocks.useEnsureOwnerUserDoc).toHaveBeenCalledWith(mockUser);
        expect(usersHooksMocks.useCreateUser).not.toHaveBeenCalled();
    });

    test('does not call the shared owner bootstrap a second time on re-render', () => {
        store.dispatch(login(mockUser));

        const {rerender} = renderHook(
            ({venues}) => useEnsureOwnerDoc(venues),
            {
                initialProps: {venues: [makeVenue('venue-1')]},
                wrapper: createWrapper(),
            }
        );
        rerender({venues: [makeVenue('venue-1'), makeVenue('venue-2')]});

        expect(ensureOwnerUserDoc).toHaveBeenCalledTimes(1);
    });

    test('given an unresolved guard, when the guard later resolves, then it is called again', () => {
        store.dispatch(login(mockUser));
        const unresolved = vi.fn(() => 'unresolved');
        ownerBootstrapMocks.useEnsureOwnerUserDoc.mockReturnValue(unresolved);

        const {rerender} = renderHook(
            ({venues}) => useEnsureOwnerDoc(venues),
            {
                initialProps: {venues: [makeVenue('venue-1')]},
                wrapper: createWrapper(),
            }
        );
        expect(unresolved).toHaveBeenCalledTimes(1);

        const resolved = vi.fn(() => 'present');
        ownerBootstrapMocks.useEnsureOwnerUserDoc.mockReturnValue(resolved);
        rerender({venues: [makeVenue('venue-1'), makeVenue('venue-2')]});

        expect(resolved).toHaveBeenCalledTimes(1);
        expect(usersHooksMocks.useCreateUser).not.toHaveBeenCalled();
    });

    test('given a signed-in user switch, then the guard re-runs for the new uid', () => {
        store.dispatch(login(mockUser));

        renderHook(() => useEnsureOwnerDoc([makeVenue('venue-1')]), {wrapper: createWrapper()});
        expect(ensureOwnerUserDoc).toHaveBeenCalledTimes(1);

        const nextUser = {uid: 'user-2', email: 'next@example.com', name: 'Next User'};
        act(() => {
            store.dispatch(login(nextUser));
        });

        expect(ensureOwnerUserDoc).toHaveBeenCalledTimes(2);
        expect(ownerBootstrapMocks.useEnsureOwnerUserDoc).toHaveBeenLastCalledWith(nextUser);
    });

    test('given the shared bootstrap reports a true no-op, then no create mutation is issued', () => {
        store.dispatch(login(mockUser));
        const existingProfileBootstrap = vi.fn(() => 'present');
        ownerBootstrapMocks.useEnsureOwnerUserDoc.mockReturnValue(existingProfileBootstrap);

        renderHook(() => useEnsureOwnerDoc([makeVenue('venue-1')]), {wrapper: createWrapper()});

        expect(existingProfileBootstrap).toHaveBeenCalledTimes(1);
        expect(usersHooksMocks.useCreateUser).not.toHaveBeenCalled();
    });
});
