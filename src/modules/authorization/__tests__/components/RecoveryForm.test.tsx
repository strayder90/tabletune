import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {sendPasswordResetEmail} from 'firebase/auth';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach, expect, test, vi} from 'vitest';

import RecoveryForm from '@modules/authorization/components/RecoveryForm';
import {ThemeProvider} from '@utils/mui';

vi.mock('@/firebase/authClient', () => ({auth: {name: 'test'}}));
vi.mock('firebase/auth', () => ({sendPasswordResetEmail: vi.fn()}));

const request = vi.mocked(sendPasswordResetEmail);
const email = 'owner@example.org';
const notice = 'If this email is eligible, you’ll receive a reset link.';
const field = () => screen.getByRole('textbox', {name: /email address/i});
const send = () => screen.getByRole('button', {name: 'Send reset link'});

function enter(value: string) {
    fireEvent.change(field(), {target: {value}});
}

function open(address: string) {
    render(<ThemeProvider><MemoryRouter initialEntries={[address]}><RecoveryForm/></MemoryRouter></ThemeProvider>);
}

beforeEach(() => {
    request.mockReset().mockResolvedValue(undefined);
    open('/?forgot=1');
});

test('a new customer whose link expired gets another link for the first password', async () => {
    cleanup();
    open('/?forgot=1&flow=onboarding');
    expect(screen.getByRole('heading', {name: 'Get a new password link'})).toBeVisible();
    enter(email);
    fireEvent.click(send());
    await waitFor(() => expect(request).toHaveBeenCalledExactlyOnceWith({name: 'test'}, email,
        {url: window.location.origin + '/welcome?flow=onboarding'}));
    expect(await screen.findByRole('status')).toHaveTextContent(notice);
});

test('validates locally and sends only once while a request is pending, then allows a deliberate resend', async () => {
    let finish!: () => void;

    request.mockReturnValueOnce(new Promise<void>((resolve) => { finish = resolve; }));
    enter('incomplete');
    fireEvent.click(send());
    expect(await screen.findByText('Enter a valid email address')).toBeVisible();
    expect(request).not.toHaveBeenCalled();
    enter(email);
    fireEvent.click(send());
    await waitFor(() => expect(request).toHaveBeenCalledExactlyOnceWith({name: 'test'}, email, {url: window.location.origin + '/?flow=recovery'}));
    expect(field()).toBeDisabled();
    fireEvent.submit(field().closest('form')!);
    await act(async () => finish());
    expect(await screen.findByRole('status')).toHaveTextContent(notice);
    expect(request).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', {name: 'Resend reset link'}));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('status')).toHaveTextContent(notice);
    enter('other@example.com');
    expect(screen.queryByRole('status')).toBeNull();
    expect(send()).toBeEnabled();
});

test.each(['auth/user-not-found', 'auth/user-disabled', 'auth/invalid-credential'])('does not disclose %s', async (code) => {
    request.mockRejectedValueOnce({code, message: 'private'});
    enter(email);
    fireEvent.click(send());
    expect(await screen.findByRole('status')).toHaveTextContent(notice);
    expect(screen.queryByRole('alert')).toBeNull();
});

test.each(['member@luminus.org', 'member@team.org.invalid'])('never sends a link to a reserved team address %s', async (login) => {
    enter(login);
    fireEvent.click(send());
    expect(await screen.findByRole('status')).toHaveTextContent(notice);
    expect(request).not.toHaveBeenCalled();
});

test.each([
    ['auth/too-many-requests', 'Too many requests'],
    ['auth/network-request-failed', 'We couldn’t confirm the request'],
])('keeps the email for a manual retry after %s', async (code, message) => {
    request.mockRejectedValueOnce({code, message: 'private'});
    enter(email);
    fireEvent.click(send());
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByText(/private/)).toBeNull();
    expect(field()).toHaveValue(email);
    expect(request).toHaveBeenCalledOnce();
    fireEvent.click(send());
    expect(await screen.findByRole('status')).toHaveTextContent(notice);
    expect(screen.queryByRole('alert')).toBeNull();
});
