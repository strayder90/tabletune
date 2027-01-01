import {act, renderHook} from '@testing-library/react';
import {configureStore} from '@reduxjs/toolkit';
import {Provider} from 'react-redux';
import {MemoryRouter, useLocation} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {AuthorizationServiceError} from '@modules/authorization/services/authService';
import {useLoginActions} from '@modules/authorization/hooks/useLoginActions';
import AuthenticationReducer from '@redux/authentication/AuthenticationSlice';

const navigation = vi.hoisted(() => ({failure: null as unknown}));

vi.mock('react-router-dom', async (importOriginal) => {
    const original = await importOriginal<typeof import('react-router-dom')>();

    return {...original, useNavigate: () => {
        const navigate = original.useNavigate();

        return (...args: [string]) => {
            if (navigation.failure) throw navigation.failure;

            return navigate(...args);
        };
    }};
});

const service = vi.hoisted(() => ({loginUser: vi.fn(), mapFirebaseUserToAuthUser: vi.fn()}));

vi.mock('@modules/authorization/services/authService', async (importOriginal) => ({
    ...await importOriginal<typeof import('@modules/authorization/services/authService')>(), ...service, logoutUser: vi.fn(), subscribeToAuthState: vi.fn()}));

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
    navigation.failure = null;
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

        service.loginUser.mockRejectedValueOnce(new AuthorizationServiceError('auth/wrong-password', 'Wrong email or password.'));
        await act(() => result.current.submitLogin(values));
        expect(result.current).toMatchObject({path: '/', serverError: {code: 'auth/wrong-password'}});
        expect(store.getState().authentication.isAuthenticated).toBe(false);
        await act(() => result.current.submitLogin(values));
        expect(result.current).toMatchObject({path: '/dashboard', serverError: null});
    });

    // Safari throws this after a hundred changes of the address within half a minute.
    test('says so when the browser refuses to open the next page', async () => {
        const {result} = setup();

        navigation.failure = new Error('Attempt to use history.replaceState() more than 100 times');
        await act(() => result.current.submitLogin(values));
        expect(result.current).toMatchObject({path: '/', serverError: {code: expect.any(String)}});
    });

    test('says something useful even when the reason of a failed login has no text', async () => {
        const {result} = setup();

        service.loginUser.mockRejectedValue(Object.assign(new Error(), {message: undefined}));
        await act(() => result.current.submitLogin(values));
        expect(result.current.serverError).toEqual({code: 'auth/unknown'});
    });
});
