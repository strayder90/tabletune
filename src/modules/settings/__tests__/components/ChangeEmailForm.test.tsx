import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import ChangeEmailForm from '@modules/settings/components/ChangeEmailForm';
import {EMAIL_MIRROR_ERROR_MESSAGE} from '@modules/settings/utils/submitErrorMessage';
import type {AppUser} from '@/types/firestore';

interface AuthState {
    isPending: boolean;
    error: {code: string; message: string} | null;
}

const {mockChangeEmail, mockResetAuthError, mockMirror, authState, mirrorState} = vi.hoisted(() => ({
    mockChangeEmail: vi.fn(),
    mockResetAuthError: vi.fn(),
    mockMirror: vi.fn(),
    authState: {isPending: false, error: null} as AuthState,
    mirrorState: {isPending: false},
}));

vi.mock('@/hooks/account.hooks', () => ({
    useChangeEmail: () => ({
        changeEmail: mockChangeEmail,
        isPending: authState.isPending,
        error: authState.error,
        reset: mockResetAuthError,
    }),
}));

// The email-change hook mirrors through the NON-rejecting `mutate` overload.
vi.mock('@/hooks/users.hooks', () => ({
    useUpdateUser: () => ({mutate: mockMirror, isPending: mirrorState.isPending}),
}));

const baseUser: AppUser = {
    id: 'user-1',
    organizationId: 'org-1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@tabletune.test',
    phone: '+1 555 0100',
    role: 'manager',
    venueIds: ['venue-1'],
    isActive: true,
    createdAt: '',
    updatedAt: '',
    createdBy: null,
    updatedBy: null,
};

function renderForm(user: AppUser = baseUser): void {
    render(
        <ThemeProvider>
            <ChangeEmailForm user={user} />
        </ThemeProvider>
    );
}

function fillFields(newEmail: string, currentPassword: string): void {
    fireEvent.change(screen.getByLabelText(/^New email address/), {target: {value: newEmail}});
    fireEvent.change(screen.getByLabelText(/^Current password/), {target: {value: currentPassword}});
}

async function submit(): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', {name: /Update email/}));
    });
}

describe('ChangeEmailForm', () => {
    beforeEach(() => {
        mockChangeEmail.mockReset();
        mockChangeEmail.mockResolvedValue(undefined);
        mockResetAuthError.mockReset();
        mockResetAuthError.mockImplementation(() => {
            authState.error = null;
        });
        mockMirror.mockReset();
        // The real mirror mutation always settles; the default stands in for a
        // successful Firestore write.
        mockMirror.mockImplementation((_payload: unknown, options: {onSuccess: () => void}) => {
            options.onSuccess();
        });
        authState.isPending = false;
        authState.error = null;
        mirrorState.isPending = false;
    });

    test('given a signed-in user, when rendered, then the current address is shown as context above the form', () => {
        renderForm();

        expect(screen.getByText(/Current address:/)).toHaveTextContent('ada@tabletune.test');
        expect(screen.getByLabelText(/^New email address/)).toBeInTheDocument();
        expect(screen.getByLabelText(/^Current password/)).toBeInTheDocument();
    });

    test('given the change-email field, when rendered, then it starts EMPTY (the current address is read-only context)', () => {
        renderForm();

        expect((screen.getByLabelText(/^New email address/) as HTMLInputElement).value).toBe('');
    });

    test('given the password field, when its toggle is clicked twice, then it shows and hides again', () => {
        renderForm();
        const input = screen.getByLabelText(/^Current password/);

        fireEvent.click(screen.getByRole('button', {name: 'Show password'}));
        expect(input).toHaveAttribute('type', 'text');

        fireEvent.click(screen.getByRole('button', {name: 'Hide password'}));
        expect(input).toHaveAttribute('type', 'password');
    });

    test('given a valid address, when submitted, then Auth changes first and then the mirror write follows', async () => {
        renderForm();

        fillFields('grace@tabletune.test', 'old-secret');

        await submit();

        expect(mockChangeEmail).toHaveBeenCalledWith('old-secret', 'grace@tabletune.test');

        await waitFor(() => expect(mockMirror).toHaveBeenCalledTimes(1));
        expect(mockMirror.mock.calls[0][0]).toEqual({
            userId: 'user-1',
            data: {email: 'grace@tabletune.test', updatedBy: 'user-1'},
        });
    });

    test('given a blank address, when submitted, then the field reports it and neither write runs', async () => {
        renderForm();

        fillFields('', 'old-secret');

        await submit();

        expect(screen.getByText('Email is required')).toBeInTheDocument();
        expect(mockChangeEmail).not.toHaveBeenCalled();
        expect(mockMirror).not.toHaveBeenCalled();
    });

    test('given a malformed address, when submitted, then the field reports it and no change runs', async () => {
        renderForm();

        fillFields('not-an-email', 'old-secret');

        await submit();

        expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
        expect(mockChangeEmail).not.toHaveBeenCalled();
    });

    test('given an unattributable failure, when rendered, then it shows at form level', () => {
        authState.error = {code: 'auth/too-many-requests', message: 'Too many attempts'};

        renderForm();

        expect(screen.getByText('Too many attempts')).toBeInTheDocument();
    });

    test('given an address already taken, when rendered, then the message lands on the email input', () => {
        authState.error = {code: 'auth/email-already-in-use', message: 'That address is taken'};

        renderForm();

        expect(screen.getByText('That address is taken')).toBeInTheDocument();
    });

    test('given a wrong current password, when rendered, then the message lands on that input', () => {
        authState.error = {code: 'auth/wrong-password', message: 'Incorrect password'};

        renderForm();

        expect(screen.getByText('Incorrect password')).toBeInTheDocument();
    });

    test('given both writes settle cleanly, when the form settles, then the success banner shows', async () => {
        renderForm();

        fillFields('grace@tabletune.test', 'old-secret');

        await submit();

        await waitFor(() => expect(screen.getByText('Email address updated.')).toBeInTheDocument());
    });

    test('given the auth write succeeds but the mirror fails, when settled, then the partial-success copy shows without the uid', async () => {
        mockMirror.mockImplementation((_payload: unknown, options: {onError: () => void}) => {
            options.onError();
        });

        renderForm();

        fillFields('grace@tabletune.test', 'old-secret');

        await submit();

        await waitFor(() => expect(screen.getByText(EMAIL_MIRROR_ERROR_MESSAGE)).toBeInTheDocument());
        expect(screen.queryByText(/user-1/)).not.toBeInTheDocument();
        expect(screen.queryByText('Email address updated.')).not.toBeInTheDocument();
    });

    test('given the address already on the account, when submitted, then no write runs and the field reports it', async () => {
        renderForm();

        fillFields(baseUser.email, 'old-secret');

        await submit();

        expect(screen.getByText('That is already your email address.')).toBeInTheDocument();
        expect(mockChangeEmail).not.toHaveBeenCalled();
        expect(mockMirror).not.toHaveBeenCalled();
    });

    test('given a still-running auth change, when rendered, then the form is locked and the button busy', () => {
        authState.isPending = true;

        renderForm();

        expect(screen.getByLabelText(/^New email address/)).toBeDisabled();
        expect(screen.getByLabelText(/^Current password/)).toBeDisabled();

        const button = screen.getByRole('button', {name: /Update email/});

        expect(button).toBeDisabled();
        expect(button.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
    });
});
