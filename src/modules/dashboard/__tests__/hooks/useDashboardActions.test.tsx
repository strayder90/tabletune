import {act, renderHook} from '@testing-library/react';
import {configureStore} from '@reduxjs/toolkit';
import {Provider} from 'react-redux';
import {MemoryRouter, useLocation} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {AuthorizationServiceError} from '@modules/authorization/services/authService';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';
import AuthenticationReducer, {login} from '@redux/authentication/AuthenticationSlice';
import VenueReducer, {selectVenue} from '@redux/venue/VenueSlice';

const service = vi.hoisted(() => ({logoutUser: vi.fn()}));

vi.mock('@modules/authorization/services/authService', async (importOriginal) => ({
    ...await importOriginal<typeof import('@modules/authorization/services/authService')>(), ...service, loginUser: vi.fn(), mapFirebaseUserToAuthUser: vi.fn(), subscribeToAuthState: vi.fn()}));

function setup() {
    const store = configureStore({reducer: {authentication: AuthenticationReducer, venue: VenueReducer}});

    store.dispatch(login({uid: 'ada', email: 'ada@example.com', name: 'Ada'}));
    store.dispatch(selectVenue('venue'));
    const {result} = renderHook(() => {
        const {pathname, search} = useLocation();

        return {...useDashboardActions(), path: pathname + search};
    }, {wrapper: ({children}) => <Provider store={store}><MemoryRouter initialEntries={['/dashboard']}>{children}</MemoryRouter></Provider>});

    return {store, result};
}

beforeEach(() => {
    service.logoutUser.mockReset().mockResolvedValue(undefined);
});

describe('signing out', () => {
    test('forgets the user and their venue, then shows the login page', async () => {
        const {store, result} = setup();
        const before = store.getState().venue;

        await act(() => result.current.handleLogout());
        expect(result.current).toMatchObject({path: '/', isLoggingOut: false, logoutError: null});
        expect(store.getState().authentication).toMatchObject({isAuthenticated: false, user: null});
        expect(store.getState().venue).not.toEqual(before);
    });

    test('keeps the user signed in and says why when it fails', async () => {
        const {store, result} = setup();

        service.logoutUser.mockRejectedValue(new AuthorizationServiceError('auth/network-request-failed', 'x'));
        await act(() => result.current.handleLogout());
        expect(result.current).toMatchObject({path: '/dashboard', isLoggingOut: false, logoutError: {title: 'You could not be signed out', code: 'TT-NET-001'}});
        expect(store.getState().authentication.isAuthenticated).toBe(true);
    });
});

describe('opening the floor of an event', () => {
    test.each([
        ['copy', undefined, '/operations/events/party/floors/copy'],
        ['copy', 2, '/operations/events/party/floors/copy?level=2'],
        [null, 2, '/dashboard'],
    ] as const)('with floor %s and level %s leads to %s', (floor, level, path) => {
        const {result} = setup();

        act(() => result.current.handleOpenEventFloor('party', floor, level));
        expect(result.current.path).toBe(path);
    });

    test('says something useful even when the reason of a failed logout has no text', async () => {
        const {result} = setup();

        service.logoutUser.mockRejectedValue(Object.assign(new Error(), {message: undefined}));
        await act(() => result.current.handleLogout());
        expect(result.current.logoutError).toMatchObject({title: 'You could not be signed out', code: 'TT-AUTH-006'});
    });
});
