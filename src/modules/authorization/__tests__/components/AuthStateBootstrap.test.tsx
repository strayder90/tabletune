import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render as renderPlain} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {useLiveQuery} from '@/hooks/liveQuery';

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

function Bookings({watch}: {watch: () => () => void}): null {
    useLiveQuery({queryKey: ['bookings'], read: async () => [], watch, enabled: true});

    return null;
}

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

    test('stops listening for changes at once when the user logs out', () => {
        const stop = vi.fn();
        const page = renderPlain(<QueryClientProvider client={queryClient}><Bookings watch={() => stop} /></QueryClientProvider>);
        mockAuth.user = {uid: 'first'};
        const {rerender} = render();

        // The page is gone, but its listener stays a while for whoever comes back to it.
        page.unmount();
        expect(stop).not.toHaveBeenCalled();

        mockAuth.user = null;
        rerender(app());
        expect(stop).toHaveBeenCalled();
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
