import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {Provider} from 'react-redux';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import AccountOffScreen from '@modules/authorization/components/AccountOffScreen';
import {login} from '@redux/authentication/AuthenticationSlice';
import {createAppStore} from '@redux/store';
import {ThemeProvider} from '@utils/mui';

const {logoutUser} = vi.hoisted(() => ({logoutUser: vi.fn()}));

vi.mock('@modules/authorization/services/authService', () => ({logoutUser, loginUser: vi.fn(), subscribeToAuthState: vi.fn(), mapFirebaseUserToAuthUser: vi.fn()}));

function openScreen() {
    const store = createAppStore();

    store.dispatch(login({uid: 'ada', email: 'ada@example.com', name: 'Ada'}));
    render(
        <Provider store={store}><ThemeProvider><MemoryRouter initialEntries={['/dashboard']}>
            <Routes><Route path='/' element={<p>Login</p>} /><Route path='/dashboard' element={<AccountOffScreen />} /></Routes>
        </MemoryRouter></ThemeProvider></Provider>
    );

    return store;
}

const logOut = () => fireEvent.click(screen.getByRole('button', {name: 'Log Out'}));

beforeEach(() => { logoutUser.mockReset().mockResolvedValue(undefined); });

describe('somebody whose account is turned off', () => {
    test('can log out to let somebody else use the device', async () => {
        const store = openScreen();

        logOut();
        expect(await screen.findByText('Login')).toBeInTheDocument();
        expect(store.getState().authentication).toMatchObject({isAuthenticated: false, user: null});
    });

    test('sees why logging out failed, stays signed in and can try again', async () => {
        const store = openScreen();

        logoutUser.mockRejectedValueOnce(new Error('Network error. Check your connection and try again.'));
        logOut();
        expect(await screen.findByRole('alert')).toHaveTextContent('Network error');
        expect(store.getState().authentication.isAuthenticated).toBe(true);

        logOut();
        await waitFor(() => expect(screen.getByText('Login')).toBeInTheDocument());
    });
});
