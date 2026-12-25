import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render as renderPlain} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

const mockAuth = vi.hoisted(() => ({user: null as {uid: string} | null}));
const mockDispatch = vi.hoisted(() => vi.fn());
const mockInitializeAuthState = vi.hoisted(() => vi.fn());
const mockTeardownAuthStateListener = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({
    useAppDispatch: () => mockDispatch,
    useAppSelector: () => mockAuth.user,
}));

vi.mock('@redux/authentication/authenticationActions', () => ({
    initializeAuthState: mockInitializeAuthState,
    teardownAuthStateListener: mockTeardownAuthStateListener,
}));

import AuthStateBootstrap from '@modules/authorization/components/AuthStateBootstrap';

const queryClient = new QueryClient();
const app = () => <QueryClientProvider client={queryClient}><AuthStateBootstrap /></QueryClientProvider>;
const render = () => renderPlain(app());

describe('AuthStateBootstrap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        queryClient.clear();
        mockAuth.user = null;
    });

    test.each([
        ['logs out', null],
        ['is replaced by somebody else', {uid: 'second'}],
    ])('forgets the loaded data when the user %s', (_, next) => {
        mockAuth.user = {uid: 'first'};
        const {rerender} = render();
        queryClient.setQueryData(['guests'], ['Ana']);

        rerender(app());
        expect(queryClient.getQueryData(['guests'])).toEqual(['Ana']);

        mockAuth.user = next;
        rerender(app());
        expect(queryClient.getQueryData(['guests'])).toBeUndefined();
    });

    test('renders null', () => {
        const {container} = render();
        expect(container.innerHTML).toBe('');
    });

    test('dispatches initializeAuthState on mount', () => {
        render();
        expect(mockDispatch).toHaveBeenCalledWith(mockInitializeAuthState());
    });

    test('calls teardownAuthStateListener on unmount', () => {
        const {unmount} = render();
        unmount();
        expect(mockTeardownAuthStateListener).toHaveBeenCalledTimes(1);
    });
});
