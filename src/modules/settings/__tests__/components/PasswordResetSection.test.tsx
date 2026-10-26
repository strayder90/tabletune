import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import PasswordResetSection from '@modules/settings/components/PasswordResetSection';

const mockState = vi.hoisted(() => ({
    sendReset: vi.fn(),
    isPending: false,
    error: null as string | null,
    isSent: false,
}));

vi.mock('@modules/settings/hooks/useSendPasswordReset', () => ({
    useSendPasswordReset: () => ({
        sendReset: mockState.sendReset,
        isPending: mockState.isPending,
        error: mockState.error,
        isSent: mockState.isSent,
    }),
}));

const ACCOUNT_EMAIL = 'ada@tabletune.test';

function renderSection(email: string = ACCOUNT_EMAIL): void {
    render(
        <ThemeProvider>
            <PasswordResetSection email={email} />
        </ThemeProvider>
    );
}

describe('PasswordResetSection', () => {
    beforeEach(() => {
        mockState.sendReset.mockReset();
        mockState.isPending = false;
        mockState.error = null;
        mockState.isSent = false;
    });

    test('given the account address, when rendered, then the copy names the destination inbox', () => {
        renderSection();

        expect(
            screen.getByText(
                `We will email a password reset link to ${ACCOUNT_EMAIL}. Use it if you would rather set your new password from your inbox.`
            )
        ).toBeInTheDocument();
    });

    test('given the reset surface, when the button is clicked, then the reset is requested', () => {
        renderSection();

        fireEvent.click(screen.getByRole('button', {name: 'Send reset link'}));

        expect(mockState.sendReset).toHaveBeenCalledTimes(1);
    });

    test('given a failed send, when rendered, then the failure is surfaced', () => {
        mockState.error = 'Network error';

        renderSection();

        expect(screen.getByText('Network error')).toBeInTheDocument();
    });

    test('given a settled send, when rendered, then the success names the exact inbox', () => {
        mockState.isSent = true;

        renderSection();

        expect(screen.getByText(`Reset link sent to ${ACCOUNT_EMAIL}.`)).toBeInTheDocument();
    });

    test('given a still-running send, when rendered, then the button is disabled and shows a spinner', () => {
        mockState.isPending = true;

        renderSection();

        const button = screen.getByRole('button', {name: /Send reset link/});

        expect(button).toBeDisabled();
        expect(button.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
    });
});
