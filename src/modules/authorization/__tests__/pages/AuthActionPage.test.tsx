import {StrictMode} from 'react';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, expect, test, vi} from 'vitest';

import AuthActionPage from '@modules/authorization/pages/AuthActionPage';
import {WELCOME_URL} from '@/constants/welcome';
import {ThemeProvider} from '@utils/mui';

const sdk = vi.hoisted(() => ({
    verifyPasswordResetCode: vi.fn(), confirmPasswordReset: vi.fn(), checkActionCode: vi.fn(), applyActionCode: vi.fn(),
}));
const take = vi.hoisted(() => vi.fn());

vi.mock('firebase/auth', () => sdk);
vi.mock('@/firebase/authClient', () => ({auth: 'configured'}));
vi.mock('@/emailActionEntry', () => ({takeEmailAction: take}));

const email = 'alex@example.test';
const password = 'TableTune!2027Pa';
const query = 'mode=resetPassword&oobCode=opaque&apiKey=ignored&email=someone@example.test';
const setup = query + '&continueUrl=' + encodeURIComponent(WELCOME_URL + '?flow=onboarding');

function open(params = setup) {
    take.mockReturnValueOnce(params);
    render(<StrictMode><ThemeProvider><AuthActionPage/></ThemeProvider></StrictMode>);
}

function enter(value: string, confirmation = value) {
    fireEvent.change(screen.getByLabelText(/^New password/), {target: {value}});
    fireEvent.change(screen.getByLabelText(/^Confirm password/), {target: {value: confirmation}});
}

beforeEach(() => {
    vi.resetAllMocks();
    sdk.verifyPasswordResetCode.mockResolvedValue(email);
    sdk.confirmPasswordReset.mockResolvedValue(undefined);
});

test('one verification, independent requirements and a single explicit write even on repeated submits', async () => {
    let finish!: () => void;

    sdk.confirmPasswordReset.mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
    open();
    const button = await screen.findByRole('button', {name: 'Create password'});

    expect(screen.getByDisplayValue(email)).toHaveAttribute('readonly');
    expect(take).toHaveBeenCalledTimes(1);
    expect(sdk.verifyPasswordResetCode).toHaveBeenCalledExactlyOnceWith('configured', 'opaque');
    expect(button).toBeDisabled();
    for (const invalid of ['Aa!4567', password.toLowerCase(), password.toUpperCase(), 'TableTune!abc', 'TableTune 2027Pa']) {
        enter(invalid);
        expect(button).toBeDisabled();
    }
    enter(password, password + ' ');
    expect(button).toBeDisabled();
    expect(sdk.confirmPasswordReset).not.toHaveBeenCalled();
    enter('Aa!45678');
    expect(button).toBeEnabled();
    enter(password);
    expect(button).toBeEnabled();
    fireEvent.click(screen.getByLabelText('Show new password'));
    expect(screen.getByLabelText(/^New password/)).toHaveAttribute('type', 'text');
    fireEvent.submit(button.closest('form')!);
    fireEvent.submit(button.closest('form')!);
    await waitFor(() => expect(sdk.confirmPasswordReset).toHaveBeenCalledExactlyOnceWith('configured', 'opaque', password));
    finish();
    expect(await screen.findByRole('dialog', {name: 'Your password is ready!'})).toBeVisible();
    expect(screen.queryByDisplayValue(password)).toBeNull();
    fireEvent.click(screen.getByText('Install TableTune'));
    fireEvent.click(await screen.findByLabelText('Close installation guide'));
    expect(await screen.findByText('Continue to login')).toHaveAttribute('href', '/');
});

test.each(['', 'mode=resetPassword', query + '&oobCode=b', query + '&mode=recoverEmail', 'mode=toString&oobCode=a'])(
    'missing, ambiguous and unknown links fail closed (%s)', async params => {
        open(params);
        expect(await screen.findByRole('alert')).toHaveTextContent('invalid');
        expect(sdk.verifyPasswordResetCode).not.toHaveBeenCalled();
        expect(sdk.checkActionCode).not.toHaveBeenCalled();
    });

test('retry verifies the same link, ignores foreign continuation and never silently retries an uncertain save', async () => {
    sdk.verifyPasswordResetCode.mockRejectedValueOnce(new Error('secret'));
    sdk.confirmPasswordReset.mockRejectedValueOnce({code: 'auth/weak-password'}).mockRejectedValueOnce(new Error('secret'));
    open(query + '&continueUrl=https://evil.example/welcome?flow=onboarding');
    fireEvent.click(await screen.findByText('Try again'));
    const button = await screen.findByText('Reset password');

    enter(password);
    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('stronger');
    enter(password + '#');
    fireEvent.click(button);
    expect(await screen.findByText(/couldn’t confirm the change/)).toBeVisible();
    expect(screen.getByText('Request a new password link')).toHaveAttribute('href', '/?forgot=1');
    expect(screen.queryByText(/secret/)).toBeNull();
    expect(sdk.confirmPasswordReset).toHaveBeenCalledTimes(2);
});

test.each([
    ['a new customer', setup, '/?forgot=1&flow=onboarding'],
    ['somebody with a password', query, '/?forgot=1'],
])('expired code never offers a password form, and %s can request the same kind of link', async (_, params, address) => {
    sdk.verifyPasswordResetCode.mockRejectedValueOnce({code: 'auth/expired-action-code'});
    open(params);
    expect(await screen.findByRole('alert')).toHaveTextContent('expired');
    expect(screen.getByText('Request a new password link')).toHaveAttribute('href', address);
    expect(screen.queryByLabelText(/^New password/)).toBeNull();
});

test('a code consumed elsewhere while the form is open clears the password', async () => {
    sdk.confirmPasswordReset.mockRejectedValueOnce({code: 'auth/invalid-action-code'});
    open();
    const button = await screen.findByText('Create password');

    enter(password);
    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('already used');
    expect(screen.getByText('Request a new password link')).toHaveAttribute('href', '/?forgot=1&flow=onboarding');
    expect(screen.queryByDisplayValue(password)).toBeNull();
});

test('rejects a mode that does not agree with the Firebase operation', async () => {
    sdk.checkActionCode.mockResolvedValue({operation: 'RECOVER_EMAIL', data: {email}});
    open('mode=verifyEmail&oobCode=abc');
    expect(await screen.findByRole('alert')).toHaveTextContent('invalid');
    expect(sdk.applyActionCode).not.toHaveBeenCalled();
});

test.each([
    ['verifyEmail', 'VERIFY_EMAIL', 'Email address verified!'],
    ['recoverEmail', 'RECOVER_EMAIL', 'Email address restored!'],
    ['verifyAndChangeEmail', 'VERIFY_AND_CHANGE_EMAIL', 'Email address changed!'],
    ['revertSecondFactorAddition', 'REVERT_SECOND_FACTOR_ADDITION', 'Second factor removed!'],
])('%s requires explicit confirmation', async (mode, operation, title) => {
    sdk.checkActionCode.mockResolvedValue({operation, data: {email}});
    open('mode=' + mode + '&oobCode=abc');
    expect(await screen.findByDisplayValue(email)).toBeVisible();
    expect(sdk.applyActionCode).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByRole('dialog', {name: title})).toBeVisible();
    expect(sdk.applyActionCode).toHaveBeenCalledExactlyOnceWith('configured', 'abc');
    expect(screen.queryByText('Install TableTune')).toBeNull();
});
