import {act, renderHook} from '@testing-library/react';
import {configureStore} from '@reduxjs/toolkit';
import {Provider} from 'react-redux';
import {MemoryRouter, useLocation} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {useLoginActions} from '@modules/authorization/hooks/useLoginActions';
import AuthenticationReducer from '@redux/authentication/AuthenticationSlice';

const service = vi.hoisted(() => ({loginUser: vi.fn(), mapFirebaseUserToAuthUser: vi.fn()}));

vi.mock('@modules/authorization/services/authService', () => ({...service, logoutUser: vi.fn(), subscribeToAuthState: vi.fn()}));

const user = {uid: 'ada', email: 'ada@example.com', name: 'Ada'};
const values = {email: 'ada@example.com', password: 'correct horse'};

function setup(state?: unknown) {
    const store = configureStore({reducer: {authentication: AuthenticationReducer}});
    const {result} = renderHook(() => ({...useLoginActions(), path: useLocation().pathname}), {
        wrapper: ({children}) => <Provider store={store}><MemoryRouter initialEntries={[{pathname: '/', state}]}>{children}</MemoryRouter></Provider>,
    });

    return {store, result};
}

beforeEach(() => {
    service.loginUser.mockReset().mockResolvedValue({user});
    service.mapFirebaseUserToAuthUser.mockReset().mockReturnValue(user);
});

describe('signing in', () => {
    test.each([
        ['the dashboard', undefined, '/dashboard'],
        ['the page they were sent away from', {from: {pathname: '/operations/reservations'}}, '/operations/reservations'],
    ])('opens %s', async (_, state, path) => {
        const {store, result} = setup(state);

        await act(() => result.current.submitLogin(values));
        expect(service.loginUser).toHaveBeenCalledExactlyOnceWith('ada@example.com', 'correct horse');
        expect(result.current.path).toBe(path);
        expect(store.getState().authentication).toMatchObject({isAuthenticated: true, user});
    });

    test('stays on the login page with the reason, which goes away on the next try', async () => {
        const {store, result} = setup();

        service.loginUser.mockRejectedValueOnce(new Error('Wrong email or password.'));
        await act(() => result.current.submitLogin(values));
        expect(result.current).toMatchObject({path: '/', serverError: 'Wrong email or password.'});
        expect(store.getState().authentication.isAuthenticated).toBe(false);
        await act(() => result.current.submitLogin(values));
        expect(result.current).toMatchObject({path: '/dashboard', serverError: null});
    });
});
