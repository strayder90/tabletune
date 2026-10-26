import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import ChangePasswordForm from '@modules/settings/components/ChangePasswordForm';

interface AuthState {
    isPending: boolean;
    error: {code: string; message: string} | null;
}

const {mockChangePassword, mockReset, authState} = vi.hoisted(() => ({
    mockChangePassword: vi.fn(),
    mockReset: vi.fn(),
    authState: {isPending: false, error: null} as AuthState,
}));

vi.mock('@/hooks/account.hooks', () => ({
    useChangePassword: () => ({
        changePassword: mockChangePassword,
        isPending: authState.isPending,
        error: authState.error,
        reset: mockReset,
    }),
}));

function renderForm(): void {
    render(
        <ThemeProvider>
            <ChangePasswordForm />
        </ThemeProvider>
    );
}

function fillPasswords(current: string, next: string, confirm: string): void {
    fireEvent.change(screen.getByLabelText(/^Current password/), {target: {value: current}});
    fireEvent.change(screen.getByLabelText(/^New password/), {target: {value: next}});
    fireEvent.change(screen.getByLabelText(/^Confirm new password/), {target: {value: confirm}});
}

async function submit(): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', {name: /Update password/}));
    });
}

describe('ChangePasswordForm', () => {
    beforeEach(() => {
        mockChangePassword.mockReset();
        mockChangePassword.mockResolvedValue(undefined);
        mockReset.mockReset();
        authState.isPending = false;
        authState.error = null;
    });

    test('given the password surface, when rendered, then all three inputs start hidden', () => {
        renderForm();

        expect(screen.getByLabelText(/^Current password/)).toHaveAttribute('type', 'password');
        expect(screen.getByLabelText(/^New password/)).toHaveAttribute('type', 'password');
        expect(screen.getByLabelText(/^Confirm new password/)).toHaveAttribute('type', 'password');
    });

    test('given a hidden field, when its toggle is clicked twice, then it shows and hides again', () => {
        renderForm();

        const input = screen.getByLabelText(/^Current password/);

        fireEvent.click(screen.getByRole('button', {name: 'Show current password'}));
        expect(input).toHaveAttribute('type', 'text');

        fireEvent.click(screen.getByRole('button', {name: 'Hide current password'}));
        expect(input).toHaveAttribute('type', 'password');
    });

    test('given each field has its own toggle, when one is clicked, then only that field reveals', () => {
        renderForm();

        fireEvent.click(screen.getByRole('button', {name: 'Show new password'}));

        expect(screen.getByLabelText(/^New password/)).toHaveAttribute('type', 'text');
        expect(screen.getByLabelText(/^Current password/)).toHaveAttribute('type', 'password');
        expect(screen.getByLabelText(/^Confirm new password/)).toHaveAttribute('type', 'password');
    });

    test('given a valid triad, when submitted, then the auth change runs with the typed values', async () => {
        renderForm();

        fillPasswords('old-secret', 'new-secret-1', 'new-secret-1');

        await submit();

        expect(mockChangePassword).toHaveBeenCalledWith('old-secret', 'new-secret-1');
    });

    test('given a mismatched confirmation, when submitted, then the confirmation reports it and no change runs', async () => {
        renderForm();

        fillPasswords('old-secret', 'new-secret-1', 'different-1');

        await submit();

        expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
        expect(mockChangePassword).not.toHaveBeenCalled();
    });

    test('given the change settles cleanly, when rendered, then the success banner shows', async () => {
        renderForm();

        fillPasswords('old-secret', 'new-secret-1', 'new-secret-1');

        await submit();

        expect(screen.getByText('Password updated.')).toBeInTheDocument();
    });

    test('given the change settles cleanly, when rendered, then the password fields are cleared', async () => {
        renderForm();

        fillPasswords('old-secret', 'new-secret-1', 'new-secret-1');

        await submit();

        expect(screen.getByLabelText(/^Current password/)).toHaveValue('');
        expect(screen.getByLabelText(/^New password/)).toHaveValue('');
        expect(screen.getByLabelText(/^Confirm new password/)).toHaveValue('');
    });

    test('given a success banner, when the user edits a field again, then the banner is cleared', async () => {
        renderForm();

        fillPasswords('old-secret', 'new-secret-1', 'new-secret-1');

        await submit();

        expect(screen.getByText('Password updated.')).toBeInTheDocument();

        await act(async () => {
            fireEvent.change(screen.getByLabelText(/^New password/), {target: {value: 'another-secret-1'}});
        });

        expect(screen.queryByText('Password updated.')).not.toBeInTheDocument();
    });

    test('given a wrong current password, when rendered, then the message lands on that input', () => {
        authState.error = {code: 'auth/wrong-password', message: 'Incorrect password'};

        renderForm();

        expect(screen.getByText('Incorrect password')).toBeInTheDocument();
        expect(screen.queryByText('Password updated.')).not.toBeInTheDocument();
    });

    test('given a weak new password, when rendered, then the message lands on the new-password input', () => {
        authState.error = {code: 'auth/weak-password', message: 'Password is too weak'};

        renderForm();

        expect(screen.getByText('Password is too weak')).toBeInTheDocument();
    });

    test('given an unattributable failure, when rendered, then it shows at form level', () => {
        authState.error = {code: 'auth/too-many-requests', message: 'Too many attempts'};

        renderForm();

        expect(screen.getByText('Too many attempts')).toBeInTheDocument();
    });

    test('given a still-running change, when rendered, then the form is locked and the button busy', () => {
        authState.isPending = true;

        renderForm();

        expect(screen.getByLabelText(/^Current password/)).toBeDisabled();
        expect(screen.getByLabelText(/^New password/)).toBeDisabled();
        expect(screen.getByLabelText(/^Confirm new password/)).toBeDisabled();

        const button = screen.getByRole('button', {name: /Update password/});

        expect(button).toBeDisabled();
        expect(button.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
    });
});
