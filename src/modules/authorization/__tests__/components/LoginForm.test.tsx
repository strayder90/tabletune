import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {signInWithEmailAndPassword} from 'firebase/auth';
import {Provider} from 'react-redux';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import LoginForm from '@modules/authorization/components/LoginForm';
import {useLoginActions} from '@modules/authorization/hooks/useLoginActions';
import {createAppStore} from '@redux/store';
import {ThemeProvider} from '@utils/mui';

// Everything from the fields to the store is real. Only the answer of Firebase is made up.
vi.mock('firebase/auth', async (importOriginal) => ({...await importOriginal<object>(), signInWithEmailAndPassword: vi.fn()}));

const signIn = vi.mocked(signInWithEmailAndPassword);
const ada = {user: {uid: 'ada', email: 'ada@example.com', displayName: 'Ada'}} as Awaited<ReturnType<typeof signInWithEmailAndPassword>>;
const refuse = (code: string) => Object.assign(new Error(code), {code});

function LoginPage() {
    const actions = useLoginActions();

    return <LoginForm {...actions} />;
}

function openForm() {
    const store = createAppStore();

    render(
        <Provider store={store}><ThemeProvider><MemoryRouter>
            <Routes><Route path='/' element={<LoginPage />} /><Route path='/dashboard' element={<p>Tonight</p>} /></Routes>
        </MemoryRouter></ThemeProvider></Provider>
    );

    return store;
}

const email = () => screen.getByRole('textbox', {name: /email address/i});
const password = () => screen.getByLabelText(/^password/i);
const submit = () => screen.getByRole('button', {name: /log in/i});

function fillIn(address: string, secret: string) {
    fireEvent.change(email(), {target: {value: address}});
    fireEvent.change(password(), {target: {value: secret}});
}

beforeEach(() => { signIn.mockReset().mockResolvedValue(ada); });

describe('the login form', () => {
    test('starts empty, and signs in with exactly what was typed', async () => {
        const store = openForm();

        expect(email()).toHaveValue('');
        expect(password()).toHaveValue('');
        fillIn('ada@example.com', ' secret with spaces ');
        fireEvent.click(submit());

        expect(await screen.findByText('Tonight')).toBeInTheDocument();
        expect(signIn).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'ada@example.com', ' secret with spaces ');
        expect(store.getState().authentication).toMatchObject({isAuthenticated: true, user: {uid: 'ada'}});
    });

    test.each([
        ['nothing', '', '', [email, password]],
        ['only a password', '', 'secret-password', [email]],
        ['only an address', 'ada@example.com', '', [password]],
    ])('with %s filled in it marks what is missing and asks Firebase nothing', async (_, address, secret, missing) => {
        openForm();
        fillIn(address, secret);
        fireEvent.click(submit());

        await waitFor(() => { for (const field of missing) expect(field()).toBeInvalid(); });

        for (const field of [email, password]) if (!missing.includes(field)) expect(field()).toBeValid();
        expect(signIn).not.toHaveBeenCalled();
    });

    test.each([
        ['a wrong password', 'auth/wrong-password', 'Invalid email or password. Please try again.'],
        ['an unknown account', 'auth/user-not-found', 'Invalid email or password. Please try again.'],
        ['an account that was disabled', 'auth/user-disabled', 'This account has been disabled. Contact your administrator.'],
        ['too many attempts', 'auth/too-many-requests', 'Too many attempts. Please wait a moment and try again.'],
        ['no connection', 'auth/network-request-failed', 'Check your internet connection and try again.'],
        ['an answer nobody expected', 'auth/internal-error', 'The server could not check this login. Try again in a moment.'],
    ])('after %s it says why, keeps the address and lets somebody try again', async (_, code, message) => {
        const store = openForm();

        signIn.mockRejectedValue(refuse(code));
        fillIn('ada@example.com', 'secret-password');
        fireEvent.click(submit());

        expect(await screen.findByRole('alert')).toHaveTextContent(message);
        expect(email()).toHaveValue('ada@example.com');
        expect(store.getState().authentication.isAuthenticated).toBe(false);

        signIn.mockResolvedValue(ada);
        fireEvent.click(submit());
        expect(await screen.findByText('Tonight')).toBeInTheDocument();
    });

    test('a second tap while the first login is on its way sends nothing', async () => {
        let answer: (credential: typeof ada) => void = () => undefined;

        signIn.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
        openForm();
        fillIn('ada@example.com', 'secret-password');
        fireEvent.click(submit());

        await waitFor(() => expect(submit()).toBeDisabled());
        expect(email()).toBeDisabled();
        fireEvent.click(submit());
        expect(signIn).toHaveBeenCalledOnce();

        await act(async () => answer(ada));
        expect(await screen.findByText('Tonight')).toBeInTheDocument();
    });
});
